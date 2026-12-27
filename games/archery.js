'use strict';
/* Archery on a meadow range at dusk, for the Games tab. games/archery-base.jpg is the rendered range (straw bosses at 20, 30 and 50 m,
   a running-target rail at 40, lantern rows down both sides), -glow.jpg its lanterns alone, -mask.jpg where the colors you pick go, and
   archery-near0..3.jpg sharp crops around each target for the sight's close view (loudbox-2/games3d/archery.py).
   Press and pull down to draw the bow; at full draw the sight is yours to slide, and letting go looses the arrow. The sight sways with
   your breath and settles on every kick of the song; hold too long and your arm starts to shake. Wind shows on the flag over the boss.
   Three ends of three arrows, a different distance each end: alone, against the computer, two people taking turns on this phone, or a
   friend at the party on theirs. Three odd modes: shooting snacks off a scarecrow's hat, clay birds thrown on the beat, and a night
   field of fireworks to light. Four more modes, the six bows, their strengths and sights live in games/archery-kit.js; games/archery-bows.js says where
   each bow's own sight is in its pictures, and nothing breaks while a bow has none. Needs games/parlor.js. x right, y down the range, z up; meters. */
const Archery = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, lathe, crate, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, 0, 1.55], at: [0, 30, 1.85], up: [0, 0, 1], tx: .3, ty: .2, near: .3, far: 150 };
const TILT = 12 * Math.PI / 180,
  ZC = 1.25, RB = .62, RF = .40, GR = 9.8, VMAX = 58, ARR = 3, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let ENDS = 3;
/* the targets: the three bosses on their stands, leaning back, and the board on the rail (it slides HALF either way of x) */
const TG0 = [{ x: -1.6, y: 20 }, { x: 1.05, y: 30 }, { x: -.5, y: 50 }, { x: 3.45, y: 40, rail: true }], HALF = 1.0, RAILP = 4.6;
/* where the odd modes aim: the plane the scarecrow stands in, the one the clay birds cross, and one across the meadow (z: its middle) */
TG0.push({ x: .1, y: 10, z: 1.72, lx: 1.4, lz: 1.1 }, { x: 0, y: 26, z: 3, wide: true }, { x: 0, y: 30, z: 1.2, wide: true },
  /* and the new ones (archery-kit.js): the boss that moves back, a foam animal, everything on the range at once, the sky over the hedge */
  { x: .08, y: 20 }, { x: 0, y: 30, z: .8, lx: 1.7, lz: 1.5 }, { x: 0, y: 30, z: 1.25, wide: true }, { x: 0, y: 62, z: 6, wide: true, top: 7.5 });
const MODES = [['range', 'The range', 'Three ends of three arrows, a different distance each time'], ['crow', 'Scarecrow', 'Shoot the snack off his hat. The next one is smaller, and he’s nervous'], ['clay', 'Clay birds', 'Two fly up on the beat. Shoot where they’re going to be', 'here'], ['rocket', 'Light the fuse', 'Flaming arrows into a field of fireworks. The crate sets off the rest', 'here'],
  ['long', 'Long shot', 'Every gold moves the target five meters back. A miss ends it', 'here'], ['foam', 'Foam trail', 'Animals made of foam, and nobody tells you how far away they are', 'here'], ['quick', 'Quick quiver', 'Thirty seconds, as many arrows as you can', 'here'], ['strings', 'Balloon strings', 'Balloons go up on the beat. Stay with a color and it counts more', 'here']];
const HOW = { goal: 'Draw the bow all the way, hold the sight on the middle, and let go. The sight sways as you breathe and settles on every beat of the song.',
  keys: [['← → ↑ ↓', 'Aim (or W A S D). Hold Shift for small moves'], ['Hold Space', 'Draw the bow until the bar under your score is full'], ['Let go', 'Shoot'], ['B', 'Choose your bow, its strength and its sight'], ['Z X C V', 'The special arrows, when you’ve earned one. Pick it before you shoot'], ['1 2 3 4', 'In practice: 20, 30 or 50 meters, or the moving target']],
  pad: [['Stick or pad', 'Aim'], ['A button or right trigger', 'Hold to draw, let go to shoot'], ['LB, X, Y, RB', 'The special arrows: Splitter, Slow air, Fire, Magnet'], ['Back or View button', 'Choose your bow, its strength and its sight']],
  mouse: [['Point', 'Aim'], ['Hold and let go', 'Draw the bow, then shoot']],
  touch: [['Pull down', 'Draw the bow', 'pull'], ['Slide, still holding', 'Aim', 'drag'], ['Lift your finger', 'Shoot', 'tap'], ['Hold anywhere', 'In the modes with a wide view the sight sits just above your finger', 'hold']],
  tips: ['Six bows, each with its own speed and calm. The crossbow loads itself: press to hold your breath, let go to shoot.', 'A lens or a scope brings the target closer, and your sway with it. In the wide modes you get the ring instead.', 'Three hits in a row on the beat earn a special arrow: a fan of three, slow air, fire, or one that bends to the gold.', 'The flag over the target shows the wind. The arrow drifts that way, so aim to the other side. The farther the target, the more it drifts.', 'Don’t hold for too long, or your arm shakes: four seconds with the walnut bow, twelve with the wheel bow.', 'A bow that isn’t fully drawn shoots low. In Quick quiver it also counts for less.', 'Clay birds: your arrow takes a moment to get there, so aim ahead of the bird. Easy shows you how far.'] };
const NEARX = [[.2164, .29394, .30028, .45002], [.45831, .37091, .20013, .30002], [.4233, .43252, .12005, .18001], [.53332, .40942, .22097, .22502]];
/* the challenge, for everyone shooting: how much the sight sways (radians), the wind (m/s, from the low to the high end), how much it
   gusts, and which target each end is at */
const CHL = [{ sway: .0007, wind: [0, 0], gust: 0, ends: [0, 0, 1], spread: .7 }, { sway: .0012, wind: [0, 2.2], gust: .15, ends: [0, 1, 2], spread: 1 }, { sway: .0015, wind: [1, 4.2], gust: .6, ends: [1, 2, 2], spread: 1.1 }, { sway: .0019, wind: [2, 5.2], gust: .6, ends: [1, 2, 3], spread: 1.2 }];
const LV = { easy: { e: .5, comp: .45, hold: [1.2, 2.6] }, normal: { e: .24, comp: .8, hold: [1.0, 2.2] }, hard: { e: .12, comp: .95, hold: [.9, 1.8] } };   /* the computer: its aim error (in face radii at 30 m), how well it reads the wind, how long it holds */
const FN = [0, -Math.cos(TILT), Math.sin(TILT)], FU = [0, Math.sin(TILT), Math.cos(TILT)];   /* a boss's face: its normal and its up */
const gauss = () => (R() + R() + R() + R() - 2) * .87, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** the turn that takes +z to the unit vector d, then spins r about it */
const toward = (d, r = 0) => { const ax = [-d[1], d[0], 0], l = Math.hypot(ax[0], ax[1]), a = Math.acos(clamp(d[2], -1, 1)); const q = l < 1e-6 ? (d[2] > 0 ? [0, 0, 0, 1] : [1, 0, 0, 0]) : [ax[0] / l * Math.sin(a / 2), ax[1] / l * Math.sin(a / 2), 0, Math.cos(a / 2)]; return qMul(q, qAxis(0, 0, 1, r)); };
const ringOf = r => r > RF ? 0 : clamp(10 - Math.floor(r / (RF / 10)), 1, 10);

