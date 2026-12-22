'use strict';
/* Field goal for the "Under the Lights" set: a stadium at night, three seconds on the clock. games/kick-base.jpg is the rendered stadium,
   kick-glow.jpg its lamps and ribbon boards alone, kick-near.jpg the goal end sharper; the ball, the line of scrimmage and the flags on
   the uprights are live. Flick up from the ball to kick: the flick gives strength and direction, a curve in it hooks the ball.
   By yourself (each make moves you back five yards, three misses and you are out), kick for kick against the computer, or two players
   passing the phone. When nobody plays, a kicker practises by himself. Needs games/parlor.js. x right, y downfield toward the posts,
   z up; meters, as in loudbox-2/games3d/kick.py: the uprights stand on y = 0. */
const Kick = (() => {
const F = .5, { clamp, mix, V, pose, qMul, qAxis, qRot, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const YD = .9144, BAR = 3.05, POST = 2.82, UP = 10, RB = .09, GR = 9.81, KD = .009, EL = 37 * Math.PI / 180, HASH = 2.82, FW = 53.333 * YD / 2;
const CAM = { eye: [0, -62, 4.6], at: [0, 0, -2], up: [0, 0, 1], tx: .78, ty: .5 }, NEAR = [.34, .12, .32, .40];
const SEGS = [[[-POST, 0, BAR], [-POST, 0, BAR + UP], .055, 'left'], [[POST, 0, BAR], [POST, 0, BAR + UP], .055, 'right'], [[-POST, 0, BAR], [POST, 0, BAR], .07, 'bar'],
  [[0, 0, BAR], [0, .45, BAR - .12], .095, 'neck'], [[0, .45, BAR - .12], [0, 1.9, BAR - .6], .095, 'neck'], [[0, 1.9, BAR - .6], [0, 1.9, 0], .42, 'pad']];
let ROUNDS = [25, 32, 38, 44, 50]; const LONG = 55, MPH = .44704;
const LV = { easy: { aim: .055, pow: .13, hook: .6, think: 1.4 }, normal: { aim: .034, pow: .085, hook: .35, think: 1.1 }, hard: { aim: .019, pow: .05, hook: .2, think: .9 }, auto: { aim: .022, pow: .06, hook: .3, think: 2.2 } };
const CHL = [{ wind: 0, min: 0, gust: 0, D: -5 }, { wind: 17, min: 0, gust: 0, D: 0 }, { wind: 23, min: 4, gust: .3, D: 0 }, { wind: 28, min: 8, gust: .5, D: 5 }];   /* the challenge: easy, normal, hard, pro. wind: the strongest in mph; gust: how much it rises and falls while the ball is up; D: yards added to every kick */
const MODES = [['classic', 'Field goals', 'Over the bar and between the posts. Every make moves you back'], ['zoo', 'Zoo day', 'Giraffes graze in front of the goal. Kick when their heads are down, and keep it under the flags'], ['tuba', 'Tuba', 'Drop it in the bell: 3 points. Off the rim is 1'], ['blimp', 'Blimp', 'It drifts across. Kick where it’s going to be']];
const HOW = { goal: 'Kick it over the bar and between the posts. Aim, and kick just hard enough.',
  keys: [['← →', 'Aim (A D too)'], ['Hold Space', 'Swing. Let go in the gold'], ['Q E', 'Bend the kick left or right'], ['W S', 'In practice: closer, farther']],
  mouse: [['Point', 'Aim'], ['Hold and let go', 'Swing. Let go in the gold'], ['Wheel', 'Bend the kick']],
  touch: [['Flick up from the ball', 'Kick. Faster goes farther', 'flick'], ['Flick to one side', 'Aim it', 'flick'], ['Curve the flick', 'Bends the kick', 'curve']],
  two: { keys: [['Take turns', 'Same keys for both']], touch: [['Take turns', 'Pass the phone', 'flick']] },
  tips: ['The ring is where it goes in still air. With wind, aim to the side the wind comes from.', 'Past the gold is too hard: it slices off to one side.', 'The flags on the posts show the wind. A long kick is in it longer.'] };
/* the odd modes: kicks each and the distance; a giraffe's neck, and how much of the time it is up; the bell of the tuba, wide; the blimp's speed. Easy to Pro */
const TEN = 10, FROM = { tuba: 48, blimp: 40 }, NECK = 4.7, SH = 3.15, UPT = [.40, .5, .58, .66], BELL = [3.2, 2.7, 2.3, 2.0], BSP = [3.2, 4.4, 5.8, 7.4], FLAGZ = 8.9;
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const speedOf = p => 13 + 20 * p;
/* ---- the ball in the air: gravity, the air holding it back (it moves through air that is itself moving: the wind), and the hook,
   a push to one side from a ball struck off its middle, that fades as the ball slows */
function fly(b, h, wind) {
  const v = b.v, rx = v[0] - wind[0], ry = v[1] - wind[1], rz = v[2], s = Math.hypot(rx, ry, rz), hs = Math.hypot(v[0], v[1]) || 1, k = b.hook * clamp(hs / 25, 0, 1.2);
  v[0] += (-KD * s * rx + k * v[1] / hs) * h; v[1] += (-KD * s * ry - k * v[0] / hs) * h; v[2] += (-KD * s * rz - GR) * h;
  for (let i = 0; i < 3; i++) b.p[i] += v[i] * h;
}
/** the ball against a pipe from a to c, r thick: it bounces off, and says which pipe */
function knock(b, a, c, r) {
  const ab = V.sub(c, a), t = clamp(V.dot(V.sub(b.p, a), ab) / V.dot(ab, ab), 0, 1), q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t], d = V.sub(b.p, q), l = Math.hypot(...d);
  if (l >= r + RB || l < 1e-6) return false; const n = d.map(x => x / l), vn = V.dot(b.v, n); if (vn >= 0) return false;
  for (let i = 0; i < 3; i++) { b.v[i] -= 1.5 * vn * n[i]; b.p[i] = q[i] + n[i] * (r + RB); } b.v = b.v.map(x => x * .8); b.spin *= -.6; return true;
}
/** one small step; what happened: '' or { k: 'post'|'bar'|'neck'|'pad'|'plane'|'ground', x, z } */
function step(b, h, wind) {
  const y0 = b.p[1], x0 = b.p[0], z0 = b.p[2]; fly(b, h, wind); b.t += h;
  if (y0 < 0 && b.p[1] >= 0) { const f = -y0 / (b.p[1] - y0); return { k: 'plane', x: x0 + (b.p[0] - x0) * f, z: z0 + (b.p[2] - z0) * f }; }
  if (Math.abs(b.p[1]) < 2.4 && Math.abs(b.p[0]) < POST + .6) for (const [a, c, r, k] of SEGS) if (knock(b, a, c, r)) return { k: k === 'left' || k === 'right' ? 'post' : k, side: k, s: Math.hypot(...b.v) };
  if (b.p[2] < RB && b.v[2] < 0) { b.p[2] = RB; const hard = -b.v[2]; b.v[2] = hard * .45; b.v[0] *= .7; b.v[1] *= .7; b.spin *= .5; return hard > 1.2 ? { k: 'ground', s: hard } : ''; }
  return '';
}
/** where a kick from p with speed s, aim a (radians, right of straight downfield) and hook k crosses the goal line: { x, z } or null when it comes down first */
function cross(p, s, a, k, wind) {
  const b = { p: p.slice(), v: [s * Math.cos(EL) * Math.sin(a), s * Math.cos(EL) * Math.cos(a), s * Math.sin(EL)], hook: k, spin: 0, t: 0 }, h = 1 / 120;
  for (let i = 0; i < 900; i++) { const y0 = b.p[1], x0 = b.p[0], z0 = b.p[2]; fly(b, h, wind); if (y0 < 0 && b.p[1] >= 0) { const f = -y0 / (b.p[1] - y0); return { x: x0 + (b.p[0] - x0) * f, z: z0 + (b.p[2] - z0) * f }; } if (b.p[2] < 0) return null; }
  return null;
}
/** the kick a good kicker would make from p in this wind: aimed to split the uprights, with the strength to clear the bar by a few meters */
function solve(p, wind, k = 0) {
  let a = Math.atan2(-p[0], -p[1]), pw = 1;
  for (let it = 0; it < 3; it++) {
    let lo = .05, hi = 1.2; for (let j = 0; j < 16; j++) { const m = (lo + hi) / 2, c = cross(p, speedOf(m), a, k, wind); if (c && c.z > BAR + 3.5) hi = m; else lo = m; } pw = Math.min(1.2, hi + .04);
    const c = cross(p, speedOf(pw), a, k, wind); if (!c) break; a -= Math.atan2(c.x, -p[1]) * .95;
  }
  return { a, p: pw };
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const U = table(o, { id: 'kick', short: q => { ROUNDS = q ? [28, 38, 48] : [25, 32, 38, 44, 50]; }, name: 'Field goal', modes: MODES, how: HOW, practice: 'Practice, no limit', up: e => { keys[KEYS[e.key.toLowerCase()]] = 0; }, menu: d => teams(d), cpu: 'Kick for kick against the computer, five rounds:', solo: 'By yourself, for your best', two: 'Two players here, taking turns', friend: false,
    motion: 'Hold the phone out in front of you and swing it up through the ball to kick: harder goes farther. Lean it left or right before the swing to aim; twist through the swing to hook it.', swing: s => swing(s), challenge: 'harder brings stronger wind that gusts while the ball is in the air, and Pro kicks from five yards farther back. Easy is calm and five yards closer.',
    colors: { pt1: '#F4F1E8', pt2: '#AEB6C8', pbg: '6,10,24', pac: '#F2B51C', pon: '#171000' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (solo() && pts()) return `<p>${S.made} point${S.made === 1 ? '' : 's'} from ten kicks. ${S.made >= S.best && S.made ? 'Your best yet.' : `Your best is ${S.best}.`}</p>`; if (solo()) return `<p>You made ${S.made}${S.long ? `, the longest from ${S.long} yards` : ''}. ${S.made >= S.best && S.made ? 'Your best yet.' : `Your best is ${S.best}.`}</p>`; const t = S.score, n = U.who.map(w => w.name); return `<p>${t[0] === t[1] ? 'Even' : `${t[0] > t[1] ? n[0] : n[1]} won`}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.kick .pl small{font-variant-numeric:tabular-nums}.kick .kw[hidden]{display:none}.kick .kw{position:absolute;right:12px;top:calc(var(--it,0px) + 76px);display:flex;align-items:center;gap:7px;padding:5px 11px 5px 8px;border-radius:16px;background:rgba(6,10,24,.62);font-weight:600;font-size:14px;pointer-events:none;font-variant-numeric:tabular-nums}.kick .kw b{display:inline-block;width:18px;text-align:center;color:#F2B51C;font-size:17px;line-height:1}.kick .kd{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 14px);display:flex;gap:8px}.kick .kd[hidden]{display:none}.kick .kd button{min-height:46px;padding:0 16px;border-radius:23px;background:rgba(var(--pbg),.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);font-weight:600}@media (max-aspect-ratio:1/1){.kick .ht{left:auto;right:10px;translate:none;bottom:calc(var(--ib,0px) + 10px);max-width:calc(100% - 150px);font-size:13px;padding:7px 12px}.kick .kd{bottom:calc(var(--ib,0px) + 70px)}}.kick .kp{position:absolute;left:50%;bottom:calc(var(--ib,0px) + 96px);width:160px;height:8px;margin-left:-80px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden;pointer-events:none}.kick .kp i{display:block;height:100%;width:0;background:linear-gradient(90deg,#F2B51C 0 83%,#FF5A2A 83%)}';
  U.root.append(st); const kw = document.createElement('div'); kw.className = 'kw'; kw.innerHTML = '<b>↑</b><span></span>'; U.root.append(kw); const kp = document.createElement('div'); kp.className = 'kp'; kp.hidden = true; kp.innerHTML = '<i></i>'; U.root.append(kp);
  const kd = document.createElement('div'); kd.className = 'kd'; kd.hidden = true; kd.innerHTML = '<button type="button" data-d="-5">Closer</button><button type="button" data-d="5">Farther</button>'; U.root.insertBefore(kd, U.$('.mn')); kd.addEventListener('pointerdown', e => e.stopPropagation()); kd.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); b.blur(); farther(+b.dataset.d); } });   /* practice: from where */
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'kick-base.jpg'), glow = G.texture(B + 'kick-glow.jpg'), near = G.texture(B + 'kick-near.jpg'), mask = G.texture(B + 'kick-mask.jpg');
  st.textContent += ".kick .tm{margin-top:4px}.kick .tm p{margin:8px 0 6px;font-weight:600}.kick .tm .lks{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:min(240px,32vh);overflow:auto;padding:2px}.kick .tm .lks button{min-height:40px;font-size:13.5px;display:flex;align-items:center;gap:8px;padding:0 10px;text-align:left;border-radius:20px}.kick .tm i{width:20px;height:20px;border-radius:50%;flex:none;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%);box-shadow:0 0 0 1px rgba(255,255,255,.35)}.kick .tm .lks button.on{box-shadow:inset 0 0 0 2px var(--pac)}.kick .tm label{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px}.kick .tm input[type=color]{width:40px;height:32px;border:0;padding:0;background:none}.kick .tm .lt{width:11em;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-weight:700;text-transform:uppercase;padding:0 10px}.kick .tm .fp{justify-content:center;min-height:40px;border-radius:20px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600;cursor:pointer;margin-top:10px;position:relative;text-align:center}.kick .tm .fp input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}";
  let time = 0, flash = 0, keys = { l: 0, r: 0, hl: 0, hr: 0 }, charge = null, track = [], trail = [], view = null;
  const KEYS = { arrowleft: 'l', arrowright: 'r', a: 'l', d: 'r', q: 'hl', e: 'hr' }, run = () => U.on() ? U.run : 'classic', pts = () => run() === 'tuba' || run() === 'blimp';
  const fresh = () => ({ run: 0, longest: 0, pts: 0, zoo: [], tuba: null, blimp: null, zn: null, eye: 0, phase: 'ready', t: 0, D: 20, hx: 0, wind: [0, 0], mph: 0, turn: 0, round: 0, sudden: false, score: [0, 0], made: 0, miss: 0, kicks: 0, long: 0, best: bestGet(), ball: null, res: null, by: 0, aimK: 0, hookK: 0, think: 0 });
  const solo = () => U.mode === 'solo', duel = () => U.mode === 'cpu' || U.mode === 'two', you = () => U.on() && !U.open() && (solo() || U.mode === 'two' || U.mode === 'cpu' && S.turn === 0);
  const CK = () => U.on() && CHL[U.ch()] || CHL[1], bestK = () => 'kick-best-' + (run() === 'classic' ? '' : run() + '-') + U.challenge, chTag = (s = '', i = 0) => { const c = i || U.challenge === 'normal' ? '' : U.challenge[0].toUpperCase() + U.challenge.slice(1); return s && c ? s + ' · ' + c : s || c; };
  function bestGet() { const v = keep.get(bestK()); return +(v !== null ? v : U.challenge === 'normal' && run() === 'classic' ? keep.get('kick-best') : 0) || 0; }   /* the old single best counts as Normal's */
  const gusty = () => { const g = CK().gust, w = S.wind; if (!g) return w; const f = 1 + g * Math.sin(S.ball.t * 2.6 + S.gph) * Math.sin(S.ball.t * 1.1 + S.gph * 2); return [w[0] * f, w[1] * f]; };   /* the wind rising and falling under the ball in flight */
  S = fresh();
  function winds() { const c = CK(), m = Math.round(c.min + R() * R() * (c.wind - c.min)), a = R() * 6.2832; S.gph = R() * 6.2832; S.mph = m; S.wind = [Math.sin(a) * m * MPH, Math.cos(a) * m * MPH]; }
  function place() {   // the ball on the block, D yards from the uprights, on a hash or in the middle
    const P = [-HASH, 0, HASH]; if (!(duel() && S.turn === 1)) { S.hx = solo() ? (S.kicks < 2 ? 0 : P[Math.floor(R() * 3)]) : U.on() ? P[Math.floor(R() * 3)] : (R() - .5) * 2 * HASH; if (!(duel() && S.turn === 1)) winds(); }
    S.ball = { p: [S.hx, -S.D * YD, .2], v: [0, 0, 0], hook: 0, spin: 0, ang: 0, t: 0, out: false }; S.res = null; S.phase = 'ready'; S.t = 0; S.aimK = 0; S.hookK = 0; trail = []; charge = null; kp.hidden = true; S.zn = null; S.pts = 0; oddPlace();
    S.think = (U.on() ? (LV[U.level] || LV.normal) : LV.auto).think * (.8 + .4 * R()); wind(); bar();
  }
  function wind() { const a = Math.atan2(S.wind[0], S.wind[1]) * 180 / Math.PI; kw.querySelector('b').style.transform = `rotate(${a.toFixed(0)}deg)`; kw.querySelector('b').style.opacity = S.mph ? 1 : .3; kw.querySelector('span').textContent = S.mph ? `${S.mph} mph` : 'Calm'; }
  function bar() {
    if (!U.on()) return;
    kd.hidden = !(U.free && !pts()); if (U.free) U.bar([{ name: 'You', big: S.made, small: `${pts() ? 'Points from' : 'Good, of'} ${S.kicks}${pts() ? S.kicks === 1 ? ' kick' : ' kicks' : ` · from ${S.D} yd`} · longest run ${S.longest}` }]);
    else if (solo() && pts()) U.bar([{ name: 'You', big: S.made, small: chTag(`Kick ${Math.min(TEN, S.kicks + 1)} of ${TEN}${S.best ? ` · best ${S.best}` : ''}`) }]);
    else if (solo()) U.bar([{ name: 'You', big: S.made, small: chTag(S.phase === 'over' ? `Longest ${S.long || '–'} yd` : `From ${S.D} yd · ${'●'.repeat(S.miss)}${'○'.repeat(3 - S.miss)}`) }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: chTag(S.phase === 'over' ? '' : i === S.turn ? `Kicking from ${S.D}` : '', i), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'ready' || !you() || S.kicks > 1 ? '' : ({ zoo: 'Wait for the necks to go down. ', tuba: 'Land it in the bell. ', blimp: 'Kick ahead of it. ' }[run()] || '') + (U.touch ? 'Flick up from the ball to kick: faster goes farther. Curve the flick to bend it.' : U.hm ? 'Point, or use ← →, to aim. Hold the button or Space and let go in the gold.' + (S.mph && !pts() ? ' The ring is still air: allow for the wind.' : '') : 'Drag up through the ball and let go: faster goes farther, a curve bends it.'));
  }
  function start(mode) {
    S = fresh(); S.turn = 0; S.D = FROM[run()] || (U.free ? 35 : solo() ? 20 : ROUNDS[0]) + CK().D; place();
    U.say(U.free ? 'As long as you like' : pts() ? U.modeName() : solo() ? `From ${S.D} yards` : mode === 'two' ? `${U.who[0].name}, from ${S.D}` : `Your kick, from ${S.D}`, 1300);
  }
  function stop() { S = fresh(); S.D = 25 + Math.round(R() * 6) * 5; place(); }
  /** practice: closer or farther */
  function farther(d) { if (!U.free || pts() || S.phase !== 'ready') return; S.D = clamp(S.D + d, 15, 65); place(); }
  // ---- a kick: strength p (1 is a full swing, more is overswung and wilder), aim a in radians from straight at the middle, hook k
  function boot(p, a, k, who) {
    if (S.phase !== 'ready') return; const b = S.ball, base = Math.atan2(-b.p[0], -b.p[1]), wild = p > 1 ? gauss() * (p - 1) * .12 : 0, s = speedOf(clamp(p, .05, 1.2)), A = base + a + wild;
    b.v = [s * Math.cos(EL) * Math.sin(A), s * Math.cos(EL) * Math.cos(A), s * Math.sin(EL)]; b.hook = clamp(k, -2.2, 2.2); b.spin = -(11 + 4 * p); b.t = 0; S.phase = 'fly'; S.t = 0; S.by = who; S.res = null; S.hit = '';
    const pw = clamp(p, 0, 1); snd.wake(); snd.tone(.28 * pw + .12, 120, .14, { to: 55 }); snd.noise(.2 * pw + .08, 700, .06, { type: 'lowpass' }); snd.noise(.06, 2400, .03, { q: 2 });
    if (who === 0 && U.touch && navigator.vibrate && you()) navigator.vibrate(18); U.hint(''); kp.hidden = true;
  }
  function cpuKick() {   // the computer, or the kicker practising: the right kick for this wind, give or take how good it is
    const L = U.on() ? LV[U.level] || LV.normal : LV.auto; if (run() !== 'classic') return cpuOdd(L); const b = S.ball, k = gauss() * L.hook, sv = solve(b.p, S.wind, k), base = Math.atan2(-b.p[0], -b.p[1]);
    boot(clamp(sv.p + gauss() * L.pow + (U.on() ? 0 : .03), .1, 1.15), sv.a - base + gauss() * L.aim, k, 1);
  }
  /** the ball has crossed the goal line, come down short, or stopped: the call */
  function call(good, why) {
    if (S.res) return; S.res = { good, why }; S.t = 0; flash = good ? 1 : 0; const live = U.on(), y = S.ball.p, near = good && S.hit === 'post';
    if (good) { snd.noise(.16, 900, 2.2, { type: 'bandpass', q: .5, atk: .25 }); snd.noise(.10, 2400, 1.6, { q: .6, atk: .3, at: .1 }); snd.tone(.07, 523, .35, { type: 'triangle', at: .05 }); snd.tone(.07, 784, .5, { type: 'triangle', at: .2 }); }
    else { snd.noise(.12, 380, 1.3, { type: 'lowpass', atk: .2 }); snd.tone(.05, 300, .5, { type: 'triangle', to: 190, at: .1 }); }
    if (!live) return; U.say(good ? why || (S.hit === 'giraffe' ? 'Off a giraffe and in' : near ? 'Off the post and in' : 'It’s good') : why, 1500, good);
  }
  function judge(e) {
    if (e.k === 'plane' && !S.res) { if (pts()) return call(false, run() === 'blimp' ? 'Missed it' : 'Way over'); if (S.zoo.length && e.z > FLAGZ - .3 && Math.abs(e.x) < POST) return call(false, 'Over the flags'); const good = e.z > BAR && Math.abs(e.x) < POST; call(good, good ? '' : Math.abs(e.x) >= POST ? (e.x < 0 ? 'Wide left' : 'Wide right') : 'Short'); return; }
    if (e.k === 'post' || e.k === 'bar' || e.k === 'neck' || e.k === 'pad') { S.hit = e.k === 'post' ? 'post' : S.hit || e.k; snd.tone(clamp(e.s / 30, .05, .3), e.k === 'pad' ? 140 : 940, e.k === 'pad' ? .12 : .55, { type: 'triangle', to: e.k === 'pad' ? 90 : 900 }); if (e.k !== 'pad') snd.tone(clamp(e.s / 50, .03, .15), 1410, .4); return; }
    if (e.k === 'ground') { snd.tone(clamp(e.s / 30, .03, .14), 95, .1, { to: 70 }); snd.noise(clamp(e.s / 40, .02, .1), 500, .08, { type: 'lowpass' }); if (!S.res && S.ball.p[1] < 0) call(false, S.hit === 'giraffe' ? 'A giraffe got it' : S.hit === 'rim' ? 'Off the horn' : pts() ? run() === 'tuba' ? S.ball.p[1] < S.tuba.y ? 'Short' : 'Too far' : 'Missed it' : S.hit === 'post' ? 'Off the upright' : S.hit === 'bar' ? 'Off the crossbar' : 'Short'); }
  }
  function next() {   // after the call: the score, then the next kick or the end
    const good = S.res && S.res.good; S.kicks++;
    if (!U.on()) { S.D = 25 + Math.round(R() * 6) * 5; return place(); }
    if (solo()) { S.run = good ? S.run + 1 : 0; S.longest = Math.max(S.longest, S.run); if (U.free || pts()) { S.made += good ? S.pts || 1 : 0; if (!U.free && S.kicks >= TEN) return over(); return place(); } }
    if (solo()) { if (good) { S.made++; S.long = Math.max(S.long, S.D); S.D = Math.min(LONG + CK().D, S.D + 5); } else S.miss++; if (S.miss >= 3) return over(); place(); if (good) U.say(`From ${S.D}`, 900); return; }
    if (good) S.score[S.turn] += S.pts || 1; const PM = run() === 'tuba' ? 3 : 1;
    const r = S.round, left = t => S.sudden ? (S.turn === 0 && t === 1 ? 1 : 0) : Math.max(0, ROUNDS.length - r - 1) + (S.turn === 0 && t === 1 ? 1 : 0), [a, b] = S.score;
    if (!S.sudden && (a + left(0) * PM < b || b + left(1) * PM < a)) return over();
    if (S.turn === 0) { S.turn = 1; place(); U.say((U.mode === 'two' ? U.who[1].name : 'The computer') + (pts() ? '' : `, from ${S.D}`), 1100); return; }
    S.turn = 0; S.round++; if (S.sudden && a !== b) return over();
    if (S.round >= ROUNDS.length) { if (a !== b) return over(); S.sudden = true; if (!pts()) S.D = Math.min(LONG + CK().D, (S.D || 50) + 3); U.say(pts() ? 'Tied: sudden death' : `Tied: sudden death from ${S.D}`, 1500); place(); return; }
    if (!pts()) S.D = ROUNDS[S.round] + CK().D; place(); U.say((U.mode === 'two' ? U.who[0].name : 'Your kick') + (pts() ? '' : `, from ${S.D}`), 1100);
  }
  function over() {
    S.phase = 'over'; if (solo() && S.made > S.best) { S.best = S.made; keep.set(bestK(), S.best); }
    if (duel()) { const [a, b] = S.score; U.say(a === b ? 'Even' : U.mode === 'two' ? `${U.who[a > b ? 0 : 1].name} wins` : a > b ? 'You win' : 'The computer wins', 2200, true); }
    else U.say(pts() ? `${S.made} point${S.made === 1 ? '' : 's'}` : `${S.made} made`, 1800, true);
    bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 1700);
  }
  // ---- the game going on
  function tick(dt, m) {
    const kwOn = U.on(); if (kw.hidden === kwOn) kw.hidden = !kwOn;
    time += dt; flash = Math.max(0, flash - dt * .9); S.t += dt; oddTick(dt, m); if (U.open() && U.on()) return; const b = S.ball;
    if (S.phase === 'ready') {
      const sd = keys.r - keys.l; if (you()) { if (sd) aim(S.aimK + sd * .14 * dt); if (keys.hl || keys.hr) S.hookK = clamp(S.hookK + (keys.hr - keys.hl) * 1.5 * dt, -1.8, 1.8); }
      if (!you()) { S.think -= dt; if (S.think < 0 && (U.on() || m.onKick || S.think < -1.2) && (S.think < -4 || clear(dt))) cpuKick(); }
    } else if (S.phase === 'fly') {
      const n = Math.max(2, Math.ceil(dt * 360)), h = dt / n;
      for (let i = 0; i < n && !b.out; i++) {
        const e = step(b, h, gusty()); if (e) judge(e); if (oddHit(b)) break;
        if (b.p[1] > 7 && b.p[2] < 1.6 + Math.max(0, b.p[1] - 7.3) / .85 * .42 + .4) { b.out = true; b.v = [0, 0, 0]; }   // into the crowd behind the goal: somebody keeps it
        if (Math.abs(b.p[0]) > FW + 6) { b.out = true; b.v = [0, 0, 0]; }
      }
      b.ang += b.spin * dt; trail.push(b.p.slice()); if (trail.length > 9) trail.shift();
      const slow = Math.hypot(...b.v) < .6 && b.p[2] < RB + .02; if (!S.res && (b.out || slow || S.t > 7)) call(false, b.p[1] < 0 ? 'Short' : 'No good');
      if (S.res && (S.t > (U.on() ? S.res.good && pts() ? 2.5 : 1.9 : 1.4) || b.out && S.t > 1.2)) { S.phase = 'done'; S.t = 0; }
    } else if (S.phase === 'done') { if (S.t > .25) next(); }
  }
  // ---- the odd modes. Giraffes: each lifts its head and puts it down again in its own time; only necks and heads are in the way
  const CI = () => U.on() ? U.ch() : 1, NOQ = [0, 0, 0, 1], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const soft01 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const neckAt = (g, t) => { const T = g.T, u = ((t / T + g.ph) % 1 + 1) % 1, w = UPT[CI()], e = .16, up = soft01(u / e) * (1 - soft01((u - w) / e)); return mix(1.98, .10 + .05 * Math.sin(t * 1.3 + g.ph * 9), up) - (g.dodge || 0) * .5; };
  const headAt = (g, th) => { const s = Math.sin(th) * g.f, c = Math.cos(th), H = [g.x + s * NECK, g.y, SH + c * NECK], m = [g.f * Math.cos(th * .75) * .95, 0, -Math.sin(th * .75) * .95 - .1]; return [H, add(H, m)]; };
  function zooHit(b, t, dry) { for (const g of S.zoo) { if (Math.abs(b.p[1] - g.y) > .9) continue; const [H, M] = headAt(g, neckAt(g, t)); if (knock(b, [g.x, g.y, SH], H, .30) || knock(b, H, M, .30) || knock(b, [g.x - g.f * 2.6, g.y, SH - .5], [g.x, g.y, SH - .2], .75)) { if (!dry) { S.hit = 'giraffe'; g.jolt = 1; snd.noise(.16, 420, .12, { type: 'lowpass', to: 160 }); snd.tone(.08, 240, .3, { type: 'sawtooth', to: 150, at: .08 }); } return true; } } return false; }
  function oddPlace() {
    const m = run(), again = duel() && S.turn === 1; if (m === 'zoo' && !again) { const n = clamp(3 + (solo() ? S.made / 3 | 0 : S.round / 2 | 0) + (CI() > 1 ? 1 : 0), 3, 5), X = { 3: [-1.9, .1, 2.1], 4: [-2.3, -.8, .8, 2.3], 5: [-2.5, -1.25, 0, 1.25, 2.5] }[n]; S.zoo = X.map((x, i) => ({ x, y: -2.2 - (i % 3) * 2.3 - R() * .3, f: i % 2 ? 1 : -1, ph: R(), T: 3.5 + R() * 1.5, k: .94 + R() * .1, s: R() * 9, jolt: 0 })); }
    if (m === 'tuba' && !again) { const d = 25 + R() * 15, y = -S.D * YD + d; S.tuba = { x: clamp((R() - .5) * 11, -5, 5), y, r: BELL[CI()], z: 1.36 * BELL[CI()], a: (R() - .5) * 1.4, puff: 0, v: 0, toot: -1 }; }
    if (m === 'blimp' && (!S.blimp || S.blimp.pop)) { const f = R() < .5 ? -1 : 1; S.blimp = { x: -f * 15, y: -8 - R() * 5, z: 7.6 + R() * 3.4, f, v: BSP[CI()] * (.85 + R() * .3), pop: 0, t: R() * 9, dv: 0, dz: 0, r: [1.15, 1, .88, .76][CI()], q: NOQ, s: 1 }; }
  }
  const reachX = () => U.up ? 9 : 15;
  function oddTick(dt, m) {
    for (const g of S.zoo) g.jolt = Math.max(0, g.jolt - dt * 1.4); const T = S.tuba; if (T) { T.v += ((m.onKick ? 1.6 : 0)) - (T.puff * 170 + T.v * 7) * dt; T.puff = clamp(T.puff + T.v * dt, -.25, .25); if (T.toot >= 0) { T.toot += dt; if (T.toot > .5) { T.toot = -1; T.v += 5; const b = S.ball; b.out = false; b.p = [T.x, T.y, T.z + .2]; b.v = [(R() - .5) * 3, -2.5, 14]; b.hook = 0; b.spin = 9; [58, 87, 116].forEach((f, i) => snd.tone(.13, f, .42, { type: 'sawtooth', at: i * .07, to: f * .97 })); snd.tone(.2, 58, .5, { to: 55 }); } } }
    const B = S.blimp; if (B) { B.t += dt; if (m.onKick) B.dv += .5; B.dz += (B.dv - B.dz * 6) * dt; B.dv *= Math.exp(-dt * 4); if (!B.pop) { B.x += B.f * B.v * dt; if (B.x * B.f > reachX()) B.f = -B.f; B.yaw = mix(B.yaw == null ? B.f : B.yaw, B.f, 1 - Math.exp(-dt * 3)); } else { B.pop += dt; B.s = Math.max(.12, 1 - (B.pop - 1) / 2.1); const a = B.pop * 7.5 + Math.sin(B.pop * 11) * 1.2, sp = 13 * Math.min(1, B.s + .2); B.x += Math.cos(a) * sp * dt; B.z = Math.max(.3, B.z + (Math.sin(a) * sp * .8 - (B.s < .3 ? 7 : .5)) * dt); B.y += Math.sin(a * .6) * 4 * dt; B.a = a; if (B.pop < 3 && (B.hiss = (B.hiss || 0) - dt) < 0) { B.hiss = .09; snd.noise(.09 * B.s, 900 + 900 * B.s, .12, { type: 'bandpass', to: 600 }); snd.tone(.035 * B.s, 300 + 260 * B.s + 60 * Math.sin(a), .1, { type: 'sawtooth' }); } } }
  }
  const zB = (B, t = 0) => B.z + .5 * Math.sin((B.t + t) * .9) + B.dz * .4, RX = 4.3, RZ = 1.45;
  /** what else the ball may run into, one small step at a time */
  function oddHit(b) {
    if (S.zoo.length) zooHit(b, time); const T = S.tuba, B = S.blimp;
    if (T && !S.res) { const x = b.p[0] - T.x, y = b.p[1] - T.y, d = Math.hypot(x, y), z = b.p[2]; if (d < T.r * .96 && z < T.z && z > T.z - .8 && b.v[2] < 0) { b.out = true; b.v = [0, 0, 0]; b.p = [T.x, T.y, -9]; trail = []; T.toot = 0; S.pts = 3; T.v -= 3; snd.noise(.14, 260, .2, { type: 'lowpass', to: 120 }); call(true, 'In the tuba, 3'); return true; }
      const rw = z > T.z - .55 * T.r ? T.r : T.r * .34, n = [x / (d || 1), y / (d || 1), .5]; if (z < T.z + RB && d < rw + RB && !(d < T.r * .96 && z > T.z - .3)) { const m = nrm(n), vn = V.dot(b.v, m); if (vn < 0) { for (let i = 0; i < 3; i++) b.v[i] = (b.v[i] - 1.5 * vn * m[i]) * .75; b.p[0] = T.x + n[0] * (rw + RB + .02); b.p[1] = T.y + n[1] * (rw + RB + .02); T.v += 2.4; snd.tone(.2, 466, .7, { type: 'triangle', to: 460 }); snd.tone(.08, 1180, .4, { type: 'triangle' }); if (z > T.z - .5 * T.r) { S.pts = 1; call(true, 'Off the rim, 1'); } else S.hit = 'rim'; } } }
    if (B && !B.pop && !S.res) { const x = b.p[0] - B.x, y = b.p[1] - B.y, z = b.p[2] - zB(B), r = B.r; if ((x / (RX * r + RB)) ** 2 + (y / (RZ * r + RB)) ** 2 + (z / (RZ * r + RB)) ** 2 < 1) { B.pop = 1; b.v = [b.v[0] * .3, -b.v[1] * .25, 2]; snd.noise(.4, 1500, .16, { to: 300 }); snd.tone(.3, 170, .2, { to: 60 }); flash = 1; call(true, 'Popped it'); } }
    return false;
  }
  /** a kick tried out in the head: where it is when it gets past the line y = Y (going down through z = Z if Z is given), with the giraffes as they'll be: { x, y, z, t, hit } */
  function sim(p, A, k, wind, Y, Z) { const s = speedOf(p), b = { p: S.ball.p.slice(), v: [s * Math.cos(EL) * Math.sin(A), s * Math.cos(EL) * Math.cos(A), s * Math.sin(EL)], hook: k, spin: 0, t: 0 }, h = 1 / 90; let hit = false; for (let i = 0; i < 420; i++) { fly(b, h, wind); b.t += h; if (S.zoo.length && b.p[1] > -10) hit = zooHit(b, time + b.t, true) || hit; if (Z != null ? b.v[2] < 0 && b.p[2] < Z : b.p[1] >= Y) return { x: b.p[0], y: b.p[1], z: b.p[2], t: b.t, hit }; if (b.p[2] < 0) return null; } return null; }
  const line = () => S.blimp ? S.blimp.y : 0, straight = () => { const b = S.ball; return Math.atan2(-b.p[0], -b.p[1]); };
  /** the strength that gets it to a height at the line, or down to the bell as far off as the bell is */
  function forZ(A, k, wind, want) { let lo = .02, hi = 1.2; const T = S.tuba, d = T && Math.hypot(T.x - S.ball.p[0], T.y - S.ball.p[1]); for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, c = T ? sim(m, A, k, wind, 0, T.z) : sim(m, A, k, wind, line()), big = T ? c && Math.hypot(c.x - S.ball.p[0], c.y - S.ball.p[1]) > d + want : c && c.z > want; if (big) hi = m; else lo = m; } return hi; }
  /** the computer in the odd modes: picks its moment, then kicks as well as it can */
  const clear = dt => { if (!S.zoo.length || !U.on()) return true; S.look = (S.look || 0) - dt; if (S.look > 0) return false; S.look = U.level === 'easy' ? .5 : .16; const A0 = straight(); S.gap = null; for (const x of [0, -1.2, 1.2, -2, 2]) { let A = A0 + x / (S.D * YD); for (let i = 0; i < 2; i++) { const p = forZ(A, 0, S.wind, 6), c = sim(p, A, 0, S.wind, 0); if (!c) break; if (i && !c.hit && Math.abs(c.x) < POST - .4) { S.gap = { A, p }; return true; } A -= (c.x - x) / (S.D * YD); } } return false; };
  function cpuOdd(L) {
    const A0 = straight(), b = S.ball; let A = A0, p = .6; if (S.gap) ({ A, p } = S.gap); else if (S.zoo.length) p = forZ(A, 0, S.wind, 6);
    if (S.tuba) { const T = S.tuba; A = Math.atan2(T.x - b.p[0], T.y - b.p[1]); for (let i = 0; i < 3; i++) { p = forZ(A, 0, S.wind, 0); const c = sim(p, A, 0, S.wind, 0, T.z); if (c) A -= ((c.x - T.x) * Math.cos(A) - (c.y - T.y) * Math.sin(A)) / Math.hypot(T.x - b.p[0], T.y - b.p[1]); } }
    if (S.blimp) { const B = S.blimp; for (let i = 0; i < 4; i++) { p = forZ(A, 0, S.wind, zB(B, 1)); const c = sim(p, A, 0, S.wind, B.y); if (!c) break; let X = B.x + B.f * B.v * c.t; if (Math.abs(X) > reachX()) X = Math.sign(X) * (2 * reachX() - Math.abs(X)); A -= (c.x - X) / (B.y - b.p[1]); } }
    const e = S.tuba ? .55 : 1; boot(clamp(p + gauss() * L.pow * (S.tuba ? .42 : .6), .05, 1.15), A - A0 + gauss() * L.aim * e, 0, 1);
  }
  // ---- the mouse, the trackpad and the keyboard: point or arrows aim, hold and let go in the gold. The gold is worked out from this very kick:
  // from just over the bar (in the bell, the blimp's height) up to where a harder swing would start to slice
  const aim = a => { S.aimK = clamp(a, -.5, .5); }, WIDE = [.34, .25, .18, .13], kq = () => [Math.round(S.aimK * 250), Math.round(S.hookK * 12), S.kicks, S.turn, S.D, S.blimp ? Math.round(zB(S.blimp) * 3) : 0].join();
  function goldOf() {
    const k = kq(); if (S.zn && S.zn.k === k) return S.zn; const A = straight() + S.aimK, c = CI(), w = S.wind; let a, b; if (S.tuba) { a = forZ(A, S.hookK, w, -S.tuba.r * .84); b = forZ(A, S.hookK, w, S.tuba.r * .84); } else if (S.blimp) { const z = zB(S.blimp), r = RZ * S.blimp.r * [1, .9, .8, .7][c]; a = forZ(A, S.hookK, w, z - r); b = forZ(A, S.hookK, w, z + r); } else { a = forZ(A, S.hookK, w, BAR + .35); b = Math.min(a + WIDE[c], 1.14); if (S.zoo.length) b = Math.min(b, forZ(A, S.hookK, w, FLAGZ - .6)); }
    a = Math.min(a, 1.1); b = Math.max(a + .03, b); const m = (a + b) / 2, q = S.tuba ? sim(m, A, S.hookK, [0, 0], 0, S.tuba.z) : sim(m, A, S.hookK, [0, 0], line()); return S.zn = { k, a, b, m, q };
  }
  U.hold({ can: () => you() && S.phase === 'ready', rate: 1.15, bounce: false, zone: () => { const z = goldOf(); return [z.a / 1.2, Math.min(1, z.b / 1.2)]; }, nudge: x => aim(S.aimK + x * .3),
    point: (X, Y) => { const b = S.ball, y = S.tuba ? S.tuba.y : line(); let x; if (S.tuba) { const h = RM.hit(X, Y, [0, 1, 0], y); x = h[0]; } else x = RM.hit(X, Y, [0, 1, 0], y)[0]; S.eye = 1; aim(Math.atan2(x - b.p[0], y - b.p[1]) - straight()); },
    begin: () => { S.eye = 1; }, lift: p => { S.sw = p; }, go: p => { S.sw = 0; const z = goldOf(), P = p * 1.2, over = Math.max(0, P - z.b); boot(clamp(P, .05, 1.2), S.aimK + (pts() ? 0 : gauss() * over * .4), S.hookK + (pts() ? 0 : gauss() * over * 2), 0); } });
  U.cv.addEventListener('wheel', e => { if (!you() || S.phase !== 'ready') return; e.preventDefault(); S.hookK = clamp(S.hookK + Math.sign(e.deltaY) * .12, -1.8, 1.8); S.eye = 1; }, { passive: false });
  /** where it goes in still air: a dotted path on the grass and a ring */
  function guide(b) {
    if (U.touch || !U.hm || !(S.eye || S.aimK || U.holding())) return; const z = goldOf(), q = z.q, A = straight() + S.aimK, hot = U.holding(), col = [1, .82, .3]; if (!q) return; const s = speedOf(z.m), f = { p: b.p.slice(), v: [s * Math.cos(EL) * Math.sin(A), s * Math.cos(EL) * Math.cos(A), s * Math.sin(EL)], hook: S.hookK }; let last = null, n = 0;
    for (let i = 0; i < 300 && f.p[1] < q.y; i++) { fly(f, 1 / 60, [0, 0]); if (i % 3 === 0) { const a = G.at(f.p[0], f.p[1], .03); if (last && (n++ & 1)) G.line(last[0], last[1], a[0], a[1], 1.9, 1.7, [1, .95, .75], .75 * (1 - .4 * i / 90), 'line', 0); last = a; } }
    const c = G.at(q.x, q.y, q.z), r = clamp(RM.s * (S.tuba ? .5 : .42) / c[3], 9, 26); G.spot(c[0], c[1], r + 1.5, r + 1.5, [.02, .03, .06], .55, 'ring', 0); G.spot(c[0], c[1], r, r, hot ? col : [1, 1, .95], .95, 'ring', 0); G.spot(c[0], c[1], 2.6, 2.6, hot ? col : [1, 1, .95], .95, 'disc', 0);
  }
  // ---- the picture: framed so the ball and the whole goal are on the screen, closer for a short kick
  function look(m, dt = 1) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 6), bo = I.b + (on ? U.up ? 92 : 40 : 8), w = W - I.l - I.r, h = H - t - bo, b = S.ball || { p: [0, -40, .2] };
    const pa = RM.pic(b.p[0], -S.D * YD - 1.5, 0), pt = RM.pic(0, 0, BAR + UP + (U.up ? 3 : 1)), pl = RM.pic(-POST - 3.5, 0, BAR), pr = RM.pic(POST + 3.5, 0, BAR);
    const x0 = Math.min(pa[0] - .03, pl[0]), x1 = Math.max(pa[0] + .03, pr[0]), y0 = pa[1], y1 = pt[1], fill = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty));
    let s = clamp(Math.min(w / (x1 - x0), h / (y1 - y0)), fill, Math.max(fill, 2300)); s *= 1 + .004 * (m.kick || 0);
    const cy = Math.min(Math.max(t + s * y1, t + h * (U.up ? .8 : .78) + s * y0), t + h + s * y0), tg = [s, I.l + w / 2 - s * (x0 + x1) / 2, cy], k = view ? 1 - Math.exp(-dt * 2.5) : 1; view = view ? view.map((v, i) => mix(v, tg[i], k)) : tg;
    const S2 = view[0]; RM.look(S2, clamp(view[1], W - S2 * CAM.tx, S2 * CAM.tx), clamp(view[2], H - S2 * CAM.ty, S2 * CAM.ty), 0); return S2 / fill;
  }
  const BR = .086, BL = .14, LEATHER = [.36, .15, .055, .5], WHITE = [.95, .94, .9, .3], prof = [];
  for (let i = 0; i <= 14; i++) { const z = -BL + 2 * BL * i / 14, r = BR * Math.pow(Math.max(0, 1 - (z / BL) ** 2), .72); prof.push(i < 14 ? [r, z, LEATHER] : [r, z]); }
  const ballM = G.mesh(join(lathe(prof, 22), crate(.006, .013, .05, WHITE, [BR * .93, 0, 0]), ...[-3, -1, 1, 3].map(j => crate(.004, .022, .003, WHITE, [BR * .92, 0, j * .011])))), blockM = G.mesh(crate(.07, .06, .03, [.02, .02, .025, .3], [0, 0, .03]));
  const HID = [0, 0, 0, 1], wallM = G.mesh(join(crate(.07, .07, UP / 2, HID, [-POST, 0, BAR + UP / 2]), crate(.07, .07, UP / 2, HID, [POST, 0, BAR + UP / 2]), crate(POST, .08, .08, HID, [0, 0, BAR]), crate(.1, .9, .1, HID, [0, 1, BAR - .3]), crate(.42, .42, 1.02, HID, [0, 1.9, 1.02]), crate(FW + 10, .25, .75, HID, [0, 7, .75]))), I4 = pose(CAM.eye.map(v => v * (1 - F)), [0, 0, 0, 1], F);
  const at = p => CAM.eye.map((e, i) => e + (p[i] - e) * F);   // the room sees only 60 m: the live things are drawn halfway to the eye and half the size, which looks the same
  function flags(k) {   // a streamer on top of each upright, blowing the way the wind goes; limp when it is calm
    const w = S.wind, sp = Math.hypot(w[0], w[1]), d = sp > .05 ? [w[0] / sp, w[1] / sp] : [.3, .95], L = 1.3 + .14 * Math.min(sp, 8), droop = 1.1 / (1 + sp * .6);
    for (const x of [-POST, POST]) { let a = G.at(x, 0, BAR + UP - .05); for (let i = 1; i <= 6; i++) { const f = i / 6, fl = Math.sin(time * (5 + sp) + i * 1.3 + x) * .06 * (1 + sp * .25) * f, c = G.at(x + d[0] * L * f - d[1] * fl, d[1] * L * f + d[0] * fl, BAR + UP - .05 - droop * f * f), wp = Math.max(1.4, RM.s * .16 / c[3]);
      G.line(a[0], a[1], c[0], c[1], wp * (1 - .35 * (f - 1 / 6)), wp * (1 - .35 * f), i & 1 ? [1, .42, .1] : [.95, .9, .8], .95, 'line', 0); a = c; } }
  }
  // ---- what they look like
  const wear = (g, s, o, q) => { const a = [], n = []; for (let i = 0; i < g.a.length; i += 3) { const p = [g.a[i] * s[0], g.a[i + 1] * s[1], g.a[i + 2] * s[2]], m = nrm([g.n[i] / s[0], g.n[i + 1] / s[1], g.n[i + 2] / s[2]]), P = q ? qRot(q, p) : p; a.push(P[0] + o[0], P[1] + o[1], P[2] + o[2]); n.push(...(q ? qRot(q, m) : m)); } return { a, n, c: g.c, i: g.i }; };
  const paint = (g, f) => { const c = []; for (let i = 0; i < g.a.length; i += 3) c.push(...f(g.a[i], g.a[i + 1], g.a[i + 2])); return { ...g, c }; };
  /** a tube along a path, r(u) thick at u of the way */
  function pipe(path, r, col, seg = 14) { const a = [], n = [], c = [], ix = [], N = path.length - 1; let u0 = null; for (let i = 0; i <= N; i++) { const t = nrm(V.sub(path[Math.min(N, i + 1)], path[Math.max(0, i - 1)])); let u = u0 ? V.sub(u0, t.map(v => v * V.dot(u0, t))) : V.cross(t, Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); u = nrm(u); u0 = u; const w = V.cross(t, u), R0 = r(i / N); for (let k = 0; k <= seg; k++) { const e = k / seg * 6.2832, d = [0, 1, 2].map(j => u[j] * Math.cos(e) + w[j] * Math.sin(e)); a.push(...add(path[i], d, R0)); n.push(...d); c.push(...(typeof col === 'function' ? col(add(path[i], d, R0), i / N) : col)); if (i < N && k < seg) { const p = i * (seg + 1) + k; ix.push(p, p + 1, p + seg + 1, p + seg + 1, p + 1, p + seg + 2); } } } return { a, n, c, i: ix }; }
  const rnd = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  /* a giraffe's coat: patches with pale lines between them, the cells round points strewn through space; paler down the legs */
  const coat = (x, y, z, sc = 2.1) => { const p = [x * sc, y * sc, z * sc], b = p.map(Math.floor); let d1 = 9, d2 = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = [b[0] + i, b[1] + j, b[2] + k], d = Math.hypot(q[0] + .15 + .7 * rnd(...q) - p[0], q[1] + .15 + .7 * rnd(q[1], q[2], q[0]) - p[1], q[2] + .15 + .7 * rnd(q[2], q[0], q[1]) - p[2]); if (d < d1) { d2 = d1; d1 = d; id = rnd(...q); } else if (d < d2) d2 = d; } const s = clamp((d2 - d1 - .10) / .07, 0, 1), k = .85 + .35 * id; return [mix(.78, .40 * k, s), mix(.60, .155 * k, s), mix(.34, .04 * k, s), .3]; };
  const CREAM = [.78, .62, .38, .3], HOOF = [.07, .05, .04, .5], HORN = [.10, .05, .03, .3];
  let GB = null, GN = null, TU = null, BL2 = null, FLG = null;
  function giraffe() {
    const f = (g, k) => paint(g, (x, y, z) => { const c = coat(x, y, z, k), d = clamp((-z - 1.35) / .9, 0, 1); return [mix(c[0], CREAM[0], d), mix(c[1], CREAM[1], d), mix(c[2], CREAM[2], d), .3]; }), leg = (x, y, bx) => [pipe([[x, y * .8, -.5], [x + bx, y, -1.0], [x + bx * 1.2, y, -1.55], [x + bx * .4, y, -1.85], [x + bx * .3, y, -2.5], [x + bx * .35, y, -2.95]], u => u < .35 ? mix(.27, .15, u / .35) : u < .62 ? .135 - .02 * Math.sin((u - .35) * 20) : mix(.10, .085, (u - .62) / .38), CREAM, 12), wear(globe(2, HOOF), [.13, .13, .11], [x + bx * .4 + .02, y, -SH + .1])];
    const body = [wear(globe(5, CREAM), [1.42, .66, .78], [-1.42, 0, -.62]), wear(globe(4, CREAM), [.72, .54, .80], [-.32, 0, -.42]), wear(globe(4, CREAM), [.62, .58, .70], [-2.35, 0, -.72])];
    GB = G.mesh(join(...body.map(g => f(g)), ...[leg(-.35, .30, .05), leg(-.5, -.30, -.12), leg(-2.45, .32, -.12), leg(-2.3, -.32, .08)].flat().map((g, i) => i & 1 ? g : f(g, 2.6)), pipe([[-2.9, 0, -.45], [-3.1, 0, -.75], [-3.12, 0, -1.3], [-3.05, 0, -1.7]], u => .05 - .02 * u, CREAM, 8), wear(globe(2, HORN), [.09, .09, .26], [-3.04, 0, -1.9])));
    const nk = pipe(Array.from({ length: 34 }, (_, i) => { const u = i / 33; return [-.10 * Math.sin(u * 3.14), 0, -.35 + u * (NECK + .4)]; }), u => mix(.47, .205, Math.pow(u, .55)), p => coat(p[0], p[1], p[2], 2.5), 26), mane = pipe(Array.from({ length: 40 }, (_, i) => { const u = i / 39; return [-.10 * Math.sin(u * 3.14) - mix(.44, .20, Math.pow(u, .55)), 0, -.1 + u * (NECK + .2)]; }), u => .055 + .035 * Math.abs(Math.sin(u * 60)), [.26, .09, .03, .2], 8), H = [0, 0, NECK];
    const head = [wear(globe(3, CREAM), [.34, .235, .26], add(H, [.08, 0, .06])), wear(globe(3, (x, y, z) => x > .45 ? [.30, .20, .14, .4] : CREAM), [.46, .165, .165], add(H, [.52, 0, -.10]), qAxis(0, 1, 0, .22)), ...[-1, 1].flatMap(s => [wear(globe(2, [.02, .012, .01, 1.8]), [.055, .035, .06], add(H, [.2, s * .215, .12])), wear(globe(2, [.70, .48, .30, .3]), [.05, .20, .09], add(H, [-.12, s * .30, .2]), qAxis(1, 0, 0, s * .35)), pipe([add(H, [.02, s * .09, .24]), add(H, [-.02, s * .11, .52])], () => .042, CREAM, 10), wear(globe(2, HORN), [.07, .07, .07], add(H, [-.02, s * .11, .55])), wear(globe(1, HOOF), [.03, .02, .02], add(H, [.92, s * .07, -.13]))])];
    GN = G.mesh(join(nk, mane, ...head.map((g, i) => i ? g : paint(g, (x, y, z) => coat(x, y, z, 5)))));
  }
  const D2 = (m, p, q, s = 1, ex) => { const o = pose(at(p), q, 1), k = Array.isArray(s) ? s : [s, s, s]; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] *= k[c] * F; G.draw(m, o, ex || { shine: .5 }); };
  function drawZoo() {
    if (!GB) giraffe(); for (const g of S.zoo) { const turn = g.f < 0 ? qAxis(0, 0, 1, Math.PI) : NOQ, th = neckAt(g, time), br = 1 + .012 * Math.sin(time * 1.8 + g.s), jl = .10 * g.jolt * Math.sin(g.jolt * 26); D2(GB, [g.x, g.y, SH], qMul(turn, qAxis(0, 1, 0, jl * .3)), [1, br, br]); D2(GN, [g.x, g.y, SH], qMul(turn, qAxis(0, 1, 0, th + jl)), 1); }
    if (!FLG) FLG = [[.80, .07, .05], [.92, .62, .04], [.05, .34, .72], [.05, .42, .16]].map(c => { const a = [-.24, 0, 0, .24, 0, 0, 0, .02, -.62, -.24, .015, 0, .24, .015, 0, 0, .035, -.62], n = [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]; return G.mesh({ a, n, c: Array(6).fill([...c, .4]).flat(), i: [0, 1, 2, 3, 5, 4] }); });
    for (let i = 0; i < 11; i++) { const x = -POST + (i + .5) * POST * 2 / 11, u = x / POST, z = FLAGZ - .55 * (1 - u * u); D2(FLG[i % 4], [x, 0, z], qMul(qAxis(0, 1, 0, -u * .18), qAxis(1, 0, 0, .3 * Math.sin(time * 3 + i) + clamp(S.wind[1] * .05, -.6, .6))), 1.05); }
  }
  const BR2 = [.72, .43, .08, 1.7], BRI = [.42, .22, .035, 1.2], TBH = 1.42;
  function tubaMesh() {   /* one unit wide at the bell: the bell, the big loops of pipe under it, three valves, and a stand to keep it upright */
    const loop = (r, z, y, a0, a1, th, n = 40) => pipe(Array.from({ length: n + 1 }, (_, i) => { const t = mix(a0, a1, i / n); return [Math.cos(t) * r, y + .10 * (i / n - .5), z + Math.sin(t) * r]; }), u => th, BR2, 14);
    TU = G.mesh(join(lathe([[.085, .30, BR2], [.10, .55, BR2], [.135, .78, BR2], [.20, .97, BR2], [.32, 1.13, BR2], [.50, 1.25, BR2], [.72, 1.335, BR2], [.90, 1.385, BR2], [.985, 1.40, BR2], [1, 1.42, BR2], [.985, 1.437, BR2], [.955, 1.43, BRI], [.72, 1.36, BRI], [.49, 1.265, BRI], [.31, 1.14, BRI], [.19, .98, BRI], [.12, .78, [.10, .05, .01, .4]], [.08, .55, [.02, .01, .005, .1]], [0, .54]], 64),
      loop(.42, .46, -.05, 1.2, 7.4, .062), loop(.30, .46, -.16, 0, 6.4, .046), loop(.36, .46, .10, -.6, 5.5, .052), pipe([[.0, 0, .32], [.02, -.02, .2], [.16, -.05, .10], [.32, -.05, .16]], () => .078, BR2), ...[-1, 0, 1].flatMap(i => [wear(lathe([[.052, -.17, BR2], [.052, .17, BR2], [.062, .175, BR2], [.062, .20, BR2], [.02, .205, [.75, .76, .8, 1.8]], [.02, .27, [.75, .76, .8, 1.8]], [.045, .272, [.9, .88, .82, 1]], [.045, .29, [.9, .88, .82, 1]], [0, .292]], 18), [1, 1, 1], [i * .125, -.24, .48])]), pipe([[-.30, -.16, .62], [-.46, -.26, .80], [-.52, -.38, .86]], () => .022, BR2, 10), wear(lathe([[.02, 0, BR2], [.05, .06, BR2], [.055, .07, BR2], [.04, .05]], 16), [1, 1, 1], [-.52, -.38, .86], qAxis(1, 0, 0, 1.2)),
      ...[0, 1, 2].map(i => { const t = i * 2.094 + .5; return pipe([[Math.cos(t) * .10, Math.sin(t) * .10, .30], [Math.cos(t) * .5, Math.sin(t) * .5, .02]], () => .02, [.05, .05, .055, .8], 8); })));
  }
  function drawTuba() { const T = S.tuba; if (!TU) tubaMesh(); const w = 1 + T.puff * 1.1, h = 1 - T.puff * .9; D2(TU, [T.x, T.y + T.r * .42, 0], qMul(qAxis(1, 0, 0, .30), qAxis(0, 0, 1, T.a)), [T.r * w, T.r * w, T.r * h], { shine: 1.15 }); }
  function blimpMesh() {
    const env = paint(wear(globe(5, CREAM, (x, y, z) => 1), [RX, RZ, RZ], [0, 0, 0]), (x, y, z) => { const a = Math.atan2(z, y), g = Math.cos(a * 8), seam = Math.abs(g) < .10 || Math.abs(((x + 9) * 1.15) % 1 - .5) > .47, u = x / RX, k = seam ? .72 : 1; return (Math.abs(u) > .80 ? [.70 * k, .06 * k, .05 * k] : Math.abs(z + .12) < .30 && Math.abs(u) < .80 ? [.70 * k, .06 * k, .05 * k] : [.80 * k, .78 * k, .72 * k]).concat(.75); });
    env.a = env.a.map((v, i) => i % 3 ? v * (1 - .16 * Math.max(0, -env.a[i - i % 3] / RX)) : v); const fin = s => { const m = crate(.62, .045, .62, [.70, .06, .05, .5]); m.a = m.a.map((v, i) => i % 3 === 2 && v > 0 ? v * (m.a[i - 2] > 0 ? .25 : .95) : v); return wear(m, [1, 1, 1], qRot(s, [-3.35, 0, 1.25]), s); };
    const gl = [.95, .72, .30, .8], DK = [.09, .10, .13, .7]; BL2 = [G.mesh(join(env, ...[0, 1, 2, 3].map(i => fin(qAxis(1, 0, 0, i * Math.PI / 2))), wear(globe(3, (x, y, z) => z > -.1 && z < .42 && Math.abs(Math.sin(x * 11)) > .25 ? gl : DK), [.95, .34, .30], [.35, 0, -1.62]), ...[-1, 1].map(s => wear(globe(2, DK), [.26, .11, .11], [-.35, s * .52, -1.55])), ...[-1, 1].map(s => crate(.05, .12, .03, DK, [-.35, s * .4, -1.55])))), G.mesh(join(crate(.02, .05, .34, [.16, .16, .17, .4]), wear(globe(1, DK), [.06, .05, .05], [0, 0, 0])))];
  }
  function drawBlimp() { const B = S.blimp; if (!BL2) blimpMesh(); const yaw = B.pop ? 0 : (1 - B.yaw) * Math.PI / 2, tl = qMul(qAxis(0, 0, 1, yaw), qAxis(0, 1, 0, B.pop ? -(B.a || 0) : .05 * Math.sin(B.t * 1.1) - B.dz * .05)), k = B.r * B.s, p = [B.x, B.y, B.pop ? B.z : zB(B)], fl = B.pop ? 1 + .22 * Math.sin(B.pop * 40) * B.s : 1; if (B.pop > 4.5) return; D2(BL2[0], p, tl, [k, k * fl, k * (B.pop ? .5 + .5 * B.s : 1)], { shine: .55 }); if (!B.pop) for (const s of [-1, 1]) D2(BL2[1], add(p, qRot(tl, [-.64, s * .52, -1.55]), B.r), qMul(tl, qAxis(1, 0, 0, time * 17 * s)), B.r); }
  function oddShade() { for (const g of S.zoo) { G.flat(g.x - g.f * 1.35, g.y, .01, 1.9, .75, [0, 0, 0], .42); const [H] = headAt(g, neckAt(g, time)); G.flat(H[0], H[1], .012, .6 + .06 * H[2], .35, [0, 0, 0], .30 / (1 + H[2] * .25)); } const T = S.tuba, B = S.blimp; if (T) { G.flat(T.x, T.y, .01, T.r * 1.15, T.r * 1.0, [0, 0, 0], .40); G.flat(T.x, T.y, .012, T.r * .5, T.r * .42, [0, 0, 0], .4); } if (B && B.pop < 4.5) G.flat(B.x, B.y, .01, RX * B.r * B.s, RZ * B.r * B.s * 1.3, [0, 0, 0], .30); }
  function draw(m, dt) {
    if (!U.layout()) return; const z = look(m, dt), k = m.kick || 0, g = .3 + .35 * k + .2 * (m.bass || 0) + .8 * flash, b = S.ball;
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .025 * k, nearTex: near, near: clamp(z * 1.6 - .6, 0, 1), X: NEAR, maskTex: mask, team: colors(), emblemTex: band(), emblems: EMB });
    G.lights = [[-.45, .55, .7, -1, [1.15, 1.08, .98]], [.45, .55, .7, -1, [1.15, 1.08, .98]], [-.5, -.6, .6, -1, [.55, .55, .55]], [.5, -.6, .6, -1, [.55, .55, .55]], [0, .2, 1, -1, [.35, .35, .32]]]; G.sky = [.10, .11, .16]; G.gnd = [.03, .09, .03];
    // the line of scrimmage across the field, seven yards in front of the ball
    const yl = -(S.D - 7) * YD, A1 = G.at(-FW, yl, .02), A2 = G.at(FW, yl, .02); G.line(A1[0], A1[1], A2[0], A2[1], Math.max(1, RM.s * .12 / A1[3]), Math.max(1, RM.s * .12 / A2[3]), [.35, .62, 1], .55, 'line', 0);
    const px = RM.s * BL * 2 / Math.max(.1, G.at(...b.p)[3]), big = Math.max(1, (U.up ? 13 : 12) / Math.max(.5, px)), zg = .01, u = clamp(1 - b.p[2] / 25, 0, 1);
    G.flat(b.p[0], b.p[1], zg, BR * big * (1.4 + 1.6 * (1 - u)), BR * big * (1.2 + 1.3 * (1 - u)), [0, 0, 0], .5 * u * u);
    if (S.phase === 'ready') G.flat(b.p[0], b.p[1] - .35, zg, .25, .18, [0, 0, 0], .25);
    oddShade(); G.flush(); G.solid(); G.draw(wallM, I4, { al: 0, deep: true }); if (S.zoo.length) drawZoo(); if (S.tuba) drawTuba(); if (S.blimp) drawBlimp();
    if (S.phase === 'ready') { G.draw(blockM, pose(at([b.p[0], b.p[1], 0]), [0, 0, 0, 1], big * F), { shine: .2 }); }
    const hs = Math.hypot(b.v[0], b.v[1]), ax = hs > .5 ? [b.v[1] / hs, -b.v[0] / hs, 0] : [1, 0, 0], q = qMul(qAxis(ax[0], ax[1], ax[2], b.ang), qAxis(1, 0, 0, -.18));
    G.draw(ballM, pose(at(b.p), q, big * F), { shine: .35 });
    if (S.phase === 'fly' && trail.length > 2) { for (let i = 1; i < trail.length; i++) { const a = G.at(...trail[i - 1]), c = G.at(...trail[i]), wp = Math.max(1.2, RM.s * BR * big * .6 / c[3]); G.line(a[0], a[1], c[0], c[1], wp * i / trail.length, wp * (i + 1) / trail.length, [1, .95, .85], .3 * i / trail.length, 'line', 0); } }
    flags(k);
    if (S.phase === 'ready' && you()) guide(b);
    if (track.length > 1 && S.phase === 'ready') for (let i = 1; i < track.length; i++) G.line(track[i - 1][0], track[i - 1][1], track[i][0], track[i][1], 2.5, 2.5, [1, 1, 1], .35 * i / track.length, 'line', 0);
    G.flush(true); G.flush();
  }
  // ---- your foot: a flick up the screen. Its speed at the end is the strength, its direction the aim, the way it bows the hook
  const cv = U.cv;
  function flick() {
    const H = G.H, a = track[0], e = track[track.length - 1], now = e[2]; let j = track.length - 1; while (j > 0 && now - track[j - 1][2] < 130) j--; j = Math.max(0, j - 1);
    const f = track[j], dt = Math.max(16, now - f[2]) / 1000, up = (f[1] - e[1]) / H / dt, dx = e[0] - a[0], dy = a[1] - e[1], L = Math.hypot(dx, dy);
    if (dy < H * .05 || up < .5 || dy < Math.abs(dx) * .6) return null;
    let bow = 0; for (const q of track) { const s = ((q[0] - a[0]) * dy + (q[1] - a[1]) * dx) / L; if (Math.abs(s) > Math.abs(bow)) bow = s; } bow /= L;   // + : the flick bowed out to the right
    return { p: clamp((up - .6) / 3.4, .03, 1.25), a: Math.atan2(dx, dy) * .3 + bow * .12, k: clamp(-bow * 6, -2.2, 2.2) };
  }
  cv.addEventListener('pointerdown', e => { if (!U.on() || U.open() || e.button || !you() || S.phase !== 'ready') return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); track = [[x, y, performance.now()]]; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!track.length) return; const [x, y] = U.spot(e); track.push([x, y, performance.now()]); if (track.length > 90) track.splice(1, 1); });
  const lift = e => { if (!track.length) return; const [x, y] = U.spot(e); track.push([x, y, performance.now()]); const f = you() && S.phase === 'ready' ? flick() : null; track = []; if (f) boot(f.p, f.a, f.k, 0); };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', () => { track = []; });
  function key(e) {
    if (!U.on() || U.open()) return false; const k = e.key.toLowerCase(), d = k.length === 1 && KEYS[k]; if (d) { keys[d] = 1; U.touch = false; S.eye = 1; return true; } if (k === 'w' || k === 's') { if (U.free) farther(k === 'w' ? -5 : 5); return true; } return false;
  }
  // ---- motion: the phone is the foot. How hard the swing, where it leaned just before, and how it turned through the ball
  function swing(s) {
    if (!you() || S.phase !== 'ready') return; const t = s.early || s.tilt || [0, 0];
    boot(clamp(.12 + .95 * s.power, .05, 1.2), clamp(t[0] / 16 * .1 + (s.side || 0) * .03, -.2, .2), clamp((s.twist || 0) / 25, -1.6, 1.6), 0);
  }
  stop();
  // ---- the home team: its colors on the seats, the home shirts, the end zone, the walls and the band between the decks (kick-mask.jpg says
  // where: red the main color, green the second, blue the ribbon boards), its name painted on the band, its badges beside it
  const TEAMS = [["House colors","#2A4B7C","#FFCF48","#FFB65C","",""],["Arizona","#97233F","#F2F2F2","#FF4A5A","ARI"],["Atlanta","#A71930","#151515","#FF3A4A","ATL"],["Baltimore","#241773","#9E7C0C","#8A5CFF","BAL"],["Buffalo","#00338D","#C60C30","#2E7BFF","BUF"],["Carolina","#0085CA","#101820","#2EB0FF","CAR"],["Chicago","#0B162A","#C83803","#FF6A2E","CHI"],["Cincinnati","#FB4F14","#151515","#FF7A2E","CIN"],["Cleveland","#311D00","#FF3C00","#FF6A2E","CLE"],["Dallas","#041E42","#869397","#6AA8FF","DAL"],["Denver","#FB4F14","#002244","#FF7A2E","DEN"],["Detroit","#0076B6","#B0B7BC","#3AB0FF","DET"],["Green Bay","#203731","#FFB612","#FFC72C","GB"],["Houston","#03202F","#A71930","#FF3A4A","HOU"],["Indianapolis","#002C5F","#F2F2F2","#3A8CFF","IND"],["Jacksonville","#006778","#D7A22A","#2ED6E0","JAX"],["Kansas City","#E31837","#FFB81C","#FF3A4A","KC"],["Las Vegas","#151515","#A5ACAF","#E8E8E8","LV"],["Los Angeles, blue and gold","#003594","#FFD100","#3A7BFF","LA"],["Los Angeles, powder blue","#0080C6","#FFC20E","#3AB8FF","LA"],["Miami","#008E97","#FC4C02","#2EE0E8","MIA"],["Minnesota","#4F2683","#FFC62F","#A060FF","MIN"],["New England","#002244","#C60C30","#3A7BFF","NE"],["New Orleans","#101820","#D3BC8D","#E8C880","NO"],["New York, blue and red","#0B2265","#A71930","#3A6BFF","NY"],["New York, green and white","#125740","#F2F2F2","#2BD46A","NY"],["Philadelphia","#004C54","#A5ACAF","#2ED6C0","PHI"],["Pittsburgh","#101820","#FFB612","#FFC72C","PIT"],["San Francisco","#AA0000","#B3995D","#FF3A3A","SF"],["Seattle","#002244","#69BE28","#78E020","SEA"],["Tampa Bay","#D50A0A","#34302B","#FF3A3A","TB"],["Tennessee","#0C2340","#4B92DB","#4BB2FF","TEN"],["Washington","#5A1414","#FFB612","#FFC72C","WAS"]];
  const NC = TEAMS.length; TEAMS.push(...League.rows); League.art(o.base || 'games/');   // our own league after the cities
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), lit = h => { const c = lin(h), m = Math.max(...c, .001); return c.map(v => v / m); }, hex = h => /^#[0-9a-f]{6}$/i.test(h);
  const luma = h => lin(h).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), srgb = c => '#' + c.map(v => Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  let team = keep.get('kick-team') || String(NC + League.rows.findIndex(r => r.nick === 'Scorpions')), painted = null; const pick = () => { if (team.includes(',')) { const [a, b] = team.split(','); if (hex(a) && hex(b)) return ['Your own', a, b, b, '', '']; } return TEAMS[+team] || TEAMS[0]; };
  const colors = () => painted || (painted = (t => [lin(t[1]), lin(t[2]), lit(t[3])])(pick()));
  const word = t => t.nick ? t.nick.toUpperCase() : t[0].startsWith('House') || t[0] === 'Your own' ? '' : t[0].replace(/,.*$/, '').toUpperCase();
  // where the band is in the picture (kick.py prints it): its corners clockwise from the top left, and the two uprights that stand in front of it
  const BAND = [[.24518, .28721], [.75482, .28721], [.75419, .31066], [.24581, .31066]], BANDW = 68.77, BANDH = 2, UPR = [[.47076, .41878, .47025, .25373], [.52924, .41878, .52975, .25373]];
  const EC = [.5, (BAND[0][1] + BAND[2][1]) / 2], ER = [(BAND[1][0] - BAND[0][0]) / 2 * 1.5, (BAND[2][1] - BAND[0][1]) / 2 * 1.5];
  const EMB = new Float32Array([EC[0], EC[1], ER[0], ER[1], -9, -9, .01, .01, -9, -9, .01, .01, -9, -9, .01, .01, -9, -9, .01, .01]);
  const onBand = (() => {   // from the picture back onto the band, 0..1 across and down: the band is flat, so this is a projective map, from its corners
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = BAND, a1 = x1 - x2, a2 = x3 - x2, a3 = x0 - x1 + x2 - x3, b1 = y1 - y2, b2 = y3 - y2, b3 = y0 - y1 + y2 - y3, dd = a1 * b2 - a2 * b1, g = (a3 * b2 - a2 * b3) / dd, h = (a1 * b3 - a3 * b1) / dd;
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
    const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
    return (u, v) => { const w = m[6] * u + m[7] * v + m[8]; return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w]; };
  })();
  let words = keep.get('kick-letters'), ownPic = keep.get('kick-badge'), bandT = null, bandNext = null, bandK = '', picIm = null;
  const PXM = 40, DW = Math.round(BANDW * PXM), DH = BANDH * PXM, TW = 2048, TH = 128, GAP = .0008;
  // the band is lit less than it is bright in the picture (the plate shades what is painted on it by the picture's light): painted a little brighter
  const bright = h => { const c = lin(h).map(v => v * 1.45), m = Math.max(1, ...c); return srgb(c.map(v => v / m)); };
  function badgeAt(x, cx, cy, r, t) {   // a round badge: the team's letters on its second color, ringed; or your own picture; or a football
    const a = bright(t[1]), b = bright(t[2]); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = b; x.fill(); x.clip();
    if (picIm && picIm.complete && picIm.naturalWidth) { const s = Math.max(2 * r / picIm.naturalWidth, 2 * r / picIm.naturalHeight); x.filter = 'brightness(1.3)'; x.drawImage(picIm, cx - picIm.naturalWidth * s / 2, cy - picIm.naturalHeight * s / 2, picIm.naturalWidth * s, picIm.naturalHeight * s); x.filter = 'none'; }
    else if (t.em != null && League.art().complete && League.art().naturalWidth) { x.filter = 'brightness(1.25)'; x.drawImage(League.art(), ...League.cell(t.em), cx - r * .86, cy - r * .86, r * 1.72, r * 1.72); x.filter = 'none'; }
    else if (t[4]) { let f = r * .9; x.font = `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; const mw = x.measureText(t[4]).width; if (mw > r * 1.2) { f *= r * 1.2 / mw; x.font = `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = a; x.fillText(t[4], cx, cy + f * .05); }
    else { const L = r * .7, W = r * .42; x.translate(cx, cy); x.rotate(-.55); x.fillStyle = a; x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, -W * 1.55, L, 0); x.quadraticCurveTo(0, W * 1.55, -L, 0); x.fill(); x.clip();   /* a football: pointed ends, two stripes, the laces */
      x.strokeStyle = b; x.lineWidth = r * .08; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * L * .56, -W); x.lineTo(s * L * .56, W); x.stroke(); } x.lineWidth = r * .055; x.beginPath(); x.moveTo(-L * .3, -W * .05); x.lineTo(L * .3, -W * .05); for (let i = -2; i <= 2; i++) { x.moveTo(i * L * .13, -W * .3); x.lineTo(i * L * .13, W * .2); } x.stroke(); }
    x.restore(); x.lineWidth = r * .13; x.strokeStyle = a; x.beginPath(); x.arc(cx, cy, r * .93, 0, 7); x.stroke(); x.lineWidth = r * .05; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
  }
  function design() {   // the band laid flat: the name in the middle, across the uprights (they stand in front of it), badges either side
    const t = pick(), c = document.createElement('canvas'); c.width = DW; c.height = DH; const x = c.getContext('2d'), X = m => DW / 2 + m * PXM, Y = DH / 2, w = (words != null ? words : word(t)).toUpperCase();
    let half = 0;
    if (w) { let f = 1.3 * PXM; const font = () => `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; x.font = font(); const mw = x.measureText(w).width; if (mw > 22 * PXM) { f *= 22 * PXM / mw; x.font = font(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const la = luma(t[1]), lb = luma(t[2]); x.lineWidth = .12 * PXM; x.strokeStyle = la < .2 && lb < .2 ? 'rgba(255,255,255,.85)' : la > .45 && lb > .45 ? 'rgba(0,0,0,.6)' : 'rgba(0,0,0,.35)';
      x.strokeText(w, X(0), Y + f * .05); x.fillStyle = bright(t[2]); x.fillText(w, X(0), Y + f * .05); half = x.measureText(w).width / 2 / PXM; }
    for (const m of w ? [half + 2.4, 27] : [0, 13, 27]) for (const s of m ? [-1, 1] : [1]) badgeAt(x, X(m * s), Y, .82 * PXM, t);
    return c;
  }
  function bake() {   // the band as the kicker sees it: every pixel of the emblem's box in the picture, looked up on the band laid flat
    const src = design().getContext('2d').getImageData(0, 0, DW, DH).data, c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'), im = x.createImageData(TW, TH), o = im.data, bg = lin(pick()[1]).map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
    const up = UPR.map(([u0, v0, u1, v1]) => v => u0 + (u1 - u0) * (v - v0) / (v1 - v0));
    for (let j = 0; j < TH; j++) { const v = EC[1] + ((j + .5) / TH * 2 - 1) * ER[1], u0 = up[0](v), u1 = up[1](v);
      for (let i = 0; i < TW; i++) { const p = (j * TW + i) * 4; o[p] = bg[0]; o[p + 1] = bg[1]; o[p + 2] = bg[2]; const u = EC[0] + ((i + .5) / TW * 2 - 1) * ER[0];
        if (Math.abs(u - u0) < GAP || Math.abs(u - u1) < GAP) continue;
        const [s, t] = onBand(u, v); if (s < 0 || s > 1 || t < 0 || t > 1) continue;
        const fx = s * DW - .5, fy = t * DH - .5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy; let r = 0, g = 0, b = 0, al = 0;
        for (const [dx, dy, w] of [[0, 0, (1 - ax) * (1 - ay)], [1, 0, ax * (1 - ay)], [0, 1, (1 - ax) * ay], [1, 1, ax * ay]]) { const q = (clamp(iy + dy, 0, DH - 1) * DW + clamp(ix + dx, 0, DW - 1)) * 4, aw = src[q + 3] * w; r += src[q] * aw; g += src[q + 1] * aw; b += src[q + 2] * aw; al += aw; }
        if (al > 0) { o[p] = r / al; o[p + 1] = g / al; o[p + 2] = b / al; o[p + 3] = al; } } }
    x.putImageData(im, 0, 0); return c.toDataURL('image/png');
  }
  function band() {   // the emblem: made again when the team, the name or the picture change; the old one stays up until the new one is loaded
    if (bandNext && bandNext.ok) { if (bandT) G.gl.deleteTexture(bandT.t); bandT = bandNext; bandNext = null; }
    if (ownPic && (!picIm || picIm.src !== ownPic)) { picIm = new Image(); picIm.onload = () => { bandK = ''; }; picIm.src = ownPic; } else if (!ownPic) picIm = null;
    const t = pick(), k = t.join() + '|' + words + '|' + (ownPic ? ownPic.length : 0) + '|' + !!(picIm && picIm.complete) + '|' + (t.em != null && League.art().complete); if (bandK === k) return bandT || bandNext; bandK = k;
    if (bandNext) G.gl.deleteTexture(bandNext.t); bandNext = G.texture(bake()); return bandT || bandNext;
  }
  const teams = d => League.menu(d, U, TEAMS, [{ label: 'Home team', title: 'The home team', get: () => team, set: v => { team = v; painted = null; keep.set('kick-team', v); }, own: true }], extras);
  /** under the teams: the name on the band, and a picture of your own */
  function extras(p) {
    const t = pick(), el = document.createElement('div'); el.className = 'tm'; el.innerHTML = `<p>On the band between the decks</p><label>Name: <input type="text" class="lt" maxlength="14" autocomplete="off" spellcheck="false" placeholder="${word(t) || 'Type a name'}" value="${words != null ? words.replace(/[^A-Za-z0-9 .&'-]/g, '') : ''}"></label><label class="fp" role="button" tabindex="0"><span>${ownPic ? 'Use a different picture' : 'Put a picture of your own on the badges'}</span><input type="file" accept="image/*"></label>${ownPic ? '<button type="button" class="np">Take the picture off</button>' : ''}`; p.insertBefore(el, p.querySelector('.go'));
    const np = el.querySelector('.np'); if (np) np.addEventListener('click', e => { e.stopPropagation(); ownPic = null; picIm = null; try { localStorage.removeItem('loudbox-kick-badge'); } catch (x) { /* a private window */ } np.remove(); });
    el.querySelector('.lt').addEventListener('input', e => { const v = e.target.value.replace(/[^A-Za-z0-9 .&'-]/g, '').slice(0, 14); words = v.trim() ? v : null; if (words) keep.set('kick-letters', v); else try { localStorage.removeItem('loudbox-kick-letters'); } catch (x) { /* a private window */ } });
    el.querySelector('input[type=file]').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ownPic = c.toDataURL('image/png'); if (ownPic.length > 300000) ownPic = c.toDataURL('image/jpeg', .85); keep.set('kick-badge', ownPic); el.querySelector('.fp span').textContent = 'Use a different picture'; }; im.onerror = () => U.say('That picture can’t be opened', 1600); im.src = u; });
  }
  return U.api({ T: { get S() { return S; }, G, goldOf, sim, clear, cpuOdd, neckAt, get time() { return time; }, boot, band, design, pick, solve, cross, cpuKick, swing, place, get track() { return track; } }, state: () => null,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok });
}
return { create, solve, cross, step };
})();
if (typeof window !== 'undefined') window.Kick = Kick;
if (typeof module !== 'undefined') module.exports = Kick;
