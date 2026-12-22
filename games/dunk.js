'use strict';
/* The dunk tank at the night fair, for the Games tab. games/dunk-base.jpg is the rendered booth, -glow.jpg its bulbs and sign alone,
   -mask.jpg where the colors you pick go. Flick a softball at the round target on the arm beside the tank (harder flies flatter); a hit
   trips the seat and the sitter goes into the water. The water, the seat, the sitter, the target, the clear shield and the balls are live.
   Ten balls each: alone, against the computer (a ball each in turn), two people taking turns on this phone (five balls at a time, and the
   one sitting wears the other's color and name), or a friend at the party on theirs. Needs games/parlor.js.
   x right, y away from you, z up; meters, as in loudbox-2/games3d/dunk.py. */
const Dunk = (() => {
const { clamp, mix, ease, V, mul, pose, qMul, qAxis, qTurn, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -6.4, 1.6], at: [0, 0, 1.75], up: [0, 0, 1], tx: 1.05, ty: .85 };
const XL = -1.15, XR = .55, YF = -.55, YB = .55, ZD = .15, ZR = 1.35, ZW = 1.10, YW = .74, ZC = 3.05;   /* the tank, the water at rest, the back net, the cage top */
const XS = -.30, SY = .48, SZ = 1.74, PIV = [1.06, -.38, 2.08], RODL = .56, PX = 1.32, PY = -.30, YS = -.585, ZS = 2.62;   /* seat hinge, target pivot, post, shield */
const HAND = [.16, -5.95, 1.32], D0 = -.38 - HAND[1], BR = .048, GR = 9.81, LOFT = .14, BALLS = 10, HR = .2;
/* the challenge, for everyone throwing: the target's radius, how far it swings (on the beat), the throw line (meters; the view and the
   flight are scaled to it), how forgiving a soft or hard throw is, and the zoom of the view */
const CHL = [{ r: .29, sway: 0, d: 4.3, give: .30, zoom: 1.22 }, { r: .21, sway: 0, d: 5.6, give: .42, zoom: 1 }, { r: .18, sway: .20, d: 6.2, give: .46, zoom: .93 }, { r: .15, sway: .36, d: 7.4, give: .5, zoom: .86 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const LV = { easy: { x: .30, v: .10 }, normal: { x: .19, v: .065 }, hard: { x: .11, v: .035 }, auto: { x: .2, v: .06 } };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const PC = ['#D8452B', '#2F86D8'];   /* the colors of player 1 and 2: the sitter wears the other one's */
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
/* ---- shapes, bent at build time */
const xf = (m, f, nf) => { for (let i = 0; i < m.a.length; i += 3) { const p = f(m.a[i], m.a[i + 1], m.a[i + 2]); m.a[i] = p[0]; m.a[i + 1] = p[1]; m.a[i + 2] = p[2]; if (nf) { const n = V.norm(nf(m.n[i], m.n[i + 1], m.n[i + 2])); m.n[i] = n[0]; m.n[i + 1] = n[1]; m.n[i + 2] = n[2]; } } return m; };
const sq = (m, sx, sy, sz, o = [0, 0, 0]) => xf(m, (x, y, z) => [x * sx + o[0], y * sy + o[1], z * sz + o[2]], (x, y, z) => [x / sx, y / sy, z / sz]);
const rotX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return xf(m, (x, y, z) => [x, y * c - z * s, y * s + z * c], (x, y, z) => [x, y * c - z * s, y * s + z * c]); };
const rotY = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return xf(m, (x, y, z) => [x * c + z * s, y, -x * s + z * c], (x, y, z) => [x * c + z * s, y, -x * s + z * c]); };
const rotZ = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return xf(m, (x, y, z) => [x * c - y * s, x * s + y * c, z], (x, y, z) => [x * c - y * s, x * s + y * c, z]); };
const ball = (r, c, o, sub = 2) => sq(globe(sub, c), r, r, r, o);
const egg = (rx, ry, rz, c, o, sub = 3) => sq(globe(sub, c), rx, ry, rz, o);
/** a capsule hanging down from its joint: radius r0 at the top, r1 at the bottom, length l */
const limb = (r0, r1, l, c, seg = 14) => { const p = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / 6; p.push([r1 * Math.cos(a), -l + r1 * Math.sin(a), c]); } for (let i = 1; i <= 6; i++) { const a = Math.PI / 2 * i / 6; p.push([r0 * Math.cos(a), r0 * Math.sin(a), c]); } p[p.length - 1] = [0, r0]; return lathe(p, seg); };
/** a tube along a line of points */
function sweep(pts, r, c, n = 8) {
  const a = [], nn = [], cc = [], ix = []; pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], t = V.norm(V.sub(q, o)), u0 = Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0], b = V.norm(V.cross(t, u0)), w = V.cross(b, t), rr = typeof r === 'function' ? r(i / (pts.length - 1)) : r;
    for (let k = 0; k <= n; k++) { const g = k / n * 6.2832, d = [b[0] * Math.cos(g) + w[0] * Math.sin(g), b[1] * Math.cos(g) + w[1] * Math.sin(g), b[2] * Math.cos(g) + w[2] * Math.sin(g)]; a.push(p[0] + d[0] * rr, p[1] + d[1] * rr, p[2] + d[2] * rr); nn.push(...d); cc.push(...c); if (i < pts.length - 1 && k < n) { const j = i * (n + 1) + k; ix.push(j, j + n + 1, j + 1, j + 1, j + n + 1, j + n + 2); } } });
  return { a, n: nn, c: cc, i: ix };
}
/** a point on the face of a head of radius HR, a little out from it: x across, z up */
const face = (x, z, out = .004) => [x, -Math.sqrt(Math.max(0, HR * HR - x * x - z * z)) - out, z];
const arc = (x0, x1, z0, bend, n = 9, out) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), x = mix(x0, x1, t); return face(x, z0 + bend * (1 - 4 * (t - .5) * (t - .5)), out); });
/* ---- who sits over the water: four of them, each with a face that changes. Colors: [r, g, b, roughness]; shirt is a color the
   sitter wears unless a player's color takes its place (two players: the one sitting wears the other's) */
const WHO = [
  { name: 'Barnaby', title: 'The ringmaster', skin: [.80, .52, .38, .55], shirt: '#B3261E', pants: [.04, .04, .05, .5], shoe: [.02, .02, .02, .25], hair: [.05, .03, .02, .6], hand: [.92, .9, .86, .6], sleeve: true, hat: 'top', lines: ['Ladies and gentlemen… a miss!', 'Step right up and try again!', 'The greatest miss on earth!', 'Is that the best you’ve got?'], wet: ['My hat!', 'Splendid shot. Grr.', 'Bravo, I suppose'] },
  { name: 'Bolt', title: 'The robot', skin: [.30, .35, .40, .4], shirt: '#3E7CB8', pants: [.26, .28, .31, .35], shoe: [.12, .12, .13, .3], hair: [.25, .26, .28, .35], hand: [.40, .42, .45, .3], robot: true, lines: ['TARGET NOT FOUND', 'ERROR: NO SPLASH DETECTED', 'BEEP BOOP. MISSED.', 'CALCULATING… STILL DRY'], wet: ['WATER DETECTED', 'SHORT CIRCUIT. RUDE.', 'REBOOTING DIGNITY…'] },
  { name: 'Mittens', title: 'The grumpy cat', skin: [.86, .50, .20, .85], shirt: '#2E7D4F', pants: [.86, .50, .20, .85], shoe: [.95, .92, .86, .85], hair: [.45, .22, .06, .85], hand: [.95, .92, .86, .85], cat: true, lines: ['Hmph.', 'Not even close.', 'Wake me when you can throw.', 'Yawn.'], wet: ['I hate this job.', 'Wet. Again.', 'Unacceptable.'] },
  { name: 'Saltbeard', title: 'The pirate', skin: [.82, .56, .42, .55], shirt: '#E9E2D0', pants: [.10, .12, .22, .6], shoe: [.12, .07, .04, .4], hair: [.62, .24, .07, .7], hand: [.82, .56, .42, .55], patch: true, hat: 'tri', lines: ['Arr, ye couldn’t hit the sea from a ship!', 'Yo ho ho, missed!', 'Me parrot throws better!', 'Shiver me timbers… not.'], wet: ['Back in the briny!', 'Arr, me boots!', 'Lucky shot, landlubber'] }];