function create(o) {
  const KIT = ArcheryKit, TG = TG0.map(g => ({ ...g })); let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  /* what everyone shoots with: [yours (or player 1's), player 2's]; it's kept. During a lesson it's the walnut bow, as the words say */
  const STD = KIT.rig('walnut', 1, 'ring'), tell = r => [r.b, r.s, r.v, r.p], readRig = a => Array.isArray(a) ? KIT.rig(String(a[0]), a[1], String(a[2]), a[3]) : STD; let rigs = [STD, STD]; try { const a = JSON.parse(keep.get('archery-rig')); if (Array.isArray(a)) rigs = [readRig(a[0]), readRig(a[1])]; } catch (e) { /* nothing kept yet */ }
  const won = t => t[0] === t[1] ? (S.xs[0] === S.xs[1] ? 'A draw' : `${U.who[S.xs[0] > S.xs[1] ? 0 : 1].you ? 'You' : U.who[S.xs[0] > S.xs[1] ? 0 : 1].name} won on Xs`) : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'archery', short: q => { ENDS = q ? 2 : 3; }, modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => lesson(), challenge: 'Easy is calm with a steady sight and close targets; Hard brings gusting wind and the far boss; Pro adds a target running on the rail, and more sway.', onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) S.cl = CHL[U.ch()]; bar(); }, looksTitle: 'Bunting and lanterns', looks: [['Harvest', '#A8402A', '#E0B850', '#FFB060'], ['Meadow', '#2E6B3A', '#E8DCC0', '#FFD890'], ['Midsummer', '#3A5BA8', '#F2E4C8', '#FFE0A0'], ['Rose', '#B04A6A', '#F2D0C0', '#FFB0C8'], ['Lantern red', '#A82820', '#2A2622', '#FF7A40'], ['Moonlit', '#4A5A7A', '#C8CCD8', '#B8D8FF']],
    motion: 'Hold the phone up like a bow: tilt it to aim, keep a finger down to draw, and let go to loose.', pad: { 2: 'x', 3: 'c', 4: 'z', 5: 'v', 6: '', 7: ' ', 8: 'b' }, name: 'Archery', cpu: 'Against the computer, three ends of three arrows:', solo: 'By yourself, nine arrows for your best', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#F6F0E4', pt2: '#CFC4AC', pbg: '14,16,24', pac: '#E8B04A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, menu: () => {}, press: k => pages.press(k), esc: () => pages.up ? (pages.close(), true) : !!U.night && U.on() && !U.open() && (U.menu(), true),
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; const sp = S.used ? ' with special arrows' : ''; if ((odd() || sp) && U.who.length < 2) return `<p>${t[0]} ${unit(t[0])}${t[0] >= S.best && t[0] ? `. Your best yet${sp}` : `. Your best${sp} is ${S.best}`}.</p>`; return U.who.length < 2 ? `<p>${t[0]} of 90, ${S.xs[0] === 1 ? 'one X' : S.xs[0] ? S.xs[0] + ' Xs' : 'no Xs'}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.archery .pl small{font-variant-numeric:tabular-nums}@media (max-height:480px){.archery .say.xl{font-size:22px;padding:6px 18px}}.archery.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'
    + '.archery:not(.up) .lsn{left:calc(var(--il,0px) + 10px);translate:none;width:min(360px,34%)}.archery .arr{position:absolute;right:calc(var(--ir,0px) + 10px);top:50%;translate:0 -50%;display:grid;gap:6px}.archery .arr button{min-height:42px;min-width:76px;padding:0 12px;border-radius:21px;background:rgba(var(--pbg),.8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600}.archery .arr button.on{background:var(--pac);color:var(--pon)}'; U.root.append(st); 
  const pickEl = document.createElement('div'); pickEl.className = 'arr'; pickEl.hidden = true; pickEl.innerHTML = ['20 m', '30 m', '50 m', 'Moving'].map((t, i) => `<button type="button" data-i="${i}">${t}</button>`).join(''); U.root.append(pickEl);
  pickEl.addEventListener('pointerdown', e => e.stopPropagation()); pickEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); pickTg(+b.dataset.i); } });
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', KP = KIT.paint(G, RM), base = G.texture(B + 'archery-base.jpg'), glow = G.texture(B + 'archery-glow.jpg'), mask = G.texture(B + 'archery-mask.jpg'), nears = [0, 1, 2, 3].map(i => G.texture(B + 'archery-near' + i + '.jpg'));
  // ---- the live things: arrows (whole, and the part that sticks out of a boss), straw, the flags, the board on the rail
  const DA = KIT.darts(G, KP); let big = 1.4;   /* big: how much larger than life the arrows are drawn, so that they still read on a small screen */
  const strawM = G.mesh(crate(.0012, .0012, .018, [.62, .48, .2, .8]));
  const boardT = G.texture(B + 'archery-board.webp', null, true), near40 = G.texture(B + 'archery-near40.webp');   /* near40: what stands before it. boardT: the target on the rail: planks, paper and wheels, rendered where it stands (1.2 x 1.88 meters) */
  let time = 0, clock = 0, air = 1, flash = 0, lastK = -9,   /* clock: real seconds, for the beat and your arm; time: the world's, which Slow air slows down */
     T = .6, cf = 0, drag = null, bits = [], kd = null;
  const view = { s: 0, a: 0, b: 0, ok: false }, LK = ArcheryLooks.make({ G, RM, KP, view, base: B, small: Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1) < 1500 });
  /* the bow in your hands (loudbox-2/games3d/bow): one picture without an arrow and twelve steps of the draw. All of them are the same part BX (left, top, right, bottom) of a picture that lies over the whole range */
  const BX = [-.25, .45, 1.25, 1], BN = 12, STEPS = k => k === 'cross' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 8.25, 8.5, 8.75, 9, 9.25, 9.5, 9.75, 10, 10.25, 10.5, 10.75, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],   /* the crossbow's bolt has the longest way: more pictures there */
    small = Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1) < 1500 ? 's' : '', SETS = {};
  /* a bow's thirteen pictures, loaded when it's chosen. One without a line in archery-bows.js, or whose pictures don't come, is drawn as the walnut bow and shoots like itself */
  const setOf = k => SETS[k] || (SETS[k] = (f => ({ at: performance.now(), e: f('e'), f: STEPS(k).map(v => f(String(v).replace('.', ''))) }))(i => G.texture(B + 'archery-' + k + '-' + i + small + '.webp', null, true)));
  const WALNUT = { tip: Array.from({ length: BN }, (_, i) => [.494 + .006 * i / 11, .660 + .085 * i / 11]) }, bowsOf = k => { const l = typeof window !== 'undefined' && window.ArcheryBows && window.ArcheryBows[k]; return l || (k === 'walnut' ? WALNUT : null); };
  const pics = k => { if (k !== 'walnut' && bowsOf(k)) { const s = setOf(k); if (s.f[0].ok || performance.now() - s.at < 5000) return [s, k]; } return [setOf('walnut'), 'walnut']; };
  const bowsFile = () => { if (window.ArcheryBows || document.getElementById('archeryBows')) return; const s = document.createElement('script'); s.id = 'archeryBows'; s.src = B + 'archery-bows.js'; s.onload = () => { for (const r of rigs) pics(r.b); }; s.onerror = () => setOf('walnut'); document.head.append(s); };
  if (rigs[0].b === 'walnut') setOf('walnut'); else { bowsFile(); pics(rigs[0].b); }   /* asked for as the game opens, so the bow is there with the first arrow */
  /* the sights that can be put on a bow: r: how large the glass is, box: which part of the range's picture it takes (left, top, right, bottom). The mast is made for each bow that has none: its foot is clamped to that limb */
  const MIDDLE = Array.from({ length: BN }, () => [.5, .5]), HEADS = { lens: { r: .082, box: [.39, .35, .62, .65] }, scope: { r: .1666, box: [.28, .17, .72, .83] }, mast: { box: [.50, .46, .68, .84] } }, SP = {}, sightPic = k => SP[k] || (SP[k] = G.texture(B + 'archery-mount-' + k + small + '.webp', null, true));
  /* None on a bow that has a sight of its own: the bow without it. cut: the parts of its pictures where there is nothing but the sight, box: the piece that is replaced by a picture of the same place without it (games/archery-<bow>-bare.webp; the crossbow has one for every step, its limbs and string move behind the telescope) */
  const LOW = { cross: .085 }, BARE = { recurve: { box: [.56, .655, .64, .74], cut: [[.46, .45, .64, .656]] }, wheel: { box: [.58, .655, .637, .81], cut: [[.40, .35, .66, .60], [.40, .60, .637, .656]] }, cross: { box: [.40, .45, .60, 1], cut: [], steps: true } };
  const bareOf = k => { const b = BARE[k]; if (!b) return null; if (!b.P) { const t = i => G.texture(B + 'archery-' + k + '-bare' + i + '.webp', null, true); b.P = b.steps ? { e: t('-e'), f: STEPS(k).map(v => t('-' + String(v).replace('.', ''))) } : { e: t('') }; } return (b.steps ? b.P.e.ok && b.P.f.every(f => f.ok) : b.P.e.ok) ? b : null; };
  /* the crossbow on its way up to the eye: ups[0] is the loaded one as you hold it, the others come closer (those you only see for a moment are half as large); shot: the same after the bolt has left */
  const upsOf = info => { if (!info.up) return null; if (!info.ups) { const t = (k, j) => j ? G.texture(B + 'archery-cross-' + k + j + (k === 'u' && j === 3 || j === 6 ? small : '') + '.webp', null, true) : null, U = info.ups = info.up.map(([x, y, r], j) => ({ x, y, r, T: t('u', j) })); U.shot = U.map((f, j) => ({ ...f, T: t('v', j) })); } return info.ups.every(f => !f.T || f.T.ok) ? info.ups : null; };
  const bow = { up: 0, d: 0, nock: 1, low: 0, kick: 0, v: 0, hum: 0, x: 0, y: 0, was: '', al: 0, glass: 0, own: '', dn: 0 };
  function drawBow(dt, k, night) {
    const W = G.W, H = G.H, p = S.phase, live = on() && !U.open() && !me().far && (p === 'aim' || p === 'ready' || p === 'fly' || p === 'show') && !((md() === 'clay' || mode() && mode().many) && p === 'show' && S.left < 1); dt = Math.min(dt || .016, .05); bow.glass = 0;
    if (p === 'fly' && bow.was !== 'fly' && bow.d > .05) { bow.kick = 1; bow.hum = 1; bow.nock = 0; bow.d = 0; } if (S.shots.length > (bow.shots | 0)) { bow.kick = 1; bow.hum = 1; bow.nock = 0; bow.d = 0; } bow.shots = S.shots.length; bow.was = p;
    bow.up += ((live ? 1 : 0) - bow.up) * (1 - Math.exp(-dt * (live ? 4.5 : 7))); if (bow.up < .004) return;
    const LD = rigOf(S.turn).b === 'cross' && p !== 'fly' ? loaded() : -1, D = LD < 0 ? S.draw : clamp((LD - .15) / .85, 0, 1);   /* the crossbow is loaded while you see where the last bolt went */
    bow.nock = LD < 0 ? Math.min(1, bow.nock + (p === 'aim' || p === 'ready' || bow.hum < .02 ? dt / .45 : 0)) : Math.min(1, LD / .15, bow.nock + dt / .2); bow.d = D < bow.d - .3 ? D : mix(bow.d, D, 1 - Math.exp(-dt * 22)); bow.low = mix(bow.low, p === 'fly' || p === 'show' ? 1 : 0, 1 - Math.exp(-dt * (p === 'fly' ? 9 : 5)));   /* out of the way, to see where it lands */
    bow.kick *= Math.exp(-dt * 7); bow.hum *= Math.exp(-dt * 6);
    let ax = 0, ay = 0; if (p === 'aim') { const sg = sight(), q = G.at(...at(tgi(), sg[0], sg[1])); ax = clamp((q[0] - W / 2) / W, -.5, .5); ay = clamp((q[1] - H * .5) / H, -.4, .5); } const f = 1 - Math.exp(-dt * 14); bow.x = mix(bow.x, ax, f); bow.y = mix(bow.y, ay, f);
    const [set, own] = pics(rigOf(S.turn).b), bowE = set.e, bowF = set.f, s = Math.max(W / .6 * (!U.up && H < 430 ? tg().wide ? .92 : .73 : 1), H / .4), pw = s * .6, ph = s * .4, n = bow.nock, dip = Math.sin(n * Math.PI) * .035 + (1 - bow.up) * .55 + (tg().wide ? .07 : 0), e = bow.d * (BN - 1), i = Math.min(BN - 2, Math.floor(e));
    const x = W / 2 + bow.x * W * .47 + Math.sin(time * .9) * ph * .0022, yb = H + (ph - H) * .31 + ph * (.016 + dip + bow.low * .17 + Math.max(0, bow.y) * .55 + Math.min(0, bow.y) * .16 - bow.kick * .012 + Math.sin(time * 1.3) * .0028) + (bow.hum > .02 ? Math.sin(time * 230) * 1.4 * bow.hum : 0), a = bow.x * .10 - bow.kick * .022 + (1 - bow.up) * .10, l = (1 + .07 * k) * (night < 1 ? .5 : 1), c = [l, l * (1 - .012 * k), l * (1 - .03 * k)];
    const fiery = p === 'aim' && n >= 1 && (md() === 'rocket' || S.arm === 'fire' && S.pow[S.turn]) && !me().far; bow.fire = fiery ? mix(bow.fire || 0, 1, 1 - Math.exp(-dt * 7)) : 0;
    let y1 = yb; if (sightNow() === 'none') {   /* without a sight the bow gives way: it's held as low as it must be so that the arrow's point stays below what you aim at */ const T = (bowsOf(own) || WALNUT).tip, ty = y1 + (mix(T[i][1], T[i + 1][1], e - i) - 1) * ph, q = p === 'aim' ? G.at(...at(tgi(), ...sight())) : null; bow.dn = mix(bow.dn, (LOW[own] || 0) * ph + (q ? Math.max(0, q[1] + (.045 + .062 * bow.fire) * ph - ty - (LOW[own] || 0) * ph) : 0), f); y1 += bow.dn; } else bow.dn = 0;
    const w = (BX[2] - BX[0]) * pw, top = bowsOf(own) && bowsOf(own).top || BX[1], h = (BX[3] - top) * ph, X = x + ((BX[0] + BX[2]) / 2 - .5) * pw, sa = Math.sin(a), y = y1 + Math.max(0, H + 2 - y1 - h / 2 * (Math.cos(a) - 1) - Math.min(Math.max(-X, -.404 * w) * sa, .19 * w * sa)), Y = y + ((top + BX[3]) / 2 - 1) * ph;   /* the sleeve is cut at the picture's lower edge: aimed high, that edge stays below the glass */
    /* a bow with a sight comes up to your eye as you draw: the sight goes to where you aim. Without any (None) it stays where you hold it, and a dot says where you point. Nothing is enlarged: every picture is made as large as it's shown. Only when you aim high it grows a little, because it ends at the lower edge of the glass */
    const info = bowsOf(own), see = sightNow(), head = see === 'lens' || see === 'scope', xb = own === 'cross', ups = xb && see !== 'none' && upsOf(info), P = info && see !== 'none' && (info.sight || (head || see === 'pin' ? MIDDLE : null)), want = P && p === 'aim' && !me().cpu ? xb ? +(S.draw >= 1) : ease(clamp((S.draw - .1) / .75, 0, 1)) : 0; bow.al = want > bow.al && !xb ? want : mix(bow.al, want, 1 - Math.exp(-dt * 9));   /* the crossbow comes up once it is loaded, so you see the loading */ bow.own = own; bow.see = see; bow.gx = 0; let m = 1, Xc = X, Yc = Y, a2 = a, near = 1; bow.glass = bow.ring = 0;
    if (P) { const al = bow.al, u = e - i, pt = [0, 1].map(j => mix(P[i][j], P[i + 1][j], u)), x0 = x + (pt[0] - .5) * pw, y0 = y + (pt[1] - 1) * ph; if (p === 'aim') { const sg = sight(), q = G.at(...at(tgi(), sg[0], sg[1])); bow.q = [q[0], q[1]]; } const q = bow.q || [x0, y0]; m = mix(1, Math.max(1, (H + 3 - q[1]) / Math.max(1, (1 - pt[1]) * ph)), al); const xx = mix(x0, q[0], al), yy = mix(y0, q[1], al); Xc = xx + (X - x0) * m; Yc = yy + (Y - y0) * m; a2 = a * (1 - al); bow.gx = xx; bow.gy = yy; bow.ring = (info.glass ? info.glass.r : info.ring || 0) * pw * m; if (head) bow.glass = info.glass && (xb || see === 'lens') ? bow.ring : sightPic(see).ok ? HEADS[see].r * pw * m * (near = see === 'scope' ? Math.min(1, Math.min(.46 * W, (!U.up && H < 430 ? .29 : .34) * H) / (HEADS.scope.r * pw)) * mix(info.glass ? .62 : .38, 1, lens.k) : 1) : 0; }
    if (p === 'aim') {   /* where its point is on the screen, and where it points: the arrow leaves from there */
      const T = (info || WALNUT).tip, u = e - i, on_ = (a, b) => { const dx = (a - (BX[0] + BX[2]) / 2) * pw * m, dy = (b - (top + BX[3]) / 2) * ph * m; return [Xc + dx * Math.cos(a2) - dy * Math.sin(a2), Yc + dx * Math.sin(a2) + dy * Math.cos(a2)]; }, t = on_(mix(T[i][0], T[i + 1][0], u), mix(T[i][1], T[i + 1][1], u)), v = on_(.5, .5); bow.tp = t; bow.tip = [mix(t[0], v[0], .33), mix(t[1], v[1], .33)]; bow.px = pw * m * 1.0723 / 1.5; }
    if (S.shots.length || p === 'fly') bow.shot = 1; else if (bow.al < .02) bow.shot = 0;
    const lift = ups ? bow.al * (see === 'scope' ? ups.filter((f, j) => j < 4 || f.r * pw < (!U.up && H < 430 ? .36 : .43) * H).length - 1 : 3) : 0, picture = (T, box, k, al = 1, o) => { const bx = (box[0] + box[2]) / 2 - .5, by = (box[1] + box[3]) / 2 - .5, dx = bx * pw * m * k, dy = by * ph * m * k, ca = Math.cos(a2), sa = Math.sin(a2); G.layer(T, bow.gx + dx * ca - dy * sa, bow.gy + dx * sa + dy * ca, (box[2] - box[0]) * pw * m * k, (box[3] - box[1]) * ph * m * k, { a: a2, tint: c, al, ...o }); };
    /* where a part of the bow's picture lies on the screen, as it is held: [middle, size, turn] */
    const spotOf = b => { const dx = ((b[0] + b[2]) / 2 - (BX[0] + BX[2]) / 2) * pw * m, dy = ((b[1] + b[3]) / 2 - (top + BX[3]) / 2) * ph * m; return [Xc + dx * Math.cos(a2) - dy * Math.sin(a2), Yc + dx * Math.sin(a2) + dy * Math.cos(a2), (b[2] - b[0]) * pw * m, (b[3] - b[1]) * ph * m, a2]; };
    /* where the arrow's point is: [x, y, pixels a meter there, x, y of where it points]. The raised crossbow has its bolt under the telescope; closer to the eye the tube hides it */
    const tipNow = () => { const v = [Xc + ((.5 - (BX[0] + BX[2]) / 2) * pw * Math.cos(a2) - (.5 - (top + BX[3]) / 2) * ph * Math.sin(a2)) * m, Yc + ((.5 - (BX[0] + BX[2]) / 2) * pw * Math.sin(a2) + (.5 - (top + BX[3]) / 2) * ph * Math.cos(a2)) * m]; if (lift < .01) return [...bow.tp, bow.px, ...v]; const L = ups, j = Math.min(L.length - 2, Math.floor(lift)), f = lift - j, q = f < .5 ? j : j + 1; if (q > 3) return null; const r = L[j].r * Math.pow(L[j + 1].r / L[j].r, f), d = [1.95, 1.695, 1.476, 1.275][q] * r * pw * m; return [bow.gx - d * Math.sin(a2), bow.gy + d * Math.cos(a2), bow.px * [1, 1.18, 1.29, 1.36][q] * r / L[q].r, bow.gx, bow.gy]; };
    /* a fire arrow burns before it leaves: small and drawn back by the evening air, so that you still see where you aim. The flame stands beyond the bow; the bundle that burns and what licks around it lie on the arrow */
    const inHand = front => { const T = bow.fire > .02 && tipNow(); if (!T) return; const [X, Y0, u, X2, Y2] = T, Y = Y0 + u * .0055,   /* the steel point is behind the bundle */ h = u * .060 * bow.fire * (lift < .01 ? 1 : .72), f = LK.flick(time, 3), foot = Y + u * .008;
      if (front) { const y0 = big * view.s / u, ray = (a, b) => V.norm(RM.ray(a, b)), v = RM.ray(X, Y), st = xb && lift < .01 ? 2.4 : 1, d = ray(X + (X2 - X) * st, Y + (Y2 - Y) * st),   /* the bolt lies steeper under your eye */ H = add(CAM.eye, v, y0 / Math.max(.2, v[1])); G.solid(); DA.draw(own, 0, pose(add(H, d, -DA.len(own) * big), toward(d, 1.3), big), { rag: true, only: true, hot: bow.fire, sd: 3, tint: shaded(.2) }); LK.flame(X, Y - u * .002, bow.x * -h * .5, -h * .62 * f, h * .50, 0, 0, time, 5, 1.9, .55 * bow.fire, .9); G.flush(); return; }
      LK.reek(X, Y - h * .7, u, .20, time, 3, .22 * bow.fire, md() === 'rocket' ? [.20, .17, .19] : [.46, .39, .42]); LK.flame(X, foot, bow.x * -h, -h * 1.45 * f, h * .86, h * .10 * Math.sin(time * 2.3), 0, time, 3, 2.3, bow.fire, .9); LK.embers(X, Y - h * .3, u * .5, time, 3, 4, .9 * bow.fire); G.flush(); };
    /* which of the bow's pictures it is now, and how far it bends toward the next one */
    const step_ = () => { const ST = STEPS(own), MO = LK.motion[own]; let j = ST.length - 2; while (j > 0 && ST[j] > e) j--; const f = clamp((e - ST[j]) / (ST[j + 1] - ST[j]), 0, 1), q = f < .5 && bowF[j].ok || !bowF[j + 1].ok ? j : j + 1; return [q, MO && MO.gap[j], q === j ? f : f - 1]; };
    const held = (g, al) => { const o = { a: a2, tint: c, al }, x = g === 1 ? Xc : bow.gx + (Xc - bow.gx) * g, y = g === 1 ? Yc : bow.gy + (Yc - bow.gy) * g; const MO = LK.motion[own], box = [BX[0], top, BX[2], BX[3]], W2 = w * m * g, H2 = h * m * g; if (n < 1) return LK.lay(bowE, bowF[0], x, y, W2, H2, box, o, own === 'cross' ? null : MO && MO.arrow, clamp((n - .10) / .84, 0, 1)); const [q, gap, f] = step_(); LK.bent(bowF[q], x, y, W2, H2, box, o, gap, f); };
    inHand(0); const bare = see === 'none' && bareOf(own); if (bare) KP.cut([bare.box, ...bare.cut].map(b => spotOf(b)));
    if (lift < .01) held(1, 1); else {   /* your head goes down to the telescope: pictures from ever closer, each one laid over the last at the same size of the glass */
      const L = bow.shot ? ups.shot : ups, j = Math.min(L.length - 2, Math.floor(lift)), j2 = j + 1, f = lift - j, r = L[j].r * Math.pow(L[j2].r / L[j].r, f); bow.ring = r * pw * m; if (head) bow.glass = bow.ring;
      {   /* one picture at a time */ const al = 1, F = L[f < .5 ? j : j2]; if (F.T) picture(F.T, [BX[0] - F.x + .5, .18 - F.y + .5, BX[2] - F.x + .5, 1 - F.y + .5], r / F.r, al); else held(r / F.r, al); }
    }
    if (bare) { KP.cut(null); const [X1, Y1, W1, H1] = spotOf(bare.box), t = bare.P, o = { a: a2, tint: c }; if (!bare.steps) G.layer(t.e, X1, Y1, W1, H1, o); else if (n < 1) LK.lay(t.e, t.f[0], X1, Y1, W1, H1, bare.box, o, null, clamp((n - .10) / .84, 0, 1)); else { const [q, gap, k] = step_(); LK.bent(t.f[q], X1, Y1, W1, H1, bare.box, o, gap, k); } } inHand(1);
    if (P && (head || see === 'pin') && !xb) { if (!info.sight) { const rr = head ? HEADS[see].r * near * 1.12 : (bow.pin || 34) / pw / m; if (rr < .1) picture(sightPic('arm'), [.5 + rr, .49, .606, .51], 1); picture(sightPic(own), HEADS.mast.box, 1); } if (head && !(info.glass && see === 'lens')) picture(sightPic(see), HEADS[see].box, near); }
  }
  const on = () => U && U.on(), md = () => on() ? U.run : 'range', odd = () => md() !== 'range', MODE = {}, mode = () => MODE[md()] || null, unit = n => mode() && mode().unit || (n === 1 ? 'point' : 'points'), count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  /* the walnut bow on Medium with its ring keeps the old lists. Everything else has a list per bow, and a round in which a special arrow flew has its own */
  const listOf = (k, sp) => { const r = rigOf(0); return 'archery-best-' + (odd() ? md() + '-' : '') + k + (KIT.std(r) ? '' : '-' + r.b) + (sp ? '-special' : ''); }, best = (k, sp) => +keep.get(listOf(k, sp)) || 0;
  const rigOf = i => !U || !on() || U.lesson() ? STD : S && S.rigs && S.rigs[U.who[i] && U.who[i].cpu ? 0 : i] || STD, q_ = () => KIT.spec(rigOf(S.turn)), sightNow = () => { const v = rigOf(S.turn).v; return (v === 'lens' || v === 'scope') && tg().wide ? 'ring' : v; };
  /* a friend on their phone tells what they shoot with. It counts from the next match on, unless this one waits for their first arrow */
  let theirs = STD; const seats = () => U && U.guest ? [STD, rigs[0]] : U && U.net ? [rigs[0], theirs] : rigs.slice(), fresh = () => ({ rigs: seats(), pow: [0, 0], streak: [0, 0], arms: ['', ''], get arm() { return this.arms[this.turn]; }, set arm(v) { this.arms[this.turn] = v; }, quiet: -9, wait: 0, used: false, slow: 0, mag: 0, shot: -9, side: [], run_: 0, turn: 0, end: 0, n: [0, 0], score: [0, 0], xs: [0, 0], endPts: [0, 0], phase: 'free', t: 0, aim: [0, 0], aim0: [0, 0], draw: 0, full: false, held: 0, anch: null, stuck: [], fly: null, w0: 0, wph: R() * 6, auto: 2, rt: 0, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: 0, cpu: null, demo: 0, pick: 0, gold: 0, run: 0, top: 0, last: null, mp: null, rung: [0, 0], nerve: 0, hop: 0, hopV: 0, drop: 0, ow: 0, fruits: [], birds: [], shots: [], left: 0, thrown: false, pull: [0, 0], got: 0, rk: [], sp: [], dust: [], lit: 0, burns: [] });
  S = fresh(); S.best = best('normal');
  /** practice: which target */
  function pickTg(i) { if (!U.free || odd() || S.phase === 'fly') return; S.pick = clamp(i, 0, 3); S.stuck = []; bits = []; S.phase = 'ready'; S.t = 1; S.mp = null; newWind(); bar(); U.say(['20 meters', '30 meters', '50 meters', 'The moving target'][S.pick], 900); }
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  const tgi = () => S.phase === 'free' ? S.demo : odd() ? { crow: 4, clay: 5, rocket: 6, long: 7, foam: 8, quick: 9, strings: 10 }[md()] : U.free ? S.pick : S.cl.ends[Math.min(S.end, ENDS - 1)], tg = () => TG[tgi()];
  const railX = t => TG[3].x + HALF * Math.sin(t / RAILP * 6.2832);
  /** a target's face: its middle, its right and its up, now */
  const frame = i => { const g = TG[i]; if (g.z) return { c: [g.x, g.y, g.z], r: [1, 0, 0], u: [0, 0, 1], n: [0, -1, 0] }; return g.rail ? { c: [railX(S.rt), g.y - .006, ZC], r: [1, 0, 0], u: [0, 0, 1], n: [0, -1, 0] } : { c: [g.x, g.y, ZC], r: [1, 0, 0], u: FU, n: FN }; };
  const at = (i, u, v) => { const f = frame(i); return add(add(f.c, f.r, u), f.u, v); };
  const wind = () => S.w0 * (1 + S.cl.gust * (Math.sin(time * .7 + S.wph) * .6 + Math.sin(time * 1.9 + S.wph * 2) * .4));
  const windTxt = () => { const w = wind(); return Math.abs(w) < .3 ? 'calm' : `wind ${w > 0 ? '→' : '←'} ${Math.abs(w).toFixed(1)}`; }, windShort = () => windTxt().replace('wind ', '');
  /** the scores. small may be a list of the same thing said ever shorter: the first one that has room is taken, so nothing is cut off in the middle (the wind is the last to go) */
  const bars = rows => { U.root.classList.toggle('duo', rows.length > 1); U.bar(rows.map(r => Array.isArray(r.small) ? { ...r, small: r.small[0] } : r)); const P = U.root.querySelectorAll('.pl'); rows.forEach((r, i) => { const e = P[i] && P[i].children[2]; if (e && Array.isArray(r.small)) for (let k = 1; k < r.small.length && e.scrollWidth > e.clientWidth + 1; k++) e.textContent = r.small[k]; }); };
  function bar() {
    pwBar(); pickEl.hidden = !(U.on() && U.free && !odd()) || U.open(); if (!pickEl.hidden) [...pickEl.children].forEach((b, i) => b.classList.toggle('on', i === S.pick)); if (!U.on()) return; if (odd()) return oddBar(); const D = tg().y;
    const w1 = windTxt(), w0 = windShort(), dm = tg().rail ? 'moving' : D + ' m', gold = `${S.gold} of ${S.n[0]} in the gold`, end = `End ${S.end + 1}/${ENDS} · ${D} m · `, ch = i => i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '';
    if (U.free) bars([{ name: U.who[0].name, big: S.score[0], small: [`${gold}${S.top > 1 ? `, best run ${S.top}` : ''} · ${dm} · ${w1}`, `${gold} · ${dm} · ${w1}`, `${gold} · ${dm} · ${w0}`, `${dm} · ${w0}`] }]); else
    bars(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? `${S.xs[i]} X` : i === S.turn || U.who.length < 2 ? [end + w1 + ch(i), end + w0 + ch(i), end + w0, `${S.end + 1}/${ENDS} · ${D} m · ${w0}`, `${D} m · ${w0}`] : S.n[i] >= ENDS * ARR ? 'Done' : 'Next', on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(U.lesson() || S.phase !== 'aim' || S.n[S.turn] > 1 || (q_().cross ? drag || breath : S.draw > .05) ? '' : me().far ? `${me().name} is shooting.` : me().cpu ? '' : U.motion.on && U.motion.can ? 'Tilt the phone to aim, keep a finger down to draw, and let go to loose.' : U.touch && !q_().cross ? 'Pull down to draw, slide to aim, let go to shoot. The sight settles on every beat.' : q_().cross ? (U.touch ? 'Hold a finger down and slide to aim, let go to shoot. It loads itself.' : 'Point to aim, hold the button (or Space) to hold your breath, let go to shoot. It loads itself.') : U.hm ? 'Point to aim. Hold the button (or Space) until the bar under your score is full, then let go.' : 'Hold the mouse button and pull down to draw, move to aim, and let go to shoot.');
  }
  let barT = 0, asked = '', pal = '';
  const nr = (v, k = 4) => +(+v || 0).toFixed(k), list = v => Array.isArray(v) ? v : [], pair = (v, lo, hi) => [0, 1].map(i => clamp(list(v)[i] | 0, lo, hi));
  /* stuck: the arrows in the targets; crow: those in the scarecrow, by where on him they are */
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, end: S.end, n: S.n.slice(), score: S.score.slice(), xs: S.xs.slice(), rung: S.rung.slice(), w0: S.w0, wph: S.wph, stuck: S.stuck.filter(a => a.i < 4 && a.u != null).map(a => [a.i, nr(a.u), nr(a.v), a.k, a.who, a.off ? 1 : 0, nr(a.x, 3), nr(a.y, 3)]), crow: S.stuck.filter(a => a.i === 4).map(a => [nr(a.lx), nr(a.lz), a.k, a.who, a.hat ? 1 : 0]), phase: S.phase === 'over' ? 'over' : 'ready', rig: S.rigs.map(tell) });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.end = clamp(m.end | 0, 0, ENDS - 1); S.n = pair(m.n, 0, ENDS * ARR); S.score = pair(m.score, 0, 400); if (U.guest) S.rigs = [readRig(m.rig && m.rig[0]), m.rig && m.rig[1] ? readRig(m.rig[1]) : S.n[1] ? S.rigs[1] : rigs[0]]; S.xs = pair(m.xs, 0, 9); S.rung = pair(m.rung, 0, 5); S.w0 = clamp(+m.w0 || 0, -8, 8); S.wph = +m.wph || 0;
    S.stuck = list(m.stuck).filter(Array.isArray).slice(0, 12).map(a => ({ i: clamp(a[0] | 0, 0, 3), u: clamp(+a[1] || 0, -3, 3), v: clamp(+a[2] || 0, -3, 3), k: clamp(a[3] | 0, 0, 2), who: a[4] ? 1 : 0, off: !!a[5], x: +a[6] || 0, y: +a[7] || 0, t: 9, d: [0, 1, 0] })).concat(list(m.crow).filter(Array.isArray).slice(-9).map(a => ({ i: 4, lx: clamp(+a[0] || 0, -2, 2), lz: clamp(+a[1] || 0, 0, 4), k: clamp(a[2] | 0, 0, 2), who: a[3] ? 1 : 0, hat: !!a[4], t: 9, d: V.norm([(+a[0] || 0) - .04, 9.1, (+a[1] || 0) - 1.42]) })));
    sayAt(); S.cl = CHL[U.ch()]; S.ck = U.challenge; S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; S.fly = null; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your arrow' : me().name, 900);
  }
  /* What comes from a friend's device is never trusted. When something can't be read, the host says once more how things stand and the guest asks for it, so that nobody waits for good.
     The guest also asks when it hears nothing for a while: after its own arrow, or while the other one takes long */
  let askT = 0, need = false, got = ''; const lost = () => { if (!U.net || !o.send) return; if (U.guest) need = true; else if (/aim|ready|over/.test(S.phase)) o.send({ k: 'state', st: state() }); };
  const ask = dt => { if (!U.guest || !o.send || (askT -= dt) > 0) return; const mute = S.phase === 'show' && S.t > 4; if (need || mute || S.t > 15 && me().far && /aim|ready/.test(S.phase)) { askT = need || mute ? 3 : 15; need = false; o.send({ k: 'ask' }); } };
  const newWind = () => { if (odd() && !(mode() && mode().wind)) { S.w0 = 0; return; } if (U.lesson() && S.lw != null) { S.w0 = S.lw; return; } const w = S.cl.wind; S.w0 = (R() < .5 ? -1 : 1) * mix(w[0], w[1], R()); S.wph = R() * 6.2832; };
  const sayAt = () => U.root.style.setProperty('--sy', /clay|rocket|quick|strings/.test(md()) ? '72%' : 'calc(var(--it,0px) + var(--say,104px) + var(--pw,0px) + 6px)');
  function start() { if (U.net && U.friend !== pal) { pal = U.friend; theirs = STD; } S = fresh(); S.best = best(S.ck); for (const r of S.rigs) if (r.b !== 'walnut' || r.v !== 'ring') { bowsFile(); pics(r.b); } glassWork(); for (const r of S.rigs) if (r.v === 'none') bareOf(r.b); sayAt(); S.phase = 'ready'; newWind(); bits = []; drag = null; if (mode()) mode().enter(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (md() === 'rocket') plant(); if (/crow|rocket/.test(md())) LK.here(md()); U.say(U.who.length > 1 && !U.net ? U.who[0].name : odd() ? U.modeName() : U.free ? 'Shoot as long as you like' : `${tg().y} meters`, 1100); }
  function stop() { S = fresh(); drag = null; pwBar(); }
  // ---- the sight: where you aim, plus your sway; it settles on the kick and shakes when you hold too long
  const swayK = () => { const Q = q_(), since = clamp((clock - lastK) / Math.max(.3, T), 0, 1), hold = S.full && S.held > Q.hold ? 1 + Math.min(2.2, (S.held - Q.hold) * .7) : 1; return S.cl.sway * (Q.calm[0] + Q.calm[1] * since) * (S.full ? 1 : 1.5) * hold * (U.motion.on && mine() ? 1.15 : 1) * Q.sway; };
  const sway = () => { const t = time, k = swayK(), D = tg().y; let x = Math.sin(t * .83) + .6 * Math.sin(t * 2.1 + 1) + .3 * Math.sin(t * 4.7 + 2), y = Math.sin(t * .67 + 2) + .6 * Math.sin(t * 1.8) + .3 * Math.sin(t * 5.3 + 1); if (S.full && S.held > q_().hold) { x += .5 * Math.sin(t * 23); y += .5 * Math.sin(t * 19 + 1); } return [x * k * D, y * k * D * .8]; };
  const sight = () => { const s = sway(); return [S.aim[0] + s[0], S.aim[1] + s[1]]; };
  /** a shot: from the sight where it was as you let go, the draw, the wind; where it lands on the face (u, v), or off it */
  function shoot(sg, draw, beat, err) {
    const Q = q_(), i = tgi(), g = TG[i], D = g.y, v = Q.v * Math.sqrt(clamp(draw, .3, 1)), t = D / v, tf = D / Q.v, w = wind(), sp = D * .0005 * S.cl.spread * (beat ? .5 : 1) * (err || 1) * Q.acc;
    let u = sg[0] + w * .085 * t * Q.drift + gauss() * sp, vv = sg[1] - 4.9 * (t * t - tf * tf) + gauss() * sp;
    if (g.rail) { const now = S.rt; u += railX(now) - railX(now + t * 1.2); }   /* the board moved on while the arrow flew */
    if (S.mag) { const l = Math.hypot(u, vv), k = l ? Math.min(l, .15) / l : 0; u -= u * k; vv -= vv * k; }
    const r = Math.hypot(u, vv), off = g.rail ? Math.abs(u) > .52 || Math.abs(vv) > .52 : r > RB, k = off ? 0 : ringOf(r), x = !off && r < RF / 20;
    return { i, u, v: vv, t, pts: k, x, off, beat: !!beat };
  }
  function loose(beatOk = true) {
    if (q_().cross && S.phase === 'aim' && loaded() < 1) { S.full = false; S.held = 0; if (!me().cpu) U.say('Still loading', 500); return true; } if (odd() && !(mode() && mode().boss)) return oddLoose();
    if (S.phase !== 'aim' || S.draw < .3) { S.draw = 0; S.full = false; return false; }
    const beat = beatOk && clock - lastK < .1, pw = armed(), sg = sight(), r = special(pw, sg, s => shoot(s, S.draw, beat)); r.who = S.turn; if (U.net && o.send) o.send({ k: 'hit', r }); fire(r); return true;
  }
  // ---- the crossbow loads itself, counted from its last shot
  const loaded = () => clamp((clock - S.shot) / q_().d, 0, 1);
  /* ---- special arrows: three hits in a row that left on the beat earn one. It waits until you want it. Between two people only when both said yes; the computer gets them when you switched them on, but not on Easy */
  const powOn = (w = S.turn) => on() && !U.lesson() && (U.who.length < 2 || U.who[1].cpu ? !((U.who[w] || {}).cpu && (U.level === 'easy' || !S.rigs[0].p)) : S.rigs.every(r => r.p)), hand = () => !me().cpu && !me().far;
  /* whose special arrows the buttons show: of two people here whoever's turn it is, otherwise always yours, so you can also pick one while the other one shoots */
  const whose = () => U.guest ? 1 : two() ? S.turn : 0;
  const armed = () => { const k = S.arm; S.arm = ''; if (!k || !S.pow[S.turn]) return ''; S.pow[S.turn] = 0; if (hand()) S.used = true; if (k === 'slow') S.slow = 1; pwBar(); return k; };
  /** one arrow with what was special about it. one(sg): an ordinary one from there */
  function special(pw, sg, one) {
    S.mag = pw === 'magnet' ? 1 : 0; const r = one(sg); if (pw === 'split') { const f = tg().y * (tg().wide && md() !== 'quick' ? md() === 'clay' ? .022 : .013 : .0075); r.ex = [-1, 1].map(s => Object.assign(one([sg[0] + s * f, sg[1] + f * .15]), { side: 1 })); } S.mag = 0;
    if (pw === 'fire') { r.fire = 1; LK.tex('fire', 'archery-fire.webp'); } if (pw === 'slow') r.slow = 1; if (pw) { snd.tone(.07, 392, .16, { to: 784, type: 'triangle' }); } return r;
  }
  const beatOf = r => { const b = { at: clock, ok: clock - lastK < .13 }; Object.defineProperty(r, 'bt', { value: b, enumerable: false, configurable: true }); flying.push(b); if (flying.length > 6) flying.shift(); return r; }, flying = [];
  /** has player w another arrow to come? */
  const more = w => { const m = md(); if (U.free) return true; if (mode()) return mode().more(w); return m === 'crow' ? S.n[w] < 9 : m === 'clay' ? S.pull[w] < 4 || S.left > 0 : S.n[w] < (m === 'rocket' ? U.who.length > 1 ? 8 : 12 : ENDS * ARR); };
  function tally(r, good) {
    const w = S.turn, N = mode(); if (!powOn() || me().far || r.side || S.pow[w]) return; if (!good || !r.bt || !r.bt.ok) S.streak[w] = 0; else if (++S.streak[w] >= 3) { S.streak[w] = 0; if (more(w)) {
      S.pow[w] = 1; snd.tone(.08, 659, .12, { at: .3, type: 'triangle' }); snd.tone(.08, 988, .24, { at: .42, type: 'triangle' }); if (hand()) { const s = S, d = Math.max(1.2, S.wait - .1);   /* after what the arrow itself had to say */ if (two() && !(N && N.many) && !(md() === 'clay' && S.left > 0)) S.wait = d + 1.6; setTimeout(() => { if (on() && s === S && S.pow[w] && !S.arms[w] && S.phase !== 'over') { U.say(U.touch ? 'Special arrow. Pick one' : `Special arrow. ${padNow ? 'LB, X, Y or RB' : 'Z, X, C or V'}`, 1600); S.quiet = clock + 1.5; } }, d * 1000); } } }   /* two people at one screen: the next one's turn waits until the words were read */
    pwBar();
  }
  /** words that give way while something more important is being said */
  const word = (t, ms, big) => { if (clock >= S.quiet) U.say(t, ms, big); };
  /* a Splitter's three arrows are one shot: it goes on with your row on the beat when any of them hits */
  const counted = (r, good) => { const f = r.fan; if (!f) return tally(r, good); if (good) f.good = true; if (!--f.left) tally(f.r, !!f.good); };
  /* a controller: once one of its buttons was used the special arrows are named after its buttons, until a key is pressed again */
  let pads = false, padNow = false; const onPad = () => { try { pads = [...navigator.getGamepads()].some(p => p); } catch (e) { pads = false; } }, padTick = () => { if (!pads || padNow) return; try { if ([...navigator.getGamepads()].some(p => p && p.buttons.some(b => b.pressed))) { padNow = true; pwBar(); } } catch (e) { pads = false; } }; onPad(); for (const k of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(k, onPad, U.bye ? { signal: U.bye } : undefined);
  const pwEl = document.createElement('div'); pwEl.className = 'pw'; pwEl.hidden = true; U.root.insertBefore(pwEl, U.$('.mn')); pwEl.addEventListener('pointerdown', e => e.stopPropagation()); pwEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); b.blur(); arm(b.dataset.p); } }); let pwWas = '';
  function arm(k) { const w = whose(); if (!S.pow[w] || !powOn(w) || S.phase === 'over') return false; S.arms[w] = S.arms[w] === k ? '' : k; S.quiet = -9; if (S.arms[w]) { U.say(KIT.POWERS[k].t, 1400); S.quiet = clock + 1; } pwBar(); return true; }
  function pwBar() { const w = S ? whose() : 0, show = S && powOn(w) && !U.open() && S.phase !== 'over' && (S.pow[w] || S.streak[w]), h = !show ? '' : S.pow[w] ? '<div class="bs">' + Object.entries(KIT.POWERS).map(([k, p]) => `<button type="button" data-p="${k}" title="${p.t}"${S.arms[w] === k ? ' class="on"' : ''}>${KIT.icon(k, 22)}${p.n}${U.touch ? '' : `<kbd>${padNow ? p.pad : p.key.toUpperCase()}</kbd>`}</button>`).join('') + '</div>' : `<div class="pd">${[0, 1, 2].map(i => `<i${i < S.streak[w] ? ' class="on"' : ''}></i>`).join('')}On the beat</div>`; if (h === pwWas) return; pwWas = h; pwEl.hidden = !h; pwEl.innerHTML = h; U.root.classList.toggle('pw1', !!h && !S.pow[w]); U.root.classList.toggle('pw2', !!h && !!S.pow[w]); }
  const twang = () => { snd.wake(); snd.tone(.11, 120, .22, { to: 92, type: 'triangle', atk: .003 }); snd.noise(.07, 1400, .3, { to: 300, q: .7, atk: .01 }); snd.noise(.05, 3000, .03, { type: 'highpass' }); };
  function fire(r, far) {
    const L = [.04, .9, 1.42]; S.phase = 'fly'; S.t = 0; S.draw = 0; S.full = false; S.held = 0; drag = null; S.cpu = null; S.shot = clock; if (r.slow) S.slow = 1; U.hint('');
    const N = mode(), of = r => { const F = { r, L, T: r.t * 1.2, i: r.i, k: Math.min(2, r.who | 0), b: rigOf(S.turn).b, roll: R() * 6.3, end: null }; if (TG[r.i].z) F.E = N ? () => N.end(r) : () => oddEnd(r); return F; }; S.fly = of(r); S.side = (r.ex || []).map(x => of(Object.assign(x, { who: r.who }))); if (U.on()) S.n[S.turn]++;
    if (on() && !far) beatOf(r); twang();
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(12);
  }
  function landed() {
    const F = S.fly, r = F.r, g = TG[r.i], sides = S.side; S.side = []; if (g.z) return oddLanded(F, r, sides); let sum = 0;
    for (const f of [...sides, F]) { stick(f, f.r); sum += f.r.pts * (r.fire ? 2 : 1); }
    S.fly = null; S.phase = 'show'; S.t = 0; if (!U.on()) return; const good = [...sides, F].some(f => f.r.pts > 0); if (mode() && mode().hit) { mode().hit(sides.map(f => f.r).reduce((a, b) => b.pts > a.pts || a.off && !b.off ? b : a, r)); return tally(r, good); } tally(r, good);
    S.score[S.turn] += sum; S.endPts[S.turn] += sum; for (const f of [...sides, F]) if (f.r.x) S.xs[S.turn]++; S.last = r; if (U.free) { if (r.pts >= 9) { S.gold++; S.top = Math.max(S.top, ++S.run); } else S.run = 0; } bar();
    U.say(sides.length ? `Three arrows, ${sum}` : r.off ? 'Miss' : r.pts === 0 ? 'In the straw' : r.fire ? `${r.pts}, doubled` : r.x ? 'X!' : String(r.pts), 1100, true); if (r.beat && !r.off && !S.pow[S.turn] && !(U.who.length > 1 && S.n[S.turn] % ARR === 0)) setTimeout(() => { if (U.on()) word('Steady on the beat', 1100); }, 1100);
  }
  /** an arrow arrives in a boss, or flies past it into the grass */
  function stick(F, r) {
    const g = TG[r.i]; let hit;
    if (r.off) { const P = at(r.i, r.u, r.v), d = V.norm(V.sub(P, F.L)); hit = { i: r.i, u: r.u, v: r.v, k: F.k, b: F.b, who: r.who | 0, off: true, x: P[0] + d[0] * 3, y: g.y + 2.5 + R() * 4, t: 0, d }; snd.noise(.05, 600, .12, { type: 'lowpass', to: 200 }); }
    else { const P = at(r.i, r.u, r.v), d = V.norm(add(V.sub(P, F.L), [0, 0, -.03 * g.y - 4.9 * r.t * r.t])); hit = { i: r.i, u: r.u, v: r.v, k: F.k, b: F.b, who: r.who | 0, roll: rollOf(F), off: false, x: 0, y: 0, t: 0, d, burn: r.fire ? 6 : 0, fire: r.fire ? 1 : 0 }; if (r.fire) scorch(r.i, r.u, r.v);
      snd.noise(.32, 240, .14, { type: 'lowpass', to: 70 }); snd.tone(.16, 95, .12, { to: 55 }); snd.noise(.06, 2600, .05, { type: 'highpass' });
      for (let j = 0; j < 9; j++) { const a = R() * 6.2832, s = .4 + R() * 1.2; bits.push({ p: add(P, frame(r.i).n, .01), v: [Math.cos(a) * s, -.4 - R() * .8, Math.sin(a) * s + .6], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 30, (R() - .5) * 30, (R() - .5) * 30], t: 0, i: r.i, rel: [r.u, r.v] }); }
      if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(r.pts >= 9 ? [18, 30, 18] : 16); }
    S.stuck.push(hit);
  }
  const scorch = (i, u, v) => { S.burns = S.burns.slice(-7); S.burns.push({ i, u, v, t: 0, sd: LK.hash(u, v) * 9 }); };
  function next() {
    if (U.net && U.guest) return; if (odd()) return oddNext(); const n = U.who.length, per = S.n.slice(0, n);
    if (U.free) { if (S.n[0] % ARR === 0) { S.stuck = []; bits = []; newWind(); } S.phase = 'ready'; S.t = 0; bar(); return; }
    if (per.every(v => v >= ENDS * ARR)) return over();
    const endDone = per.every(v => v >= (S.end + 1) * ARR);
    if (endDone) { S.phase = 'tally'; S.t = 0; U.say(n > 1 ? `End ${S.end + 1}: ${S.endPts[0]} – ${S.endPts[1]}` : `End ${S.end + 1}: ${S.endPts[0]}`, 1700, true); return; }
    let t = S.turn; if (S.n[t] >= (S.end + 1) * ARR) { do t = (t + 1) % n; while (S.n[t] >= (S.end + 1) * ARR); } S.turn = t; S.phase = 'ready'; S.t = 0; bar(); if (n > 1 && S.n[t] % ARR === 0) word(me().you && U.net ? 'Your end' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function nextEnd() { S.end++; S.endPts = [0, 0]; S.stuck = []; bits = []; S.turn = 0; newWind(); S.phase = 'ready'; S.t = 0; bar(); U.say(`${tg().y} meters${tg().rail ? ', moving' : ''}`, 1100); if (U.net && o.send) o.send({ k: 'state', st: state() }); }
  function over() {
    S.phase = 'over'; if (S.used) S.best = best(S.ck, true); if (U.who.length < 2 && !U.free && S.score[0] > S.best) { S.best = S.score[0]; keep.set(listOf(S.ck, S.used), S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); else if (odd()) U.say(`${S.score[0]} ${unit(S.score[0])}`, 1700, true); if (md() === 'rocket') finale(); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest && !pages.up && !(U.open() && U.why === 'again')) U.menu('again'); }, md() === 'rocket' ? 3600 : U.who.length > 1 || odd() ? 1700 : 600);
  }
  function aimStart() { if (odd() && !(mode() && mode().boss)) return oddAim(); S.aim = [(R() - .5) * RF * .5, -RF * (.35 + R() * .3)]; S.aim0 = S.aim.slice(); S.draw = 0; S.full = false; S.held = 0; S.phase = 'aim'; S.t = S.wait = 0; S.cpu = null; bar(); }
  function cpuTick(dt) {
    if (S.pow[S.turn] && !S.arm && powOn()) { S.arm = ['split', 'magnet', 'fire'][R() * 3 | 0]; } if (odd() && !(mode() && mode().boss)) return oddCpu(dt); const L = LV[U.level] || LV.normal, D = tg().y, Q = q_(), dk = Q.cross ? 1 : Q.k;
    if (!S.cpu) { const want = [gauss() * L.e * RF * D / 30, gauss() * L.e * RF * D / 30], v = Q.v, t = D / v, w = wind(); want[0] -= w * .085 * t * Q.drift * L.comp; if (tg().rail) want[0] += (railX(S.rt + 1.6 + t * 1.2) - TG[3].x) * L.comp; S.cpu = { t: 0, want, hold: mix(L.hold[0], L.hold[1], R()), tr: tg().rail ? 1.6 : 0 }; }
    const c = S.cpu; c.t += dt; pullBack(dt);
    S.aim = [mix(S.aim[0], c.want[0], 1 - Math.exp(-dt * 3)), mix(S.aim[1], c.want[1], 1 - Math.exp(-dt * 3))];
    if (S.full && c.t > .9 * dk + c.hold && (!c.tr || c.t > .9 * dk + c.tr)) { const sg = sight(), calm = clock - lastK < .12 || R() < dt * 2; if (calm || c.t > 5 * Math.max(1, dk)) { const b = clock - lastK < .1, r = special(armed(), tg().rail ? [S.aim[0], S.aim[1]] : sg, s => shoot(s, 1, b, 1)); r.who = S.turn; if (U.net && o.send) o.send({ k: 'hit', r }); fire(r); } }
  }
  /** the computer draws: the same seconds as you, or as long as the crossbow takes */
  function pullBack(dt) { const Q = q_(); S.draw = Q.cross ? loaded() : Math.min(1, S.draw + dt / .9 / Q.k); if (S.draw >= 1 && !S.full) { S.full = true; snd.noise(.04, 3200, .02, { type: 'highpass' }); } }
  function demo(dt) {   /* nobody is playing: an archer now and then, at the bosses */
    S.auto -= dt; if (S.auto > 0 || S.fly) return; S.auto = 2.5 + R() * 2.5; if (S.stuck.length >= 9) { S.stuck = []; bits = []; S.demo = (S.demo + 1) % 3; S.w0 = (R() - .5) * 2; }
    const save = S.aim; S.aim = [gauss() * RF * .3, gauss() * RF * .3]; const r = shoot(S.aim, 1, false, 1); r.who = S.stuck.length % 2 ? 1 : 0; S.aim = save; fire(r);
  }
  function onKick() { const d = clock - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = clock; for (const b of flying) if (clock - b.at < .10) b.ok = true; }
  let still = 0, tock = 0;   /* seconds without a kick: a song that is paused, or has none. The wide modes then go on in a beat of their own */
  function tick(dt, m) {
    let soft = false; if (m.onKick) still = tock = 0; else if ((still += dt) > 1.6 && (tock += dt) > .6) { tock = 0; soft = true; } padTick();
    const real = dt, N = mode(), slow = S.slow && (S.fly || S.shots.some(f => f.r.slow) || S.t < .1) || S.arm === 'slow' && S.pow[S.turn] && S.phase === 'aim' && (q_().cross ? !!(drag || breath) : S.draw > .05) && hand(); if (!slow) S.slow = 0; air = mix(air, slow ? 1 / 3 : 1, 1 - Math.exp(-dt * 12)); if (air > .995) air = 1; clock += dt; if (air < 1) dt *= air;
    time += dt; flash = Math.max(0, flash - dt * 1.5); if (m.onKick) onKick(); S.rt += dt;
    for (const b of bits) { b.t += dt; b.v[2] -= 6 * dt; if (b.drag) { const f = Math.exp(-b.drag * dt); for (let k = 0; k < 3; k++) b.v[k] *= f; } for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; const l = Math.hypot(...b.w) * dt; if (l > 0) b.q = qMul(qAxis(b.w[0] / Math.hypot(...b.w), b.w[1] / Math.hypot(...b.w), b.w[2] / Math.hypot(...b.w), l), b.q); }
    bits = bits.filter(b => b.t < .9); for (const a of S.stuck) { a.t += dt; if (a.burn > 0) a.burn -= dt; } for (const b of S.burns) b.t += dt;
    if ((barT -= dt) <= 0 && U.on() && S.cl.gust) { barT = .5; bar(); }
    if (S.fly) { S.fly.t = (S.fly.t || 0) + dt; for (const f of S.side) f.t = Math.min(f.T, (f.t || 0) + dt); if (S.fly.t >= S.fly.T) landed(); }
    if (U.open() && U.on()) { S.shot += real; return; } if (N && N.many) {   /* the crossbow doesn't load while the game rests */ for (const f of S.shots) { f.t += dt; if (f.t >= f.T) { f.done = 1; N.land(f, f.r); counted(f.r, !f.r.off && f.r.pts > 0); } } if (S.shots.some(f => f.done)) S.shots = S.shots.filter(f => !f.done); }
    S.t += real; ask(real); if (N) N.tick(real, soft ? { ...m, onKick: true } : m, dt); else if (odd()) oddTick(dt, m); if (on() && S.phase === 'ready' && (N && N.plate && !N.plate().near.ok || !N && /crow|rocket/.test(md()) && !LK.here(md())) && (S.wt = (S.wt || 0) + real) < 6) S.t = 0;   /* the first time its picture is still on the way */
    if (S.phase === 'free') { demo(dt); return; }
    dt = real; if (S.phase === 'ready' && S.t > (N && N.wait || (S.n[S.turn] % ARR === 0 ? 1.3 : .5))) aimStart();
    else if (S.phase === 'aim') {
      if (me().cpu) cpuTick(dt);
      else if (mine()) {
        if (kd && !drag) { if (kd.l || kd.r || kd.u || kd.d) S.mp = null; if (kd.l) S.aim[0] -= dt * .25 * RF * 2; if (kd.r) S.aim[0] += dt * .25 * RF * 2; if (kd.u) S.aim[1] += dt * .25 * RF * 2; if (kd.d) S.aim[1] -= dt * .25 * RF * 2; }
        if (S.mp) aimAt(S.mp[0], S.mp[1]); const Q = q_(); if (Q.cross) { S.draw = loaded(); if (S.draw < 1 || !(drag || breath)) { S.full = false; S.held = 0; } } else if (drag && (drag.above || U.motion.on && U.motion.can)) S.draw = Math.min(1, S.draw + dt / .7 / Q.k);
        if (U.motion.on && U.motion.can && drag) { const tl = U.motion.tilt; S.aim = [mix(S.aim[0], drag.base[0] + tl[0] / 18 * RF * 1.6, 1 - Math.exp(-dt * 8)), mix(S.aim[1], drag.base[1] - tl[1] / 18 * RF * 1.6, 1 - Math.exp(-dt * 8))]; }
        if (S.draw >= 1 && !S.full && (!Q.cross || drag || breath)) { S.full = true; snd.noise(.05, 3400, .02, { type: 'highpass' }); snd.tone(.03, 1800, .03, { type: 'square' }); if (drag) drag.anch = drag.at.slice(); }
        if (S.full) S.held += dt; const g = tg(), lim = g.rail ? 1.1 : .9, lx = g.wide ? G.W / 2 / view.s * g.y : Math.min(g.lx || lim * 1.6, mode() ? G.W / 2 / view.s * g.y : 9), z0 = g.wide ? .1 - g.z : -(g.lz || lim), z1 = g.wide ? g.top || 5 : g.lz || lim; S.aim = [clamp(S.aim[0], -lx, lx), clamp(S.aim[1], z0, z1)];
      }
    }
    else if (S.phase === 'show' && S.t > Math.max(S.wait, N && N.noted ? 1.7 : 1.3)) { if (U.on()) next(); }
    else if (S.phase === 'tally' && S.t > 2.0) { if (U.net && U.guest) return; nextEnd(); }
  }
  // ---- the picture: the whole range, or the sight's close view of this end's target
  function look(dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 66 : 4), bot = I.b + 6, w = W - I.l - I.r, h = H - top - bot, s0 = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty));
    const close = on && S.phase !== 'over' && (S.phase !== 'tally' || S.t < 1.2), i = tgi(), g = TG[i];
    let p, s; if (close) { p = RM.pic(g.rail ? g.x : g.x, g.y, ZC + (g.rail ? .1 : .3)); s = Math.max(s0, (g.rail ? .12 : .19) * Math.min(w, h) / (RF / g.y)); } else { p = on ? RM.pic(0, 32, 1.4) : RM.pic(0, 30, 1.55 + .2 * Math.sin(time * .1)); s = s0 * (on ? 1 : 1.04); }
    const N = mode(); if (close && N) { [p, s] = N.look(w, h, s0); s = Math.max(s, s0); } else if (close && g.z) { if (i === 4) { p = RM.pic(g.x, g.y, U.up ? 1.6 : H < 430 ? 1.98 : 1.7); s = Math.max(s0, Math.min(h * .95 / (2.15 / g.y), w * .96 / (2 / g.y))); } else { p = RM.pic(0, 30, 1.6); s = s0; } }
    if (!view.ok) { view.s = s; view.a = p[0]; view.b = p[1]; view.ok = true; }
    const k = 1 - Math.exp(-(dt || .016) * (close ? 2.6 : 1.8)); view.s = Math.exp(mix(Math.log(view.s), Math.log(s), k)); view.a = mix(view.a, p[0], k); view.b = mix(view.b, p[1], k);
    const S2 = view.s; let cx = I.l + w / 2 - view.a * S2, cy = top + h / 2 + view.b * S2 - (close && !U.up && H < 430 && !g.wide ? h * .17 : 0); cx = clamp(cx, W - S2 * CAM.tx, S2 * CAM.tx); cy = clamp(cy, H - S2 * CAM.ty, S2 * CAM.ty); RM.look(S2, cx, cy, 0); cf = S2 / s0; big = mix(big, clamp(.78 * (close ? g.y : 30) / s / G.dpr / .001, 1.2, 2.2), k);
  }
  const M4 = (a, b, c, p) => new Float32Array([a[0], a[1], a[2], 0, b[0], b[1], b[2], 0, c[0], c[1], c[2], 0, p[0], p[1], p[2], 1]);
  const colors = () => U.looks() || [[.39, .05, .02], [.74, .48, .08], [1, .434, .117]];
  const FLN = 26, FLQ = 6, flagP = new Float32Array((FLN + 1) * (FLQ + 1) * 3);
  function flag(i, k = 0) {   /* the flag over a boss: one cloth that hangs by the pole when it is calm and streams out with the wind. Its sleeve goes around the pole; k: how bright the lanterns are */
    const g = TG[i]; if (g.rail) return; const top = add(add([g.x, g.y, ZC], FU, RB + .02), [0, .05, i === 7 ? .53 : .6]), w = wind(), sg = w < 0 ? -1 : 1, str = clamp(Math.abs(w) / 4, 0, 1), len = .42 / FLN, ht = .24, sp = 4 + 3 * str, dark = md() === 'rocket' ? .42 : 1, L = colors();
    if (i === 7) LK.pole(add(add([g.x, g.y, ZC], FU, RB - .03), [0, .05, 0]), add(top, [0, 0, .022]), .0145, dark);
    let p = [top[0] - .0165 * sg, top[1] - .004, top[2] - ht / 2 - .004], yaw = (1 - str) * 1.0;
    for (let k = 0; k <= FLN; k++) {
      const f = k / FLN, on_ = clamp((f - .06) / .10, 0, 1), wave = Math.sin(time * sp - f * 7.5 + i * 2), y2 = on_ * (yaw + wave * (.28 + .75 * str) * Math.min(1, f * 2.2)), dz = on_ * ((1 - str) * (.35 + .75 * f) + .04), a = V.norm([sg * Math.cos(y2), Math.sin(y2), -dz]), n = V.norm(V.cross(a, [0, 0, sg])), h = ht / 2 * (1 - f * .05), lean = (1 - str) * .05 * f;
      for (let q = 0; q <= FLQ; q++) { const v = q / FLQ, d = h - 2 * h * v, rip = on_ * f * (.010 * Math.sin(time * sp * 1.3 - f * 11 + v * 4 + i) + .007 * Math.sin(time * sp * .7 - f * 5 - v * 7)) * (.5 + str), o = (k * (FLQ + 1) + q) * 3; flagP[o] = p[0] - sg * lean * v + n[0] * rip; flagP[o + 1] = p[1] + n[1] * rip; flagP[o + 2] = p[2] + d + n[2] * rip - (1 - str) * .03 * f * v; }
      p = add(p, a, len);
    }
    const kn = L[2], ln = .2126 * kn[0] + .7152 * kn[1] + .0722 * kn[2], lampC = kn.map(v => mix(v / Math.max(ln, .05), 1, .38) * (.42 + .07 * k) * dark); LK.flag(flagP, FLN, FLQ, { col: L[1].map(v => Math.min(1, v * 1.15 + .012)), lamp: lampC, sky: [.33 * dark, .33 * dark, .42 * dark], back: [.36 * dark, .30 * dark, .30 * dark], sd: i * 3.7 + 1, haze: clamp((g.y - 14) / 150, 0, .4) });
  }
  /* an arrow in a target (or in the grass behind it), quivering for a moment after it lands. bowOf: whose it is; two: the second player's, if both shoot the same bow; seen: how much of it looks out of the straw */
  const bowOf = a => a.b || rigOf(a.who | 0).b, two2 = a => (a.who | 0) === 1 && (S.phase === 'free' || U.who.length > 1 && rigOf(0).b === rigOf(1).b), dice = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return x - Math.floor(x); }, seen = (b, u, v, fire) => { const h = dice(u, v), L = DA.len(b); return fire ? L - .055 : DA.bolt(b) ? L * (.52 + .10 * h) : L - .17 - .12 * h; };
  /** one arrow that stands in something: P where it went in, d which way it flew */
  function dart(a, P, d) { const b = bowOf(a), w = .05 * Math.sin(a.t * 46) * Math.exp(-a.t * 7), e = V.norm(add(d, [w * .3, 0, w])), h = dice(a.u || P[0], a.v || P[2]), s = seen(b, a.u || P[0], a.v || P[2], a.fire); DA.draw(b, two2(a), pose(add(P, e, -s * big), toward(e, a.roll == null ? h * 6.3 : a.roll), big), { cut: s, sd: h * 9, back: [.50, .40, .29], rag: a.fire, hot: a.fire ? clamp(a.burn / 3 + .15, 0, 1) * LK.flick(time, h * 9) : 0 }); }   /* back: what the bright straw behind it gives back */
  function arrow(a) {
    if (a.off) { const b = bowOf(a), d2 = V.norm(add(a.d, [.10 * (dice(a.x, a.y) - .5), 0, -.42])), s = DA.len(b) - .13; DA.draw(b, two2(a), pose(add([a.x, a.y, 0], d2, -s * big), toward(d2, dice(a.x, a.y) * 6), big), { cut: s, grass: .10, sd: a.x }); return; }
    dart(a, at(a.i, a.u, a.v), a.d);
  }
  /** its shadow on the straw, thrown by the lamps on the left: sharp where it stands, soft where its feathers are */
  function shadeOf(a) {
    const b = bowOf(a), D = KIT.DARTS[b], f = frame(a.i), P = at(a.i, a.u, a.v), s = seen(b, a.u, a.v, a.fire), T = add(P, a.d, -s * big), l = G.lights[0], v = V.sub(T, l), h = -.5 * V.dot(f.n, V.sub(T, P)) / V.dot(f.n, v), E = add(T, v, h), e = V.sub(E, P), eu = V.dot(e, f.r), ev = V.dot(e, f.u); let k = 1; while (k > .15 && (a.i === 3 ? Math.max(Math.abs(a.u + eu * k), Math.abs(a.v + ev * k)) > .52 : Math.hypot(a.u + eu * k, a.v + ev * k) > RB * .98)) k -= .05;
    const p = G.at(...P), q = G.at(...add(P, e, k)), px = view.s / TG[a.i].y * big, fall = Math.min(1, a.t * 9); return { i: a.i, p, q, w: D.r * px, f: k > .9 ? D.vane[2] * px * .5 : 0, z: [1 - (D.vane[0] + D.vane[1]) / s, 1 - D.vane[0] / s], fall };
  }
  /* what one arrow keeps from the straw the next one can't keep from it again: where many stand close together each one's shadow gets thinner, so that a whole bundle is only a little darker than one, never black. n: how many lie on one another there */
  const share = n => n < 1.02 ? .5 : 1 - Math.pow(1 - (.5 + .14 * (1 - 1 / n)), 1 / n);
  function arrowShades() {
    const L = []; for (const a of S.stuck) if ((a.i < 4 || a.i === 7) && !a.off) L.push(shadeOf(a));
    for (const s of L) { let n = 1, m = 1; const dx = s.q[0] - s.p[0], dy = s.q[1] - s.p[1], l = Math.hypot(dx, dy) || 1, wide = s.w * 5 + 1; for (const o of L) { if (o === s || o.i !== s.i) continue; const x = o.p[0] - s.p[0], y = o.p[1] - s.p[1], along = Math.abs(x * dx + y * dy) / l, across = Math.abs(x * dy - y * dx) / l; if (across < wide && along < l) n += (1 - across / wide) * (1 - along / l) * o.fall; const d = Math.hypot(x, y) / wide; if (d < 1) m += (1 - d) * o.fall; }
      DA.shade(s.p[0], s.p[1], s.q[0], s.q[1], s.w, s.f, s.z, share(n) * s.fall); G.spot(s.p[0], s.p[1], s.w * 2.6, s.w * 2.6, [0, 0, 0], share(m) * s.fall, 'shade', 0); }
  }
  /* an arrow on its way. It leaves where the point of the one you held was, as large as you held it there and along its line; so it is never drawn nearer than the front of the bow. The range is seen through a longer lens than your hands: that's why the start lies a few meters down the lawn */
  const rollOf = F => (DA.bolt(F.b) ? 0 : 1.3) + (F.t || 0) * (9 + F.roll / F.T);   /* it starts as you held it, and turns */
  function leave(F) { const D = TG[F.i].y, own = bow.tip && bow.up > .4 && on() && !me().far, [X, Y] = own ? bow.tip : [G.W * .52, G.H * 1.05], y0 = own ? clamp(big * view.s / bow.px, 1.7, D * .45) : D * .22, v = RM.ray(X, Y); F.A = add(CAM.eye, v, y0 / Math.max(.2, v[1])); }
  function onWay(F) {
    const u = clamp((F.t || 0) / F.T, 0, 1), r = F.r, g = TG[F.i], hit = !r.off && !g.z, E = F.E ? F.E() : r.off ? add(at(r.i, r.u, r.v), V.norm(V.sub(at(r.i, r.u, r.v), F.L)), 2) : at(r.i, r.u, r.v), A = F.A, s = seen(F.b, r.u, r.v, r.fire) * big, arc = 4.9 * F.T * F.T / 4 / 1.44 * .55 * Math.pow(1 - A[1] / Math.max(E[1], A[1] + 1), 2);   /* drawn lower than life, so it stays in the close view */
    const dE = V.norm(add(V.sub(E, A), [0, 0, -4 * arc])), B = add(E, dE, -s), pos = t => add(add(A, V.sub(B, A), t), [0, 0, arc * 4 * t * (1 - t)]), P = pos(u), sh = .012 * Math.sin(F.t * 95) * Math.exp(-F.t * 9), d = V.norm(add(V.sub(pos(u + .01), pos(u - .01)), [sh * .01 * E[1], 0, sh * .006 * E[1]])); let cut = 9;
    if (hit) { const f = frame(r.i); cut = V.dot(f.n, V.sub(E, P)) / V.dot(f.n, d) / big; } return { P, d, e: V.norm(V.sub(pos(u + .01), pos(u - .01))), cut, roll: rollOf(F) };
  }
  function scene(k, night, g, glass) {   /* glass: once more, larger, inside a lens */
    const i = tgi(), close = cf > 1.6, N = mode(), P = N && N.plate ? N.plate() : null, near = nears[i] || nears[0], NX = NEARX[i]; const plate = (t, A, B, o) => LK.plate(t, A, B, glass ? { ...o, dep: P && KP.look.dep, lawn: md() === 'foam' ? tg().y : 0 } : { ...o, crisp: 1 }), sheet = (j, o) => LK.sheet(j, frame(j === 4 ? 7 : j), S.stuck.filter(a => a.i === (j === 4 ? 7 : j) && !a.off), big, { lamp: .02 * k + (P ? 0 : S.lit * .5), glowTex: P && P.glow.ok ? P.glow : glow, glow: g, ...o });
    plate(base, RM.A, RM.B, P ? { maskTex: mask, team: colors(), glowTex: P.glow.ok ? P.glow : glow, glow: g, lamp: .02 * k, dim: night, nearTex: P.near, near: 1, X: P.X } : { maskTex: mask, team: colors(), glowTex: glow, glow: g, lamp: .02 * k + S.lit * .5, dim: night, nearTex: near, near: close && i < 4 && near.ok && NX[2] < 1 ? 1 : 0, X: NX || NEARX[0] }); if (glass && !P) for (let j = 0; j < 3; j++) sheet(j); if (odd()) { oddUnder(); G.flush(); }
    const tgt = TG[i]; G.lights = [[tgt.x - 2, tgt.y - 7, 4.2, 1, [70, 60, 46]], [-.85, -.45, .26, -1, [1.3, .85, .5]], [0, .4, 1, -1, [.26, .29, .40]], [-4, tgt.y - 3, 3.3, 1, [6 + 6 * k, 3.6 + 3.6 * k, 1.6 + 1.6 * k]], [4, tgt.y - 3, 3.3, 1, [6 + 6 * k, 3.6 + 3.6 * k, 1.6 + 1.6 * k]], [0, -.5, 2.6, 1, [1.6, 1.2, .8]]]; G.sky = [.18, .20, .30]; G.gnd = [.05, .08, .03]; if (odd()) oddLights(night, k);
    if (N && N.solid) { KP.begin(); N.solid(k); if (glass && md() === 'long') sheet(4, { tint: tg().y > 57 ? .8 : 1 }); }
    G.solid(); if (N && N.arrows) N.arrows();
    if (P) { if (N.wind) flag(i, k); } else for (let j = 0; j < 3; j++) flag(j, k); G.solid();
    if (md() !== 'rocket' && !P) { const bx = railX(S.rt), y = TG[3].y; G.flat(bx, y + .3, .02, .52, .9, [0, 0, 0], .40); G.flush(); KP.card(boardT, [[bx - .6, y, 1.84], [bx + .6, y, 1.84], [bx - .6, y, -.04], [bx + .6, y, -.04]], { mask: near40, haze: 0 }); if (glass) sheet(3, { mask: near40 }); G.solid(); }
    if (odd() && !N) oddSolid(k); const stands = a => (a.i < 4 || a.i === 7) && !a.off; for (const b of S.burns) if (b.i < 4 && !P || b.i === tgi()) LK.scorch(frame(b.i), [b.u, b.v], .017 * clamp(big / 1.5, .8, 1.3), ease(clamp(b.t / 4.5, 0, 1)), clamp(1.25 - b.t / 7, 0, 1), b.sd, 1, b.i === 3 ? 0 : RB); arrowShades(); G.flush(); for (const a of S.stuck) if (stands(a) && a.burn > 0) blaze(a, 0); for (const a of S.stuck) if (a.i !== 4) arrow(a); for (const a of S.stuck) if (stands(a) && a.burn > 0) blaze(a, 1); G.flush(); G.solid();
    for (const b of bits) { const P = b.i === 3 ? b.p : b.p; G.draw(b.m || strawM, pose(P, b.q.map(x => x / Math.hypot(...b.q)), b.s || 1), { shine: b.c ? .9 : .2, tint: b.c, al: clamp((.9 - b.t) * 3, 0, 1) }); }
    const flying_ = []; for (const F of S.fly ? [S.fly, ...S.side, ...S.shots] : S.shots) { if (!F.A) continue; const w = onWay(F), hot = F.r.fire || md() === 'rocket'; if (hot) comet(F, w, 0); DA.draw(F.b || 'walnut', two2(F.r), pose(w.P, toward(w.d, w.roll), big), { cut: w.cut, sd: F.roll, rag: hot, hot: 1, tint: shaded((F.t || 0) / F.T) }); if (hot) flying_.push([F, w]); }
    G.flush(); for (const [F, w] of flying_) comet(F, w, 1); G.flush(); if (odd()) { oddOver(k); G.flush(); }
  }
  /** a flame standing in the world: how high (meters), how much is left of it, and any number */
  const SMOKE = () => md() === 'rocket' ? [.20, .17, .19] : [.46, .39, .42], burn = (P, h, k, sd = 1) => { const A = G.at(...P), m = view.s / Math.max(4, A[3]); if (m * h < 3) return; LK.reek(A[0], A[1] - m * h * .7 * k, m, h * 3.2, time, sd, .34 * k, SMOKE()); LK.stand(A[0], A[1], m, h, time, sd, k); LK.embers(A[0], A[1] - m * h * .2, m, time, sd, 6, k); G.flush(); };
  /** the arrow that burns in a target. First the light it throws on the straw and the paper, its smoke and the flame; the arrow is drawn over it; then only what licks around the shaft */
  function blaze(a, front) {
    const P = at(a.i, a.u, a.v), A = G.at(...P), m = view.s / Math.max(4, A[3]), k = ease(clamp(a.burn / 1.6, 0, 1)) * Math.min(1, .35 + a.t * 2.2), h = .185, sd = dice(a.u, a.v) * 9, f = LK.flick(time, sd); if (front) { LK.stand(A[0], A[1], m, h, time, sd, k, 1); LK.embers(A[0], A[1] - m * h * .3, m, time, sd, 7, k); return; }
    LK.light(frame(a.i), [a.u, a.v + .05], .30, [.62 * f * k, .25 * f * k, .04 * f * k], a.i === 3 ? 0 : RB); LK.reek(A[0], A[1] - m * h * .75, m, .60, time, sd, .50 * Math.min(1, a.burn), SMOKE()); LK.stand(A[0], A[1], m, h, time, sd, k);
  }
  /** a burning arrow on its way: the flame starts at the bundle behind its head and is blown back along the shaft; sparks fall behind it */
  /* it leaves your hands, which are in the shade under the bow, and gets into the light of the lanterns on its way */
  const shaded = u => { const k = ease(clamp((u - .05) / .75, 0, 1)), n = md() === 'rocket' ? .5 : 1; return [mix(.33, .84, k) * n, mix(.265, .80, k) * n, mix(.235, .78, k) * n]; };
  function comet(F, w, front) {
    const H = add(w.P, w.d, (DA.len(F.b) - .055) * big), A = G.at(...H), m = view.s / Math.max(1.5, A[3]) * big, was = onWay({ ...F, t: Math.max(0, (F.t || 0) - .030) }), B = G.at(...add(add(was.P, was.e, (DA.len(F.b) - .16) * big), [wind() * .003, 0, 0])), A0 = G.at(...add(w.P, w.e, (DA.len(F.b) - .055) * big)), dx = B[0] - A0[0], dy = B[1] - A0[1], l = Math.hypot(dx, dy) || 1, L = clamp(l, m * .12, m * .26), sd = F.roll, ux = dx / l, uy = dy / l; if (w.cut < .1) return;
    if (!front) { for (let j = 1; j < 9; j++) { const t = (F.t || 0) - j * .024 - LK.hash(j, sd) * .012; if (t < .01) break; const q = onWay({ ...F, t }), e = G.at(...add(add(q.P, q.d, DA.len(F.b) * big), [(LK.hash(j, sd + 3) - .5) * .10, 0, -.5 * 5 * (j * .024) ** 2 + (LK.hash(j, sd + 6) - .5) * .08])), r = clamp(view.s / e[3] * .0028, .6, 2.4), a = 1 - j / 9; G.line(e[0], e[1], e[0] + (LK.hash(j, 1) - .5) * r * 3, e[1] - r * 2.5, r * .8, r * .5, [1, mix(.22, .52, a), .06 + .08 * a], a * .95, 'line', .25); } G.flush(); }
    LK.flame(A[0] - ux * m * .012, A[1] - uy * m * .012, ux * L * 1.25, uy * L * 1.25, m * .085, -uy * L * .16 * Math.sin(time * 27 + sd), ux * L * .16 * Math.sin(time * 27 + sd) - m * .015, time * 1.35, sd, front ? 2.0 : 2.9, front ? .55 : 1, .9);
  }
  /* the lens and the sharp target in it are made ready before they are needed */
  const glassWork = () => { for (const r of S.rigs) if (/pin|lens|scope/.test(r.v) && r.b !== 'cross') { if (r.v !== 'pin') sightPic(r.v); if (/walnut|horse|bamboo/.test(r.b)) { sightPic(r.b); sightPic('arm'); } } if (S.rigs.some(r => r.v === 'lens' || r.v === 'scope')) { KP.soon('glass'); LK.glassy(); if (md() === 'foam') LK.tex('lawn', 'archery-lawn.webp', true); } if (powOn() || md() === 'rocket') LK.tex('fire', 'archery-fire.webp'); };
  const lens = { k: 0, q: [0, 0], see: '' };
  function draw(m, dt) {
    if (!U.layout()) return; look(dt); const k = m.kick || 0, i = tgi(), night = md() === 'rocket' ? .36 : 1, g = (.35 + .4 * k + .2 * (m.bass || 0) + .6 * flash) * (night < 1 ? 2.2 : 1) + (night < 1 ? .5 : 0),   /* at night the lanterns are what lights the field */ live = U.on() && S.phase === 'aim' && !me().far && (mine() || me().cpu) && (md() !== 'clay' && !(mode() && mode().many) || S.left > 0), see = me().cpu ? 'ring' : sightNow();
    for (const F of S.fly ? [S.fly, ...S.side, ...S.shots] : S.shots) if (!F.A) leave(F);
    G.begin(); scene(k, night, g); drawBow(dt, k, night);
    const sg = sight(), P = at(i, sg[0], sg[1]), q = G.at(...P), Z = (KIT.SIGHTS[see] || {}).z;
    const want = live && Z && !U.open() ? ease(clamp(bow.own === 'cross' ? (bow.al - .2) / .7 : (S.draw - .25) / .55, 0, 1)) : 0; lens.k = want > lens.k ? mix(lens.k, want, 1 - Math.exp(-dt * 18)) : mix(lens.k, want, 1 - Math.exp(-dt * 14)); if (want) { lens.q = q; lens.see = see; }
    if (lens.k > .01 || bow.glass > 4) {   /* the range once more, larger, inside the glass */
      const how = lens.k > .01 ? lens.see : bow.see, z = KIT.SIGHTS[how].z || 1, kind = how === 'scope' || bow.own === 'cross' ? 2 : 1, own = !bow.glass, r = own ? (kind === 2 ? .30 : .165) * Math.min(G.W, G.H) * (.72 + .28 * lens.k) : bow.glass, [x, y] = own ? lens.q : [bow.gx, bow.gy], s0 = view.s, cx = RM.cx, cy = RM.cy, c0 = cf, zz = mix(1, z, lens.k);
      view.s = s0 * zz; cf = c0 * zz; RM.look(view.s, x - (x - cx) * zz, y - (y - cy) * zz, 0); KP.hole(x, y, r - 1); scene(k, night, g, true); KP.hole(null); view.s = s0; cf = c0; RM.look(s0, cx, cy, 0); KP.glass(x, y, r, kind, own ? lens.k : 1, own, lens.k); lens.r = r;
      const al = own ? lens.k : behind(), C = [1, .42, .12]; if (kind === 1 && !own) G.line(x, y + r * .99, x, y, 1.9, .9, [.02, .02, .03], .92 * al, 'line', 0); if (kind === 2) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { G.line(x + dx * 9, y + dy * 9, x + dx * r * .40, y + dy * r * .40, .75, .75, [.02, .02, .03], al * .9, 'line', 0); G.line(x + dx * r * .40, y + dy * r * .40, x + dx * r * .97, y + dy * r * .97, 2.1, 2.1, [.02, .02, .03], al * .95, 'line', 0); } for (const j of [1, 2, 3]) G.line(x - r * (.05 - .008 * j), y + r * .10 * j, x + r * (.05 - .008 * j), y + r * .10 * j, .75, .75, [.02, .02, .03], al * .9, 'line', 0); }
      G.spot(x, y, 4.2, 4.2, [0, 0, 0], .55 * al, 'disc', 0); G.spot(x, y, 3, 3, C, al, 'disc', 0); G.flush(); }
    if (see === 'pin') { if (live || bow.see === 'pin' && bow.up > .25 && bow.gx) pinSight(q, live); } else if (live && Z && bow.glass > 4) { pointDot(q); G.flush(); } else if (live && see === 'none') { pointDot(q, 1); G.flush(); } else if (live) {   /* the sight: an aperture ring that closes as you draw, and its pin */
      const rr = mix(54, 17, ease(S.draw)), c = S.full ? [1, .78, .32] : [.95, .92, .85], al = (me().cpu ? .55 : .95) * (Z ? 1 - lens.k : 1);
      G.spot(q[0], q[1], rr + 2.5, rr + 2.5, [0, 0, 0], .35 * al, 'ring', 0); G.spot(q[0], q[1], rr, rr, c, al, 'ring', 0);
      G.spot(q[0], q[1], 3.4, 3.4, [0, 0, 0], .5 * al, 'disc', 0); G.spot(q[0], q[1], 2.4, 2.4, c, al, 'disc', 0);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) G.line(q[0] + dx * (rr + 5), q[1] + dy * (rr + 5), q[0] + dx * (rr + 13), q[1] + dy * (rr + 13), 1.1, 1.1, c, al * .8, 'line', 0);
      G.flush();
    }
  }
  /* one mark at a time: until the bow is up at your eye, a dot says where you point; then it's the one in the glass or on the pin, which nobody sees who isn't behind it */
  const behind = () => ease(clamp((bow.al - .45) / .4, 0, 1)), pointDot = (q, only) => { const f = only ? 1 : 1 - ease(clamp((bow.al - .1) / .35, 0, 1)), r = only ? 3.4 * clamp(G.H / 900, 1, 1.5) : 2.6; if (f > .02) { G.spot(q[0], q[1], r + 1.4, r + 1.4, [0, 0, 0], .55 * f, 'disc', 0); G.spot(q[0], q[1], r, r, only && S.full ? [1, .78, .32] : [.95, .92, .85], .95 * f, 'disc', 0); } };   /* a sight sits on its bow: until you draw, a dot says where you point */
  /** a round frame with a glowing dot on a wire. In Foam trail there are three, for 20, 30 and 40 meters, as far apart as your bow makes them: the other two sit on a small rail that is clamped to the frame's stem */
  function pinSight(q, live) {
    if (bow.up > .25 && bow.gx) { if (live) pointDot(q); q = [bow.gx, bow.gy]; }
    const a = ease(clamp(S.draw / .8, 0, 1)), al = .72 + .28 * a, N = mode(), M = N && N.marks ? N.marks(q, view.s) : [[q[0], q[1], 1]], own = bow.ring > 8, r = bow.pin = own ? bow.ring : 30, lit_ = bow.up > .25 && bow.gx ? .30 + .70 * behind() : 1, C = [[.30, 1, .42], S.full ? [1, .80, .30] : [1, .62, .20], [1, .26, .22]].map(c => c.map(v => v * lit_)), DK = [.035, .034, .042], EDGE = [.26, .24, .29];
    if (!own) { G.spot(q[0], q[1], r + 5, r + 5, [0, 0, 0], .30 * al, 'ring', 0); for (let j = 0; j < 4; j++) G.spot(q[0], q[1], r + 3 - j, r + 3 - j, [[.30, .28, .33], [.10, .10, .12], [.05, .05, .06], [.16, .15, .18]][j], .9 * al, 'ring', 0); }
    if (M.length > 1) { const X = q[0] + r + (own ? 13 : 9), y0 = Math.min(...M.map(p => p[1])) - 7, y1 = Math.max(...M.map(p => p[1])) + 7; G.line(X, y0, X, y1, 3.1, 3.1, DK, al, 'line', 0); G.line(X - 1.5, y0 + 1, X - 1.5, y1 - 1, .8, .8, EDGE, al * .8, 'line', 0); G.line(X - 5.5, q[1], X + 6.5, q[1], 6.5, 6.5, DK, al, 'line', 0); G.line(X - 4.5, q[1] - 4.6, X + 5.5, q[1] - 4.6, .8, .8, EDGE, al * .8, 'line', 0); G.spot(X + .5, q[1], 2.4, 2.4, [.40, .37, .40], al, 'disc', 0); G.spot(X + .5, q[1], 1.1, 1.1, DK, al, 'disc', 0);
      for (const [, y, j] of M) if (j !== 1) { G.line(X, y, X + 5, y, 3.4, 3.4, DK, al, 'line', 0); G.line(X - 2, y, q[0], y, 1.7, .9, DK, al, 'line', 0); G.line(X - 3, y - .9, q[0] + 4, y - .5, .5, .4, EDGE, al * .7, 'line', 0); } }
    for (const [x, y, j] of M) { if (j === 1 && !own) G.line(x, y, x + r * .93, y, .9, 1.6, DK, .92 * al, 'line', 0); G.spot(x, y, 4.8, 4.8, [0, 0, 0], .6 * al, 'disc', 0); G.spot(x, y, 3.6, 3.6, C[j], al, 'disc', 0); G.spot(x - .9, y - .9, 1.3, 1.3, [1, 1, .9], .8 * al * lit_, 'disc', 0); } G.flush();
  }
  // ---- the odd modes: how each one is drawn. The scarecrow, his snacks and the fireworks are rendered pictures (archery-looks.js)
  /* what goes on the hat: name, radius; smaller and smaller */
  const HATZ = 2.075, SNACK = [['Pumpkin', .165], ['Melon', .13], ['Apple', .092], ['Lemon', .066], ['Plum', .05], ['Cherry', .036]];
  const JUICE = [[1, .45, .06], [.95, .15, .14], [.98, .94, .74], [1, .92, .45], [.80, .42, .14], [.85, .06, .08]];
  // ---- the scarecrow: he sways on his pole, more when you make him wait. crowAt: where a point of him is, t seconds from the start
  const CX = TG[4].x, CY = TG[4].y, lean = t => [.022, .045, .07, .095][CHL.indexOf(S.cl)] * (1 + S.nerve) * (Math.sin(t * 1.5) + .4 * Math.sin(t * 3.7 + 1)) / 1.2;
  const crowAt = (x, z, t = time, y = 0) => { const a = lean(t), c = Math.cos(a), s = Math.sin(a); return [CX + x * c + z * s, CY + y, z * c - x * s]; };
  function crowHit(u, v, t) {
    const a = lean(t), X = u, Z = TG[4].z + v, lx = X * Math.cos(a) - Z * Math.sin(a), lz = X * Math.sin(a) + Z * Math.cos(a), k = S.rung[S.turn], sr = SNACK[k][1], ax = Math.abs(lx);
    const hit = Math.hypot(lx, lz - HATZ - sr * .94) < sr + .012 ? 'snack' : ax < .16 && lz > 1.9 && lz < HATZ || ax < .3 && lz > 1.85 && lz < 1.9 ? 'hat' : Math.hypot(lx, lz - 1.74) < .172 ? 'head' : ax < .23 && lz > .94 && lz < 1.56 ? 'body' : ax < .82 && Math.abs(lz - 1.41) < .08 ? 'arm' : ax < .19 && lz > .35 && lz < 1 ? 'leg' : '';
    return { hit, lx, lz };
  }
  const SPOTS = ['snack', 'hat', 'head', 'body', 'arm', 'leg'], say2 = { hat: 'Through the hat', head: 'Not the face', body: 'That was his good shirt', arm: 'In the arm', leg: 'In the leg' };
  const chipJ = [1, 2, 3].map(q => G.mesh(Parlor.globe(2, (x, y, z) => { const v = .72 + .36 * LK.hash(Math.round(x * 3 + q), Math.round(z * 3 + y * 2)); return [v, v * (.92 + .1 * z), v * .9, .30]; }, (x, y, z) => .014 * (.55 + .30 * Math.sin(x * 4 + q * 2) + .28 * Math.sin(z * 5 + y * 3 + q) + .22 * Math.abs(y))))), burst = (P, c, n, v = 1, s = 1) => { for (let j = 0; j < n; j++) { const a = R() * 6.2832, k = (.6 + R() * 2.2) * v; bits.push({ p: P.slice(), v: [Math.cos(a) * k, .3 - R(), Math.sin(a) * k * .8 + 1], q: [R() - .5, R() - .5, R() - .5, 1], w: [9, 7, 5], t: R() * .3, m: chipJ[j % 3], c: c.map(v => v * (.62 + .46 * LK.hash(j, n))), s: s * (r => .5 + 1.3 * r * r)(R()) }); } };
  const far = () => md() === 'crow' ? 15 : tg().y;   /* he's drawn closer than he counts as, so there's some flight to allow for */
  /** one arrow in an odd mode: where it goes and what it meets on the way */
  function oddShot(sg, draw) {
    const Q = q_(), i = tgi(), D = far(), v = Q.v * Math.sqrt(clamp(draw, .3, 1)), t = D / v, sp = D * .0004 * S.cl.spread * Q.acc, r = { i, u: sg[0] + gauss() * sp, v: sg[1] - 4.9 * (t * t - Math.pow(D / Q.v, 2)) + gauss() * sp, t, pts: 0, off: false, beat: false };
    if (S.mag) r.mag = 1; if (i === 4) { if (S.mag) { const P = crowAt(0, HATZ + SNACK[S.rung[S.turn]][1] * .94, time + t * 1.2), a = P[0] - CX - r.u, b = P[2] - TG[4].z - r.v, l = Math.hypot(a, b), k = l ? Math.min(l, .14) / l : 0; r.u += a * k; r.v += b * k; } return Object.assign(r, crowHit(r.u, r.v, time + t * 1.2)); } if (i === 5) { r.t = .3 * (VMAX / Q.v); return r; } return fuse(r);
  }
  const oddEnd = r => r.i === 4 ? (r.hit ? crowAt(r.lx, r.lz, time, -.1) : [CX + r.u, CY, TG[4].z + r.v]) : r.P || at(r.i, r.u, r.v);
  function oddLoose() {
    const N = mode(), many = md() === 'clay' || N && N.many; if (S.phase !== 'aim' || S.draw < .3 || many && S.left < 1 || N && N.can && !N.can()) { S.draw = 0; S.full = false; return false; }
    const pw = armed(), draw = S.draw, one = sg => N ? N.shot(sg, draw) : oddShot(sg, draw), r = special(pw, sight(), one); r.who = S.turn; if (many && r.ex) { const fan = { r, left: 1 + r.ex.length, pts: 0 }; for (const x of [...r.ex, r]) x.fan = fan; }
    if (many) { S.left--; S.run_++; S.n[S.turn]++; for (const x of [...(r.ex || []), r]) { if (r.fire) x.fire = 1; S.shots.push({ r: x, L: [.04, .9, 1.42], T: x.t * 1.2, t: 0, i: x.i, k: S.turn, b: rigOf(S.turn).b, roll: R() * 6, ...(N ? { E: () => N.end(x) } : {}) }); } beatOf(r); S.draw = 0; S.full = false; S.held = 0; S.shot = clock; drag = null; if (N) N.bar(); U.hint(''); twang(); return true; }
    if (U.net && o.send) o.send({ k: 'hit', r }); fire(r); return true;
  }
  function oddAim() {
    const m = md(); S.draw = 0; S.full = false; S.held = 0; S.phase = 'aim'; S.t = S.wait = 0; S.cpu = null; if (mode()) { mode().aim(); if (U.free && mode().many) S.left = 1e9; S.aim0 = S.aim.slice(); return bar(); } if (!S.mp || me().cpu) S.aim = m === 'crow' ? [(R() - .5) * .8, -.35] : [0, m === 'clay' ? .3 : -.4]; S.aim0 = S.aim.slice(); if (m === 'crow') { S.drop = time; S.ate = false; } if (m === 'clay') { S.left = 2; S.thrown = false; S.got = 0; } bar();
  }
  /** sides: the two arrows beside it, when it was a Splitter. The three are one shot with one set of words; the scarecrow pays or punishes only once, for the best of them */
  function oddLanded(F, r, sides = []) {
    S.fly = null; S.phase = 'show'; S.t = 0; S.last = r; const all = [...sides, F]; if (mode()) { mode().land(F, r, sides); return tally(r, all.some(f => !f.r.off && f.r.pts > 0)); }
    let lead = F; if (sides.length && r.i === 4) { lead = [F, ...sides].find(f => f.r.hit === 'snack') || [F, ...sides].find(f => f.r.hit) || F; for (const f of all) if (f !== lead) { if (f.r.hit === 'snack') f.r.hit = ''; else f.r.free = true; } }
    const told = new Map(all.map(f => [f, oddIn(f, f.r)])), hits = all.filter(f => f.r.pts > 0), sum = all.reduce((a, f) => a + f.r.pts, 0); if (r.i !== 4 && hits.length) lead = hits.find(f => /crate/.test(told.get(f)[0])) || hits[0]; let [say, big] = told.get(lead);
    if (r.i !== 4 && hits.length > 1) say = /crate/.test(say) ? `The whole crate. ${sum}` : `${hits.length === 2 ? 'Two' : 'Three'} at once. ${sum}`; tally(r, hits.length > 0); bar(); U.say(say, 1200, big);
  }
  /** what one arrow does in Scarecrow and Light the fuse, and what there is to say about it */
  function oddIn(F, r) {
    if (r.i === 4 && r.hit === 'snack' && S.ate) r.hit = ''; const who = S.turn, P = oddEnd(r), d = V.norm(V.sub(P, F.L)); let say = '', big = false;
    if (r.i === 4) {
      const k = S.rung[who]; S.nerve = 0;
      if (r.hit === 'snack') { r.pts = (k + 1) * (r.fire ? 2 : 1); S.ate = true; if (r.fire) S.blaze = { t: 1.6 }; S.hopV = .9; S.fruits = S.fruits.slice(-5); S.fruits.push({ k, p: P, v: [gauss() * .5, 9, 2.4], a: 0, t: 0, b: F.b, two: two2(r) }); burst(P, JUICE[k], 16); S.rung[who] = k < 5 ? k + 1 : U.free ? 0 : 5; say = `${SNACK[k][0]} ${r.pts}`; big = true; snd.noise(.3, 900, .1, { to: 260, type: 'lowpass' }); snd.tone(.10, 440 + k * 90, .16, { type: 'triangle' }); snd.tone(.09, 660 + k * 130, .2, { at: .08, type: 'triangle' }); if (U.touch && navigator.vibrate && me().you) navigator.vibrate(18); }
      else if (r.hit) { r.pts = r.free ? 0 : -2; if (!r.free) S.rung[who] = Math.max(0, k - 1); S.ow = 1.6; if (r.hit === 'hat') S.hopV = 2.3; S.stuck = S.stuck.filter(a => a.i === 4).slice(-9); S.stuck.push({ i: 4, lx: r.lx, lz: r.lz, k: F.k, b: F.b, who: r.who | 0, roll: rollOf(F), d, t: 0, hat: r.hit === 'hat' }); say = `${say2[r.hit]}. −2`; snd.noise(.3, 260, .12, { type: 'lowpass', to: 80 }); snd.tone(.09, 210, .3, { to: 120, type: 'triangle' });
        for (let j = 0; j < 12; j++) { const a = R() * 6.2832, s = .4 + R() * 1.2; bits.push({ p: P.slice(), v: [Math.cos(a) * s, -.4 - R() * .8, Math.sin(a) * s + .6], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 30, (R() - .5) * 30, (R() - .5) * 30], t: 0 }); } }
      else { say = 'Nothing but air'; snd.noise(.05, 600, .12, { type: 'lowpass', to: 200 }); }
      S.score[who] = Math.max(0, S.score[who] + r.pts); if (r.pts > 0) S.gold++;
    } else {
      if (r.rk != null && S.rk[r.rk].on) r.rk = null; if (r.rk != null) { light(S.rk[r.rk], who); const k = S.rk[r.rk]; let more = 0; if (r.fire && !k.crate) for (const q of S.rk.filter(q => !q.on && !q.crate).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y)).slice(0, 2)) { light(q, who, -.3); more += q.pts; } r.pts = k.crate ? S.rk.filter(q => !q.on).length + 3 : k.pts; if (k.crate) { let n = 0; for (const q of S.rk) if (!q.on) light(q, who, -.35 - .17 * n++); say = `The whole crate. ${r.pts}`; } else { r.pts += more; say = String(r.pts); } big = true; S.gold++; }
      else { S.stuck = S.stuck.slice(-9); S.stuck.push({ i: 6, off: true, x: P[0], y: P[1], k: F.k, b: F.b, who: r.who | 0, d, t: 0, z: P[2] }); say = P[2] > .3 ? 'Into the trees' : 'In the grass'; snd.noise(.12, 500, .1, { type: 'lowpass', to: 160 }); }
      S.score[who] += r.pts;
    }
    return [say, big];
  }
  function oddNext() {
    if (mode()) return mode().next(); const n = U.who.length, m = md(), done = i => m === 'crow' ? S.n[i] >= 9 : m === 'clay' ? S.pull[i] >= 5 : S.n[i] >= (n > 1 ? 8 : 12);
    if (!U.free && [0, 1].slice(0, n).every(done)) return over();
    if (m === 'rocket' && !S.rk.some(k => !k.on)) { if (S.rk.some(k => !k.done) || S.sp.length) return; plant(); U.say('A new field', 1000); } let t = (S.turn + 1) % n; if (!U.free && done(t)) t = (t + 1) % n;
    S.turn = t; S.phase = 'ready'; S.t = 0; bar(); if (n > 1) word(me().you && U.net ? 'Your arrow' : me().name, 700); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function oddBar() {
    if (mode()) return mode().bar(); const n = U.who.length, m = md(), left = S.rk.filter(k => !k.on).length, mk = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '', T = i => U.free ? (m === 'crow' ? `${S.gold} of ${count(S.n[i], 'snack')} · next ${SNACK[S.rung[i]][0].toLowerCase()}` : m === 'clay' ? `${count(S.gold, 'bird')} from ${count(S.n[i], 'arrow')}` : `${S.gold} lit with ${count(S.n[i], 'arrow')}`) : m === 'crow' ? `Arrow ${Math.min(S.n[i] + 1, 9)}/9 · ${SNACK[S.rung[i]][0].toLowerCase()} is worth ${S.rung[i] + 1}` : m === 'clay' ? `Pair ${Math.min(S.pull[i] + 1, 5)} of 5` + (i === S.turn && S.phase === 'aim' && S.left < 2 ? (S.left ? ', one arrow left' : ', no arrows left') : '') : `Arrow ${Math.min(S.n[i] + 1, n > 1 ? 8 : 12)}/${n > 1 ? 8 : 12} · ${left} left`, tail = i => m === 'crow' && !U.free ? [`${S.n[i] + 1}/9 · ${SNACK[S.rung[i]][0].toLowerCase()} ${S.rung[i] + 1}`] : m === 'clay' && !U.free ? [`Pair ${Math.min(S.pull[i] + 1, 5)} of 5`] : U.free ? [`${S.gold} of ${S.n[i]}`] : [];
    bars(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? U.modeName() : i === S.turn || n < 2 ? [T(i) + (i ? '' : mk), T(i), ...tail(i)] : m === 'crow' ? `next ${SNACK[S.rung[i]][0].toLowerCase()}` : 'Next', on: n > 1 && i === S.turn && S.phase !== 'over' })));
    const first = S.phase === 'aim' && S.draw < .05 && S.n[S.turn] < 2 && !me().cpu, tch = U.touch; U.hint(!first ? '' : me().far ? `${me().name} is shooting.` : m === 'crow' ? (tch ? 'Pull down to draw, slide to aim, let go. Hit the snack, not him.' : 'Hit the snack, not him. Hold the button or Space to draw, and let go.') : m === 'clay' ? (tch ? 'Hold a finger down: the sight sits above it. Aim ahead of the birds.' : 'Two birds, two arrows. Aim ahead of them.') : tch ? 'Hold a finger down: the sight sits above it. Let go to light one.' : 'Hit a firework. The far ones are worth more, and the crate on the cart lights all the rest.');
  }
  // ---- clay birds: a pair a turn, thrown on the kick; both cross the plane at 26 m, so an arrow meets whatever is there when it arrives
  const halfW = () => G.W / 2 / view.s * 26, BR = .32, birdM = G.mesh(lathe([[0, .10, [.10, .06, .04, .7]], [.70, .05, [.16, .09, .05, .7]], [.92, -.02, [.05, .045, .04, .45]], [1, .03, [.05, .045, .04, .45]], [.985, .12, [.90, .26, .03, .42]], [.80, .20, [.95, .30, .04, .42]], [.72, .19, [.80, .20, .02, .42]], [.66, .27, [.95, .30, .04, .42]], [.40, .36, [.95, .66, .14, .42]], [0, .38]], 40)), shardM = G.mesh(crate(.07, .05, .02, [.92, .28, .04, .5]));
  const bird = (b, t = 0) => [b.x + b.vx * t, b.z + b.vz * t - .5 * b.g * t * t];
  function throwPair() {
    const q = [.85, 1, 1.18, 1.36][CHL.indexOf(S.cl)], w = halfW(), kind = R() * 3 | 0, s = R() < .5 ? -1 : 1; S.thrown = true; snd.noise(.16, 300, .1, { to: 900 }); snd.tone(.07, 160, .14, { to: 420, type: 'triangle' });
    for (let j = 0; j < 2; j++) { const up = kind === 2 && j, side = kind === 1 ? s : j ? -s : s, top = 3.8 + R() * 1.5, g = 2.9 * q * q, vz = Math.sqrt(2 * g * (top - .6)), T = 2 * vz / g; S.birds.push({ x: up ? w * (R() - .5) * .7 : side * (w + .4), z: .6, vx: up ? s * w * .18 : -side * w * (1.35 + R() * .45) / T, vz, g, t: -(j * (kind === 1 ? .55 : .3)), r: R() * 6, s: side }); }
  }
  function smash(b, F) {
    b.gone = 1; S.got++; S.gold++; const P = [b.x, 26, b.z]; for (let j = 0; j < 15; j++) { const a = R() * 6.2832, k = .8 + R() * 2.6; bits.push({ p: P.slice(), v: [Math.cos(a) * k + b.vx * .5, 1 + R() * 2, Math.sin(a) * k + 1.2], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 26, (R() - .5) * 26, (R() - .5) * 26], t: -.5, m: shardM, c: R() < .3 ? [.12, .16, .5] : [1, 1, 1], s: .6 + R() * .9 }); }
    S.dust.push({ x: b.x, z: b.z, t: 0 }); snd.noise(.34, 3200, .09, { to: 1200 }); snd.tone(.10, 1500, .08, { to: 700, type: 'triangle' }); if (U.touch && navigator.vibrate && !me().cpu) navigator.vibrate(16);
  }
  function clayTick(dt, m) {
    const w = halfW(); if (S.phase === 'aim' && !S.thrown && (S.t > .9 && m.onKick || S.t > 1.8)) throwPair();
    for (const b of S.birds) { b.t += dt; if (b.t < 0) continue; b.x += b.vx * dt; b.z += b.vz * dt - .5 * b.g * dt * dt; b.vz -= b.g * dt; b.r += dt * 9 * b.s; if (b.z < .12 && b.vz < 0) { b.gone = 1; snd.noise(.08, 260, .1, { type: 'lowpass' }); } else if (Math.abs(b.x) > w + 1.6) b.gone = 1; }
    S.birds = S.birds.filter(b => !b.gone); for (const d of S.dust) d.t += dt; S.dust = S.dust.filter(d => d.t < 1);
    for (const F of S.shots) { F.t += dt; if (F.t < F.T) continue; F.done = 1; const P = [F.r.u, TG[5].z + F.r.v], hr = [.46, .40, .35, .31][CHL.indexOf(S.cl)] + (F.r.mag ? .5 : 0), hit = S.birds.filter(b => b.t >= 0 && !b.gone && Math.hypot(b.x - P[0], b.z - P[1]) < hr); if (F.r.fire && hit.length) for (const b of S.birds) if (!b.gone && b.t >= 0 && !hit.includes(b)) hit.push(b); for (const b of hit) smash(b, F); const pts = (hit.length === 2 ? 5 : hit.length ? (S.got === 2 ? 2 : 1) : 0) * (F.r.fire ? 2 : 1); counted(F.r, pts > 0); S.score[S.turn] += pts; bar(); if (pts) word(`${hit.length === 2 ? 'Two with one arrow' : S.got === 2 ? 'Both' : 'Got it'}. ${pts}`, 900, true); }
    S.shots = S.shots.filter(F => !F.done); if (S.phase === 'aim' && S.thrown && !S.shots.length && (!S.left || !S.birds.length)) { S.phase = 'show'; S.t = S.got ? .1 : .4; S.pull[S.turn]++; S.draw = 0; S.full = false; drag = null; if (!S.got) U.say(S.left ? 'They got away' : 'Missed both', 900); bar(); }
  }
  // ---- fireworks in the grass, near and far, and a crate of them running on the rail. A lit one climbs and bursts in the sky.
  const RKC = [[.10, .24, .80], [.10, .55, .18], [.80, .07, .06], [.92, .60, .06]], RKP = [[-.066, 11], [.062, 12], [.004, 14.5], [.094, 16], [-.034, 18], [.078, 23], [-.022, 26], [.066, 33], [-.036, 37], [.002, 44]];
  function plant() { S.rk = RKP.map(([a, y], i) => { const yy = y + (R() - .5) * 1.2, w = yy < 15 ? 0 : yy < 20 ? 1 : yy < 30 ? 2 : 3; return { x: (a + (R() - .5) * .014) * yy, y: yy, kind: w, pts: [1, 2, 3, 5][w], tilt: (R() - .5) * .16, flip: i % 3 === 1, on: false, done: false, t: 0, z: 0, top: .10 + R() * .06, how: R() * 4 | 0 }; }); S.rk.push({ crate: 1, x: 0, y: 40, on: false, done: false, t: 0, z: 0, pts: 0 }); S.sp = []; bar(); }
  const railAt = t => railX(S.rt + t);
  /** a flaming arrow goes where the sight points, however far that is: into the first firework on the way, the grass, or the trees */
  function fuse(r) {
    const vq = q_().v, X = y => r.u * y / 30, Z = y => 1.55 + (TG[6].z + r.v - 1.55) * y / 30, T = y => y / vq, th = [.10, .06, .04, .02][CHL.indexOf(S.cl)] + (r.mag ? .30 : 0); let best = null;
    S.rk.forEach((k, i) => { if (k.on) return; const x = X(k.y), z = Z(k.y), hit = k.crate ? Math.abs(x - railAt(T(k.y) * 1.2)) < .44 + th && z > .16 && z < 1.02 : Math.abs(x - k.x - k.tilt * z) < .10 + th + k.y * .001 && z > .05 && z < 1.26 + th; if (hit && (!best || k.y < best[1])) best = [i, k.y]; });
    const sl = (1.55 - TG[6].z - r.v) / 30, y = best ? best[1] : sl > .028 ? 1.55 / sl : 55; return Object.assign(r, { rk: best ? best[0] : null, P: [X(y), y, Math.max(0, Z(y))], t: T(y) });
  }
  function light(k, who, t = 0) { if (k.on) return; k.on = true; k.t = t; k.who = who; snd.noise(.10, 4200, .5, { at: Math.max(0, -t), to: 6000, atk: .05 }); }
  const SPC = [[.45, .62, 1], [.45, 1, .5], [1, .32, .22], [1, .74, .26]];
  const spark = (a, b, va, vb, life, c, w, drag = 2.4, g = .05) => { if (S.sp.length < 700) S.sp.push({ a, b, va, vb, t: 0, life, c, w, drag, g }); };
  /** a burst in the sky, in the picture's own measure: a ball, a ring, a willow or a double one */
  function bang(a, b, kind, how, size = 1) {
    const c = SPC[kind], n = how === 1 ? 46 : 96; S.lit = Math.min(1, S.lit + .8); S.litC = c; for (let j = 0; j < n; j++) { const an = how === 1 ? j / n * 6.2832 : R() * 6.2832, k = how === 1 ? 1 : Math.sqrt(1 - Math.pow(R() * 2 - 1, 2)), v = (.24 + (how === 1 ? .02 : .09) * R()) * k * size; spark(a, b, Math.cos(an) * v, Math.sin(an) * v * (how === 1 ? .55 : 1), how === 2 ? 1.7 + R() * .7 : 1 + R() * .5, how === 2 ? SPC[3] : how === 3 && j % 2 ? [1, .95, .85] : c, how === 2 ? 1.7 : 2.3, how === 2 ? 1.9 : 2.5, how === 2 ? .075 : .045); }
    snd.noise(.5, 130, .5, { type: 'lowpass', to: 45 }); snd.noise(.10, 2600, .7, { at: .12, to: 1200, atk: .1 }); if (U.touch && navigator.vibrate) navigator.vibrate(14);
  }
  function finale() { for (let j = 0; j < 7; j++) setTimeout(() => { if (U.on() && S.phase === 'over' && md() === 'rocket') bang((R() - .5) * Math.min(.36, G.W / view.s * .7), .07 + R() * .08, R() * 4 | 0, R() * 4 | 0, .8 + R() * .5); }, 250 + j * 420 + R() * 200); }
  function rocketTick(dt) {
    S.lit = Math.max(0, S.lit - dt * 1.9); for (const p of S.sp) { p.t += dt; const k = Math.exp(-p.drag * dt); p.va *= k; p.vb = p.vb * k - p.g * dt; p.a += p.va * dt; p.b += p.vb * dt; } S.sp = S.sp.filter(p => p.t < p.life);
    for (const k of S.rk) { if (!k.on || k.done) continue; k.t += dt; if (k.t < 0) continue; if (k.crate) { k.n = k.n || 0; if (k.t > k.n * .28) { bang(railX(S.rt) / 40 + (R() - .5) * .06, .05 + R() * .10, k.n % 4, k.n % 4, .8); k.n++; } if (k.n > 4) k.done = true; continue; }
      const T = k.t - .55, a = p => p / k.y; if (T > 0) { if (!k.up) { k.up = 1; snd.tone(.05, 520, .8, { to: 1900 }); snd.noise(.16, 900, .7, { to: 3000, atk: .05 }); } k.z = .5 * 2.6 * k.y * .15 * T * T; } const z = k.z, b = (.5 + z - 1.55) / k.y, x = a(k.x + k.tilt * (.5 + z)); for (let j = 0; j < 2; j++) spark(x + (R() - .5) * .002, b, (R() - .5) * .02, -.02 - R() * .05, .3 + R() * .35, [1, .75, .4], .9, 2, .03); if ((1 + z - 1.55) / k.y > k.top) { k.done = true; bang(x, k.top, k.kind, k.how, .75 + .13 * k.kind); } }
  }
  function oddTick(dt, m) {
    if (S.blaze && (S.blaze.t -= dt) < 0) S.blaze = null;
    const c = md(); if (S.phase === 'show' && c === 'crow' && S.t > .5 && S.rung0 !== S.rung[S.turn]) bar();
    if (c === 'crow') {
      const want = S.phase === 'aim' && S.full ? clamp((S.held - .8) * .4, 0, 1.4) : 0; S.nerve = mix(S.nerve, want, 1 - Math.exp(-dt * 2)); S.ow = Math.max(0, S.ow - dt); if (m.onKick && S.hop < .004) S.hopV = Math.max(S.hopV, .3); S.hopV -= 9 * dt; S.hop += S.hopV * dt; if (S.hop < 0) { S.hop = 0; S.hopV = Math.abs(S.hopV) > .5 ? -S.hopV * .3 : 0; }
      for (const f of S.fruits) { f.t += dt; if (f.rest) continue; f.v[2] -= 9.8 * dt; for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; f.a += dt * 5; const r = SNACK[f.k][1]; if (f.p[2] < r) { f.p[2] = r; if (f.v[2] < -1.5) { f.v = [f.v[0] * .5, f.v[1] * .4, -f.v[2] * .25]; } else f.rest = true; } }
    } else if (c === 'clay') clayTick(dt, m); else rocketTick(dt);
  }
  /** the computer in the odd modes: the same bow, the same flight time to allow for, its own mistakes */
  function oddCpu(dt) {
    if (mode()) return mode().cpu(dt); const Q = q_(), m = md(), lv = ['easy', 'normal', 'hard'].indexOf(U.level), c = S.cpu || (S.cpu = { t: 0, e: [gauss(), gauss()], hold: .5 + R() * .8, tgt: -1 }); c.t += dt; const go = a => { S.aim = [mix(S.aim[0], a[0], 1 - Math.exp(-dt * 6)), mix(S.aim[1], a[1], 1 - Math.exp(-dt * 6))]; };
    if (m === 'clay') {
      const b = S.birds.filter(b => b.t > .12).sort((p, q) => q.t - p.t)[0]; if (!S.thrown || !b || S.left < 1) { if (S.left) S.draw = Q.cross ? loaded() : Math.min(.7, S.draw + dt); if (!b) go([0, .3]); return; } if (c.b !== b) { c.b = b; c.w = .35 + R() * .6; } c.w -= dt; S.draw = Q.cross ? loaded() : Math.min(1, S.draw + dt / .5 / Q.k); const e = [.42, .25, .12][lv], p = bird(b, .36 * (VMAX / Q.v)); go([p[0] + c.e[0] * e, p[1] - TG[5].z + c.e[1] * e]); if (S.draw >= 1 && c.w < 0) { S.aim = [p[0] + c.e[0] * e, p[1] - TG[5].z + c.e[1] * e]; oddLoose(); c.e = [gauss(), gauss()]; c.w = .45; } return;
    }
    pullBack(dt); const wait = (Q.cross ? .1 : Q.k) + c.hold;
    if (m === 'crow') { const e = [.15, .085, .045][lv], r = SNACK[S.rung[S.turn]][1], P = crowAt(0, HATZ + r * 1.25, time + 15 / Q.v * 1.2), w = [P[0] - CX + c.e[0] * e, P[2] - TG[4].z + c.e[1] * e]; go(w); if (S.full && c.t > wait) { S.aim = w; oddLoose(); } return; }
    if (c.tgt < 0) { const l = S.rk.map((k, i) => [k, i]).filter(([k]) => !k.on && !k.crate), cr = S.rk.findIndex(k => k.crate && !k.on); if (!l.length && cr < 0) return; c.tgt = cr >= 0 && (!l.length || R() < [.12, .22, .4][lv]) ? cr : l.sort((a, b) => (b[0].pts - a[0].pts) * [.1, .5, 1][lv] + (R() - .5) * 5)[0][1]; }
    const k = S.rk[c.tgt], x = k.crate ? railAt(k.y / Q.v * 1.2) : k.x + k.tilt * .7, e = [.40, .24, .12][lv] * k.y / 34, w = [(x + c.e[0] * e) * 30 / k.y, 1.55 + ((k.crate ? .6 : .75) + c.e[1] * e - 1.55) * 30 / k.y - TG[6].z]; go(w); if (S.full && c.t > wait) { S.aim = w; oddLoose(); }
  }
  // ---- how the odd modes look: long evening shadows first, then the things, then what glows
  function oddUnder() {
    if (mode()) { if (mode().under) mode().under(); return; } const m = md();
    if (m === 'crow') { G.flat(CX, CY, .004, .16, .11, [0, 0, 0], .5); G.flat(CX + .25, CY + .12, .004, .55, .30, [0, 0, 0], .20); G.flush(); LK.crowShade(CX + lean(time) * .3, CY, S.phase !== 'over' && !S.ate ? S.rung[S.turn] : -1); for (const f of S.fruits) G.flat(f.p[0] + f.p[2] * .5, f.p[1] + f.p[2] * .25, .004, SNACK[f.k][1] * 1.3, SNACK[f.k][1] * .8, [0, 0, 0], clamp(.62 - f.p[2] * .25, 0, .55)); }
    else if (m === 'clay') { for (const b of S.birds) if (b.t >= 0) G.flat(b.x + b.z * .5, 26 + b.z * .3, .02, BR * 1.2, BR * .9, [0, 0, 0], clamp(.5 - b.z * .06, .1, .5)); }
    else for (const k of S.rk.slice().sort((a, b) => b.y - a.y)) if (!k.done && k.z < .1) { if (k.crate) { if (k.on && k.t >= 0) continue; const x = railX(S.rt); G.flat(x, 40.1, .02, .58, .5, [0, 0, 0], .62); G.flush(); LK.rocketShade(4, x, 40, 0, false); } else { G.flat(k.x + .095 * (k.flip ? -1 : 1), k.y, .004, .040, .035, [0, 0, 0], .55); G.flush(); LK.rocketShade(k.kind, k.x, k.y, k.tilt, k.flip); } }
  }
  function oddLights(night, k) { if (mode()) { if (md() === 'quick') { G.lights[0] = [-6, 6, 9, 1, [120, 98, 70]]; G.lights[1][4] = [1.05, .68, .4]; } else if (md() === 'strings') { G.lights = [[-.55, -.70, .28, -1, [1.15, .80, .58]], [.75, -.45, .40, -1, [.55, .42, .40]], [0, .2, 1, -1, [.30, .30, .42]]]; G.sky = [.30, .29, .42]; G.gnd = [.12, .085, .07]; } return; } if (night === 1) { G.lights[0] = md() === 'crow' ? [CX - 2, CY - 6, 4.2, 1, [26, 21, 15]] : [-6, 6, 9, 1, [120, 98, 70]]; G.lights[1][4] = md() === 'crow' ? [.85, .54, .32] : [1.05, .68, .4]; return; } const f = S.lit * 420, c = S.litC || [1, 1, 1]; G.lights = [[0, 20, 12, 1, c.map(v => 12 + f * v)], [-.85, -.45, .26, -1, [.42, .28, .19]], [0, .4, 1, -1, [.12, .14, .24]], [-3.4, 16, 3.3, 1, [9 + 6 * k, 5.4 + 3.6 * k, 2.4 + 1.6 * k]], [3.4, 24, 3.3, 1, [9 + 6 * k, 5.4 + 3.6 * k, 2.4 + 1.6 * k]]]; G.sky = [.09, .10, .17]; G.gnd = [.03, .05, .02]; }
  /* lamps of another color also color what hangs and stands here */
  const lampTint = p => { const c = colors()[2], l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; return c.map((v, i) => mix(1, v / [1, .434, .117][i] * .531 / Math.max(l, .05), p)); };
  function oddSolid(k) {
    const m = md();
    if (m === 'crow') {
      const a = lean(time), shake = S.ow > 0 ? .10 * Math.sin(S.ow * 38) * Math.min(1, S.ow) : 0, ra = a * .2, P = crowAt(0, 1.74), hq = (x, z) => [P[0] + x * Math.cos(ra) + z * Math.sin(ra), CY, P[2] + z * Math.cos(ra) - x * Math.sin(ra)], ho = hq(.005, .135 + S.hop), ta = ra + .06 + S.hop * 1.2, o = S.ow > .2 || S.nerve > .5; let sn = null;
      if (S.phase !== 'over' && !S.ate) { const n = S.rung[S.turn], r = SNACK[n][1], d = clamp((time - S.drop) / .38, 0, 1), up = [.167, .180, .182, .181, .183, .181][n] + r * [.79, .9, .76, .95, .98, .99][n] + (1 - d * d) * 1.5, wob = d >= 1 ? 1 + .12 * Math.exp(-(time - S.drop - .38) * 9) * Math.cos((time - S.drop - .38) * 30) : 1; sn = { k: n, p: [ho[0] + up * Math.sin(ta), CY, ho[2] + up * Math.cos(ta)], a: ta, s: wob }; }
      LK.crow({ foot: [CX, CY], a, head: P, ha: ra, yaw: clamp(S.aim[0] * .12, -.2, .2) + shake, ex: clamp(S.aim[0] * .02, -.012, .012), ez: clamp((S.aim[1] - .1) * .02, -.01, .012), wide: o ? 1.18 : 1, oh: o, size: 1 + (S.nerve > .05 ? .012 * Math.sin(time * 40) * S.nerve : 0), hat: ho, hatA: ta, off: S.hop - .006, snack: sn, tint: lampTint(.16).map(v => v * (1 + .05 * k)) }); G.solid();
      const Q = qAxis(0, 1, 0, a); for (const s of S.stuck) if (s.i === 4) { dart(s, s.hat ? add(crowAt(s.lx, s.lz, time, -.12), [0, 0, S.hop]) : crowAt(s.lx, s.lz, time, -.06), Parlor.qRot(Q, s.d)); } G.solid();
      for (const f of S.fruits) {   /* the arrow goes through it: its head looks out behind, its feathers in front */ const d = Parlor.qRot(qAxis(0, 1, 0, f.a), V.norm([.25, .95, -.2])), b = f.b || 'walnut', M = pose(add(f.p, d, -DA.len(b) * .62 * big), toward(d), big), r = SNACK[f.k][1]; DA.draw(b, f.two, M); LK.snack({ k: f.k, p: f.p, a: f.a, s: 1, tint: lampTint(.16) }); DA.draw(b, f.two, M, { cut: DA.len(b) * .62 - r * .45 / big, back: [.12, .09, .07] }); G.solid(); }
    } else if (m === 'clay') { for (const b of S.birds) if (b.t >= 0) G.draw(birdM, pose([b.x, 26, b.z], qMul(qAxis(0, 1, 0, clamp(b.vx * .09, -.4, .4)), qMul(qAxis(1, 0, 0, .62), qAxis(0, 0, 1, b.r))), BR), { shine: .9 }); }
    else { const f = S.lit * 1.15, c = S.litC || [1, 1, 1], T = lampTint(.5); for (const q of S.rk.slice().sort((a, b) => b.y - a.y)) { if (q.done || q.crate && q.on && q.t >= 0) continue; const x = q.crate ? railX(S.rt) : q.x + q.tilt * q.z + (q.on && !q.up ? .01 * Math.sin(time * 70) : 0); LK.rocket(q.crate ? 4 : q.kind, x, q.y, q.z, q.crate ? 0 : q.tilt, q.flip, T.map(v => v * (1.25 + .25 * k)), c.map(v => f * v)); } G.solid(); }
  }
  function oddOver(k) {
    const N = mode(); if (N) { G.flush(); if (N.over) N.over(k); return; } const m = md(); if (S.blaze) { G.flush(); const P = crowAt(0, HATZ + .02); burn([P[0], P[1] - .1, P[2] + S.hop], .24, Math.min(1, S.blaze.t)); } if (m === 'clay') {
      for (const d of S.dust) { const P = G.at(d.x, 26, d.z - d.t * .4), s = view.s / 26 * (.25 + d.t * .7); G.spot(P[0], P[1], s, s, [.55, .30, .16], .30 * (1 - d.t), 'shade', 0); }
      if (S.cl === CHL[0] && S.phase === 'aim' && S.left && !me().cpu) for (const b of S.birds) if (b.t > .1) { const p = bird(b, .36 * (VMAX / q_().v)), P = G.at(p[0], 26, p[1]); G.spot(P[0], P[1], 12, 12, [0, 0, 0], .3, 'ring', 0); G.spot(P[0], P[1], 11, 11, [1, .86, .5], .7, 'ring', 0); }
    }
    if (m !== 'rocket') return; for (const a of S.stuck) if (a.i === 6 && a.t < 5 && !(a.z > .3)) burn([a.x, a.y, .03], .26, Math.min(1, 5 - a.t), dice(a.x, a.y) * 9);
    for (const p of S.sp) { const u = p.t / p.life, x = RM.cx + p.a * view.s, y = RM.cy - p.b * view.s, tw = u > .55 ? .55 + .45 * Math.sin(p.t * 60 + p.a * 999) : 1, al = (1 - u * u) * tw, h = clamp(.5 - p.t * 2.4, 0, .5), c = p.c.map(v => mix(v, 1, h)), l = view.s * .2, w = p.w * clamp(view.s / 2100, .7, 1.6) * (1.25 - u * .6); G.line(x + p.va * l * .05, y - p.vb * l * .05, x - p.va * l, y + p.vb * l, w, w * .4, c, al, 'tail', 1); G.spot(x, y, w * 1.15, w * 1.15, c.map(v => mix(v, 1, .22)), al, 'disc', 1); }
  }
  // ---- the mouse, the trackpad and the keyboard: aim, hold until the bow is all the way back (the gold), let go
  const aimAt = (X, Y) => { const f = frame(tgi()), w = RM.hit(X, Y, f.n, V.dot(f.n, f.c)), q = V.sub(w, f.c); S.aim = [V.dot(q, f.r), V.dot(q, f.u)]; S.mp = [X, Y]; };
  let breath = false;   /* the crossbow: the button holds your breath, the string is already back */
  U.hold({ can: () => mine() && !drag && (md() !== 'clay' && !(mode() && mode().many) || S.left > 0), get rate() { return q_().cross ? .3 : ({ clay: .5, rocket: .8, crow: .85, quick: .75, strings: .75 }[md()] || .95) * q_().k; }, bounce: false, get label() { return q_().cross ? 'Hold your breath' : 'Hold to draw'; }, point: aimAt, nudge: (x, y) => { const k = tg().wide ? 6.5 : odd() ? 1 : .6; S.mp = null; S.aim = [S.aim[0] + x * k, S.aim[1] + y * k]; },
    zone: () => { const Q = q_(); if (Q.cross) return null; if (mode() && mode().gold) return [mode().gold, 1]; const D = Math.min(50, far()), tol = { crow: .04, clay: .16, rocket: .12, quick: .10, strings: .3 }[md()] || .05; return [1 / (1 + tol / (4.9 * D * D / Q.v / Q.v)), 1]; }, lift: p => { if (drag) return; if (q_().cross) { breath = p > 0; if (!p) { S.full = false; S.held = 0; } return; } S.draw = p; if (!p) { S.full = false; S.held = 0; } }, go: p => { breath = false; if (!q_().cross) S.draw = p; if (!loose()) U.say('Let down', 700); } });
  const lesson = () => [
    { say: { pc: 'Point at the middle of the target, or move the sight there with the arrow keys.', touch: 'Press anywhere and pull down to draw the bow.' }, done: c => U.touch ? S.draw >= 1 : (c.a = c.a || S.aim.slice(), c.t > .8 && Math.hypot(S.aim[0] - c.a[0], S.aim[1] - c.a[1]) > .05 && Math.hypot(...S.aim) < .2) },
    { say: { pc: 'Hold the button, or Space, until the bar is full. Then let go.', touch: 'Keep holding, slide to put the sight on the middle, and lift your finger.' }, done: c => { c.n = c.n == null ? S.n[0] : c.n; return S.n[0] > c.n && S.phase === 'show'; } },
    { say: 'The sight never quite stops, so let go as it passes the middle. Take your time, but not over four seconds: then your arm shakes. Hit the red or the gold.', done: c => { c.n = c.n == null ? S.n[0] : c.n; return S.n[0] > c.n && S.phase === 'show' && S.last && S.last.pts >= 7; } },
    { say: 'Now it’s windy. Look at the flag: the arrow drifts the way it blows. Aim a few rings to the other side, and hit the red or the gold.', done: c => { if (c.n == null) { c.n = S.n[0]; S.lw = 5.2; S.w0 = 5.2; bar(); } return S.n[0] > c.n && S.phase === 'show' && S.last && S.last.pts >= 7; } },
    { say: { pc: 'At 50 meters even a little wind matters. Hit the blue or better. Then keys 1 to 4 pick the target.', touch: 'At 50 meters even a little wind matters. Hit the blue or better. The buttons at the side pick the target.' }, done: c => { if (c.n == null) { if (S.phase === 'fly') return false; S.lw = 1.8; pickTg(2); c.n = S.n[0]; } return S.n[0] > c.n && S.phase === 'show' && S.last && S.last.i === 2 && S.last.pts >= 5; } }];
  // ---- your hand: press, pull down to draw, slide to aim, let go
  const cv = U.cv;
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const p = U.spot(e); S.mp = null; if (tg().wide) { if ((md() === 'clay' || mode() && mode().many) && S.left < 1) return; aimAt(p[0], p[1] - (U.touch ? 74 : 0)); S.mp = null; } drag = { id: e.pointerId, y0: p[1], at: p, anch: null, aim: S.aim.slice(), base: S.aim.slice(), above: tg().wide }; if (U.motion.on && U.motion.can) U.motion.center(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } snd.tone(.025, 70, .3, { to: 110, type: 'triangle' }); U.hint(''); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const p = U.spot(e); drag.at = p; if (U.motion.on && U.motion.can) return; if (drag.above) { aimAt(p[0], p[1] - (U.touch ? 74 : 0)); S.mp = null; return; }
    if (!S.full && !q_().cross) { S.draw = Math.max(S.draw, clamp((p[1] - drag.y0) / Math.min(G.H * .30, Math.max(90, G.H * .17) * q_().k), 0, 1)); if (S.draw >= 1 && !drag.anch) { drag.anch = p.slice(); drag.aim = S.aim.slice(); } return; }
    if (!drag.anch) { drag.anch = p.slice(); drag.aim = S.aim.slice(); } const D = tg().y, gain = D / Math.max(1, view.s) * .55; S.aim = [drag.aim[0] + (p[0] - drag.anch[0]) * gain, drag.aim[1] - (p[1] - drag.anch[1]) * gain]; });
  const let_go = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; if (e.type === 'pointerup' && mine()) { if (!loose()) { S.draw = 0; S.full = false; S.held = 0; U.say('Let down', 700); } } else { S.draw = 0; S.full = false; } };
  cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
  function key(e) {
    if (U.free && !odd() && /^[1-4]$/.test(e.key)) { pickTg(+e.key - 1); return true; }
    if (e.isTrusted && padNow) { padNow = false; pwBar(); } if (e.key.toLowerCase() === 'b' && !U.guest) { if (!e.repeat) { U.why = undefined; pages.show(turnOf()); } return true; } const pk = Object.keys(KIT.POWERS).find(k => KIT.POWERS[k].key === e.key.toLowerCase()); if (pk && !e.repeat && arm(pk)) return true;
    if (!mine()) return false; const K = { a: 'l', d: 'r', w: 'u', s: 'd' }[e.key.toLowerCase()];
    if (K) { kd = kd || {}; kd[K] = true; const up = () => { if (kd) kd[K] = false; }; addEventListener('keyup', function f(x) { if (x.key.toLowerCase() === e.key.toLowerCase()) { up(); removeEventListener('keyup', f, true); } }, true); if (!e.repeat) { S.aim[0] += K === 'l' ? -.01 : K === 'r' ? .01 : 0; S.aim[1] += K === 'u' ? .01 : K === 'd' ? -.01 : 0; } return true; }
    return false;
  }
  // ---- the choosing screen, and the new modes
  /* the bar that fills as you draw belongs to the score of whoever is shooting; a low glass gets its own places */
  { const lay = U.layout, hb = U.$('.hb'); let low = false; U.layout = () => { const r = lay(); if (!r || !hb) return r; const p = hb.ownerDocument && U.root.querySelectorAll('.pl')[on() ? S.turn : 0], l = !U.up && G.H < 430; if (p && hb.parentNode !== p) p.append(hb); if (l !== low) U.root.classList.toggle('shrt', low = l); U.root.classList.toggle('tiny', l && G.H < 260); if (pages.up) pages.fit(); return r; }; }
  { const menu = U.menu; U.menu = (...a) => { menu(...a); const n = U.night && U.$('.mn>div.pg [data-do=nagain]'); if (n) { const b = document.createElement('button'); b.type = 'button'; b.dataset.do = 'bow'; b.innerHTML = `Your bows<small>${(two() ? [0, 1] : [0]).map(i => `${two() ? U.who[i].name + ': ' : ''}${KIT.BOWS[S.rigs[i].b].n}, ${KIT.STRENGTH[S.rigs[i].s].n}`).join(' · ')}</small>`; n.before(b); } }; }
  /* in Game night everybody shoots with their own bow too: it can be changed until their first arrow of the round */
  const two = () => U.who.length > 1 && !U.who[1].cpu && !U.net, turnOf = () => on() && two() ? S.turn : 0, open_ = i => on() && !!U.night && !S.n[i] && S.phase !== 'over', live = () => on() && !U.free && S.phase !== 'over';
  const pages = KIT.page(U, { base: B, rigs: () => rigs, turn: turnOf, names: () => on() && two() ? U.who.map(w => w.name) : ['You', 'Player 2'], late: i => U.lesson() ? 'The lesson is made for the walnut bow. This one is yours right after it.' : !live() || open_(i) ? '' : U.night ? 'This round goes on with the bow you began with.' : 'You take it from your next game on.', over: () => on() && S.phase === 'over', set(i, r) { rigs[i] = r; keep.set('archery-rig', JSON.stringify(rigs.map(tell))); snd.wake(); snd.tone(.05, 220, .10, { to: 330, type: 'triangle' }); if (r.b !== 'walnut' || r.v !== 'ring') { bowsFile(); pics(r.b); } if (r.v === 'none') bareOf(r.b); if (on() && U.free) { S.rigs = seats(); glassWork(); if (S.phase === 'aim') { S.draw = 0; S.full = false; S.shot = -9; } } else if (open_(i)) { S.rigs[i] = r; glassWork(); if (S.phase === 'aim' && rigOf(S.turn) === r) { S.draw = 0; S.full = false; S.shot = -9; } bar(); } if (U.guest && !i && o.send) o.send({ k: 'rig', r: tell(r), next: 1 }); } });
  { const menu = U.menu; U.menu = (...a) => { menu(...a); const l = U.$('.mn .pmlinks'); if (l && !U.night) { const r = rigs[0], b = document.createElement('button'); b.type = 'button'; b.dataset.do = 'bow'; b.textContent = 'Your bow'; b.title = KIT.BOWS[r.b].n + ', ' + KIT.STRENGTH[r.s].n; const at = l.querySelector('[data-do=howto]'); if (at) l.insertBefore(b, at); else l.append(b); } pwBar(); }; }
  Object.assign(MODE, KIT.modes({ get S() { return S; }, U, G, RM, snd, view, gauss, TG, KP, CHL, CHN, ringOf, base: B, small: small === 's', me, frame, at, railX, FU, dart, rollOf, toward, windTxt, windShort, bars, say: word, held: () => !!(drag || breath), over, newWind, q: q_, loose: () => { S.arm = S.arm || ''; return loose(); }, pullBack, onBeat: () => clock - lastK < .12, time: () => time, drop: () => { drag = null; breath = false; }, clear: () => { bits = []; }, push: b => bits.push(b), burn, scorch, strips: () => LK.tex('lawn', 'archery-lawn.webp', true),
    chips: (P, n) => { for (let j = 0; j < n; j++) { const a = R() * 6.2832, k = .4 + R() * 1.2; bits.push({ p: P.slice(), v: [Math.cos(a) * k, -.5 - R(), Math.sin(a) * k + .7], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 30, (R() - .5) * 30, (R() - .5) * 30], t: 0, ...(md() === 'foam' ? { m: chipJ[j % 3], c: [.78, .66, .46], s: .5 + R() * .5 } : {}) }); } }, once: f => { let v = null; return () => v || (v = f()); } }));
  return U.api({ T: { get S() { return S; }, shoot, fire, loose, sight, get view() { return view; }, bird, crowAt, railAt, now: () => time, bang, light, get rigs() { return rigs; }, set(i, b, s, v, p) { rigs[i] = KIT.rig(b, s, v, p); keep.set('archery-rig', JSON.stringify(rigs.map(tell))); if (on()) S.rigs = seats(); }, arm, special, KIT, bow, lens, mode, get clock() { return clock; }, TG, pages }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); got = ''; try { load(m); } catch (e) { need = true; } if (o.send) o.send({ k: 'rig', r: tell(rigs[0]) }); },
    hear(m) { try { if (!m || typeof m !== 'object') return lost(); const num = (v, l) => clamp(+v || 0, -l, l); if (m.k === 'ask') return U.guest ? undefined : lost(); if (m.k === 'rig' && U.net && !U.guest) { theirs = readRig(m.r); if (!m.next && !S.n[1] && S.phase !== 'over') { S.rigs[1] = theirs; if (o.send) o.send({ k: 'state', st: state() }); bar(); } } else if (m.k === 'hit') { if (!m.r || !Number.isFinite(+m.r.u) || !Number.isFinite(+m.r.v)) return lost(); if (!me().far || S.phase !== 'aim' && S.phase !== 'ready') return U.guest ? undefined : lost(); const r = m.r, i = clamp(r.i | 0, 0, 4); fire({ i, u: clamp(+r.u || 0, -4, 4), v: clamp(+r.v || 0, -4, 4), t: clamp(+r.t || .5, .2, 2), pts: clamp(r.pts | 0, 0, 10), x: !!r.x, off: !!r.off, beat: !!r.beat, who: S.turn, ...(powOn() ? { fire: r.fire ? 1 : 0, slow: r.slow ? 1 : 0, ...(Array.isArray(r.ex) ? { ex: r.ex.filter(x => x && typeof x === 'object').slice(0, 2).map(x => ({ i, u: num(x.u, 4), v: num(x.v, 4), t: clamp(+x.t || .5, .2, 2), pts: clamp(x.pts | 0, 0, 10), off: !!x.off, x: !!x.x, side: 1, ...(i === 4 ? { hit: SPOTS.includes(x.hit) ? x.hit : '', lx: num(x.lx, 2), lz: clamp(+x.lz || 0, 0, 4) } : {}) })) } : {}) } : {}), ...(r.i === 4 ? { hit: SPOTS.includes(r.hit) ? r.hit : '', lx: clamp(+r.lx || 0, -2, 2), lz: clamp(+r.lz || 0, 0, 4) } : {}) }, true); } else if (m.k === 'state' && U.guest) { if (!m.st || !Array.isArray(m.st.who)) return lost(); const now = JSON.stringify(m.st); if (now === got && /aim|ready/.test(S.phase)) return; U.seat(m.st, 1); load(m.st); got = now; const a = JSON.stringify(tell(rigs[0])), b = JSON.stringify(m.st.rig && m.st.rig[1]); if (!m.st.rig || a === b) asked = ''; else if (!S.n[0] && !S.n[1] && asked !== a + b && o.send) { asked = a + b; o.send({ k: 'rig', r: tell(rigs[0]) }); } } } catch (e) { console.warn('Archery: a message from the other side could not be read'); lost(); } } });   /* a rematch: tell the host again what you shoot with */
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Archery;