const MOUTHS = ['smirk', 'grit', 'O', 'pursed', 'frown', 'grin', 'tongue'];
function build(G, w) {
  const SK = w.skin, DK = [.06, .02, .02, .7], WH = [.95, .93, .9, .35], PK = [.85, .35, .38, .5], TINT = [1, 1, 1, w.robot ? .3 : .75], M = G.mesh, O = {};
  const lip = w.robot ? [1, .72, .25, .3] : DK;
  O.pelvis = M(egg(.17, .15, .11, w.pants, [0, 0, .09]));
  O.torso = M(lathe([[0, .02, TINT], [.15, .03, TINT], [.18, .13, TINT], [.175, .27, TINT], [.16, .39, TINT], [.13, .48, TINT], [.075, .535, TINT], [0, .55]], 28));
  O.neck = M(sq(limb(.055, .055, .08, w.robot ? w.hair : SK, 12), 1, 1, 1, [0, 0, .08]));
  const TZ = [[0, .03], [.15, .13], [.18, .27], [.175, .39], [.16, .48], [.13, .535], [.075]], tr = z => { for (let i = 1; i < 6; i++) if (z <= TZ[i][1]) return mix(TZ[i - 1][0], TZ[i][0], (z - TZ[i - 1][1]) / (TZ[i][1] - TZ[i - 1][1])); return .1; }, fr = (x, z, o = .004) => [x, -Math.sqrt(Math.max(0, tr(z) * tr(z) - x * x)) - o, z];
  const parts = [];
  if (w.hat === 'top') { parts.push(egg(.07, .012, .1, [.96, .95, .92, .5], fr(0, .36, -.004)), egg(.032, .014, .02, [.02, .02, .02, .4], fr(-.03, .45, .002)), egg(.032, .014, .02, [.02, .02, .02, .4], fr(.03, .45, .002))); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) parts.push(ball(.013, [.85, .62, .22, .25], fr(s * .085, .36 - i * .075))); }
  if (w.robot) { parts.push(egg(.09, .012, .07, [.15, .16, .18, .3], fr(0, .32, -.004))); [[-.04, .34, [.9, .2, .1, .3]], [.0, .34, [.2, .8, .3, .3]], [.04, .34, [.95, .75, .2, .3]]].forEach(([x, z, c]) => parts.push(ball(.014, c, fr(x, z, .006)))); for (const s of [-1, 1]) parts.push(ball(.01, [.7, .72, .75, .25], fr(s * .07, .25))); }
  if (w.cat) { parts.push(egg(.075, .015, .06, [.95, .92, .86, .85], fr(0, .34, -.004)), egg(.035, .015, .025, [.95, .92, .86, .85], fr(0, .14, -.004))); }
  if (w.patch) for (let i = 0; i < 5; i++) { const z = .1 + i * .08; parts.push(lathe([[tr(z) + .004, z, [.10, .12, .26, .6]], [tr(z + .035) + .004, z + .035, [.10, .12, .26, .6]], [tr(z + .035), z + .036]], 28)); }
  O.detail = parts.length ? M(join(...parts)) : null;
  /* the head, centered on its pivot; what it wears goes with it */
  const H = w.robot ? sq(globe(3, SK, (x, y, z) => 1 / Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(y), 4) + Math.pow(Math.abs(z), 4), .25)), HR * .9, HR * .85, HR * .88) : w.cat ? egg(HR * 1.1, HR, HR * .95, SK, [0, 0, 0], 4) : ball(HR, SK, [0, 0, 0], 4);
  const hx = [H];
  if (w.cat) { for (const s of [-1, 1]) { hx.push(xf(rotY(lathe([[.075, 0, SK], [.0, .12]], 16), s * -.5), (x, y, z) => [x * 1 + s * .13, y * .45 + .01, z + .13]), xf(rotY(lathe([[.045, 0, PK], [0, .08]], 12), s * -.5), (x, y, z) => [x + s * .13, y * .3 - .025, z + .14])); for (const k of [-1, 0, 1]) hx.push(sweep([[s * .07, -.2, -.05 + k * .012], [s * .14, -.2, -.045 + k * .03], [s * .22, -.17, -.04 + k * .05]], .0028, [.95, .93, .9, .4], 5)); } hx.push(egg(.1, .06, .065, [.95, .92, .86, .85], [0, -.17, -.06]), egg(.03, .02, .02, PK, [0, -.228, -.03])); }
  else if (w.robot) { hx.push(xf(lathe([[.008, 0, w.hair], [.008, .12, w.hair], [0, .121]], 10), (x, y, z) => [x, y, z + .15])); for (const s of [-1, 1]) hx.push(xf(rotY(lathe([[.045, 0, w.hair], [.045, .03, w.hair], [0, .031]], 16), s * Math.PI / 2), (x, y, z) => [x + s * .165, y, z])); hx.push(xf(rotX(lathe([[.014, 0, w.hair], [.014, .02, w.hair], [0, .021]], 8), Math.PI / 2), (x, y, z) => [x, y - .165, z - .02])); }
  else { hx.push(egg(.045, .04, .042, [Math.min(1, SK[0] * 1.08), SK[1] * .85, SK[2] * .85, .5], [0, -.2, -.02])); for (const s of [-1, 1]) hx.push(egg(.03, .02, .045, SK, [s * .19, 0, 0])); }
  if (w.hat === 'top') { for (const s of [-1, 1]) hx.push(sweep([[0, -.205, -.055], [s * .04, -.215, -.06], [s * .09, -.2, -.05], [s * .13, -.17, -.02], [s * .14, -.15, .01], [s * .12, -.15, .02]], t => .006 + .016 * Math.sin(Math.PI * Math.min(1, t * 1.25)), w.hair, 8)); for (const s of [-1, 1]) hx.push(egg(.025, .05, .07, w.hair, [s * .17, -.03, .03])); }
  if (w.patch) { hx.push(egg(.13, .09, .1, w.hair, [0, -.12, -.14]), egg(.11, .07, .08, w.hair, [0, -.15, -.17], 3)); for (const s of [-1, 1]) hx.push(sweep([[0, -.21, -.06], [s * .05, -.21, -.065], [s * .1, -.19, -.08]], .012, w.hair, 6)); hx.push(egg(.05, .014, .048, [.02, .02, .02, .5], [.066, -.19, .045]), sweep([[-.2, -.02, .11], [-.1, -.16, .12], [.02, -.2, .08], [.13, -.16, .02], [.2, -.02, -.02]], .006, [.02, .02, .02, .5], 5)); }
  if (w.robot || w.cat || w.patch) {} else hx.push(egg(.16, .14, .07, w.hair, [0, .03, .14]));
  O.head = M(join(...hx));
  if (w.hat === 'top') O.hat = M(join(lathe([[0, 0, [.03, .03, .035, .4]], [.2, 0, [.03, .03, .035, .4]], [.2, .012, [.03, .03, .035, .4]], [.115, .016, [.6, .08, .06, .5]], [.11, .06, [.03, .03, .035, .4]], [.105, .22, [.03, .03, .035, .4]], [.11, .25, [.03, .03, .035, .4]], [0, .255]], 32)));
  if (w.hat === 'tri') O.hat = M(join(sq(globe(3, [.05, .04, .04, .6], (x, y, z) => { const a = Math.atan2(y, x), k = 1 + .32 * Math.cos(3 * a + Math.PI / 2); return k; }), .24, .24, .06, [0, 0, .02]), egg(.13, .13, .11, [.05, .04, .04, .6], [0, 0, .05]), sweep(Array.from({ length: 31 }, (_, i) => { const a = i / 30 * 6.2832, k = 1 + .32 * Math.cos(3 * a + Math.PI / 2); return [Math.cos(a) * .24 * k, Math.sin(a) * .24 * k, .02]; }), .008, [.85, .62, .22, .25], 5)));
  return O;
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  let who = clamp(+keep.get('dunk-who') || 0, 0, WHO.length - 1), lastWhy;
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const seatRow = d => { const el = document.createElement('div'); el.className = 'wh'; el.innerHTML = `<p>Who’s in the tank</p><div class="lv">${WHO.map((w, i) => `<button type="button" data-do="sit:${i}"${i === who ? ' class="go"' : ''}>${w.name}<small>${w.title}</small></button>`).join('')}</div>`; const c = d.querySelector('.lv.ch'), at = c && c.previousElementSibling || d.querySelector('button'); if (at) at.before(el); else d.append(el); };
  const U = table(o, { id: 'dunk', side: true, challenge: 'Easy has a big, still target and a short throw; Hard sets it swinging to the beat; Pro makes it small, swings it wider and moves the throw line back.', onChallenge: () => bar(), looksTitle: 'Booth colors', looks: [['Fairground', '#9A1E16', '#14284A', '#FFB547'], ['Seaside', '#1F6E8A', '#E8DCC0', '#9FE8FF'], ['Circus gold', '#B8861E', '#6A1E1E', '#FFE07A'], ['Mint', '#2E8A6A', '#2E2440', '#A8FFD8'], ['Plum', '#5B2A5E', '#C9A14A', '#FF9BD0'], ['Midnight', '#1E2E5E', '#8E2A1C', '#FFD27A'], ['Lemon', '#D8B020', '#1E3A5E', '#FFF07A']],
    motion: 'Throw the phone forward like a ball: harder flies flatter. Lean it left or right to aim.', swing: s => swing(s), name: 'Dunk tank', cpu: 'Against the computer, a ball each in turn:', solo: 'By yourself, ten balls for your best', two: 'Two players: dunk your friend, five balls at a time', friend: true, colors: { pt1: '#F4F7FF', pt2: '#B8C6DA', pbg: '8,16,30', pac: '#4FC3F7', pon: '#04131E' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    menu: d => seatRow(d), press: (k, b) => { if (!k.startsWith('sit:')) return; who = clamp(+k.slice(4) || 0, 0, WHO.length - 1); keep.set('dunk-who', who); b.parentNode.querySelectorAll('.go').forEach(e => e.classList.remove('go')); b.classList.add('go'); cast(); },
    note: why => { if ((lastWhy = why) !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points, ${S.hits[0]} ${S.hits[0] === 1 ? 'dunk' : 'dunks'} from ${BALLS} balls${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.dunk .pl small{font-variant-numeric:tabular-nums}.dunk.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.dunk .wh p{margin:6px 0 6px;font-weight:600}.dunk .wh .lv{flex-wrap:wrap}.dunk .wh .lv button{flex:1 1 40%;min-height:52px;line-height:1.15;padding-top:4px}.dunk .wh small{display:block;font-size:12px;font-weight:400;opacity:.75}.dunk .tag{position:absolute;left:0;top:0;padding:3px 10px 4px;border-radius:7px;font:700 13px/1.2 system-ui,sans-serif;color:#fff;white-space:nowrap;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.25);text-shadow:0 1px 1px rgba(0,0,0,.4);will-change:transform}'; U.root.append(st);
  const tag = document.createElement('div'); tag.className = 'tag'; tag.hidden = true; U.root.insertBefore(tag, U.root.querySelector('.pb'));
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'dunk-base.jpg'), glow = G.texture(B + 'dunk-glow.jpg'), mask = G.texture(B + 'dunk-mask.jpg');
  let C = null, CW = -1; function cast() { if (CW === who && C) return; C = build(G, WHO[who]); CW = who; C.mouth = {}; limbs(WHO[who], C); }   /* the sitter's shapes, made when picked */
  let time = 0, T = .55, lastK = -9, drag = null, keyAim = null, shake = 0, flash = 0, Zm = 1;
  const fresh = () => ({ turn: 0, score: [0, 0], thrown: [0, 0], hits: [0, 0], streak: [0, 0], phase: 'free', t: 0, auto: 2 + R() * 2, cpu: null, res: null, best: best(on() ? U.challenge : 'normal'), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal' }), on = () => U && U.on();
  const best = k => +keep.get('dunk-best-' + k) || 0; S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open(), sets = () => U.mode === 'cpu' ? 1 : 5;
  /** who sits: in a game of two people, the one not throwing, in their color; otherwise the one picked, in their own */
  const sitter = () => U.on() && U.mode === 'two' && U.who.length > 1 ? { name: U.who[1 - S.turn].you ? 'You' : U.who[1 - S.turn].name, c: lin(PC[1 - S.turn]), hex: PC[1 - S.turn] } : { name: WHO[who].name, c: lin(WHO[who].shirt), hex: WHO[who].shirt };
  function bar() {
    if (!U.on()) return; const L = S.cl, n = U.who.length; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? `${S.hits[i]} ${S.hits[i] === 1 ? 'dunk' : 'dunks'}` : n < 2 || i === S.turn ? `Ball ${Math.min(BALLS, S.thrown[i] + (S.phase === 'aim' || S.phase === 'ready' ? 1 : 0))} of ${BALLS}` + (S.streak[i] > 1 ? ` · streak ${S.streak[i]}` : '') + (n < 2 && S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(L)] : '') : S.thrown[i] >= BALLS ? 'Done' : 'Next', on: n > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.thrown[S.turn] > 1 ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : U.touch ? 'Flick a ball at the round target. A harder flick flies flatter.' : 'Flick at the target with the mouse: harder flies flatter. Or aim with the arrows and hold space.');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), thrown: S.thrown.slice(), hits: S.hits.slice(), streak: S.streak.slice(), phase: S.phase === 'over' ? 'over' : 'ready', sit: who });
  function load(m) { S.turn = m.turn ? 1 : 0; const g = (a, hi) => (a || [0, 0]).slice(0, 2).map(v => clamp(v | 0, 0, hi)); S.score = g(m.score, 99999); S.thrown = g(m.thrown, BALLS); S.hits = g(m.hits, BALLS); S.streak = g(m.streak, BALLS); if (m.sit != null) { who = clamp(m.sit | 0, 0, WHO.length - 1); cast(); } S.phase = m.phase === 'over' ? 'over' : 'ready'; S.cl = CHL[U.ch()]; S.ck = U.challenge; S.t = 0; { const w = sitter(); if (w.name !== Q.wear.name || w.hex !== Q.wear.hex) swapTo(w); } bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your throw' : me().name, 1000); }
  function start() { S = fresh(); S.phase = 'ready'; drag = null; keyAim = null; balls.length = 0; swapTo(sitter(), true); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? `${U.who[0].name} throws first` : 'Ready', 1100); }
  function stop() { S = fresh(); drag = null; keyAim = null; swapTo(sitter(), true); tag.hidden = true; }
  // ---- the target on its arm: it swings on the beat at Hard and Pro, and a hit knocks it back
  const Tg = { ph: 0, k: 0, kv: 0 }, swayA = () => S.cl.sway, tgt = (ahead = 0) => { const a = swayA() * Math.sin(Tg.ph + ahead / T * Math.PI), k = Tg.k; return [PIV[0] + RODL * Math.sin(a) * Math.cos(k), PIV[1] + RODL * Math.sin(k), PIV[2] - RODL * Math.cos(a) * Math.cos(k)]; };
  // ---- a throw: where it was aimed across, and how hard; the flight is the same on both phones of a party
  const scale = () => D0 / S.cl.d;   /* the booth is where it is; a farther throw line is the same throw, scaled down to it */
  function ideal(x) { const c = scale(), d = Math.hypot(x - HAND[0], PIV[1] - HAND[1]) / c, dz = (PIV[2] - RODL - HAND[2]) / c, k = Math.cos(LOFT); return Math.sqrt(GR * d * d / (2 * k * k * Math.max(.05, d * Math.tan(LOFT) - dz))); }
  function launchOf(x, v) { const c = scale(), u = [x - HAND[0], PIV[1] - HAND[1]], l = Math.hypot(u[0], u[1]), vh = v * c * Math.cos(LOFT); return { v: [vh * u[0] / l, vh * u[1] / l, v * c * Math.sin(LOFT)], g: GR * c }; }
  const balls = [];
  function toss(x, v) { if (S.phase !== 'aim') return; const s = launchOf(clamp(x, -2.5, 3), clamp(v, 3, 45)); if (U.net && o.send) o.send({ k: 'throw', s }); fly(s); }
  function fly(s, far) {
    S.phase = 'fly'; S.t = 0; drag = null; keyAim = null; S.cpu = null; if (U.on()) S.thrown[S.turn]++; while (balls.length > 6) balls.shift();
    const b = { p: HAND.slice(), o: HAND.slice(), v: s.v.map(x => clamp(+x || 0, -60, 60)), g: clamp(+s.g || GR, 3, 20), q: [0, 0, 0, 1], w: [-22, 3, 0], t: 0, mode: 'fly', done: false, al: 1 };
    b.local = !far; balls.push(b); bar(); snd.wake(); snd.noise(.09, 700, .16, { to: 2200, q: 1.1, atk: .02 }); if (U.touch && navigator.vibrate && !far && !me().cpu && U.on()) navigator.vibrate(12); U.hint(''); Q.nerve = 1;
  }
  function clunk(k, hi) { if (k < .3) return; const g = clamp(k / 6, .1, 1); if (hi) { snd.tone(.16 * g, 300, .09, { type: 'triangle', to: 220 }); snd.noise(.10 * g, 1600, .05); } else { snd.noise(.22 * g, 260, .12, { type: 'lowpass', to: 90 }); snd.tone(.14 * g, 130, .1, { to: 70 }); } }
  function step(b, h) {
    const p = b.p, v = b.v, y0 = p[1]; v[2] -= b.g * h; for (let i = 0; i < 3; i++) p[i] += v[i] * h; b.t += h;
    if (b.mode === 'float') return;
    if (!b.done) { const c = tgt(), r = S.cl.r; if (y0 < c[1] && p[1] >= c[1]) { const d = Math.hypot(p[0] - c[0], p[2] - c[2]); if (d < r + BR * .5) { b.done = true; v[1] = -Math.abs(v[1]) * .22; v[0] *= .4; v[2] = Math.abs(v[2]) * .3 + .5; Tg.kv += 7 + Math.abs(v[1]) * 2; if (b.local) decide(true, d < r * .34); } } }
    if (y0 < YS && p[1] >= YS && p[0] > XL + .03 && p[0] < XR - .03 && p[2] > ZR + .03 && p[2] < ZS) { p[1] = YS - .001; clunk(v[1], true); v[1] *= -.3; v[0] *= .6; Q.flinch = 1; poke(p[0], YF + .1, -.02, .2); }
    if (y0 < YF && p[1] >= YF && p[0] > XL - .03 && p[0] < XR + .03 && p[2] < ZR + .03 && p[2] > ZD) { p[1] = YF - .001; clunk(v[1], false); v[1] *= -.25; poke(p[0], YF + .05, -.03, .25); }
    const dx = p[0] - PX, dy = p[1] - PY, dp = Math.hypot(dx, dy); if (dp < .05 + BR && p[2] < 2.18) { const n = [dx / dp, dy / dp], vn = v[0] * n[0] + v[1] * n[1]; if (vn < 0) { v[0] -= 1.6 * vn * n[0]; v[1] -= 1.6 * vn * n[1]; snd.tone(.10, 1180, .18, { type: 'triangle' }); } p[0] = PX + n[0] * (.05 + BR); p[1] = PY + n[1] * (.05 + BR); }
    if (p[1] > YW - .04 - BR) { p[1] = YW - .04 - BR; if (v[1] > 0) { snd.noise(.05 * clamp(v[1] / 5, 0, 1), 500, .14, { type: 'lowpass' }); v[1] *= -.12; v[0] *= .4; v[2] *= .4; } }
    const inTank = p[0] > XL + .04 && p[0] < XR - .04 && p[1] > YF + .03 && p[1] < YB - .03;
    if (inTank && p[2] < ZW + BR * .3 && v[2] < 0 && p[2] > ZW - .4) { b.mode = 'float'; v[0] *= .2; v[1] *= .2; v[2] = 0; p[2] = ZW; splash(p[0], p[1], .25, 10); }
    const gz = Math.abs(p[0]) < 1.75 && p[1] > -.86 && p[1] < .85 ? ZD : 0; if (!inTank && p[2] < gz + BR) { p[2] = gz + BR; if (v[2] < 0) { if (v[2] < -1) clunk(-v[2], false); v[2] *= -.32; } const f = Math.exp(-h * 2.5); v[0] *= f; v[1] *= f; b.w = [-v[1] / BR, v[0] / BR, 0]; }
    if (!b.done && (p[1] > PIV[1] + .35 || v[1] < 0 && b.t > .1 || b.t > 2.5)) { b.done = true; if (b.local) decide(false); }
  }
  function decide(hit, bull) {   /* the thrower's phone says how it went; the other phone hears it */
    if (!U.on()) return apply({ hit, bull, pts: 0, dbl: false }); const i = S.turn, k = hit ? S.streak[i] : 0, dbl = hit && Q.dance > 0;
    const r = { hit, bull: !!bull, pts: hit ? (10 + 5 * Math.min(k, 4) + (bull ? 5 : 0)) * (dbl ? 2 : 1) : 0, dbl }; if (U.net && o.send) o.send({ k: 'res', r }); apply(r);
  }
  const ding = () => { [[1046, .16, .9], [1568, .08, .7], [2093, .05, .5]].forEach(([f, v, l]) => snd.tone(v, f, l, { type: 'sine', atk: .003 })); snd.noise(.14, 900, .06); };
  function apply(r) {
    S.res = r; S.t = 0; const i = S.turn;
    if (U.on()) { if (r.hit) { S.score[i] += r.pts; S.hits[i]++; S.streak[i]++; } else S.streak[i] = 0; bar(); }
    if (r.hit) { ding(); flash = 1; dunk(); S.phase = 'dunk'; if (U.on()) { U.say(r.dbl ? `Double! +${r.pts}` : r.bull ? `Bullseye! +${r.pts}` : `Splash! +${r.pts}`, 1700, true); if (S.streak[i] > 1) setTimeout(() => { if (U.on()) U.say(`${S.streak[i]} in a row`, 900); }, 1500); } if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate([20, 30, 40]); }
    else { S.phase = 'show'; taunt(); snd.tone(.06, 880, .35, { to: 440, type: 'sine', at: .2 }); }
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length; if (S.thrown.slice(0, n).every(v => v >= BALLS)) return over();
    let t = S.turn; if (n > 1 && (S.thrown[t] >= BALLS || S.thrown[t] % sets() === 0) && S.thrown[1 - t] < BALLS) t = 1 - t; S.turn = t; S.phase = 'ready'; S.t = 0;
    const w = sitter(); if (w.name !== Q.wear.name || w.hex !== Q.wear.hex) swapTo(w); bar(); if (n > 1) U.say(me().you && U.net ? 'Your throw' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('dunk-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1800 : 900);
  }
  function cpuTick(dt) {
    if (!S.cpu) { const L = LV[U.on() ? U.level : 'auto'] || LV.normal; S.cpu = { t: 0, wind: 1.1 + R() * .7, ex: gauss() * L.x, ev: gauss() * L.v }; }
    const c = S.cpu; c.t += dt; Q.nerve = Math.max(Q.nerve, clamp(c.t / c.wind, 0, 1)); if (c.t < c.wind) return;
    const fl = 5.6 / (ideal(PIV[0]) * scale()), x = tgt(fl)[0] + c.ex; toss(x, ideal(x) * (1 + c.ev));
  }
  // ---- the sitter: where they are, what they are doing, and the pose and face that follow from it
  const Q = { st: 'sit', t: 0, p: [XS, .2, SZ], v: [0, 0, 0], seat: 0, nerve: 0, flinch: 0, taunt: 0, dance: 0, soak: 0, shake: 0, spin: 0, wet: 0, wear: { name: '', c: [1, 1, 1], hex: '#fff' }, next: null, hat: { on: 1, p: [0, 0, 0], v: [0, 0, 0], a: 0 }, P: null, mouth: 'smirk', beck: 3, li: 0 };
  function swapTo(w, now) { if (now || !U.on()) { Q.wear = w; Q.spin = 0; Q.next = null; } else { Q.next = w; Q.spin = 1; if (U.on()) setTimeout(() => { if (U.on()) U.say(`${w.name === 'You' ? 'You take' : w.name + ' takes'} the seat`, 1200); }, 350); } }
  function taunt() { Q.taunt = 1.9; Q.beck = 4 + R() * 3; const L = WHO[who].lines; if (U.on()) setTimeout(() => { if (U.on() && S.phase !== 'over') U.say(L[Q.li++ % L.length], 1500); }, 250); }
  function dunk() { Q.st = 'drop'; Q.t = 0; Q.v = [0, -.5, .4]; Q.wet = 0; Q.taunt = 0; Q.dance = 0; Q.soak = 0; Q.nerve = 0; shake = .6; snd.noise(.22, 220, .14, { type: 'lowpass', to: 80 }); snd.tone(.1, 90, .2, { to: 50 }); }
  const Q0 = { lean: .08, roll: 0, yaw: 0, nod: 0, ht: 0, hy: 0, aLr: .3, aLs: .28, aLe: .3, aRr: .3, aRs: .28, aRe: .3, lLp: -1.5, lLk: 1.45, lRp: -1.5, lRk: 1.45, lid: .55, pup: 1, blz: 0, blt: 0, brz: 0, brt: 0, lx: 0, lz: 0 };
  function aim(dt, m) {   /* what the sitter wants to look like now */
    const P = Object.assign({}, Q0), t = time, k = m.kick || 0; let mouth = 'smirk'; const sw = Math.sin(t * 2.6) * .22;
    P.lLk += sw; P.lRk -= sw;
    if (Q.st === 'sit') {
      P.lean = .14; P.ht = .1; P.lid = .5; P.blz = .014; P.blt = -.15; P.brt = .12; P.lx = .25;   /* smug: leaning back, one brow up */
      if (Q.beck < .9 && Q.beck > 0) { const w = Math.sin((.9 - Q.beck) * 14); P.aRr = 1.25; P.aRs = .35; P.aRe = 1.3 + .5 * w; P.hy = -.1; mouth = 'grin'; }
      if (Q.nerve > .35) { const j = Math.sin(t * 47) * .012 * Q.nerve; Object.assign(P, { lean: .3, nod: -.05, ht: j * 4, aLr: -.1, aLs: .42, aLe: .1, aRr: -.1, aRs: .42, aRe: .1, lLp: -1.85, lLk: 2.0 + j * 8, lRp: -1.85, lRk: 2.0 - j * 8, lid: 1, pup: .55, blz: .022, blt: .4, brz: .022, brt: .4, lx: .55, lz: -.1 }); mouth = 'grit'; }
      if (Q.taunt > 0) { const w = Math.sin(t * 13); Object.assign(P, { lean: .02, roll: .08 * Math.sin(t * 6), aLr: .9, aLs: 1.25, aLe: .5 + .4 * w, aRr: .9, aRs: 1.25, aRe: .5 - .4 * w, ht: .14 * Math.sin(t * 6), lid: .85, blz: .02, blt: .1, brz: .02, brt: .1, lx: 0 }); mouth = 'tongue'; }
      if (Q.dance > 0) { const b = Tg.ph, u = Math.sin(b); Object.assign(P, { lean: .05, roll: .16 * u, nod: .18 * k - .05, ht: -.12 * u, aLr: 2.6 + .45 * u, aLs: .5, aLe: .5, aRr: 2.6 - .45 * u, aRs: .5, aRe: .5, lLp: -1.5 - .3 * Math.max(0, u), lRp: -1.5 - .3 * Math.max(0, -u), lid: .75, blz: .015, brz: .015, lx: 0 }); mouth = 'grin'; }
      if (Q.soak > 0) { Object.assign(P, { lean: -.06, nod: .2, ht: -.06, aLr: .05, aLs: .1, aLe: .1, aRr: .05, aRs: .1, aRe: .1, lid: .32, blz: -.006, blt: -.3, brz: -.006, brt: -.3, lx: 0, lz: -.3 }); mouth = 'frown'; if (Q.soak < .5) { P.hy = .55 * Math.sin(t * 38); P.lid = .1; } }
      if (Q.flinch > 0) { P.lean += .25 * Q.flinch; P.lid = .05; P.aLr = 1.2; P.aRr = 1.2; P.aLe = 1.8; P.aRe = 1.8; mouth = 'grit'; }
    } else if (Q.st === 'drop') { const w = Math.sin(t * 21); Object.assign(P, { lean: -.1, aLr: 2.7 + .4 * w, aLs: .7, aLe: .4, aRr: 2.7 - .4 * w, aRs: .7, aRe: .4, lLp: -1.9, lLk: .5, lRp: -1.9, lRk: .6, lid: 0, blz: .03, blt: .3, brz: .03, brt: .3, lz: .3 }); mouth = 'O'; }
    else if (Q.st === 'under') { const w = Math.sin(t * 9); Object.assign(P, { lean: -.2, nod: -.2, aLr: 2.2 + .6 * w, aLs: .9, aLe: .6, aRr: 2.2 - .6 * w, aRs: .9, aRe: .6, lLp: -2.0, lLk: 2.3 + .3 * w, lRp: -2.0, lRk: 2.3 - .3 * w, lid: 0, blz: .02, blt: .25, brz: .02, brt: .25 }); mouth = 'pursed'; }
    else if (Q.st === 'up') { const w = Math.sin(t * 7); Object.assign(P, { lean: 0, aLr: 1.2 + .5 * w, aLs: 1.1, aLe: .9, aRr: 1.2 - .5 * w, aRs: 1.1, aRe: .9, lLp: -1.0 + .25 * w, lLk: 2.2, lRp: -1.0 - .25 * w, lRk: 2.2, lid: .35, blz: -.004, blt: -.25, brz: -.004, brt: -.25, lz: 0 }); mouth = Q.t < .5 ? 'O' : 'frown'; }
    else if (Q.st === 'climb') { const w = Math.sin(t * 9); Object.assign(P, { lean: -.05, aLr: 2.3 + .5 * w, aLs: .25, aLe: .7, aRr: 2.3 - .5 * w, aRs: .25, aRe: .7, lLp: -.4 - .4 * Math.max(0, w), lLk: .5 + .6 * Math.max(0, w), lRp: -.4 - .4 * Math.max(0, -w), lRk: .5 + .6 * Math.max(0, -w), lid: .3, blz: -.006, blt: -.3, brz: -.006, brt: -.3, nod: .1 }); mouth = 'frown'; if (Q.t > 1.25) Object.assign(P, { lLp: -1.5, lLk: 1.45, lRp: -1.5, lRk: 1.45, aLr: .3, aRr: .3 }); }
    if (Q.spin > 0) P.yaw = (1 - Q.spin) * 6.2832;
    Q.mouth = mouth; return P;
  }
  const goTo = (p, q, r) => { for (let i = 0; i < 3; i++) Q.p[i] = mix(Q.p[i], q[i], r); };
  function sitTick(dt, m) {
    Q.t += dt; const e = r => 1 - Math.exp(-dt * r); Q.flinch = Math.max(0, Q.flinch - dt * 3); Q.taunt -= dt; Q.dance -= dt; Q.beck -= dt; if (Q.beck < -.3) Q.beck = 4 + R() * 4;
    const was = Q.soak; Q.soak = Math.max(0, Q.soak - dt); if (was >= .5 && Q.soak < .5) { const hd = headAt(); for (let i = 0; i < 26; i++) { const a = R() * 6.2832; drops.push({ p: [hd[0] + Math.cos(a) * .2, hd[1] + Math.sin(a) * .2, hd[2] + (R() - .3) * .15], v: [Math.cos(a) * (1.5 + R() * 1.5), Math.sin(a) * (1.5 + R()), .6 + R() * 1.4], r: .006 + R() * .008 }); } snd.noise(.05, 2600, .3, { type: 'highpass' }); }
    if (Q.spin > 0) { const s0 = Q.spin; Q.spin = Math.max(0, Q.spin - dt / 1.1); if (s0 > .5 && Q.spin <= .5 && Q.next) { Q.wear = Q.next; Q.next = null; } }
    Q.nerve = Math.max(0, Q.nerve - dt * 1.6); if (drag || keyAim && keyAim.at) Q.nerve = 1; if (balls.some(b => b.mode === 'fly' && !b.done)) Q.nerve = 1;
    if (Q.st === 'sit') { goTo(0, [XS, .2, SZ], e(6)); Q.seat = mix(Q.seat, 0, e(8)); if (m.onDrop && (U.on() || R() < .5)) { Q.dance = 6.5; if (U.on() && S.phase !== 'over') U.say('Double points while they dance!', 1600); } }
    else if (Q.st === 'drop') { Q.seat = Math.min(1.4, Q.seat + dt * 9); Q.v[2] -= GR * dt; for (let i = 0; i < 3; i++) Q.p[i] += Q.v[i] * dt;
      if (!Q.wet && Q.p[2] < ZW + .12) { Q.wet = 1; splash(Q.p[0], Q.p[1] - .05, 1, 70); hatOff(); }
      if (Q.wet) { const f = Math.exp(-dt * 6); Q.v = Q.v.map(v => v * f); } if (Q.p[2] < ZW - .3) { Q.st = 'under'; Q.t = 0; } }
    else if (Q.st === 'under') { Q.p[2] = mix(Q.p[2], .42, e(4)); Q.p[1] = mix(Q.p[1], .05, e(2)); if (R() < dt * 45) bubble(Q.p[0] + (R() - .5) * .3, Q.p[1] + (R() - .5) * .2, Q.p[2] + .2 + R() * .6, .006 + R() * .016); if (Q.t > .8) { Q.st = 'up'; Q.t = 0; Q.spat = 0; } }
    else if (Q.st === 'up') { Q.p[2] = mix(Q.p[2], ZW - .56 + .03 * Math.sin(time * 3.2), e(3)); if (Q.t > .1 && Q.t < .7 && R() < dt * 25) poke(Q.p[0] + (R() - .5) * .5, Q.p[1] + (R() - .5) * .3, -.25, .12); if (!Q.spat && Q.t > .45) { Q.spat = 1; spit(); } if (Q.t > 1.15) { Q.st = 'climb'; Q.t = 0; } }
    else if (Q.st === 'climb') { if (Q.t > .25) Q.seat = mix(Q.seat, 0, e(5)); const L = [XR - .24, .3];
      if (Q.t < .5) { goTo(0, [L[0], L[1], ZW - .56], e(5)); if (R() < dt * 20) poke(Q.p[0], Q.p[1], -.18, .15); }
      else if (Q.t < 1.25) { const u = ease((Q.t - .5) / .75); Q.p[0] = L[0]; Q.p[1] = L[1]; Q.p[2] = mix(ZW - .56, SZ + .1, u); if (Q.t < .8 && R() < dt * 30) poke(L[0], L[1], -.2, .14); }
      else { goTo(0, [XS, .2, SZ], e(9)); }
      if (Q.t > 1.75) { Q.st = 'sit'; Q.t = 0; Q.soak = 2.3; } }
    const H = Q.hat; if (!H.on) { H.v[2] -= GR * dt; for (let i = 0; i < 3; i++) H.p[i] += H.v[i] * dt; const inT = H.p[0] > XL + .1 && H.p[0] < XR - .1, wz = ZW + hAt(H.p[0], H.p[1]) + .01; if (inT && H.p[2] < wz) { H.p[2] = wz; H.v = [H.v[0] * .9 + (R() - .5) * .02, H.v[1] * .9, 0]; H.a += dt * .4; } H.p[0] = clamp(H.p[0], XL + .12, XR - .12); H.p[1] = clamp(H.p[1], YF + .12, YB - .12); if (Q.st === 'climb' && Q.t > .3) { H.on = .001; } }
    else if (H.on < 1) H.on = Math.min(1, H.on + dt * 2.2);
    if ((Q.soak > .5 || Q.st === 'up' || Q.st === 'climb') && R() < dt * 9) { const hd = headAt(); drops.push({ p: [hd[0] + (R() - .5) * .25, hd[1] - .05 + (R() - .5) * .1, hd[2] - .1 - R() * .3], v: [0, 0, -.2], r: .005 + R() * .005 }); }
    if (Q.st === 'sit' && R() < dt * 2) { for (const s of feet) if (s[2] < ZW + .03) poke(s[0], s[1], -.08, .1); }
  }
  function hatOff() { const H = Q.hat; if (!C || !C.hat) return; const hd = headAt(); H.on = 0; H.p = [hd[0], hd[1], hd[2] + .25]; H.v = [(R() - .5) * .6, -.2, 1.6]; H.a = 0; }
  function spit() { const hd = headAt(); for (let i = 0; i < 14; i++) drops.push({ p: [hd[0], hd[1] - .2, hd[2] - .07], v: [(R() - .5) * .25, -1.3 - R() * .8, 1.3 + R() * .6], r: .006 + R() * .006 }); snd.noise(.06, 1800, .18, { type: 'bandpass', q: 2 }); }
  // ---- the water: a sheet of heights that ripples (the wave equation, coarse), the drops in the air and the bubbles under it
  const NX = 34, NY = 12, WX0 = XL + .02, WX1 = XR - .02, WY0 = YF + .012, WY1 = YB - .015, dX = (WX1 - WX0) / (NX - 1), dY = (WY1 - WY0) / (NY - 1);
  const hh = new Float32Array(NX * NY), hv = new Float32Array(NX * NY), drops = [], bubs = [], crowns = [], foam = [], marks = [], feet = [[0, 0, 9], [0, 0, 9]];
  function hAt(x, y) { const fx = clamp((x - WX0) / dX, 0, NX - 1.001), fy = clamp((y - WY0) / dY, 0, NY - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * NX + i; return mix(mix(hh[k], hh[k + 1], u), mix(hh[k + NX], hh[k + NX + 1], u), v); }
  function poke(x, y, amt, rad) { const r2 = rad * rad; for (let j = 0; j < NY; j++) { const yy = WY0 + j * dY - y; if (yy * yy > r2 * 6) continue; for (let i = 0; i < NX; i++) { const xx = WX0 + i * dX - x, d2 = xx * xx + yy * yy; if (d2 < r2 * 6) hv[j * NX + i] += amt * Math.exp(-d2 / r2); } } }
  function waterStep(dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, c2 = 1.3 * 1.3, ix = 1 / (dX * dX), iy = 1 / (dY * dY);
    for (let s = 0; s < n; s++) { for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, c = hh[k], l = i ? hh[k - 1] : c, r = i < NX - 1 ? hh[k + 1] : c, u = j ? hh[k - NX] : c, d = j < NY - 1 ? hh[k + NX] : c; hv[k] = (hv[k] + c2 * ((l + r - 2 * c) * ix + (u + d - 2 * c) * iy) * h) * (1 - 1.1 * h) - c * .25 * h; } for (let k = 0; k < hh.length; k++) hh[k] = clamp(hh[k] + hv[k] * h, -.14, .14); }
  }
  const inTank = (x, y) => x > WX0 && x < WX1 && y > WY0 && y < WY1;
  function splash(x, y, k, n) {
    poke(x, y, -1.6 * k, .16 + .14 * k); crowns.push({ x, y, t: 0, k }); for (let i = 0; i < 3 * k + 1; i++) foam.push({ x: x + (R() - .5) * .4 * k, y: y + (R() - .5) * .25 * k, r: .08 + R() * .14 * k, t: 0, life: 1.4 + R() * 1.6 });
    for (let i = 0; i < n; i++) { const a = R() * 6.2832, u = (.6 + R()) * (1 + k * 1.3), up = (2.2 + R() * 2.8) * (.45 + .55 * k); drops.push({ p: [x + Math.cos(a) * .15 * k, y + Math.sin(a) * .1 * k, ZW + .02], v: [Math.cos(a) * u * .55, Math.sin(a) * u * .45 - .25 * k, up], r: (.007 + R() * .014) * (.6 + .4 * k) }); }
    if (k > .5) { snd.noise(.34, 900, .7, { type: 'lowpass', to: 160, atk: .01 }); snd.noise(.16, 3200, .55, { type: 'highpass', atk: .01 }); snd.tone(.12, 140, .3, { to: 60 }); for (let i = 0; i < 6; i++) snd.tone(.03, 420 + R() * 500, .07, { to: 900 + R() * 600, at: .35 + i * .09 }); }
    else { snd.noise(.10, 1400, .25, { type: 'lowpass', to: 300 }); snd.tone(.04, 500, .08, { to: 900, at: .05 }); }
  }
  function bubble(x, y, z, r) { if (bubs.length < 70) bubs.push({ p: [x, y, z], r, w: R() * 6, t: 0 }); }
  function fxTick(dt, m) {
    waterStep(dt); if (m.onKick && (m.bass || 0) > .4) poke(WX0 + R() * (WX1 - WX0), WY0 + R() * (WY1 - WY0), -.06 * (m.bass || 0), .1);
    if (R() < dt * .6) bubble(WX0 + .1 + R() * (WX1 - WX0 - .2), WY0 + .1 + R() * (WY1 - WY0 - .2), ZD + .04, .004 + R() * .006);
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.v[2] -= GR * dt; for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; const wet = inTank(d.p[0], d.p[1]); if (wet && d.p[2] < ZW + hAt(d.p[0], d.p[1]) && d.v[2] < 0) { poke(d.p[0], d.p[1], -d.r * 9, .07); drops.splice(i, 1); } else if (!wet && d.p[2] < (Math.abs(d.p[0]) < 1.75 && d.p[1] > -.86 ? ZD : 0) + .003) { if (marks.length < 40 && d.r > .008) marks.push({ x: d.p[0], y: d.p[1], z: Math.abs(d.p[0]) < 1.75 && d.p[1] > -.86 ? ZD : 0, r: d.r * 5, t: 0 }); drops.splice(i, 1); } }
    while (drops.length > 160) drops.shift();
    for (let i = bubs.length - 1; i >= 0; i--) { const b = bubs[i]; b.t += dt; b.p[2] += (.25 + b.r * 14) * dt; b.p[0] += Math.sin(b.t * 9 + b.w) * .05 * dt; if (b.p[2] > ZW + hAt(b.p[0], b.p[1]) - b.r) { poke(b.p[0], b.p[1], -.05 - b.r * 4, .06); if (b.r > .01) snd.tone(.012, 700 + R() * 500, .05, { to: 1400 }); bubs.splice(i, 1); } }
    for (const c of crowns) c.t += dt; while (crowns.length && crowns[0].t > .7) crowns.shift(); for (const f of foam) f.t += dt; for (let i = foam.length - 1; i >= 0; i--) if (foam[i].t > foam[i].life) foam.splice(i, 1); for (const k of marks) k.t += dt; while (marks.length && marks[0].t > 9) marks.shift();
  }
  // ---- the live shapes
  const T3 = p => pose(p, [0, 0, 0, 1]), Rx = a => pose([0, 0, 0], qAxis(1, 0, 0, a)), Ry = a => pose([0, 0, 0], qAxis(0, 1, 0, a)), Rz = a => pose([0, 0, 0], qAxis(0, 0, 1, a)), Mx = (...m) => m.reduce((a, b) => mul(a, b)), Sc = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]), I4 = T3([0, 0, 0]);
  const WH = [.95, .93, .9, .35], SBC = [.88, .85, .72, .6], SEAMC = [.72, .1, .08, .6];
  const ballM = G.mesh(globe(3, (x, y, z) => { const d = Math.abs(z - .55 * (x * x - y * y)), k = clamp((d - .03) / .03, 0, 1); return [0, 1, 2, 3].map(i => mix(SEAMC[i], SBC[i], k)); }));
  const RD = [.72, .07, .05, .4], WT = [.92, .9, .84, .4], RIM = [.6, .62, .64, .25];
  const discM = G.mesh(join(rotX(lathe([[0, -.13, [.1, .1, .11, .5]], [1, -.13, RIM], [1, .04, RD], [.80, .04, WT], [.60, .04, RD], [.40, .04, WT], [.20, .04, RD], [0, .04]], 48), Math.PI / 2), sq(globe(2, [.85, .62, .22, .25]), .06, .06, .06, [0, .02, 0])));
  const rodM = G.mesh(join(limb(.014, .014, RODL - .05, [.6, .62, .64, .3], 10), egg(.035, .05, .035, [.08, .08, .09, .4], [0, 0, 0]))), seatM = G.mesh(join(crate(.34, .25, .028, [.30, .17, .08, .6], [0, -.25, 0]), crate(.33, .02, .012, [.16, .09, .04, .6], [0, -.1, -.036]), crate(.33, .02, .012, [.16, .09, .04, .6], [0, -.38, -.036]), crate(.345, .012, .03, [.55, .08, .05, .4], [0, -.505, 0])));
  const dropM = G.mesh(globe(1, [.82, .93, .97, .04])), panelM = G.mesh(crate(.5, .5, .5, [.85, .92, .95, .05])), crownM = G.mesh(lathe([[.55, 0, [.85, .94, .97, .05]], [.75, .45, [.85, .94, .97, .05]], [1, 1, [.85, .94, .97, .05]], [1.04, 1]], 28));
  const lidG = (r, c) => xf(globe(3, c), (x, y, z) => [x * r, y * r, Math.max(0, z) * r], (x, y, z) => [x, y, Math.max(0, z) + (z < 0 ? .0 : 0)]);
  function limbs(w, O) {
    const M = G.mesh, TW = [1, 1, 1, w.robot ? .3 : .75], sl = w.robot ? w.skin : TW;
    O.thigh = M(limb(.075, .066, .24, w.pants)); O.shin = M(join(limb(.064, .056, .26, w.pants), egg(.07, .115, .055, w.shoe, [0, -.05, -.3])));
    O.upper = M(limb(.058, .052, .2, sl)); O.upTint = !w.robot; O.fore = M(join(limb(.052, .046, .18, w.sleeve || w.patch ? TW : w.skin), ball(.055, w.hand, [0, 0, -.205]), w.sleeve ? lathe([[.056, -.15, [.95, .93, .9, .5]], [.056, -.12, [.95, .93, .9, .5]], [.0, -.12]], 14) : { a: [], n: [], c: [], i: [] })); O.foreTint = !!(w.sleeve || w.patch);
    O.eye = M(ball(.044, w.robot ? [1, .85, .45, .2] : WH, [0, 0, 0], 3)); O.pupil = M(ball(.021, w.robot ? [.15, .08, .02, .3] : [.03, .02, .02, .1], [0, 0, 0], 2)); O.lid = M(lidG(.048, w.robot ? w.hair : w.skin)); O.brow = M(crate(.042, .012, w.robot ? .008 : .011, w.hair));
    O.mz = w.cat ? [0, -.035, -.04] : [0, 0, 0];
  }
  function mouthM(k) {
    if (C.mouth[k]) return C.mouth[k]; const w = WHO[who], DK = w.robot ? [1, .7, .25, .3] : [.08, .02, .02, .7], LP = w.robot ? [1, .7, .25, .3] : [w.skin[0] * .72, w.skin[1] * .45, w.skin[2] * .45, .45], PK = [.88, .36, .40, .5], el = (rx, rz, z0, n = 16) => Array.from({ length: n + 1 }, (_, i) => face(rx * Math.cos(i / n * 6.2832), z0 + rz * Math.sin(i / n * 6.2832), .006));
    let m; if (k === 'smirk') m = sweep(Array.from({ length: 10 }, (_, i) => { const t = i / 9; return face(mix(-.055, .062, t), -.09 + .032 * t * t); }), .009, DK, 6);
    else if (k === 'grit') m = join(sq(globe(2, WH), .058, .014, .024, face(0, -.085, -.006)), sweep(el(.058, .024, -.085), .006, DK, 5), sweep([face(-.02, -.106, .008), face(-.02, -.064, .008)], .003, DK, 4), sweep([face(.02, -.106, .008), face(.02, -.064, .008)], .003, DK, 4), sweep([face(-.056, -.085, .008), face(.056, -.085, .008)], .003, DK, 4));
    else if (k === 'O') m = join(sq(globe(2, DK), .03, .016, .04, face(0, -.09, -.008)), sweep(el(.032, .042, -.09), .008, LP, 5));
    else if (k === 'pursed') m = join(sq(globe(2, DK), .014, .014, .012, face(0, -.088, -.006)), sweep(el(.018, .015, -.088, 12), .008, LP, 5));
    else if (k === 'frown') m = sweep(Array.from({ length: 10 }, (_, i) => { const t = i / 9; return face(mix(-.05, .05, t), -.1 + .024 * (1 - (2 * t - 1) * (2 * t - 1))); }), .009, DK, 6);
    else { const g = xf(sq(globe(3, DK), .066, .016, .04, [0, 0, 0]), (x, y, z) => face(x, -.07 + Math.min(z, 0), .003), () => [0, -1, 0]); m = join(g, w.robot ? { a: [], n: [], c: [], i: [] } : sq(globe(2, WH), .056, .01, .01, face(0, -.077, -.004)), k === 'tongue' ? sq(globe(2, PK), .03, .022, .028, face(0, -.104, -.016)) : { a: [], n: [], c: [], i: [] }); }
    return C.mouth[k] = G.mesh(m);
  }
  // ---- the sitter, joint by joint
  let headW = [XS, .2, SZ + .85], headM = null;
  const headAt = () => headW;
  function drawSitter() {
    const P = Q.P, w = WHO[who], tint = Q.wear.c, o1 = { shine: .5 }, ot = { tint, shine: .6 }, rb = w.robot ? { shine: .8 } : o1;
    const Mb = Mx(T3(Q.p), Rz(P.yaw), Ry(P.roll), Rx(-P.lean)); G.draw(C.pelvis, Mb, o1);
    [[-1, P.lLp, P.lLk], [1, P.lRp, P.lRk]].forEach(([s, p, k], i) => { const Mt = Mx(Mb, T3([s * .09, -.02, .07]), Rx(p)); G.draw(C.thigh, Mt, o1); const Ms = Mx(Mt, T3([0, 0, -.25]), Rx(k)); G.draw(C.shin, Ms, o1); const f = Mx(Ms, T3([0, -.05, -.3])); feet[i] = [f[12], f[13], f[14]]; });
    const Mt = Mx(Mb, T3([0, 0, .06])); G.draw(C.torso, Mt, w.robot ? { tint, shine: 1 } : ot); if (C.detail) G.draw(C.detail, Mt, rb);
    [[-1, P.aLr, P.aLs, P.aLe], [1, P.aRr, P.aRs, P.aRe]].forEach(([s, r, sp, e]) => { const Ma = Mx(Mt, T3([s * .165, 0, .47]), Ry(s < 0 ? sp : -sp), Rx(-r)); G.draw(C.upper, Ma, C.upTint ? ot : rb); G.draw(C.fore, Mx(Ma, T3([0, 0, -.21]), Rx(-e)), C.foreTint ? ot : rb); });
    const Mn = Mx(Mt, T3([0, 0, .53])); G.draw(C.neck, Mn, rb);
    const Mh = headM = Mx(Mn, T3([0, 0, .08 + HR * .85]), Rz(P.hy), Ry(P.ht), Rx(-P.nod), Sc(1.14, 1.14, 1.14)); headW = [Mh[12], Mh[13], Mh[14]]; G.draw(C.head, Mh, rb);
    const lit = w.robot ? { emis: [.5, .32, .08], shine: .8 } : { shine: 1.1 }, cat = w.cat ? -.32 : 0, dir = V.norm([P.lx * .45, -1, P.lz * .45]);
    for (const s of [-1, 1]) {
      if (w.patch && s > 0) continue; const E = [s * .066, -.163, .045]; G.draw(C.eye, Mx(Mh, T3(E)), lit); G.draw(C.pupil, Mx(Mh, pose([E[0] + dir[0] * .03, E[1] + dir[1] * .03, E[2] + dir[2] * .03], [0, 0, 0, 1], P.pup)), { shine: 1.4 });
      G.draw(C.lid, Mx(Mh, T3(E), Rx(mix(1.57, -.8, P.lid))), rb);
    }
    for (const s of [-1, 1]) { const z = s < 0 ? P.blz : P.brz, t = (s < 0 ? P.blt : P.brt) + cat; G.draw(C.brow, Mx(Mh, T3([s * .074, -.178 + Math.abs(z) * .3, .105 + z]), Ry(s < 0 ? -t : t)), o1); }
    G.draw(mouthM(Q.mouth), Mx(Mh, T3(C.mz)), w.robot ? { emis: [.9, .55, .14], shine: .4 } : { shine: .7 });
    if (C.hat) { const sk = Q.soak > 0 || Q.st === 'up' || Q.st === 'climb' ? .3 : 0, At = Mx(Mh, T3(w.hat === 'top' ? [.01, .02, HR * .72] : [0, .01, HR * .78]), Ry(-.12 - sk), Rx(-.06)), H = Q.hat;
      if (H.on >= 1) G.draw(C.hat, At, o1); else if (H.on > 0) { const u = ease(H.on), A2 = At.slice(); for (let i = 0; i < 3; i++) A2[12 + i] = mix(H.p[i], At[12 + i], u) + (i === 2 ? Math.sin(u * Math.PI) * .3 : 0); G.draw(C.hat, A2, o1); }
      else G.draw(C.hat, Mx(T3(H.p), Rz(H.a), Ry(.12 * Math.sin(time * 2.1)), Rx(.1 * Math.sin(time * 1.7))), o1); }
  }
  // ---- the water's own mesh: the surface, and the faces you see through the glass, moved every frame
  const gl = G.gl, NV = NX * NY + NX * 2 + NY * 4, wpos = new Float32Array(NV * 3), wnor = new Float32Array(NV * 3), wcol = new Float32Array(NV * 4), wix = [];
  const FB = NX * NY, SL = FB + NX * 2, SR = SL + NY * 2, ZB = ZD + .065;
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; wix.push(k, k + 1, k + NX, k + NX, k + 1, k + NX + 1); }
  for (let i = 0; i < NX - 1; i++) { const a = FB + i * 2; wix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  for (let v = 0; v < NV; v++) { const top = v < FB || (v - FB) % 2 === 0; wcol.set(v < FB ? [.10, .34, .40, .03] : top ? [.035, .22, .27, .03] : [.008, .07, .11, .03], v * 4); }
  const wm = { v: gl.createVertexArray(), n: wix.length }, wbuf = []; gl.bindVertexArray(wm.v); [[wpos, 3], [wnor, 3], [wcol, 4]].forEach(([d, k], j) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, j < 2 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, k, gl.FLOAT, false, 0, 0); wbuf.push(b); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(wix), gl.STATIC_DRAW); gl.bindVertexArray(null);
  function waterMesh() {
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, c = hh[k], gx = ((i < NX - 1 ? hh[k + 1] : c) - (i ? hh[k - 1] : c)) / (2 * dX), gy = ((j < NY - 1 ? hh[k + NX] : c) - (j ? hh[k - NX] : c)) / (2 * dY), l = Math.hypot(gx, gy, 1); wpos.set([WX0 + i * dX, WY0 + j * dY, ZW + c], k * 3); wnor.set([-gx / l, -gy / l, 1 / l], k * 3); }
    for (let i = 0; i < NX; i++) { const a = FB + i * 2, x = WX0 + i * dX; wpos.set([x, WY0, ZW + hh[i], x, WY0, ZB], a * 3); wnor.set([0, -1, 0, 0, -1, 0], a * 3); }
    for (let j = 0; j < NY; j++) { const y = WY0 + j * dY; wpos.set([WX0, y, ZW + hh[j * NX], WX0, y, ZB], (SL + j * 2) * 3); wnor.set([1, 0, 0, 1, 0, 0], (SL + j * 2) * 3); wpos.set([WX1, y, ZW + hh[j * NX + NX - 1], WX1, y, ZB], (SR + j * 2) * 3); wnor.set([-1, 0, 0, -1, 0, 0], (SR + j * 2) * 3); }
    gl.bindBuffer(gl.ARRAY_BUFFER, wbuf[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, wpos); gl.bindBuffer(gl.ARRAY_BUFFER, wbuf[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, wnor);
  }
  // ---- the picture: the booth framed for the screen, and the farther the throw line the smaller it looks
  const pL = RM.pic(-1.42, -.9, 1.5), pR = RM.pic(1.55, -.9, 1.5), pK = [RM.pic(-1.22, -.6, 1.5), RM.pic(1.45, -.4, 1.5)], pT = RM.pic(0, -1, 4.15), pB = RM.pic(0, -.86, 0), pA = RM.pic(-.1, -.5, 1.75);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, side = U.side ? 136 : 0, top = I.t + (on && !U.side ? 66 : 6), bot = I.b + (on && U.up ? 64 : 6), w = W - I.l - I.r - 2 * side, h = H - top - bot;
    Zm = mix(Zm, (on ? S.cl : CHL[1]).zoom, 1 - Math.exp(-(dt || .016) * 3));
    const s0 = Math.min(w / (pR[0] - pL[0]), h / (pT[1] - pB[1])); let s = Math.max(Zm > 1 ? Math.max(s0, Math.min(s0 * Zm, w / (pK[1][0] - pK[0][0]))) : s0 * Zm, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0));
    const over = clamp((s * (pT[1] - pB[1]) - h) / (s * (pT[1] - pB[1]) * .35), 0, 1), fa = mix((pL[0] + pR[0]) / 2, (pK[0][0] + pK[1][0]) / 2, clamp(s / s0 - 1, 0, 1) * 3), fb = mix((pT[1] + pB[1]) / 2, pA[1], over);
    const j = 5 * shake * shake; let cx = I.l + side + w / 2 - s * fa + Math.sin(time * 61) * j, cy = top + h / 2 + s * fb + Math.cos(time * 53) * j;
    RM.look(s, clamp(cx, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0);
  }
  function draw(m, dt) {
    if (!U.layout()) return; U.root.style.setProperty('--sy', U.up ? '17%' : '84%'); look(m, dt); const k = m.kick || 0, g = .3 + .4 * k + .2 * (m.bass || 0) + .8 * flash + (Q.dance > 0 ? .3 + .3 * Math.sin(time * 8) : 0);
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .03 * k + .06 * flash, maskTex: mask, team: U.looks() });
    G.lights = [[0, -3.6, 5.2, 2, [11.5, 10, 8.4]], [-2.6, -1.8, 2.4, 1, [3, 2, 1.2]], [2.8, -1.4, 2.2, 1, [1.2, 1.5, 2.2]], [-.3, -.2, 2.95, .4, [1.6, 1.7, 1.9]], [PX + .5, -2.2, 3.8, 1, [3, 2.6, 2]]]; G.sky = [.12, .13, .2]; G.gnd = [.10, .07, .05];
    for (const b of balls) { const gz = Math.abs(b.p[0]) < 1.75 && b.p[1] > -.86 && b.p[1] < .85 ? ZD : 0, u = clamp(1 - (b.p[2] - gz - BR) / 1.5, 0, 1); if (b.mode !== 'float' && b.p[1] > -2) G.flat(b.p[0], b.p[1], gz + .002, BR * (1.3 + (1 - u)), BR * (1.1 + (1 - u)), [0, 0, 0], .5 * u * u * b.al); }
    for (const q of marks) G.flat(q.x, q.y, q.z + .002, q.r, q.r * .8, [0, 0, 0], .22 * (1 - q.t / 9));
    G.flush(); G.solid();
    G.draw(seatM, Mx(T3([XS, SY, SZ - .028]), Rx(Q.seat)), { shine: .4 });
    const a = swayA() * Math.sin(Tg.ph), Mr = Mx(T3(PIV), Ry(-a), Rx(Tg.k)); G.draw(rodM, Mr, { shine: 1 }); G.draw(discM, Mx(Mr, pose([0, -.02, -RODL], [0, 0, 0, 1], S.cl.r)), { shine: .5, emis: flash > .5 ? [.25 * flash, .12 * flash, .05 * flash] : [0, 0, 0] });
    if (C) drawSitter();
    for (const b of bubs) G.draw(dropM, pose(b.p, [0, 0, 0, 1], b.r), { al: .55, shine: 2 });
    for (const b of balls) if (b.mode === 'float') { b.p[2] = ZW + hAt(b.p[0], b.p[1]) + BR * .35; G.draw(ballM, pose(b.p, b.q, BR), { shine: .4 }); }
    waterMesh(); G.draw(wm, I4, { al: .66, shine: 1.6 });
    for (const b of balls) if (b.mode !== 'float') G.draw(ballM, pose(b.p, b.q, BR), { shine: .4, al: b.al < 1 ? b.al : undefined });
    for (const d of drops) G.draw(dropM, pose(d.p, [0, 0, 0, 1], d.r), { al: .8, shine: 1.8 });
    for (const c of crowns) { const u = c.t / .7, r = (.18 + .5 * u) * c.k, hgt = .55 * c.k * Math.sin(Math.PI * Math.min(1, u * 1.2)); if (hgt > .01) G.draw(crownM, Mx(T3([c.x, c.y, ZW - .02]), Sc(r, r * .75, hgt)), { al: .5 * (1 - u), shine: 1.6 }); }
    G.draw(panelM, Mx(T3([(XL + XR) / 2, YS, (ZR + .03 + ZS) / 2]), Sc(XR - XL - .06, .006, ZS - ZR - .03)), { al: .06, shine: 2.2 });
    for (const [x, z, y, ww, hh2] of [[-.62, 2.1, YS - .006, .05, 1.1], [-.45, 2.05, YS - .006, .018, .9], [-.75, .8, YF - .02, .06, .9], [.1, .75, YF - .02, .025, .7]]) G.draw(panelM, Mx(T3([x, y, z]), Ry(.6), Sc(ww, .002, hh2)), { al: .07, emis: [.5, .55, .6], shine: 0 });
    G.flush(true);
    for (let i = 0; i < NX - 1; i++) { const p0 = G.at(WX0 + i * dX, WY0 - .004, ZW + hh[i]), p1 = G.at(WX0 + (i + 1) * dX, WY0 - .004, ZW + hh[i + 1]); G.line(p0[0], p0[1], p1[0], p1[1], 1.1, 1.1, [.75, .92, .98], .55, 'line', 1); }
    for (const f of foam) { const z = ZW + hAt(f.x, f.y) + .003, u = f.t / f.life; G.flat(f.x, f.y, z, f.r * (1 + u * .6), f.r * (1 + u * .6) * .7, [.85, .95, 1], .32 * (1 - u) * Math.min(1, f.t * 6), 'disc', 0); }
    G.flush();
    const hd = headW, sh = U.on() && S.phase !== 'over' && !U.open() && hd[2] > ZW + .15; tag.hidden = !sh; if (sh) { const q = G.at(hd[0], hd[1], hd[2] + (C && C.hat ? .52 : .36)); tag.textContent = Q.wear.name; tag.style.background = Q.wear.hex; tag.style.transform = `translate(${Math.round(q[0] - tag.offsetWidth / 2)}px,${Math.round(q[1] - tag.offsetHeight)}px)`; }
  }
  // ---- the game going on: the beat, the target, the sitter, the balls, whose turn it is
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.5); shake = Math.max(0, shake - dt * 1.8);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; const q = Math.round((Tg.ph - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; Tg.ph += (q - Tg.ph) * .5; } if (time - lastK > 2.5) T = mix(T, .55, dt);
    Tg.ph += dt / T * Math.PI; Tg.kv += (-70 * Tg.k - 6 * Tg.kv) * dt; Tg.k = clamp(Tg.k + Tg.kv * dt, -.2, 1.2);
    sitTick(dt, m); const A = aim(dt, m); if (!Q.P) Q.P = A; else { const r = 1 - Math.exp(-dt * (Q.st === 'drop' ? 16 : 9)); for (const k in A) Q.P[k] = mix(Q.P[k], A[k], r); Q.P.yaw = A.yaw; }
    fxTick(dt, m);
    const n = Math.max(2, Math.ceil(dt * 240)), h = dt / n; for (const b of balls) { if (b.mode === 'float') { b.p[0] = clamp(b.p[0] + b.v[0] * dt, WX0 + .06, WX1 - .06); b.p[1] = clamp(b.p[1] + b.v[1] * dt, WY0 + .06, WY1 - .06); b.v[0] *= Math.exp(-dt); b.v[1] *= Math.exp(-dt); b.q = qTurn(b.q, [.3, .2, 0], dt); continue; } for (let i = 0; i < n; i++) step(b, h); b.q = qTurn(b.q, b.w, dt); if (b.t > 3.2) b.al -= dt * 1.5; }
    for (let i = balls.length - 1; i >= 0; i--) if (balls[i].al <= 0) balls.splice(i, 1); const fl = balls.filter(b => b.mode === 'float'); if (fl.length > 3) balls.splice(balls.indexOf(fl[0]), 1);
    if (U.open() && U.on()) return; S.t += dt;
    if (S.phase === 'ready' && S.t > 1 && !Q.spin) { S.phase = 'aim'; S.t = 0; S.cpu = null; bar(); }
    else if (S.phase === 'aim' && (!U.on() || me().cpu)) cpuTick(dt);
    else if (S.phase === 'show' && S.t > 1.9 || S.phase === 'dunk' && Q.st === 'sit' && S.t > 2) { if (U.on()) next(); else { S.phase = 'free'; S.auto = 2.5 + R() * 3; } }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0 && Q.st === 'sit') { S.phase = 'aim'; S.t = 0; S.cpu = null; } }
  }
  // ---- your hand: a flick from the bottom toward the target; where it points is where it goes, how fast is how flat
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } const [x, y] = U.spot(e); drag.pts.push([x, y, performance.now()]); if (drag.pts.length > 60) drag.pts.shift(); });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let lo = i; while (lo > 0 && now - P[lo - 1][2] < 280) lo--; const s0 = P[lo], dx = E[0] - s0[0], dy = E[1] - s0[1]; if (-dy < Math.max(28, G.H * .04)) return;
    let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]), sp = Math.hypot(E[0] - P[j][0], E[1] - P[j][1]) / f * 1000, Tp = G.at(...tgt()), xs = E[0] + dx * (Tp[1] - E[1]) / dy, ax = RM.hit(xs, Tp[1], [0, 1, 0], PIV[1])[0];
    toss(ax, ideal(ax) * (1 + (clamp(sp / (2.4 * Math.min(G.H, 900)), .3, 2.6) - 1) * S.cl.give));
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  function key(e) {   /* arrows aim, space held longer throws harder (half a second or so is right) */
    if (!mine()) return false; if (!keyAim) keyAim = { x: tgt()[0], at: 0, p: 0 }; const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { keyAim.x = clamp(keyAim.x + d * .04, -1.6, 2.2); return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat && !keyAim.at) { keyAim.at = performance.now(); const up = ev => { if (ev.key !== e.key) return; removeEventListener('keyup', up, true); if (!keyAim || !mine()) return; const p = clamp((performance.now() - keyAim.at) / 1100, 0, 1), x = keyAim.x; keyAim = null; toss(x, ideal(x) * (.62 + .76 * p)); }; addEventListener('keyup', up, true); } return true; } return false;
  }
  function drawAim() { if (!keyAim || !mine()) return; const c = tgt(), q = G.at(keyAim.x, PIV[1] - .05, c[2]), rr = Math.max(6, RM.s * .05 / q[3]); G.spot(q[0], q[1], rr, rr, [1, .9, .6], .9, 'ring', 1); if (keyAim.at) { keyAim.p = clamp((performance.now() - keyAim.at) / 1100, 0, 1); const y = G.H - 40 - U.ins.b, x0 = G.W / 2 - 60; G.line(x0, y, x0 + 120, y, 3, 3, [0, 0, 0], .5, 'line', 0); G.line(x0, y, x0 + 120 * keyAim.p, y, 3, 3, Math.abs(keyAim.p - .5) < .08 ? [.5, 1, .6] : [1, .8, .4], .95, 'line', 1); } G.flush(); }
  // ---- motion: throw the phone forward
  function swing(s) { if (!mine()) return; const x = tgt()[0] + clamp(s.tilt[0] / 20, -1.5, 1.5) * .6 + s.side * .06; toss(x, ideal(x) * (.66 + .68 * s.power)); }
  swapTo(sitter(), true);
  return U.api({ T: { get S() { return S; }, get Q() { return Q; }, sit(i) { who = i; cast(); swapTo(sitter(), true); }, toss, ideal, tgt, balls, dunk, splash }, state, frame(dt, m) { if (!G.size()) return; if (!C) cast(); if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); drawAim(); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) { if (m.k === 'throw' && m.s && me().far && (S.phase === 'aim' || S.phase === 'ready')) { S.phase = 'aim'; fly({ v: (m.s.v || []).slice(0, 3).map(x => +x || 0), g: +m.s.g || GR }, true); } else if (m.k === 'res' && m.r && me().far && (S.phase === 'fly' || S.phase === 'aim')) apply({ hit: !!m.r.hit, bull: !!m.r.bull, pts: clamp(m.r.pts | 0, 0, 200), dbl: !!m.r.dbl }); else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Dunk;
