'use strict';
/* Ten-pin bowling for the "Starlite Lanes" set. games/bowling-base.jpg is the rendered alley, bowling-glow.jpg its lamps alone and
   bowling-near.jpg the pin deck close up, for when the view follows the ball. Ball and pins are live: the pins are solid bodies that
   tip, spin and knock each other over. Alone, against the computer, two people taking turns, or a friend on their phone.
   Needs games/parlor.js. x right, y down the lane (foul line 0, head pin 8.4), z up; meters, with a lane about half as long as a real one. */
const Bowling = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, qTurn, qRot, lathe, globe, crate, join, table, room } = Parlor, R = Math.random, HEAD = 8.4, END = HEAD + 1.12, HALF = .525, WALL = .765, GZ = -.089, Y0 = .22;
let BR = .108, MB = 6.4, MP = 1.5, CG = .147;   /* the ball and pins in play: ten-pin, or duckpin below */
const CAM = { eye: [0, -2.6, 1.55], at: [0, 8, .10], up: [0, 0, 1], tx: .85, ty: .60 }, NEAR = [.5 - .30 / 1.7, 1 - (.5 + .20 / 1.2), .60 / 1.7, .36 / 1.2], SPOTS = []; for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) SPOTS.push([(c - r / 2) * .3048, HEAD + r * .264]);
const LV = { easy: .024, normal: .012, hard: .0048, auto: .008 };
/* the challenge, for everyone on the lane: bumpers in the gutters (bump), how heavy the pins are (pw, left at 1: heavier or lighter pins both carried more strikes), how much the dry back end grabs a hook (hook), and how hard the oil breaks a ball to one side (brk, meters a second a second) */
const KS = [{ bump: true, pw: 1, hook: 1, brk: 0 }, { bump: false, pw: 1, hook: 1, brk: 0 }, { bump: false, pw: 1, hook: 1.35, brk: .18 }, { bump: false, pw: 1, hook: 1.5, brk: .34 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let K = KS[1], GRV = 9.81, PM = 1, EL = 1;   /* gravity, less of it on the moon; how much heavier than usual the pins are; and how springy */

/* ---------- the pins: ten solid bodies ---------- */
/* each kind of pin: its weight and center of gravity, the spheres that make its hull (height, radius), how it turns, the ring it stands on, and the ball rolled at it.
   Duckpins are short, squat and light, and the ball is a five-inch one with no holes: it slips between them, so strikes are rare. */
const KINDS = { ten: { BR: .108, MB: 6.4, MP: 1.5, CG: .147, ia: .00092, it: .0094, foot: .0262, ch: [[.030, .029], [.070, .0505], [.114, .0605], [.158, .054], [.205, .0405], [.250, .025], [.300, .0250], [.347, .0325]] },
  duck: { BR: .0635, MB: 1.65, MP: .70, CG: .088, ia: .00070, it: .0040, foot: .0180, ch: [[.019, .019], [.046, .040], [.074, .0515], [.104, .0505], [.134, .040], [.163, .0215], [.192, .0245], [.219, .0215]] } };
let IA, IT, CH, FOOT, KIND = '';
const kind = k => { const d = KINDS[k] || KINDS.ten; if (KIND === k) return; KIND = k; ({ BR, MB, MP, CG } = d); IA = 1 / (MP * d.ia); IT = 1 / (MP * d.it); CH = d.ch.map(([z, r]) => [z - CG, r]); FOOT = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * d.foot, Math.sin(i * Math.PI / 3) * d.foot, -CG]); };
kind('ten');
const pin = i => ({ i, p: [SPOTS[i][0], SPOTS[i][1], CG], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], on: true, awake: false, rest: 0, gone: false });
const ax = b => qRot(b.q, [0, 0, 1]), up = b => b.on && !b.gone && ax(b)[2] > .93 && b.p[2] > CG - .02 && b.p[2] < CG + .03;
const spinBy = (b, t) => { if (b.ball) { const k = 1 / (.4 * (b.m || MB) * (b.r || BR) ** 2); return [t[0] * k, t[1] * k, t[2] * k]; } const a = b.a, d = V.dot(a, t); return [0, 1, 2].map(i => (a[i] * d * IA + (t[i] - a[i] * d) * IT) / PM); };
const kick = (b, j, r, s) => { const m = s / (b.ball ? b.m || MB : MP * PM), w = spinBy(b, V.cross(r, j)); for (let i = 0; i < 3; i++) { b.v[i] += j[i] * m; b.w[i] += w[i] * s; } if (b.ball && !b.fly) b.v[2] = 0; };
const velAt = (b, r) => { const w = b.w, v = b.v; return [v[0] + w[1] * r[2] - w[2] * r[1], v[1] + w[2] * r[0] - w[0] * r[2], v[2] + w[0] * r[1] - w[1] * r[0]]; };
const give = (b, r, n) => { const c = V.cross(spinBy(b, V.cross(r, n)), r); return (b.ball ? 1 / (b.m || MB) : 1 / (MP * PM)) + V.dot(c, n); };
const floorAt = (x, y) => y > END ? -.55 : Math.abs(x) < HALF ? 0 : GZ;
/** one small step of everything on the pin deck; balls: the one that's rolling, or a few */
function world(pins, balls, dt, hit) {
  const C = [], live = pins.filter(b => b.on && !b.gone);
  for (const b of live) if (b.awake || !b.c) { b.a = ax(b); b.c = CH.map(([z]) => [b.p[0] + b.a[0] * z, b.p[1] + b.a[1] * z, b.p[2] + b.a[2] * z]); }
  const add = (A, B, p, n, d, e, mu) => {
    const ra = V.sub(p, A.p), rb = B ? V.sub(p, B.p) : null, vn = V.dot(V.sub(velAt(A, ra), B ? velAt(B, rb) : [0, 0, 0]), n);
    C.push({ A, B, ra, rb, n, jn: 0, jt: [0, 0, 0], mu, k: 1 / (give(A, ra, n) + (B ? give(B, rb, n) : 0)), want: (vn < -.35 ? -e * vn : 0) + clamp((d - .0015) * .18 / dt, 0, .9) }); return -vn;
  };
  for (const ball of balls) if (!ball.gone) for (const b of live) {
    const dx = b.p[0] - ball.p[0], dy = b.p[1] - ball.p[1]; if (dx * dx + dy * dy > .16) continue; let best = null;
    for (let i = 0; i < 8; i++) { const d = V.sub(b.c[i], ball.p), l = V.len(d), q = (ball.r || BR) + CH[i][1] - l; if (q > 0 && (!best || q > best.q)) best = { q, n: d.map(v => v / l), i }; }
    if (best) { b.awake = true; b.rest = 0; const s = add(b, ball, b.c[best.i].map((v, k) => v - best.n[k] * CH[best.i][1]), best.n, best.q, .50 * EL, .12); if (s > .3) hit(s * 1.3, true); }
  }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j]; if (!a.awake && !b.awake || Math.abs(a.p[0] - b.p[0]) > .37 || Math.abs(a.p[1] - b.p[1]) > .37 || Math.abs(a.p[2] - b.p[2]) > .37) continue; let best = null, two = null;
    for (let m = 0; m < 8; m++) for (let n = 0; n < 8; n++) { const A = a.c[m], B = b.c[n], x = A[0] - B[0], y = A[1] - B[1], z = A[2] - B[2], s = CH[m][1] + CH[n][1], l2 = x * x + y * y + z * z; if (l2 >= s * s) continue; const l = Math.sqrt(l2) || 1e-5, q = s - l, o = { q, m, n: [x / l, y / l, z / l] }; if (!best || q > best.q) { two = best; best = o; } else if (!two || q > two.q) two = o; }
    for (const o of [best, two]) if (o) { for (const k of [a, b]) if (!k.awake) { k.awake = true; k.rest = 0; } const s = add(a, b, a.c[o.m].map((v, k) => v - o.n[k] * CH[o.m][1]), o.n, o.q, .58 * EL, .14); if (s > .4 && o === best) hit(s); }
  }
  for (const b of live) {
    if (!b.awake) continue; const lying = b.a[2] < .9;
    if (b.p[2] < .42) {
      if (!lying) for (const f of FOOT) { const r = qRot(b.q, f), p = [b.p[0] + r[0], b.p[1] + r[1], b.p[2] + r[2]], z = floorAt(p[0], p[1]); if (p[2] < z + .0005 && p[2] > z - .06) add(b, null, p, [0, 0, 1], z - p[2], .12, .26); }
      for (let i = lying ? 0 : 7; i < 8; i++) { const c = b.c[i], r = CH[i][1], z = floorAt(c[0], c[1]); if (c[2] < z + r && c[2] > z - .09) { const s = add(b, null, [c[0], c[1], c[2] - r], [0, 0, 1], z + r - c[2], .30, .22); if (s > .8) hit(s * .5); } }
    }
    for (const i of [1, 2, 4, 7]) {
      const c = b.c[i], r = CH[i][1], s = Math.sign(c[0]) || 1, x = Math.abs(c[0]); if (x > WALL - r && c[2] < .70) { const k = add(b, null, [s * WALL, c[1], c[2]], [-s, 0, 0], x - WALL + r, .42, .2); if (k > .6) hit(k * .7); }
      if (c[1] > END + .34 - r) add(b, null, [c[0], END + .34, c[2]], [0, -1, 0], c[1] - END - .34 + r, .05, .6); if (c[2] < 0 && x < HALF + r && x > HALF - .02 && c[1] < END) add(b, null, [s * HALF, c[1], c[2]], [s, 0, 0], HALF + r - x, .2, .2);
    }
  }
  for (const b of live) if (b.awake) b.v[2] -= GRV * dt;
  for (let it = 0; it < 9; it++) for (const c of C) {
    const d = V.sub(velAt(c.A, c.ra), c.B ? velAt(c.B, c.rb) : [0, 0, 0]), vn = V.dot(d, c.n), o = c.jn; c.jn = Math.max(0, o + (c.want - vn) * c.k); const j = c.jn - o;
    const J = [0, 1, 2].map(i => c.jt[i] - (d[i] - vn * c.n[i]) * c.k * .55), l = V.len(J), m = c.mu * c.jn; if (l > m) for (let i = 0; i < 3; i++) J[i] *= m / (l || 1); const K = [0, 1, 2].map(i => c.n[i] * j + J[i] - c.jt[i]); c.jt = J; kick(c.A, K, c.ra, 1); if (c.B) kick(c.B, K, c.rb, -1);
  }
  for (const b of live) {
    if (!b.awake) continue; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; b.q = qTurn(b.q, b.w, dt); const f = b.a[2] > .93 ? 2.2 : 1.1; for (let i = 0; i < 3; i++) b.w[i] *= Math.exp(-dt * f); b.rest = V.len(b.v) + V.len(b.w) * .06 < .05 ? b.rest + dt : 0;
    if (b.rest > .35) { b.awake = false; b.v = [0, 0, 0]; b.w = [0, 0, 0]; if (b.a[2] > .97 && Math.abs(b.p[0]) < HALF) { const l = Math.hypot(b.q[2], b.q[3]); b.q = [0, 0, b.q[2] / l, b.q[3] / l]; b.p[2] = CG; } } if (b.p[2] < -.45) { b.gone = true; b.awake = false; }
  }
}

/* ---------- the score ---------- */
function frames(r) {
  const out = []; let i = 0, t = 0, ok = true;
  for (let f = 0; f < 10; f++) {
    const [a, b, c] = [r[i], r[i + 1], r[i + 2]], o = { m: [], t: null }; let s = null;
    if (a !== undefined && f < 9) { if (a === 10) { o.m = ['X']; if (c !== undefined) s = 10 + b + c; i++; } else { o.m = [a || '–']; if (b !== undefined) { o.m.push(a + b === 10 ? '/' : b || '–'); if (a + b < 10) s = a + b; else if (c !== undefined) s = 10 + c; } i += 2; } }
    else if (a !== undefined) { const m = (v, p, fresh) => v === 10 && fresh ? 'X' : !fresh && p + v === 10 ? '/' : v || '–'; o.m = [m(a, 0, true)]; if (b !== undefined) { o.m.push(m(b, a, a === 10)); if (a + b < 10) s = a + b; else if (c !== undefined) { o.m.push(m(c, b, a === 10 ? b === 10 : true)); s = a + b + c; } } }
    if (s === null) ok = false; if (ok) o.t = t += s; out.push(o);
  } return out;
}
function where(r) { let i = 0; for (let f = 0; f < 9; f++) { if (i >= r.length) return { f, n: 0, fresh: true }; if (r[i] === 10) i++; else { if (i + 1 >= r.length) return { f, n: 1, fresh: false }; i += 2; } } const [a, b, c] = r.slice(i); if (a === undefined) return { f: 9, n: 0, fresh: true }; if (b === undefined) return { f: 9, n: 1, fresh: a === 10 }; if (a + b < 10 || c !== undefined) return { f: 10, over: true, fresh: true }; return { f: 9, n: 2, fresh: a !== 10 || b === 10 }; }
const sum = r => { const F = frames(r); let t = 0, n = 0; for (const f of F) if (f.t !== null) { t = f.t; n++; } let i = 0; for (let k = 0; k < n && k < 9; k++) i += r[i] === 10 ? 1 : 2; return n === 10 ? t : t + r.slice(i).reduce((a, b) => a + b, 0); };

/* duckpins: up to three balls a frame. A strike counts the next two balls, a spare (all ten with two) the next one; ten with three is just ten. */
function framesD(r) {
  const out = []; let i = 0, t = 0, ok = true;
  for (let f = 0; f < 10; f++) {
    const [a, b, c] = [r[i], r[i + 1], r[i + 2]], o = { m: [], t: null }; let s = null;
    if (a !== undefined && f < 9) { if (a === 10) { o.m = ['X']; if (c !== undefined) s = 10 + b + c; i++; } else { o.m = [a || '–']; if (b !== undefined) { if (a + b === 10) { o.m.push('/'); if (c !== undefined) s = 10 + c; i += 2; } else { o.m.push(b || '–'); if (c !== undefined) { o.m.push(c || '–'); s = a + b + c; } i += 3; } } else i += 3; } }
    else if (a !== undefined) { o.m = [a === 10 ? 'X' : a || '–']; if (b !== undefined) { o.m.push(a === 10 ? (b === 10 ? 'X' : b || '–') : a + b === 10 ? '/' : b || '–'); if (c !== undefined) { const fr = a === 10 ? b === 10 : a + b === 10; o.m.push(fr && c === 10 ? 'X' : !fr && (a === 10 ? b : 0) + c === 10 ? '/' : c || '–'); s = a + b + c; } } }
    if (s === null) ok = false; if (ok) o.t = t += s; out.push(o);
  } return out;
}
function whereD(r) { let i = 0; for (let f = 0; f < 9; f++) { if (i >= r.length) return { f, n: 0, fresh: true }; if (r[i] === 10) { i++; continue; } if (i + 1 >= r.length) return { f, n: 1, fresh: false }; if (r[i] + r[i + 1] === 10) { i += 2; continue; } if (i + 2 >= r.length) return { f, n: 2, fresh: false }; i += 3; } const [a, b, c] = r.slice(i); if (a === undefined) return { f: 9, n: 0, fresh: true }; if (b === undefined) return { f: 9, n: 1, fresh: a === 10 }; if (c !== undefined) return { f: 10, over: true, fresh: true }; return { f: 9, n: 2, fresh: a === 10 ? b === 10 : a + b === 10 }; }
const sumD = r => { const F = framesD(r); let t = 0, n = 0; for (const f of F) if (f.t !== null) { t = f.t; n++; } let i = 0; for (let k = 0; k < n && k < 9; k++) i += r[i] === 10 ? 1 : r[i] + r[i + 1] === 10 ? 2 : 3; return n === 10 ? t : t + r.slice(i).reduce((a, b) => a + b, 0); };
/* the game in play picks the rules: GM is 'ten', 'duck', 'nine' (nine-pin no-tap: nine on a full rack is a strike), or one of the odd ones, which keep their own score */
const GMS = { ten: 'Ten-pin', duck: 'Duckpin', nine: 'No-tap' };
const MODES = [['ten', 'Ten-pin', 'Ten frames, two balls a frame'], ['moon', 'Moon alley', 'Hardly any gravity. Lob it, and watch them drift', 'here'], ['swarm', 'A hundred pins', 'They stand in a winding line. Steer the ball as it rolls', 'here'], ['march', 'The march', 'They hop toward you on the beat. Hold them off', 'here'],
  ['kegs', 'Powder kegs', 'One ball. Let the blast do the rest', 'here'], ['king', 'The kingpin', 'Rock him till he falls. It’s all in the timing', 'here'], ['duck', 'Duckpin', 'Squat pins, a small ball, three balls a frame'], ['nine', 'No-tap', 'Nine with your first ball is a strike']];
/* what ? says in each of the odd games: the goal, and what helps */
const GOALS = { moon: ['Gravity is a sixth of what it was, so the ball flies. Lob it under the beam and down onto the pins: five racks, two balls each, one point a pin.', ['All ten with one lob is worth 10 more.', 'The gold is a throw that comes down low at the pins. Too hard and it hits the beam.', 'Pins float into each other for a while. Wait for them.']],
  swarm: ['A hundred small pins stand in a winding line. You get three balls, and you steer each one as it rolls.', ['Follow the line. A ball that goes straight misses most of them.', 'Knock them all down early and every ball you have left is worth 10.', 'Start turning before the bend: the ball is heavy.']],
  march: ['Pins hop toward you on the beat. Knock them down before they get past: 45 seconds, and six past you ends it.', ['You can have several balls rolling at once. Don’t wait for the last one.', 'The nearest ones first. A row that’s lined up can fall to one ball.', 'Still standing when the time is up: 10 more points.']],
  kegs: ['Pins are scattered down the lane with kegs of powder among them. One ball a round. Everything the blasts knock over counts.', ['A blast throws pins into other kegs, and sets off any that are close.', 'The rails bounce, so you can reach a keg that’s hidden.', 'Clear the whole lane for 5 more.']],
  king: ['Nobody can knock the king over with one ball. Hit him in time with his rocking and he leans farther each time, till he goes.', ['A good push is worth 2. The one who topples him gets 10, and a point for every pin he takes with him.', 'With a bar, hold and wait: the gold shows up when your ball would reach him as he leans away.', 'Hit him as he comes back and you steady him.']] };
const HOW = { goal: 'Knock down all ten pins. Two balls a frame, ten frames. All ten with one ball is a strike, and your next two balls count twice.',
  keys: [['← →', 'Aim. The dots show the way the ball will go'], ['A D', 'Slide the ball along the line'], ['Q E', 'Curve it left or right'], ['Hold Space', 'Swing. Let go while the bar is in the gold'], ['← → as it rolls', 'Steer, in A hundred pins only']],
  mouse: [['Point up the lane', 'Aim'], ['Point down by the ball', 'Slide the ball over'], ['Scroll', 'Curve it'], ['Hold and let go', 'Swing, then roll when the bar is in the gold']],
  touch: [['Slide the ball', 'Put it where you want to start', 'drag'], ['Flick it up the lane', 'Roll it. A harder flick rolls faster', 'flick'], ['Bend the flick', 'Curve it that way', 'curve'], ['Slide as it rolls', 'Steer, in A hundred pins only', 'drag']],
  tips: ['Don’t hit the front pin dead on. Aim just beside it, so the ball carries on into the pins behind.', 'Let go too soon and the ball drifts left; too late and it pulls right.', 'For a corner pin, start from the other side and roll across the lane.', 'On Hard and Pro the arrows on the lane show which way the oil pulls. Aim a little the other way.'] };
let GM = 'ten', FRM = 10;   /* Game night bowls three */
  const fr = r => GM === 'duck' ? framesD(r) : frames(r), wh = r => GM === 'duck' ? whereD(r) : where(r), sm = r => GM === 'duck' ? sumD(r) : sum(r);

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'bowling', short: q => { FRM = q ? 3 : 10; }, challenge: 'Easy puts bumpers in the gutters; Hard has oil that breaks the ball to one side and a back end that grabs a hook; Pro breaks and grabs harder.', onChallenge: () => bar(), looksTitle: "Lane colors", looks: [["Starlite","#0E5158","#C4472C","#FF8A3A"],["Cherry soda","#5E1020","#E8B84A","#FF5A86"],["Space age","#1C2C58","#E3A72A","#55D6FF"],["Avocado","#4A5A20","#E07B2A","#FFB347"],["Bubblegum","#B85A82","#2AAFA2","#FF7FCF"],["Midnight","#16181E","#A0A8B4","#5B8CFF"],["Grape","#3C2060","#E8C547","#B46CFF"],["Tangerine","#C25A14","#1E4A5A","#FFB050"]], motion: "Tilt the phone to move the ball, then swing it forward to bowl. Turn your wrist as you let go to curve it.", swing: s => swing(s), name: 'Bowling', cpu: 'Against the computer:', solo: 'By yourself, for your best score', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FFF4E2', pt2: '#D9B98E', pbg: '28,14,7', pac: '#F2B23E', pon: '#2A1404' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, modes: MODES, get how() { const g = U && GOALS[U.on() ? U.run : U.mod]; return g ? { ...HOW, goal: g[0], tips: g[1] } : HOW; }, practice: 'Practice, no limit', lesson: () => lesson(),
    note: why => { if (why !== 'again' || !S) return ''; const t = tot(); return U.who.length < 2 ? `<p>${t[0]} points${t[0] >= S.best && t[0] ? ', your best game yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.bowling.odd{--sy:calc(var(--it,0px) + 128px)}.bowling.odd.up{--sy:calc(var(--it,0px) + 156px)}.bowling .pl small{letter-spacing:.06em;font-variant-numeric:tabular-nums;color:#EBCB9C}.bowling .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'bowling-base.jpg'), glow = G.texture(B + 'bowling-glow.jpg'), mask = G.texture(B + 'bowling-mask.jpg'), near = G.texture(B + 'bowling-near.jpg');
  const W = [.74, .71, .64, .10], D = [.58, .015, .012, .12], pinM = G.mesh(lathe([[0, 0, [.2, .2, .2, .5]], [.0257, 0, W], [.0286, .008, W], [.036, .030, W], [.0515, .070, W], [.0590, .098, W], [.0605, .114, W], [.0590, .132, W], [.0530, .165, W], [.0415, .205, W], [.0300, .236, W], [.0262, .247, D], [.0245, .258, W], [.0228, .276, W], [.0229, .281, D], [.0238, .292, W], [.0275, .314, W], [.0318, .338, W], [.0323, .347, W], [.0300, .362, W], [.0220, .375, W], [.0110, .3805, W], [0, .381]].map(([r, z, c]) => [r, z - CG, c]), 28));
  const pinD = G.mesh(lathe([[0, 0, [.2, .2, .2, .5]], [.0175, 0, W], [.0200, .005, W], [.0290, .018, W], [.0410, .037, W], [.0490, .058, W], [.0518, .078, W], [.0512, .092, W], [.0480, .112, W], [.0405, .134, W], [.0310, .152, W], [.0242, .166, W], [.0222, .171, D], [.0214, .176, D], [.0212, .179, W], [.0213, .182, D], [.0218, .186, D], [.0232, .192, W], [.0247, .202, W], [.0250, .210, W], [.0238, .222, W], [.0200, .231, W], [.0130, .238, W], [0, .2413]].map(([r, z, c]) => [r, z - KINDS.duck.CG, c]), 28));
  const ballD = [[.36, .085, .045], [.035, .11, .30]].map(c => G.mesh(globe(4, (x, y, z) => { const k = .5 + .5 * Math.sin(y * 7 + 2.2 * Math.sin(z * 5 + x * 3) + 1.6 * Math.sin(x * 6 - y * 2)); return [...c.map(v => v * mix(.5, 1.45, k * k)), .07]; })));
  const holes = [[.16, .30], [-.16, .30], [0, -.12]].map(([x, y]) => V.norm([x, y, 1])), ballM = [[.010, .055, .30], [.42, .018, .016]].map(c => G.mesh(globe(4, (x, y, z) => { if (holes.some(h => V.dot(h, [x, y, z]) > .9935)) return [.004, .004, .005, .6]; const k = .5 + .5 * Math.sin(x * 6 + 2.4 * Math.sin(y * 4 + z * 3) + 2 * Math.sin(z * 5 - x * 2)); return [...c.map(v => v * mix(.45, 1.5, k * k)), .08]; })));
  const barM = G.mesh(crate(.74, .022, .075, [.045, .016, .007, .25])), trimM = G.mesh(crate(.74, .024, .006, [.6, .36, .10, .15], [0, 0, .05])), bumpM = G.mesh(crate(.022, (HEAD - .2) / 2, .028, [.62, .30, .08, .2], [0, (HEAD - .2) / 2, .01])), laneM = G.mesh(crate(HALF, END / 2, .001, [0, 0, 0, 1], [0, END / 2, -.002])), beamM = G.mesh(crate(WALL, .01, .70, [0, 0, 0, 1], [0, HEAD - .40, .655 + .70])), divM = G.mesh(crate(.40, .95, .34, [0, 0, 0, 1], [WALL + .40, HEAD + .2, .32]));
  let time = 0, zoom = 0, fx = [], clack = 0, drag = null, waits = null, bits = [], smoke = [], shake = 0, flash = null, steer = null; const held = new Set(); const ball0 = x => ({ ball: true, p: [x || 0, Y0, BR], v: [0, 0, 0], w: [0, 0, 0], q: V.norm([.35, .1, .2]).map(v => v * .4).concat(Math.sqrt(1 - .16)), hook: 0, gone: false, in: 1 });
  const fresh = () => { const gm = on() ? U.run : 'ten'; setGm(gm); return { gm, odd: !GMS[gm], pts: [0, 0], go: [0, 0], bn: 0, seed: R() * 1e6 | 0, balls: [], kegs: [], king: null, slide: null, tx: 0, hk: 0, fr: { n: 0, st: 0, sp: 0, run: 0, best: 0 }, turn: 0, rolls: [[], []], pins: SPOTS.map((_, i) => pin(i)), ball: ball0(0), phase: 'aim', t: 0, best: best(on() ? U.challenge : 'normal'), ck: on() ? U.challenge : 'normal', sw: null, think: null }; }, on = () => U && U.on();
  /** the rules, the pins and the gravity of a game */
  const setGm = gm => { GM = gm; kind(gm === 'duck' || gm === 'swarm' ? 'duck' : 'ten'); ({ BR, MB } = KINDS[KIND]); GRV = 9.81; PM = EL = 1; if (gm === 'moon') GRV = 1.62; if (gm === 'swarm') { BR = .108; MB = 9; PM = 2.6; EL = .15; } };
  const bestKey = k => (GM === 'ten' ? 'bowling-best-' : `bowling-${GM}-best-`) + k, best = k => +keep.get(bestKey(k)) || (k === 'normal' && GM === 'ten' ? +keep.get('bowling-best') || 0 : 0), rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; }, tag = () => (GM !== 'ten' ? ' · ' + (GMS[GM] || U.modeName()) : '') + (S.ck !== 'normal' ? ' · ' + CHN[KS.indexOf(K)] : '');
  const tot = () => S.odd ? S.pts : S.rolls.map(sm), brk = () => K.brk && U.on() && !S.odd ? K.brk * ((wh(S.rolls[S.turn]).f * 7 + S.turn * 3) % 2 ? 1 : -1) : 0;   /* the oil breaks one way this frame, the same on both phones */
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  function bar() {
    if (!U.on()) return; if (S.odd) return oddBar(); const two = U.who.length > 1; if (U.free) { const f = S.fr; U.bar([{ name: 'Practice' + tag(), big: f.st, small: f.n ? `${f.st === 1 ? '1 strike' : f.st + ' strikes'}, ${f.sp === 1 ? '1 spare' : f.sp + ' spares'} in ${f.n}${f.best > 1 ? ` · best run ${f.best}` : ''}` : 'Strikes' }]); } else { const line = r => fr(r).map(f => f.m.join('')).filter(Boolean).slice(-5).join(' '); U.bar(U.who.map((w, i) => ({ name: w.name, big: sm(S.rolls[i]), small: line(S.rolls[i]) || 'Frame 1' + (i === 0 ? tag() : ''), on: two && i === S.turn && S.phase !== 'over' }))); } const f = wh(S.rolls[S.turn]);
    U.hint(S.phase !== 'aim' ? '' : me().far ? `${me().name} is bowling.` : me().cpu ? '' : U.lesson() ? '' : S.rolls[S.turn].length < 2 && S.fr.n < 2 ? (U.touch ? 'Slide the ball sideways to place it. Flick it up the lane to throw; bend the flick for a curve.' : U.hm ? 'Point where it should go, hold, and let go in the gold. A and D slide the ball, Q and E curve it.' : 'Drag the ball sideways to place it, then flick it up the lane and let go.') : U.free ? '' : `Frame ${f.f + 1} of 10${tag()}`);
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, rolls: S.rolls.map(r => r.slice()), pins: S.pins.filter(b => b.on && !b.gone).map(b => [b.i, +b.p[0].toFixed(4), +b.p[1].toFixed(4)]), over: S.phase === 'over', gm: S.gm });
  function load(st) { S.gm = GMS[st.gm] ? st.gm : 'ten'; S.odd = false; setGm(S.gm); S.rolls = [0, 1].map(i => (st.rolls[i] || []).map(v => clamp(v | 0, 0, 10)).slice(0, 30)); S.turn = st.turn ? 1 : 0; S.pins = SPOTS.map((_, i) => { const b = pin(i), f = st.pins.find(p => p[0] === i); if (!f) b.on = false; else { b.p[0] = +f[1]; b.p[1] = +f[2]; } return b; }); S.phase = st.over ? 'over' : 'aim'; S.ck = U.challenge; rules(); S.t = 0; S.ball = ball0(0); S.sw = null; bar(); if (st.over) U.say(won(S.rolls.map(sm)), 3000, true); }
  function start() { S = fresh(); rules(); fx = []; bits = []; smoke = []; flash = null; held.clear(); drag = null; waits = null; if (S.odd) deal(); U.root.classList.toggle('odd', S.odd); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); } function stop() { S = fresh(); rules(); drag = null; waits = null; bits = []; smoke = []; flash = null; }
  /** a throw: a = direction, p = how hard, sx = where from, sy = curve */
  function throwIt(s, from) {
    if (S.phase !== 'aim') return; if (S.odd) return oddThrow(s); if (!from && U.net && o.send) o.send({ k: 'shot', s }); const b = S.ball, v = 5.4 + 3.6 * clamp(s.p, 0, 1), a = clamp(s.a, -.12, .12); b.p = [clamp(s.sx, -1, 1) * .40, Y0, BR]; b.v = [Math.sin(a) * v, Math.cos(a) * v, 0]; b.hook = clamp(s.sy, -1, 1); b.brk = brk(); b.in = 0; b.x0 = b.p[0]; b.w = [-v / BR, b.hook * -8, 0];
    S.phase = 'roll'; S.t = 0; S.late = 0; S.up0 = S.pins.filter(up).length; S.gut = false; for (const p of S.pins) p.c = null; drag = null; U.hint(''); snd.wake(); thump();
  }
  const thump = (v = 1) => { snd.noise(.4 * v, 140, .28, { type: 'lowpass', to: 50 }); snd.tone(.25 * v, 85, .2, { to: 45 }); };
  function think(m, dt) {
    const auto = !U.on(), e = auto ? LV.auto : LV[U.level]; if (S.think == null) { S.think = auto ? 1 + R() : 1 + R() * .8; S.aimX = (R() - .5) * .34; } S.think -= dt; const b = S.ball, x = b.p[0]; b.p[0] = mix(x, S.aimX, 1 - Math.exp(-dt * 4)); b.q = qTurn(b.q, [0, (b.p[0] - x) / BR, 0], 1); if (S.think > 0 || S.think > -.7 && !m.onKick) return; S.think = null;
    const stand = S.pins.filter(up), x0 = b.p[0]; let t = [x0 > 0 ? .062 : -.062, HEAD]; if (stand.length < 10 && stand.length) { const f = stand.reduce((a, c) => c.p[1] < a.p[1] - .01 ? c : a), mx = stand.reduce((s, c) => s + c.p[0], 0) / stand.length; t = [f.p[0] - clamp(mx - f.p[0], -.06, .06) * .7, f.p[1]]; }
    const p = .55 + R() * .35, h = (R() - .5) * .5, v = 5.4 + 3.6 * p, T = Math.max(0, HEAD - 3.8) / v; throwIt({ a: Math.atan2(t[0] - x0 - (h * .95 * K.hook + brk() * (1 + (R() - .5) * e * 30)) * T * T * .5, t[1] - Y0) + (R() + R() + R() - 1.5) * 1.15 * e, p, sx: x0 / .40, sy: h });
  }
  const hitSound = (s, big) => { if (time - clack < .012) return; clack = time; const k = clamp(s / 6, 0, 1); snd.noise(.16 * k + .02, 1500 + R() * 1400, .05 + .04 * k, { q: 1.2 }); snd.tone(.20 * k + .015, 620 + R() * 620, .07, { type: 'triangle', to: 420 }); if (big && s > 2) { snd.noise(.55 * k, 420, .22, { type: 'lowpass', to: 90 }); snd.tone(.3 * k, 170, .16, { to: 70 }); } };
  function score() {
    const left = S.pins.filter(up).length, r = S.rolls[S.turn], was = wh(r), auto = !U.on(); let hit = clamp(S.up0 - left, 0, 10); const tap = GM === 'nine' && was.fresh && hit === 9; if (tap) hit = 10; S.hit = hit; r.push(hit); const now = wh(r), strike = hit === 10 && was.fresh, spare = !strike && !left, done = now.over || now.f !== was.f, two = U.who.length > 1;
    if (U.free && (now.f || now.over)) { const f = S.fr; f.n++; if (strike) { f.st++; f.best = Math.max(f.best, ++f.run); } else { f.run = 0; if (spare) f.sp++; } S.rolls[0] = []; }
    if (strike || spare) cheer(strike);
    if (!auto) U.say(tap ? 'Nine, no-tap: strike!' : strike ? 'Strike!' : spare ? 'Spare!' : S.ball.gut && !hit ? 'Gutter ball' : hit ? `${hit} ${hit === 1 ? 'pin' : 'pins'}` : 'Missed', strike || spare ? 1700 : 1200, strike || spare);
    S.sw = { t: 0, full: now.fresh || done }; S.phase = 'sweep'; S.t = 0; S.next = two && done ? 1 - S.turn : S.turn; if (auto && now.over) S.rolls = [[], []]; S.ends = !auto && !U.free && (two ? [0, 1].every(i => { const w = wh(S.rolls[i]); return w.over || w.f >= FRM; }) : now.over); bar();
    if (U.net && !U.guest && o.send) { const st = state(); st.turn = S.next; st.over = !!S.ends; st.pins = S.sw.full ? SPOTS.map((p, i) => [i, ...p]) : S.pins.filter(up).map(b => [b.i, +b.p[0].toFixed(4), +b.p[1].toFixed(4)]); o.send({ k: 'state', st }); }
  }
  function after() {
    if (S.odd) return oddAfter();
    S.ball = ball0(0); S.sw = null; S.t = 0; if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1100); return; }
    if (S.ends) return end();
    const sw = S.turn !== S.next; S.turn = S.next; S.phase = 'aim'; S.think = null; bar(); if (sw && U.on()) U.say(me().you ? 'Your turn' : me().name, 1100);
  }
  function end() { S.phase = 'over'; const t = tot()[0]; if (U.who[0].you && t > S.best) { S.best = t; keep.set(bestKey(S.ck), S.best); } bar(); if (!U.guest) U.menu('again'); }
  function sweep(dt) {   // the rest comes down, the standing pins are lifted, the fallen are swept away
    const w = S.sw, was = w.t, t = w.t += dt, at = v => was < v && t >= v;
    if (at(.7)) { w.go = true; for (const p of S.pins) { p.st = up(p); p.awake = false; p.c = null; if (p.st) p.from = p.p.slice(); } snd.noise(.14, 700, .5, { q: 2, to: 420 }); }
    if (w.go) {
      const L = ease(clamp((t - .9) / .5, 0, 1)); w.y = t < 2.1 ? mix(HEAD - .34, END + .10, ease(clamp((t - 1.5) / .6, 0, 1))) : mix(END + .10, HEAD - .34, ease(clamp((t - 2.1) / .45, 0, 1))); w.z = t < 2.5 ? mix(.80, .085, ease(clamp((t - .7) / .3, 0, 1))) : mix(.085, .80, ease(clamp((t - 2.55) / .3, 0, 1)));
      if (t < 2.2) for (const p of S.pins) { if (p.st) p.p[2] = CG + L * .75; else if (p.on && !p.gone && t > 1.5) { if (p.p[1] < w.y + .07) { p.q = qTurn(p.q, [-(w.y + .07 - p.p[1]) * 6, 0, 0], 1); p.p[1] = w.y + .07; } if (p.p[1] > END) { p.p[2] -= dt * 3; if (p.p[2] < -.3) p.gone = true; } } }
    }
    if (at(1.5)) snd.noise(.2, 500, .6, { to: 900, q: 1.5 }); if (at(2.2)) { if (w.full) S.pins = SPOTS.map((_, i) => pin(i)); else for (const p of S.pins) { if (p.st) p.p = p.from.slice(); else p.on = false; } } if (t > 2.2) { const k = 1 - ease(clamp((t - 2.75) / .55, 0, 1)); for (const p of S.pins) if (p.on) p.p[2] = CG + k * .75; }
    if (at(3.25)) { snd.noise(.16, 900, .06); snd.tone(.10, 240, .08, { to: 150 }); } if (t > 3.35) after();
  }
  /** one small step of a ball: the hook and the oil, the bumpers, the gutter, the pit. A ball in the air (the moon) hops instead. */
  function ballStep(b, h) {
    if (b.gone) return; const r = b.r || BR; if (b.fly) return hop(b, h); const s0 = S.odd ? 1 : 0;
    if (!b.gut && b.p[1] > 2.6 && b.p[1] < HEAD) b.v[0] += (b.hook * .95 * K.hook + (b.brk || 0)) * clamp((b.p[1] - 2.6) / 2.5, 0, 1) * h;
    if (b.steer && !b.gut) b.v[0] += b.steer * h; if ((K.bump || S.rails) && !b.gut && Math.abs(b.p[0]) > HALF - r * .55 && b.p[1] < (s0 ? END : HEAD - .2)) { b.p[0] = Math.sign(b.p[0]) * (HALF - r * .55); if (b.v[0] * b.p[0] > 0) { b.v[0] *= S.rails ? -.85 : -.45; hitSound(2.5); } }
    for (let i = 0; i < 2; i++) b.p[i] += b.v[i] * h; b.v[1] *= 1 - .03 * h; b.q = qTurn(b.q, [-b.v[1] / r, b.v[0] / r, 0], h);
    if (!b.gut && Math.abs(b.p[0]) > HALF + .01 && b.p[1] < HEAD + .9) { b.gut = true; snd.noise(.35, 260, .25, { type: 'lowpass', to: 80 }); }
    if (b.gut) { const g = Math.sign(b.p[0]) * .6425; b.v[0] += ((g - b.p[0]) * 190 - b.v[0] * 9) * h; b.p[2] = Math.max(b.p[2] - 1.7 * h, GZ + r + (b.p[0] - g) ** 2 * 1.5); } if (Math.abs(b.p[0]) > WALL - r) { b.p[0] = Math.sign(b.p[0]) * (WALL - r); b.v[0] *= -.3; }
    if (b.p[1] > END) { b.p[2] -= ((b.p[1] - END) * 9 + .4) * h; b.v[1] *= 1 - 3 * h; if (b.p[1] > END + .24 || b.p[2] < -.3) { b.gone = true; snd.noise(.5, 180, .3, { type: 'lowpass', to: 50 }); } } if (Math.hypot(b.v[0], b.v[1]) < .25) b.gone = true;
  }
  const rumble = (b, dt) => { if (!b.gone && !b.fly && (S.rumble = (S.rumble || 0) - dt) < 0) { S.rumble = .09; const k = clamp(b.v[1] / 8, 0, 1); snd.noise(.20 * k * (b.gut ? 1.5 : 1), 150 + 60 * k, .2, { type: 'lowpass', atk: .05 }); } };
  const settled = (dt, wait) => { S.late += dt; return S.late > .7 && (!S.pins.some(p => p.awake && (p.a && p.a[2] > .5 || V.len(p.v) > .5)) || S.late > wait); };
  function roll(dt) {
    const b = S.ball, n = Math.max(3, Math.ceil(dt * 300)), h = dt / n, one = [b]; for (let k = 0; k < n; k++) { ballStep(b, h); world(S.pins, one, h, hitSound); }
    if (!b.seen && b.p[1] > HEAD - .24) { b.seen = 1; S.last = { x: b.p[0], x0: b.x0, hook: b.hook, n: (S.last ? S.last.n : 0) + 1 }; } rumble(b, dt); if ((b.gone || S.t > 6) && settled(dt, 3.2)) score();
  }
  function tick(dt, m) {
    time += dt; for (const f of fx) { f.t += dt; f.v[2] -= 3.2 * dt; for (let i = 0; i < 3; i++) { f.v[i] *= Math.exp(-dt * 1.1); f.p[i] += f.v[i] * dt; } } fx = fx.filter(f => f.t < f.life); if (U.open() && U.on() && S.phase === 'aim') return; const b = S.ball; S.t += dt;
    slideTo(dt); if (S.odd) { oddTick(dt, m); return; } if (S.phase === 'aim') { b.in = Math.max(0, b.in - dt * 1.8); if (!U.on() || me().cpu) think(m, dt); } else if (S.phase === 'roll') roll(dt); else if (S.phase === 'sweep') sweep(dt);
    const want = S.phase === 'roll' ? (b.gone ? 1 : ease(clamp((b.p[1] - 1.6) / 5.4, 0, 1))) : S.phase === 'sweep' && S.sw && S.sw.t < 2.5 ? 1 : 0; zoom += (want - zoom) * (1 - Math.exp(-dt * (S.phase === 'roll' ? 9 : 3.4)));
  }
  // ---- the odd games. Each player gets N goes; a go is one ball, or a few at the same pins. deal() sets the lane, oddThrow rolls,
  // oddTick runs it, landed() counts, tidy() clears up and oddAfter() says whose go is next.
  const N = { moon: 5, swarm: 1, march: 1, kegs: 6, king: 8 }, PER = { moon: 2, swarm: 3 }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const put = (x, y, i = 0) => { const b = pin(0); b.i = i; b.p = [x, y, CG]; b.y0 = y; b.x0 = x; return b; }, rand = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => (R() + R() + R() + R() - 2) * .87, slot = () => S.pins.every(p => !p.awake);
  function oddBar() {
    const n = U.who.length, m = S.gm, me1 = i => i === S.turn || n < 2, of = N[m]; U.bar(U.who.map((w, i) => ({ name: U.free ? 'Practice · ' + U.modeName() : w.name, big: S.pts[i], on: n > 1 && i === S.turn && S.phase !== 'over', small: S.phase === 'over' ? 'Done' : !me1(i) ? S.go[i] >= of && !U.free ? 'Done' : 'Next' : m === 'march' ? `${U.free ? '' : clock(S.left) + ' left · '}${S.thru || 0}${U.free ? '' : ' of ' + LIVES} got past` : (m === 'moon' ? (U.free ? 'Rack ' + (S.go[i] + 1) : `Rack ${S.go[i] + 1} of ${of}`) + ` · ball ${S.bn + 1} of 2` : m === 'swarm' ? `Ball ${S.bn + 1} of 3 · ${S.pins.filter(up).length} standing` : (m === 'king' ? 'Ball ' : 'Round ') + (S.go[i] + 1) + (U.free ? '' : ' of ' + of)) + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[KS.indexOf(K)] : '') })));
    const t = U.touch, first = S.go[S.turn] + S.bn < 2; U.hint(S.phase !== 'aim' && S.phase !== 'in' || me().cpu || !first || m === 'march' && S.t > 9 ? '' : { moon: t ? 'Flick to lob it. It has to pass under the beam and come down on the pins.' : 'Hold, and let go in the gold. The dots are the way it will fly.', swarm: t ? 'Flick it, then slide your finger to steer.' : 'Roll it, then steer with the pointer or ← →.', march: t ? 'They step on the beat. Flick balls at them before they get past you.' : 'They step on the beat. Point, hold, let go. A longer hold rolls faster.', kegs: t ? 'One ball. Set off a keg and let it do the work. The rails bounce.' : 'One ball. Set off a keg and let it do the work. The rails bounce.', king: t ? 'Hit him as he leans away from you, and he leans farther.' : 'Hit him as he leans away. The gold is when your ball would get there in time.' }[m]);
  }
  const clock = s => { s = Math.max(0, Math.ceil(s)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, LIVES = 6;
  /** the pins (and kegs, and the king) for this go; both players get the same */
  function deal() {
    const m = S.gm, r = rand(S.seed + S.go[S.turn] * 977); S.pins = []; S.kegs = []; S.balls = []; S.rails = m === 'kegs'; S.bn = 0; S.phase = 'in'; S.t = 0; S.up0 = 0; S.think = null; S.ball = ball0(0); S.thru = 0; S.left = 45; S.beat = 0; S.steps = 0;
    if (m === 'moon' || m === 'king') S.pins = SPOTS.map(([x, y], i) => put(x, m === 'king' ? y - 1.72 : y, i));
    if (m === 'swarm') { let k = 0; const f = r() * 6.283, w = 1.15 + r() * .3; for (let row = 0; k < 100; row++) { const c = row < 2 ? row + 1 : 3 + row % 2, y = 3.75 + row * .187, x = .265 * Math.sin(f + row * .187 * w); for (let i = 0; i < c && k < 100; i++, k++) S.pins.push(put(x + (i - (c - 1) / 2) * .150, y, k)); } }
    if (m === 'march') for (const [y, c] of [[5.6, 2], [6.7, 3], [7.8, 2], [8.8, 4]]) { const x = (r() - .5) * (.86 - (c - 1) * .19); for (let i = 0; i < c; i++) S.pins.push(put(x + (i - (c - 1) / 2) * .19, y)); }
    if (m === 'kegs') scatter(r);
    if (m === 'king') S.king = { x: 0, y0: KY, y: KY, a: 0, w: 0, s: 0, hits: 0, wob: 0, g: .80 + r() * .46 };
  }
  /** kegs with pins crowded around them, and a few hiding away from them */
  function scatter(r) {
    const n = 2 + (r() < .7 ? 1 : 0), free = (x, y, d) => Math.abs(x) < HALF - .07 && y > 3.5 && y < 8.3 && S.pins.every(p => Math.hypot(p.p[0] - x, p.p[1] - y) > d) && S.kegs.every(k => Math.hypot(k.x - x, k.y - y) > d + .08);
    let y = 4.1 + r() * .7, sd = r() < .5 ? -1 : 1; for (let i = 0; i < n; i++) { const x = sd * (.10 + r() * .27); sd = -sd; S.kegs.push({ x, y0: y, y, a: r() * 6, t: 0, z: 0 }); y += (n === 3 ? 1.0 : 1.5) + r() * .8; } let i = 0;
    for (let q = 0; q < 900 && i < 15; q++) { const k = S.kegs[i % S.kegs.length], a = r() * 6.283, d = i < 9 ? .24 + r() * .40 : .75 + r() * .8, x = k.x + Math.cos(a) * d, y = k.y + Math.sin(a) * d; if (free(x, y, .15)) S.pins.push(put(x, y, i++)); }
  }
  /** how hard, how long: the lob on the moon, from the hand to the pins */
  const LOB = [1.35, .46], lob = p => 2.3 + 3.5 * p;
  function hop(b, h) {
    const r = BR, was = b.p[1]; b.v[2] -= GRV * h; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * h; b.q = qTurn(b.q, b.w, h);
    if (b.p[2] < r && b.p[1] < END) { if (Math.abs(b.p[0]) > HALF + .01) { b.fly = false; return; } b.p[2] = r; if (b.v[2] < -.2) { hitSound(-b.v[2] * 1.6, true); puff([b.p[0], b.p[1], .02], 5, .05, [.62, .55, .45], .3); b.v[2] *= -.74; b.w = [-b.v[1] / r, b.v[0] / r, 0]; } else b.v[2] = 0; }
    const bm = HEAD - .40; if (was < bm - r && b.p[1] >= bm - r && b.p[2] > .655 - r * .6) { b.p[1] = bm - r; b.v[1] *= -.4; hitSound(4, true); if (!b.said) { b.said = 1; U.say('Off the beam', 900); } }
    if (b.p[1] > END + .34 - r) { b.p[1] = END + .34 - r; b.v[1] *= -.5; hitSound(3); } if (Math.abs(b.p[0]) > WALL - r) { b.p[0] = Math.sign(b.p[0]) * (WALL - r); b.v[0] *= -.5; } if (b.p[1] > END && b.p[2] < -.2 || b.p[1] < -1 || b.p[2] <= r && Math.abs(b.v[1]) < .22) b.gone = true;
  }
  /** a throw in an odd game: s as in throwIt */
  function oddThrow(s) {
    const b = S.ball, m = S.gm, p = clamp(s.p, 0, 1), a = clamp(s.a, -.16, .16), v = m === 'moon' ? lob(p) : m === 'swarm' ? 3.7 + 1.2 * p : 5.4 + 3.6 * p; b.p = [clamp(s.sx, -1, 1) * .40, Y0, BR]; b.v = [Math.sin(a) * v, Math.cos(a) * v, 0]; b.hook = m === 'moon' ? 0 : clamp(s.sy, -1, 1); b.brk = 0; b.in = 0; b.w = [-v / BR, b.hook * -8, 0]; b.x0 = b.p[0]; b.who = S.turn; b.got = 0;
    if (m === 'moon') { b.fly = true; b.p[2] = LOB[1]; b.v[2] = LOB[0]; b.w = [-5, 0, 0]; } drag = null; U.hint(''); snd.wake(); if (m === 'moon') snd.noise(.2, 300, .5, { to: 900, atk: .1 }); else thump(m === 'march' ? .6 : 1);
    if (m === 'march') { S.balls.push(b); S.ball = ball0(b.p[0]); S.ball.in = .75; S.reload = .3; S.slide = null; return; }
    S.phase = 'roll'; S.t = 0; S.late = 0; S.up0 = S.pins.filter(up).length; for (const q of S.pins) q.c = null; S.balls = [b]; steer = null;
  }
  /** the whole lane, one step: balls, pins, kegs, the king */
  function lane(dt) {
    const n = Math.max(3, Math.ceil(dt * (S.gm === 'swarm' ? 240 : 300))), h = dt / n; S.gm === 'king' && (S.court = S.king.fell ? kingBalls() : []);
    for (let k = 0; k < n; k++) { for (const b of S.balls) ballStep(b, h); if (S.king) kingStep(h); world(S.pins, S.court && S.court.length ? S.balls.concat(S.court) : S.balls, h, hitSound); if (S.kegs.length) keging(h); }
    for (const b of S.balls) rumble(b, dt); for (const p of S.pins) if (p.on && !p.gone && !up(p) && !p.awake && !p.hop) { p.old = (p.old || 0) + dt; if (S.gm === 'march' && p.old > .5) p.gone = true; }
  }
  function landed() {
    const b = S.ball, m = S.gm, left = S.pins.filter(up).length, hit = Math.max(0, S.up0 - left), i = S.turn; let say = hit ? many(hit, 'pin') : b.gut ? 'Gutter ball' : 'Missed', big = false, pts = hit;
    if (m === 'moon' && !left && hit) { big = true; if (!S.bn) { pts += 10; say = 'All ten in one lob! +10'; cheer(true); } else { say = 'Cleared'; cheer(false); } }
    if (m === 'swarm') { const spare = 2 - S.bn; if (!left) { pts += spare * 10; big = true; say = spare ? `All hundred! +${spare * 10}` : 'All hundred!'; cheer(true); } else say = hit > 45 ? `${hit} at once!` : say; }
    if (m === 'kegs' && S.pins.length && !left) { pts += 5; big = true; say = 'Not one left! +5'; cheer(true); }
    S.pts[i] += pts; S.hit = hit; S.bn++; U.say(say, big ? 1800 : 1200, big); tidy(!left || S.bn >= (PER[m] || 1));
  }
  const tidy = full => { S.phase = 'tidy'; S.t = 0; S.y = -.8; S.full = full; S.hush = false; for (const p of S.pins) { p.st = !full && up(p); p.awake = false; } bar(); };
  /** a bar runs up the lane: what fell is swept into the pit, what stands hops over it */
  function tidyTick(dt) {
    const y = S.y += dt * 5.6; if (!S.hush) { S.hush = true; snd.noise(.16, 420, 1.5, { to: 900, q: 1.6 }); }
    for (const p of S.pins) { if (!p.on || p.gone) continue; if (p.st) { const u = (y - p.p[1] + .30) / .6; p.p[2] = CG + (u > 0 && u < 1 ? Math.sin(u * Math.PI) * .24 : 0); if (u > .4 && !p.jp) { p.jp = 1; if (R() < .4) snd.tone(.03, 500 + R() * 300, .05, { type: 'triangle' }); } } else if (p.p[1] < y + .07) { p.q = qTurn(p.q, [-(y + .07 - p.p[1]) * 6, 0, 0], 1); p.p[1] = y + .07; if (p.p[1] > END) { p.p[2] -= dt * 3; if (p.p[2] < -.3) p.gone = true; } } }
    for (const k of S.kegs) if (!k.gone && k.y < y + .14) { k.y = y + .14; if (k.y > END) k.gone = true; } if (S.king && S.king.fell && S.king.y + .2 < y) { S.king.y = y - .2; if (S.king.y > END) S.king.off = true; }
    if (y > END + .35) { for (const p of S.pins) { p.jp = 0; if (!p.st) p.on = false; } S.pins = S.pins.filter(p => p.on); after(); }
  }
  function oddAfter() {
    const n = U.who.length, i = S.turn; S.ball = ball0(0); S.ball.in = 1; S.balls = []; S.t = 0; S.think = null; steer = null; if (!S.full) { S.phase = 'aim'; bar(); return; }
    S.go[i]++; S.bn = 0; const last = !U.free && S.go.slice(0, n).every(g => g >= N[S.gm]); if (last) return end(); S.turn = (i + 1) % n; if (n > 1) U.say(me().name, 1100); deal(); bar();
  }
  // ---- the powder kegs
  const BOOM = .80;
  function keging(h) {
    for (const k of S.kegs) {
      if (k.gone) continue; if (k.lit) { if ((k.fuse -= h) <= 0) boom(k); continue; }
      const hit = S.balls.some(b => !b.gone && Math.hypot(b.p[0] - k.x, b.p[1] - k.y) < BR + .115) || S.pins.some(p => p.awake && Math.hypot(p.p[0] - k.x, p.p[1] - k.y) < .165 && p.p[2] < .34 && V.len(p.v) > 1.1); if (hit) { k.lit = true; k.fuse = .02; }
    }
  }
  function boom(k) {
    k.gone = true; const at = [k.x, k.y, .16]; flash = { p: at, t: 0 }; shake = 1; S.pops = (S.pops || 0) + 1; snd.noise(.9, 240, .7, { type: 'lowpass', to: 45 }); snd.tone(.7, 78, .5, { to: 28 }); snd.noise(.25, 2600, .16, { type: 'highpass' }); if (U.touch && U.on() && navigator.vibrate) navigator.vibrate(60);
    for (const p of S.pins) { const dx = p.p[0] - k.x, dy = p.p[1] - k.y, d = Math.hypot(dx, dy) || .01; if (!p.on || p.gone || d > BOOM) continue; const j = 5.4 * Math.pow(1 - d / (BOOM * 1.12), .8); p.awake = true; p.rest = 0; p.c = null; p.v[0] += dx / d * j; p.v[1] += dy / d * j; p.v[2] += j * (.34 + R() * .22); for (let i = 0; i < 3; i++) p.w[i] += (R() - .5) * j * 5; }
    for (const q of S.kegs) if (!q.gone && !q.lit && Math.hypot(q.x - k.x, q.y - k.y) < BOOM * 1.05) { q.lit = true; q.fuse = .17; } for (const b of S.balls) { const dx = b.p[0] - k.x, dy = b.p[1] - k.y, d = Math.hypot(dx, dy); if (d < .8 && !b.gut) { b.v[0] += dx / (d || 1) * 1.6; b.v[1] = Math.max(2.2, b.v[1] * .8); } }
    for (let i = 0; i < 22; i++) { const a = R() * 6.283, s = .8 + R() * 2.6; bits.push({ p: [k.x + Math.cos(a) * .08, k.y + Math.sin(a) * .08, .05 + R() * .25], v: [Math.cos(a) * s, Math.sin(a) * s, 1.4 + R() * 2.8], q: V.norm([R(), R(), R()]).concat(.3), w: [(R() - .5) * 26, (R() - .5) * 26, (R() - .5) * 26], t: 0, k: i < 5 ? 1 : 0, s: .55 + R() * 1.1, c: .55 + R() * .6 }); }
    puff(at, 20, .15, [.42, .37, .33], 1.05, true); S.marks = (S.marks || []).slice(-5).concat([[k.x, k.y, R() * 3]]);
  }
  /** smoke, or dust: soft lumps that spread, rise and thin out; hot ones start as fire */
  const puff = (at, n, r, c, life, hot) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, s = (hot ? 1.5 : .3) * (.3 + R()); smoke.push({ p: at.slice(), v: [Math.cos(a) * s, Math.sin(a) * s, (hot ? .5 + R() * 1.7 : R() * .15)], r: r * (.6 + R() * .8), t: -(hot ? R() * .05 : 0), life: life * (.6 + R() * .6), c, hot }); } };
  function drift(dt) {
    for (const s of smoke) { s.t += dt; if (s.t < 0) continue; const k = Math.exp(-dt * (s.hot ? 3.4 : 2)); for (let i = 0; i < 3; i++) { s.v[i] *= k; s.p[i] += s.v[i] * dt; } s.p[2] = Math.max(.01, s.p[2] + (s.hot ? .16 * dt : 0)); } smoke = smoke.filter(s => s.t < s.life);
    for (const b of bits) { b.t += dt; if (b.rest) continue; b.v[2] -= GRV * dt; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; b.q = qTurn(b.q, b.w, dt); const z = floorAt(b.p[0], b.p[1]) + .012; if (Math.abs(b.p[0]) > WALL) { b.p[0] = Math.sign(b.p[0]) * WALL; b.v[0] *= -.4; } if (b.p[2] < z && b.v[2] < 0) { b.p[2] = z; if (b.v[2] > -.5) { b.rest = true; const a = 2 * Math.atan2(b.q[2], b.q[3]); b.q = qMul(qAxis(0, 0, 1, a), qAxis(1, 0, 0, Math.PI / 2)); } else { b.v = [b.v[0] * .5, b.v[1] * .5, b.v[2] * -.35]; b.w = b.w.map(v => v * .5); } } } bits = bits.filter(b => b.t < 2.6);
    shake = Math.max(0, shake - dt * 2.6); if (flash && (flash.t += dt) > .5) flash = null;
  }
  // ---- the kingpin: he rocks on his round foot like a real pin does. A push the way he's already going adds to it.
  const KY = 4.9, KS1 = 3.9, KH = .381 * KS1, OM = 2 * Math.PI / 1.9, TIP = .37, PUSH = () => [.86, .68, .60, .54][KS.indexOf(K)], amp = (k, t = 0) => Math.hypot(k.a, k.w / OM) * Math.exp(-t / 9);
  const lean = (k, t) => { const e = Math.exp(-t / 9); return [e * (k.a * Math.cos(OM * t) + k.w / OM * Math.sin(OM * t)), e * (k.w * Math.cos(OM * t) - k.a * OM * Math.sin(OM * t))]; }, gets = (k, p) => { const t = (k.y - .25 - Y0) / (5.4 + 3.6 * p), [a, w] = lean(k, t); return Math.hypot(a, (w + PUSH() * k.g * (5.4 + 3.6 * p) / 7.6) / OM) - Math.hypot(a, w / OM); };
  function kingStep(h) {
    const k = S.king; if (k.off) return; if (!k.fell) { const w0 = k.w; k.w -= (OM * OM * k.a + k.w * 2 / 9) * h; k.a += k.w * h; k.s *= Math.exp(-h * 5); k.x += k.s * h; if (w0 * k.w < 0 && Math.abs(k.a) > .05) snd.tone(.05 + Math.abs(k.a) * .2, 190, .16, { to: 150, type: 'triangle' }); if (k.a > TIP) { k.fell = 1; k.w = Math.max(k.w, .5); k.slide = 0; S.toppled = S.turn; loseCrown(k); snd.noise(.2, 300, .7, { to: 900, atk: .3 }); } }
    else if (k.a < 1.48) { k.w += 13 * Math.sin(k.a) * h; k.a += k.w * h; if (k.a >= 1.48) { k.a = 1.48; k.slide = 3.1; shake = .8; snd.noise(.8, 200, .4, { type: 'lowpass', to: 50 }); snd.tone(.5, 90, .3, { to: 40 }); puff([k.x, k.y + 1, .03], 16, .14, [.60, .50, .40], .9); if (U.touch && U.on() && navigator.vibrate) navigator.vibrate(70); } } else { k.slide *= Math.exp(-h * 1.7); if (k.slide > .1) k.y += k.slide * h; }
    for (const b of S.balls) { if (b.gone || b.gut || b.did || k.fell) continue; const dx = k.x - b.p[0], dy = k.y - b.p[1], d = Math.hypot(dx, dy); if (d > BR + .140) continue; b.did = 1; S.hitBy = b.who; const c = Math.max(0, dy / d), v = b.v[1], A = amp(k), was = k.w; k.w += PUSH() * k.g * c * c * v / 7.6; k.s = dx / d * .9 * (1 - c * .6); const B = amp(k), good = B > A + .6 * PUSH() * k.g / OM; b.kind = good ? 2 : B > A + .02 ? 1 : 0; k.wob = 1;
      S.bump = { good, slow: was < -.12, A: B }; hitSound(7, true); snd.tone(.3, 150, .3, { to: 110, type: 'triangle' }); const sd = Math.abs(dx) > .02 ? -Math.sign(dx) : R() < .5 ? -1 : 1; b.v = [sd * (1.5 + Math.abs(dx) * 4), v * .30 + .8, 0]; }
  }
  const kingAxis = k => { const q = qAxis(1, 0, 0, -k.a), f = .0262 * KS1, s = k.a >= 0 ? 1 : -1, lie = ease(clamp(k.a / 1.48, 0, 1)) * .032 * KS1; const o = qRot(q, [0, -s * f, 0]); return { q, foot: [k.x + o[0], k.y + s * f + o[1], Math.max(0, o[2]) + lie] }; };
  const kingBalls = () => { const k = S.king, { q, foot } = kingAxis(k), v = [0, k.a < 1.48 ? .2 : k.slide, 0]; return [[.114, .058], [.20, .042], [.28, .025], [.342, .034]].map(([a, b]) => [a * KS1, b * KS1]).map(([z, r]) => { const p = qRot(q, [0, 0, z]); return { ball: true, m: 30, r, w: [0, 0, 0], v: [0, v[1] + (k.a < 1.48 ? k.w * z * Math.cos(k.a) : 0), 0], p: p.map((c, i) => c + foot[i]) }; }); };
  const loseCrown = k => { S.crown = { p: [k.x, k.y + .35, KH + .02], v: [(R() - .5) * 1.4, .3, 1.9], q: qAxis(1, 0, 0, -k.a), w: [-5, 2, 1], t: 0 }; };
  function crownStep(dt) { const c = S.crown; if (!c || c.rest) return; c.t += dt; c.v[2] -= 9.81 * dt; for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; c.q = qTurn(c.q, c.w, dt); if (c.p[2] < .06 && c.v[2] < 0) { c.p[2] = .06; snd.tone(.14, 1320, .3, { type: 'triangle' }); snd.tone(.08, 2110, .24); if (c.v[2] > -1) { c.rest = true; c.p[2] = .012; c.q = qAxis(0, 0, 1, R() * 6); } else { c.v = [c.v[0] * .6, c.v[1] * .6 - .3, c.v[2] * -.42]; c.w = c.w.map(v => v * -.5); } } }
  // ---- the march: a row comes in every few steps; on every beat they all hop one step nearer
  const STEP = [.25, .29, .33, .37];
  function march(dt, m) {
    const ch = KS.indexOf(K); S.beat += dt; if (U.on() && !U.free) S.left -= dt;
    if (m.onKick && S.beat > .3 || S.beat > .62) { S.beat = 0; S.steps++; snd.noise(.07, 260, .07, { type: 'lowpass' }); for (const p of S.pins) if (!p.awake && p.on && !p.gone && up(p)) { p.hop = 1e-4; p.from = p.p[1]; p.to = p.p[1] - STEP[ch]; }
      if ((S.steps + 2) % (S.left < 24 ? 2 : 3) === 0) { const c = 1 + (R() * (S.left < 30 ? 5 : 3.6) | 0), s = .19, x = (R() - .5) * (.86 - (c - 1) * s); for (let i = 0; i < c; i++) { const p = put(x + (i - (c - 1) / 2) * s, END + .02); p.hop = 1e-4; p.from = END + .35; p.to = 9.1 + R() * .06; S.pins.push(p); } } }
    for (const p of S.pins) { if (p.awake) { p.hop = 0; if (!p.cnt) { p.cnt = 1; S.pts[S.turn]++; S.streak = (S.streak || 0) + 1; const b = S.balls.reduce((a, b) => !a || Math.abs(b.p[1] - p.p[1]) < Math.abs(a.p[1] - p.p[1]) ? b : a, null); if (b && ++b.got >= 3) U.say(`${b.got} with one ball`, 800); } continue; }
      if (p.hop) { p.hop = Math.min(1, p.hop + dt / .2); const u = p.hop; p.p[1] = mix(p.from, p.to, ease(u)); p.p[2] = CG + Math.sin(u * Math.PI) * .075; p.q = qAxis(1, 0, 0, Math.sin(u * Math.PI * 2) * .13); p.sq = u > .82 ? (u - .82) / .18 : 0; p.c = null; if (u >= 1) { p.hop = 0; p.q = [0, 0, 0, 1]; p.p[2] = CG; p.set = .16; } } else if (p.set > 0) p.set -= dt;
      if (p.p[1] < .75 && !p.past) { p.past = 1; p.on = false; S.thru++; snd.tone(.2, 330, .25, { to: 190, type: 'triangle' }); if (S.thru < LIVES || U.free) U.say('One got past', 700); } }
    S.pins = S.pins.filter(p => p.on && !p.gone); S.balls = S.balls.filter(b => !b.gone); S.reload = Math.max(0, (S.reload || 0) - dt); if ((S.tk = (S.tk || 0) - dt) < 0) { S.tk = .25; oddBar(); }
    if (!U.free && (S.thru >= LIVES || S.left <= 0)) { U.say(S.left <= 0 ? 'You held them off' : 'They got through', 1800, true); if (S.left <= 0) { S.pts[S.turn] += 10; cheer(true); } S.balls = []; tidy(true); }
  }
  const cheer = big => { (big ? [0, 4, 7, 12, 16] : [0, 5, 9]).forEach((q, i) => snd.tone(.12, 392 * Math.pow(2, q / 12), .30, { at: i * .08, type: 'triangle' })); for (let i = 0; i < (big ? 70 : 34); i++) fx.push({ p: [(R() - .5) * 1.2, HEAD - .42, .70 + R() * .06], v: [(R() - .5) * 1.5, -.4 - R() * 1.6, .6 + R() * 2.2], t: 0, life: 1 + R() * 1.1, c: [[1, .70, .22], [.95, .24, .12], [.18, .78, .78], [1, .92, .72]][R() * 4 | 0], r: .007 + R() * .009, s: R() * 6 }); if (U.touch && U.on() && navigator.vibrate) navigator.vibrate(big ? [40, 40, 60] : 40); };
  function oddTick(dt, m) {
    const b = S.ball, g = S.gm; let want = 0; if (S.phase !== 'roll') b.in = Math.max(0, b.in - dt * (g === 'march' ? 3.2 : 1.8)); drift(dt); crownStep(dt);
    if (S.phase === 'in') { let busy = false; for (const p of S.pins) { const u = clamp((S.t - (p.y0 - 5) * .11) / .62, 0, 1); if (u < 1) busy = true; p.p[1] = mix(END + .5, p.y0, ease(u)); p.p[2] = CG + Math.abs(Math.sin(u * Math.PI * 3)) * (g === 'moon' ? .22 : .07) * (1 - u); } for (const k of S.kegs) { const u = clamp((S.t - (k.y0 - 5) * .11) / .7, 0, 1); if (u < 1) busy = true; k.y = mix(END + .5, k.y0, ease(u)); k.z = Math.abs(Math.sin(u * Math.PI * 2)) * .08 * (1 - u); } if (S.king) { const u = clamp(S.t / 1.1, 0, 1); S.king.y = mix(END + .3, KY, ease(u)); S.king.z = Math.abs(Math.sin(u * Math.PI * 4)) * .07; if (u < 1) busy = true; else if (!S.king.z0) { S.king.z0 = 1; S.king.z = 0; } S.crown = null; }
      if (!busy) { for (const p of S.pins) { p.p[1] = p.y0; p.p[2] = CG; p.c = null; } S.phase = 'aim'; S.t = 0; bar(); } }
    else if (S.phase === 'tidy') { if (S.king) kingStep(dt); tidyTick(dt); want = S.y > 4 && g !== 'king' ? .3 : 0; }
    else if (g === 'march') { if (me().cpu) cpuOdd(dt); march(dt, m); if (S.phase === 'aim') lane(dt); }
    else if (S.phase === 'aim') { if (S.king) { lane(dt); if (S.king.fell) { S.turn = S.hitBy || 0; S.phase = 'roll'; S.late = 0; S.ball.gone = true; return; } } if (me().cpu) cpuOdd(dt); want = 0; }
    else if (S.phase === 'roll') {
      if (g === 'swarm' && !b.gone) { if (me().cpu) steerCpu(); const x = steer, k = [8, 7, 6, 5.2][KS.indexOf(K)]; b.steer = held.size ? (held.has('r') - held.has('l')) * k : x == null ? 0 : clamp((x - b.p[0]) * 26 - b.v[0] * 5, -k, k); if (!b.gut) b.v[1] = Math.max(b.v[1], 1.7); } lane(dt);
      const y = b.gone ? 9 : b.p[1]; want = { moon: .8, swarm: .30, kegs: .10, king: 0 }[g] * ease(clamp((y - 2.2) / 4, 0, 1)); if (g === 'king') kingDone(dt); else { if ((b.gone || S.t > (g === 'moon' ? 6.4 : 8)) && S.kegs.every(k => k.gone || !k.lit) && settled(dt, g === 'moon' ? 3.2 : 3.6)) landed(); }
    } zoom += (want - zoom) * (1 - Math.exp(-dt * (S.phase === 'roll' ? 4 : 3)));
  }
  /** what a ball did to the king: nothing, a nudge, a good push, or the end of him */
  function kingDone(dt) {
    const b = S.ball, k = S.king; if (S.bump && !b.told) { b.told = 1; const s = S.bump; if (!k.fell) { S.pts[S.turn] += b.kind; U.say(s.good ? (s.A > TIP * 1.06 ? 'He’s going! +2' : s.A > .26 ? 'Nearly! +2' : 'Good push +2') : s.slow ? 'You steadied him' : b.kind ? 'A nudge +1' : 'That did nothing', 1200); bar(); } }
    if (k.fell && k.a >= 1.48) { S.late += dt; if (S.late < 1.7) return; const hit = S.pins.filter(p => !up(p)).length; S.pts[S.turn] += 10 + hit; U.say(hit ? `Down he goes! 10, and ${hit} more` : 'Down he goes! +10', 2000, true); cheer(true); S.bump = null; tidy(true); return; }
    if (k.fell || !(b.gone || b.told && S.t > 1.9)) return; S.late += dt; if (S.late < .35) return; if (!b.told) U.say(b.gut ? 'Gutter ball' : 'Went past him', 1000); S.bump = null;
    const n = U.who.length; S.go[S.turn]++; S.ball = ball0(0); S.balls = S.balls.filter(q => !q.gone); if (!U.free && S.go.slice(0, n).every(g => g >= N.king)) { S.balls = []; return end(); } S.turn = (S.turn + 1) % n; S.phase = 'aim'; S.t = 0; S.think = null; bar(); if (n > 1) U.say(me().name, 700);
  }
  // ---- the computer at the odd games
  const steerCpu = () => { const b = S.ball, near = S.pins.filter(p => up(p) && p.p[1] > b.p[1] + .1 && p.p[1] < b.p[1] + .85); if (near.length) { let best = 0, bx = 0; for (let x = -.38; x <= .38; x += .095) { const n = near.filter(p => Math.abs(p.p[0] - x) < .17).length - Math.abs(x - b.p[0]) * 2; if (n > best) { best = n; bx = x; } } steer = mix(steer == null ? 0 : steer, bx + ({ easy: .34, normal: .22, hard: .08 }[U.level] || .2) * Math.sin(time * 2.3 + S.seed), { easy: .03, normal: .05, hard: .12 }[U.level] || .05); } };
  function cpuOdd(dt) {
    const e = LV[U.level] || LV.normal, b = S.ball, g = S.gm, ez = { easy: 2, normal: 1, hard: .4 }[U.level] || 1; if (S.phase !== 'aim' || b.in > .05) return; if (S.think == null) { S.think = g === 'march' ? .25 + R() * .5 * ez : .8 + R() * .7; S.aimX = (R() - .5) * .3; S.wait = 0; } S.think -= dt; const x = b.p[0]; b.p[0] = mix(x, S.aimX, 1 - Math.exp(-dt * 5)); b.q = qTurn(b.q, [0, (b.p[0] - x) / BR, 0], 1); if (S.think > 0) return;
    const at = (tx, ty, p) => { S.think = null; oddThrow({ a: Math.atan2(tx - b.p[0], ty - Y0) + gauss() * e * .62, p, sx: b.p[0] / .40, sy: 0 }); }, stand = S.pins.filter(up), front = stand.length && stand.reduce((a, c) => c.p[1] < a.p[1] ? c : a);
    if (g === 'march') { const T = front && stand.filter(p => p.p[1] < front.p[1] + 1.2); if (!front || front.p[1] > 8.8) return; const t = T.reduce((a, c) => { const n = T.filter(q => Math.abs(q.p[0] - c.p[0]) < .2).length; return !a || n > a.n ? { n, c } : a; }, null).c; return at(t.p[0], t.p[1], .6 + R() * .3); }
    if (g === 'king') { S.wait += dt; const z = zoneKing(); if (!z && S.wait < 2.6) return; return at(S.king.x, S.king.y, z ? clamp((z[0] + z[1]) / 2 + gauss() * .16 * ez, 0, 1) : .7); }
    if (g === 'moon') { const z = zoneMoon() || [.55, .6], full = stand.length === 10; return front && at(full ? (b.p[0] > 0 ? .06 : -.06) : front.p[0], front.p[1], clamp((z[0] + z[1]) / 2 + gauss() * .09 * ez, 0, 1)); }
    if (g === 'kegs') { const k = S.kegs.map(k => ({ k, n: stand.filter(p => Math.hypot(p.p[0] - k.x, p.p[1] - k.y) < BOOM).length + 4 * S.kegs.filter(q => q !== k && Math.hypot(q.x - k.x, q.y - k.y) < BOOM).length - 3 * stand.filter(p => p.p[1] < k.y - .1 && Math.abs(p.p[0] - mix(b.p[0], k.x, (p.p[1] - Y0) / (k.y - Y0))) < .15).length + R() * 3 * ez })).reduce((a, c) => c.n > a.n ? c : a).k; return at(k.x, k.y, .7); }
    at(0, HEAD, .7);
  }
  // ---- the things of the odd games: a powder keg, the kingpin and his crown, splinters
  const shift = (g, x, y, z, s = 1) => ({ a: g.a.map((v, i) => v * s + [x, y, z][i % 3]), n: g.n, c: g.c, i: g.i });
  const kegM = (() => {
    const P = [.42, .035, .022, .34], I = [.045, .045, .05, .30], L = [.30, .17, .08, .6], g = lathe([[0, .004, L], [.082, .004, L], [.086, 0, P], [.094, .03, P], [.097, .036, I], [.1035, .036, I], [.1085, .060, I], [.102, .062, P], [.112, .10, P], [.1165, .118, I], [.120, .120, I], [.1215, .150, I], [.120, .180, I], [.1165, .182, P], [.112, .20, P], [.102, .238, I], [.1085, .240, I], [.1035, .264, I], [.097, .264, P], [.094, .27, P], [.086, .30, P], [.080, .30, L], [.079, .288, L], [0, .288]], 54);
    for (let i = 0; i < g.a.length; i += 3) { const k = i / 3, q = Math.round((Math.atan2(g.a[i + 1], g.a[i]) + Math.PI) / (Math.PI * 2) * 54) % 54, red = g.c[k * 4] > .4; if (red) { const m = q % 3 === 0 ? .30 : [1, .86, 1.12, .94][(q / 3 | 0) % 4]; for (let j = 0; j < 3; j++) g.c[k * 4 + j] *= m; } }
    const rope = []; for (let i = 0; i < 6; i++) rope.push(shift(lathe([[.0055, 0, [.62, .50, .32, .8]], [.0055, .014]], 8), .014 * Math.sin(i * .55), .006 * i * .4, .288 + i * .012)); return G.mesh(join(g, ...rope));
  })();
  const kingM = G.mesh(lathe([[0, 0, [.2, .2, .2, .5]], [.0257, 0, W], [.0286, .008, W], [.036, .030, W], [.0445, .051, W], [.0515, .070, W], [.0562, .085, W], [.0590, .098, W], [.0605, .114, W], [.0590, .132, W], [.0565, .149, W], [.0530, .165, W], [.0475, .186, W], [.0415, .205, W], [.0350, .222, W], [.0300, .236, [.80, .50, .10, .16]], [.0285, .2395, D], [.0262, .247, D], [.0245, .258, [.80, .50, .10, .16]], [.0242, .2615, W], [.0228, .276, W], [.0229, .281, D], [.0238, .292, W], [.0252, .303, W], [.0275, .314, W], [.0300, .326, W], [.0318, .338, W], [.0323, .347, W], [.0316, .355, W], [.0300, .362, W], [.0262, .369, W], [.0220, .375, W], [.0110, .3805, W], [0, .381]].map(([r, z, c]) => [r * KS1, z * KS1, c]), 60));
  const crownM = (() => {
    const A = [.86, .52, .10, .15], F = [.80, .78, .74, .7], T = { a: [], n: [], c: [], i: [] }, tri = (p, q, r, h) => { let n = V.norm(V.cross(V.sub(q, p), V.sub(r, p))); if (V.dot(n, h) < 0) n = n.map(v => -v); const b = T.a.length / 3; for (const v of [p, q, r]) { T.a.push(...v); T.n.push(...n); T.c.push(...A); } T.i.push(b, b + 1, b + 2); }, at = (r, t, z) => [Math.cos(t) * r, Math.sin(t) * r, z], out = [];
    out.push(lathe([[.084, .012, A], [.099, .012, A], [.103, .055, A], [.095, .055, A], [.090, .014]], 48), lathe(Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI * 2; return [.094 + .012 * Math.cos(t - Math.PI / 2), .010 + .012 * Math.sin(t - Math.PI / 2), F]; }), 40), lathe([[.093, .03, [.30, .012, .03, .8]], [.080, .060, [.30, .012, .03, .8]], [.050, .080, [.30, .012, .03, .8]], [0, .086]], 32));
    for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2, w = .36, z = .053, tip = .122, o = [Math.cos(t), Math.sin(t), 0], a = at(.103, t - w, z), b = at(.103, t + w, z), c = at(.116, t, tip), a1 = at(.095, t - w, z), b1 = at(.095, t + w, z), c1 = at(.110, t, tip), m = at(.1055, t, z), m1 = at(.097, t, z), neg = o.map(v => -v); tri(a, m, c, o); tri(m, b, c, o); tri(a1, m1, c1, neg); tri(m1, b1, c1, neg); tri(a, a1, c, [Math.sin(t), -Math.cos(t), .5]); tri(a1, c1, c, [Math.sin(t), -Math.cos(t), .5]); tri(b, b1, c, [-Math.sin(t), Math.cos(t), .5]); tri(b1, c1, c, [-Math.sin(t), Math.cos(t), .5]);
      out.push(shift(globe(2, A), ...at(.114, t, tip + .006), .0115), shift(globe(2, [[.55, .01, .03, .06], [.02, .10, .50, .06]][i % 2]), ...at(.1005, t, .034), .0105)); }
    return G.mesh(join(T, ...out));
  })();
  const chipM = [G.mesh(crate(.013, .004, .055, [.40, .05, .03, .5])), G.mesh(crate(.030, .003, .010, [.05, .05, .055, .3]))];
  // ---- the picture
  const f0 = RM.pic(0, Y0, BR * .5), fd = RM.pic(0, HEAD + .3, .15);
  function look(m) {
    const I = U.ins, on = U.on(), t = I.t + (on ? 64 : 4), b = I.b + (on && U.up ? 20 : 4), W = G.W, H = G.H, w = W - I.l - I.r, h = H - t - b, port = h > w * .9; let s = Math.max(port ? w / .50 : h / .64, W / 1.70, H / 1.2), cy = 0;
    for (let i = 0; i < 16; i++) { cy = on ? t + h * .90 + s * f0[1] : t + h * (port ? .40 : .34) + s * fd[1]; if (cy + s * .6 < H - .5 || cy - s * .6 > .5) s *= 1.04; else break; } cy = clamp(cy, H - s * .6, s * .6);
    const z = zoom * (on ? 1 : .8), s1 = Math.max(s, Math.min(w / .152, h / .115)), s2 = Math.exp(mix(Math.log(s), Math.log(s1), z)), cx0 = I.l + w / 2, k = s1 > s ? (s2 - s) / (s1 - s) : 0, ty = t + h * .50 + s1 * fd[1]; const j = shake * shake * 9; RM.look(s2 * (1 + .003 * (m.kick || 0)), clamp(cx0 + j * Math.sin(time * 71), W - s2 * .85, s2 * .85), clamp(mix(cy, ty, k) + j * Math.sin(time * 83), H - s2 * .6, s2 * .6)); return z;
  }
  const flip = M => { const o = new Float32Array(M); for (const i of [2, 6, 10, 14]) o[i] = -o[i]; return o; }, I4 = pose([0, 0, 0], [0, 0, 0, 1]), hide = { al: 0, deep: true };
  const squash = (M, k) => { for (let i = 0; i < 3; i++) { M[8 + i] *= k; M[i] /= Math.sqrt(k); M[4 + i] /= Math.sqrt(k); } M[14] -= CG * (1 - k); return M; }, pinP = p => { const k = p.sq ? 1 - .16 * p.sq : p.set > 0 ? 1 - .16 * Math.cos((.16 - p.set) / .16 * 9) * p.set / .16 : 1; return k === 1 ? pose(p.p, p.q) : squash(pose(p.p, p.q), k); };
  /** shadows of the odd things, on the lane (before anything solid) */
  function oddShade() {
    for (const [x, y, a] of S.marks || []) G.flat(x, y, 0, .34, .26, [.03, .02, .01], .55, 'shade', 0, a);
    for (const k of S.kegs) if (!k.gone && k.y < END) { G.flat(k.x, k.y + .02, 0, .20, .17, [0, 0, 0], .75 * (1 - k.z * 3)); G.flat(k.x, k.y, 0, .13, .13, [0, 0, 0], .5); }
    const k = S.king; if (k && !k.off && k.y < END) { const { q, foot } = kingAxis(k), c = qRot(q, [0, 0, .137 * KS1]), L = Math.abs(c[1]); G.flat(k.x, foot[1] + c[1] * .9 + .03, 0, .31, .24 + L * 1.1, [0, 0, 0], .66); if (!k.fell) G.flat(k.x, k.y, 0, .16, .13, [0, 0, 0], .7); }
    const c = S.crown; if (c && c.p[1] < END && Math.abs(c.p[0]) < HALF) G.flat(c.p[0], c.p[1] + .01, 0, .15, .13, [0, 0, 0], .6 * clamp(1 - c.p[2], 0, 1)); for (const b of bits) if (Math.abs(b.p[0]) < HALF && b.p[1] < END) G.flat(b.p[0], b.p[1], 0, .05, .03, [0, 0, 0], .4 * clamp(1 - b.p[2] * 1.5, 0, 1));
    if (flash) { const u = flash.t / .5, P = flash.p; G.flat(P[0], P[1], 0, 1.5, 1.2, [1, .52, .16], .75 * (1 - u) * (1 - u), 'glow', 1); }
  }
  const CS = KS1 / 2.9;   /* the crown was cut for a smaller head */
  function oddSolid(mirror) {
    const D = (m, M, o) => G.draw(m, mirror ? flip(M) : M, mirror ? { ...o, al: .26, deep: true, shine: .4 } : o);
    for (const k of S.kegs) if (!k.gone && (!mirror || k.y < END)) D(kegM, pose([k.x, k.y, k.z], qAxis(0, 0, 1, k.a)), { shine: .9, emis: k.lit ? [.5, .16, .03] : [0, 0, 0] });
    const k = S.king; if (k && !k.off) { const { q, foot } = kingAxis(k), z = k.z || 0; D(kingM, pose([foot[0], foot[1], foot[2] + z], q), { shine: 1 }); if (!k.fell) { const o = qRot(q, [0, 0, .3565 * KS1]); D(crownM, pose([foot[0] + o[0], foot[1] + o[1], foot[2] + o[2] + z], qMul(q, qAxis(0, 0, 1, .2)), CS), { shine: 1.5 }); } }
    if (S.crown && !mirror) D(crownM, pose(S.crown.p, S.crown.q, CS), { shine: 1.5 }); if (!mirror) for (const b of bits) G.draw(chipM[b.k], pose(b.p, b.q, b.s), { tint: [b.c, b.c * 1.25, b.c * 1.4], al: clamp((2.6 - b.t) * 2.5, 0, 1), deep: true });
  }
  /** fire and smoke, soft, each lump at its own depth */
  function oddSmoke() {
    for (const s of [...smoke].sort((a, b) => b.p[1] - a.p[1])) { if (s.t < 0) continue; const u = s.t / s.life, q = G.at(...s.p), px = RM.s / q[3], r = s.r * px * (.7 + (s.hot ? 2.1 : 1.6) * (1 - Math.exp(-s.t * 5))), hot = s.hot ? clamp(1 - s.t * 4.2, 0, 1) : 0, c = [mix(s.c[0], 1, hot), mix(s.c[1], .50, hot), mix(s.c[2], .10, hot)]; G.spot(q[0], q[1], r, r * .9, c, (s.hot ? mix(.26, .8, hot) : .30) * Math.pow(1 - u, 1.4), 'shade', hot * .7, q[2]); if (hot > .25) G.spot(q[0], q[1], r * .55, r * .5, [1, .85, .5], (hot - .25) * .9, 'shade', 1, q[2]); }
    G.flush(true);
  }
  /** the way the ball will go, as dots on the lane (or through the air, on the moon) */
  function dots() {
    const c = [1, .84, .46], x0 = S.ball.p[0], ch = KS.indexOf(K), D = (x, y, z, al, r = .021) => { if (z) { const q = G.at(x, y, z), w = r * 1.1 * RM.s / q[3]; G.spot(q[0], q[1], w + 1.2, w + 1.2, [0, 0, 0], al * .45, 'disc', 0); G.spot(q[0], q[1], w, w, c, al, 'disc', 0); } else { G.flat(x, y, .001, r * 1.35, r * 2.9, [0, 0, 0], al * .38, 'disc'); G.flat(x, y, .001, r, r * 2.4, c, al, 'disc'); } };
    if (S.gm === 'moon') { const z = zoneMoon(), p = U.holding() ? S.back : z ? (z[0] + z[1]) / 2 : .55, a = aimA(p), b = { fly: true }; let v = LOB[0], h = LOB[1], s = 0, y = Y0, n = 0; for (let t = 0; t < 4 && y < HEAD - .1; t += .02) { v -= GRV * .02; h += v * .02; if (h < BR) { h = BR; v *= -.74; } y = Y0 + Math.cos(a) * lob(p) * t; s = x0 + Math.sin(a) * lob(p) * t; if (++n % 8 === 0) { D(s, y, h, .9 - .3 * y / HEAD, .024); if (h > .16) G.flat(s, y, .001, .03, .05, [0, 0, 0], .35); } } return; }
    let last = 0; const far = [HEAD - .2, HEAD - .2, 6.2, 5][ch]; reach(aimA(), GOLD, S.hk, x0, HEAD - .2, (x, y) => { if (y - last < .46 || y > far || y < .75) return; last = y; D(x, y, 0, .92 - .35 * y / HEAD); }); if (ch < 2 && !S.odd) { const p = .5 + .5 * Math.sin(time * 4); const q = G.at(S.tx, HEAD - .2, .001), w = Math.max(5, .042 * RM.s / q[3]) * (1 + .10 * p); G.spot(q[0], q[1], w + 1.6, w * .66 + 1.6, [.10, .05, .01], .75, 'disc', 0); G.spot(q[0], q[1], w, w * .66, c, 1, 'disc', 0); }
  }
  function draw(dt, m) {
    if (!U.layout()) return; const duck = KIND === 'duck', moon = S.gm === 'moon', pM = duck ? pinD : pinM, bMs = GM === 'duck' ? ballD : ballM, ps = duck ? .84 : 1, pl = duck ? .09 : .14, bs = BR / .108; const z = look(m), k = m.kick || 0, g = .28 + .45 * k + .30 * (m.bass || 0), L = 1 + .18 * g; G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: moon ? g * .8 : g, lamp: .05 * k, tint: moon ? [.50, .60, .92] : [1, 1, 1], nearTex: near, near: clamp(z * 2.6 - .3, 0, 1), X: NEAR });
    if (moon) { G.quad([[-G.W, -G.H], [2 * G.W, -G.H], [-G.W, 2 * G.H], [2 * G.W, 2 * G.H]], [.05, .09, .26], .40, 'line', 0); G.flush(); }   /* moonlight over the whole room */
    G.lights = [[0, HEAD - .36, 1.0, .22, [1.9 * L, 1.75 * L, 1.55 * L]], [-.5, 3.4, 2.7, 1.6, [5.4 * L, 4.2 * L, 3.0 * L]], [0, -3.6, 2.7, 2.5, [9, 7.4, 5.8]], [-2.4, 1.2, 2.6, 1, [4.2 * L, 3 * L, 1.9 * L]], [2.4, 1.2, 2.6, 1, [4.2 * L, 3 * L, 1.9 * L]]]; G.sky = [.34, .26, .18]; G.gnd = [.22, .12, .05]; if (moon) { for (const l of G.lights) l[4] = [l[4][0] * .55, l[4][1] * .70, l[4][2] * 1.25]; G.sky = [.20, .24, .36]; G.gnd = [.08, .07, .08]; } if (flash) { const v = 26 * (1 - flash.t / .5) ** 2; G.lights[3] = [...flash.p.slice(0, 2), .5, .10, [v, v * .48, v * .13]]; }
    const b = S.ball, bM = bMs[U.on() && S.turn ? 1 : 0], e = S.phase === 'aim' ? b.in : 0, P = [b.p[0], b.p[1] - 1.5 * e * e - (S.phase === 'aim' ? .42 * (S.back || 0) : 0), b.p[2]], showB = !b.gone && S.phase !== 'sweep' && S.phase !== 'tidy', more = S.balls.filter(q => q !== b && !q.gone), pins = S.pins.filter(p => p.on && !p.gone), onLane = p => Math.abs(p.p[0]) < HALF && p.p[1] < END && p.p[2] < .5; G.solid();
    for (const p of pins) if (onLane(p)) G.draw(pM, flip(pose(p.p, p.q)), { al: .34, deep: true, shine: .4 }); if (showB && Math.abs(P[0]) < HALF) G.draw(bM, flip(pose(P, b.q, BR)), { al: mix(.13, .34, clamp(P[1] / HEAD, 0, 1)), deep: true, shine: .4 }); for (const q of more) if (Math.abs(q.p[0]) < HALF && q.p[1] < END) G.draw(bM, flip(pose(q.p, q.q, BR)), { al: mix(.13, .34, clamp(q.p[1] / HEAD, 0, 1)), deep: true, shine: .4 }); if (S.odd) oddSolid(true); G.clearDepth(); if (S.odd) oddShade();
    for (const p of pins) if (onLane(p)) { const a = p.a || [0, 0, 1], l = Math.hypot(a[0], a[1]); G.flat(p.p[0], p.p[1] + .012, 0, (.062 + pl * l) * ps, .062 * ps, [0, 0, 0], .60 * clamp(1 - (p.p[2] - .05) / .5, 0, 1), 'shade', 0, Math.atan2(a[1], a[0])); } for (const q of [showB ? P : null, ...more.map(q => q.p)]) if (q && Math.abs(q[0]) < HALF && q[1] < END) { const f = clamp(1 - (q[2] - BR) * 1.1, .18, 1); G.flat(q[0], q[1] + .015 * bs, 0, .135 * bs * (2 - f), .135 * bs * (2 - f), [0, 0, 0], .62 * f); G.flat(q[0], q[1], 0, .05 * bs, .05 * bs, [0, 0, 0], .7 * f * f); } if (mine() && !U.touch && !drag && b.in < .3) dots(); G.flush(); G.solid();
    G.draw(laneM, I4, hide); G.draw(beamM, I4, hide); G.draw(divM, I4, hide); G.draw(divM, pose([-2 * (WALL + .40), 0, 0], [0, 0, 0, 1]), hide);   // what stands in front of the live things
    for (const p of pins) { const f = S.gm === 'march' && p.old > .1 ? clamp((.5 - p.old) / .4, 0, 1) : 1; G.draw(pM, pinP(p), { shine: .8, al: f, deep: true }); } for (const q of more) G.draw(bM, pose(q.p, q.q, BR), { shine: 1.1 }); if (S.odd) oddSolid(false); if (showB) G.draw(bM, pose(P, b.q, BR), { shine: 1.1 }); if (K.bump || S.rails) for (const s of [-1, 1]) G.draw(bumpM, pose([s * (HALF + .02), 0, 0], [0, 0, 0, 1]), { shine: .6 });   /* the bumpers, on Easy */
    const bk = mine() || S.phase === 'roll' && !b.gone && b.p[1] < 2.3 ? (S.phase === 'roll' ? b.brk || 0 : brk()) : 0; if (bk) { const d = Math.sign(bk), c = [1, .82, .42], A = Math.atan2(-.22, .07 * d), B = Math.atan2(.22, .07 * d); for (let i = 0; i < 3; i++) { const x = (i - 1) * .13 * d, y = 2.3; G.flat(x, y + .11, .001, .116, .016, c, .85, 'disc', 1, A); G.flat(x, y - .11, .001, .116, .016, c, .85, 'disc', 1, B); } }   /* the oil break: chevrons on the lane, pointing the way it pulls */
    if (S.sw && S.sw.go && S.sw.z < .79) { const M = pose([0, S.sw.y, S.sw.z], [0, 0, 0, 1]); G.draw(barM, M); G.draw(trimM, M); }
    if (S.y != null && S.phase === 'tidy' && S.y < END + .3) { const M = pose([0, S.y, .085], [0, 0, 0, 1]); G.draw(barM, M); G.draw(trimM, M); } if (S.odd) oddSmoke();
    if (mine() && !drag && b.in <= 0 && U.touch) { const q = G.at(P[0], P[1], .02), r = BR * RM.s / q[3] * (1.35 + .10 * Math.sin(time * 3)); G.spot(q[0], q[1], r, r * .55, [1, .80, .42], .55, 'ring'); }
    for (const f of fx) { const q = G.at(...f.p), u = f.t / f.life, r = Math.max(1.6, f.r * RM.s / q[3] * 1.5), a = f.s + f.t * 9, w = r * .6 * Math.abs(Math.cos(a * .7)) + .5; G.line(q[0] - Math.cos(a) * r, q[1] - Math.sin(a) * r, q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, w, w, f.c, clamp((1 - u) * 3, 0, 1), 'line', 0); } G.flush();
  }
  // ---- your hand
  const soft = p => { if (S.gm !== 'moon') return p; const z = zoneMoon(); return z ? mix((z[0] + z[1]) / 2, p, .42) : p; };   /* a lob by finger is helped toward the right length: there's no bar to go by */
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: S.ball.p[0], pts: [[x, y, performance.now()]] }; S.slide = null; S.ball.in = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 80) P.shift();
    if (!drag.up && Math.abs(y - drag.y) < Math.max(28, Math.abs(x - drag.x) * .8)) { const Y = G.at(0, Y0, BR)[1], d = RM.hit(x, Y, [0, 0, 1], BR)[0] - RM.hit(drag.x, Y, [0, 0, 1], BR)[0], b = S.ball, n = clamp(drag.x0 + d, -.40, .40); b.q = qTurn(b.q, [0, (n - b.p[0]) / BR, 0], 1); b.p[0] = n; } else if (drag.y - y > 28) drag.up = true;
  });
  cv.addEventListener('pointerup', e => {   // a flick: its last half second says where, how hard, and which way it bends
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const i = P.length - 1, E = P[i]; let low = i; while (low > 0 && now - P[low][2] < 480 && P[low - 1][1] >= P[low][1] - 1) low--; const s = P[low], rise = s[1] - E[1], ms = Math.max(16, E[2] - s[2]); if (rise < Math.max(34, G.H * .045) || now - E[2] > 160) return;
    const mid = P[Math.round((low + i) / 2)], an = (p, q) => Math.atan2(q[0] - p[0], Math.max(8, p[1] - q[1])), bend = i - low > 3 ? clamp(an(mid, E) - an(s, mid), -1.2, 1.2) : 0; throwIt({ a: clamp((an(s, E) - bend * .42) * .36, -.10, .10), p: soft(clamp(rise / G.H / ms * 1000 / 2.6, .08, 1)), sx: S.ball.p[0] / .40, sy: Math.abs(bend) < .10 ? 0 : clamp(bend * 1.15, -1, 1) });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  // ---- the mouse, the trackpad and the keyboard: aim, hold, let go. The gold is worked out from where the ball would end up: too soon and
  // it drifts left of the dots, too late and it pulls right, and a soft ball bends more than a hard one.
  const GOLD = .62, TOL = .036, ERR = [.027, .040, .058, .080], spd = p => S.gm === 'swarm' ? 3.7 + 1.2 * p : 5.4 + 3.6 * p;
  function reach(a, p, hk, x0, y1 = HEAD, each) { const v = spd(p), vy = Math.cos(a) * v, n = 40, h = (y1 - Y0) / vy / n; let x = x0, y = Y0, vx = Math.sin(a) * v; for (let i = 0; i < n; i++) { if (y > 2.6) vx += hk * .95 * K.hook * clamp((y - 2.6) / 2.5, 0, 1) * h; x += vx * h; y += vy * h; if (each) each(x, y); } return x; }
  const aimA = () => { const x = S.ball.p[0]; return Math.atan2(S.tx - x - (S.gm === 'moon' ? 0 : reach(0, GOLD, S.hk, x) - x), HEAD - Y0); }, off = p => (p - GOLD) * ERR[KS.indexOf(K)];
  const zoneAim = () => { const a = aimA(), x = S.ball.p[0], ok = p => Math.abs(reach(a + off(p), p, S.hk, x) - S.tx) < TOL; let lo = GOLD, hi = GOLD; while (lo > .1 && ok(lo - .01)) lo -= .01; while (hi < .99 && ok(hi + .01)) hi += .01; return [lo, hi]; };
  /** the widest run of p that passes a test */
  const widest = (ok, n = 48) => { let best = null, from = -1; for (let i = 0; i <= n + 1; i++) { const p = i / n, good = i <= n && p > .05 && ok(p); if (good && from < 0) from = p; if (!good && from >= 0) { const to = (i - 1) / n; if (!best || to - from > best[1] - best[0]) best = [from, to]; from = -1; } } return best && best[1] - best[0] > .03 ? best : null; };
  /** on the moon: under the beam, and low enough to meet the nearest pin that's standing */
  let zm = null, zmK = ''; const zoneMoon = () => { const st = S.pins.filter(up), y1 = st.length ? Math.min(...st.map(p => p.p[1])) : HEAD, ch = KS.indexOf(K), key = y1.toFixed(2) + ch; if (key === zmK) return zm; zmK = key; const lim = [.40, .34, .28, .235][ch];
    return zm = widest(p => { let z = LOB[1], v = LOB[0], y = Y0, low = false; while (y < y1 + .02) { v -= GRV * .008; z += v * .008; y += lob(p) * .008; if (z < BR) { z = BR; v *= -.74; } if (y > HEAD - .52 && y < HEAD - .36 && z > .655 - BR * .7) return false; if (y > y1 - .12) low = z < lim; } return low; }, 90); };
  /** the king: a ball that would reach him while he leans away */
  const zoneKing = () => S.king && !S.king.fell ? widest(p => gets(S.king, p) > .80 * PUSH() * S.king.g / OM) : null;
  const zone = () => S.gm === 'moon' ? zoneMoon() : S.gm === 'king' ? zoneKing() : S.gm === 'march' ? null : zoneAim(), ready = () => mine() && (S.gm !== 'march' || S.ball.in < .1), fromBall = Y => Y > G.at(0, Y0, BR * 2.3)[1];
  const point = (X, Y) => {
    const b = S.ball; if (fromBall(Y) && !U.holding()) { S.slide = clamp(RM.hit(X, G.at(0, Y0, BR)[1], [0, 0, 1], BR)[0], -.40, .40); return; } if (fromBall(Y)) return;
    let w = RM.hit(X, Y, [0, 0, 1], 0); if (!(w[1] > 0 && w[1] < HEAD)) w = RM.hit(X, Y, [0, 1, 0], HEAD); const y = Math.max(1.8, w[1]); S.tx = clamp(b.p[0] + (w[0] - b.p[0]) * (HEAD - Y0) / (y - Y0), -.62, .62);
  };
  const letGo = p => { const g = S.gm; S.back = 0; throwIt({ a: aimA() + (g === 'moon' || g === 'king' || g === 'march' ? 0 : off(p)), p, sx: S.ball.p[0] / .40, sy: S.hk }); };
  U.hold({ can: ready, get rate() { return S.gm === 'march' ? .6 : 1.15; }, get bounce() { return S.gm !== 'march'; }, get label() { return S.gm === 'march' ? 'Hold for speed' : 'Hold'; }, point, at: () => { const q = G.at(S.ball.p[0], Y0, BR), r = BR * RM.s / q[3], w = Math.min(270, G.W * .56) / 2; if (U.up) return [G.W / 2, q[1] - r - 24]; const s = S.ball.p[0] > .16 ? -1 : 1; return [q[0] + s * (r + w + 16), q[1] + 6]; }, nudge: x => { S.tx = clamp(S.tx + x * .55, -.62, .62); }, zone, lift: p => { S.back = p; }, go: letGo });
  const slideTo = dt => { if (S.slide == null || S.phase !== 'aim' || !mine()) return; const b = S.ball, x = b.p[0], n = mix(x, S.slide, 1 - Math.exp(-dt * 14)); b.q = qTurn(b.q, [0, (n - x) / BR, 0], 1); b.p[0] = n; if (Math.abs(n - S.slide) < .0008) S.slide = null; };
  const steering = () => U.on() && S.phase === 'roll' && S.gm === 'swarm' && !me().cpu && !U.open();
  const steerAt = X => { steer = S.ball.gone ? null : clamp(RM.hit(X, G.at(S.ball.p[0], S.ball.p[1], BR)[1], [0, 0, 1], BR)[0], -.46, .46); };
  const lesson = () => { if (U.run !== 'ten') { U.run = 'ten'; start(); } return [   /* it's always taught on ten pins */
    { say: { pc: 'Point up the lane, or press ← and → . The dots show where the ball will go.', touch: 'Slide the ball sideways to put it where you want to start.' }, done: c => { const v = U.touch ? S.ball.p[0] : S.tx; c.a = c.a == null ? v : c.a; c.m = Math.max(c.m || 0, Math.abs(v - c.a)); return c.m > .08 && c.t > .8; } },
    { say: { pc: 'Hold the mouse button, or Space. Let go while the bar is in the gold.', touch: 'Flick the ball up the lane.' }, done: c => { c.n = c.n == null ? (S.last || { n: 0 }).n : c.n; return !!S.last && S.last.n > c.n; } },
    { say: { pc: 'Hitting the front pin dead on leaves the corners standing. Put the dots just beside it, on either side, and roll.', touch: 'Hitting the front pin dead on leaves the corners standing. Hit it just off its middle, on either side.' }, done: c => { c.n = c.n == null ? (S.last || { n: 0 }).n : c.n; return S.last && S.last.n > c.n && Math.abs(S.last.x) > .022 && Math.abs(S.last.x) < .125; } },
    { say: { pc: 'Rolling across the lane carries farther into the pins. Slide the ball to one edge with A or D , then roll at the front pin.', touch: 'Rolling across the lane carries farther into the pins. Slide the ball to one edge, then flick at the front pin.' }, done: c => { c.n = c.n == null ? (S.last || { n: 0 }).n : c.n; return S.last && S.last.n > c.n && Math.abs(S.last.x0) > .19 && Math.abs(S.last.x) < .2; } },
    { say: { pc: 'A curve does the same thing from the middle. Press E or Q a few times (or scroll), watch the dots bend, and roll.', touch: 'A curve does the same thing from the middle. Flick up, and bend the flick to one side as you go.' }, done: c => { c.n = c.n == null ? (S.last || { n: 0 }).n : c.n; return S.last && S.last.n > c.n && Math.abs(S.last.hook) > .25; } },
    { say: 'Now put it together: get a strike or a spare.', done: c => { c.n = c.n == null ? S.fr.st + S.fr.sp : c.n; return S.fr.st + S.fr.sp > c.n; } }]; };
  function key(e) {
    const k = e.key.toLowerCase(), d = k === 'arrowleft' || k === 'a' ? 'l' : k === 'arrowright' || k === 'd' ? 'r' : ''; if (d && steering()) { held.add(d); return true; } if (!mine()) return false;
    if (k === 'a' || k === 'd') { S.slide = clamp((S.slide == null ? S.ball.p[0] : S.slide) + (k === 'a' ? -1 : 1) * (e.shiftKey ? .012 : .035), -.40, .40); return true; }
    if ((k === 'q' || k === 'e') && S.gm !== 'moon') { S.hk = clamp(Math.round((S.hk + (k === 'q' ? -.1 : .1)) * 10) / 10, -1, 1); return true; } return false;
  }
  const keyUp = e => { const k = e.key.toLowerCase(); held.delete(k === 'arrowleft' || k === 'a' ? 'l' : k === 'arrowright' || k === 'd' ? 'r' : ''); }; addEventListener('keyup', keyUp, true);
  cv.addEventListener('wheel', e => { if (!mine() || S.gm === 'moon') return; e.preventDefault(); const v = e.deltaX || e.deltaY; S.hk = clamp(S.hk + Math.sign(v) * Math.min(.1, Math.abs(v) / 400), -1, 1); if (Math.abs(S.hk) < .03) S.hk = 0; }, { passive: false });
  cv.addEventListener('pointermove', e => { if (steering() && (e.pointerType === 'mouse' || e.buttons)) steerAt(U.spot(e)[0]); }); cv.addEventListener('pointerdown', e => { if (steering() && !e.button) { steerAt(U.spot(e)[0]); e.preventDefault(); } });
  // ---- motion: tilt places the ball, a swing bowls it
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag || S.ball.in > 0) return; const b = S.ball, n = clamp(M.tilt[0] / 18 * .40, -.40, .40), x = b.p[0]; b.p[0] = mix(x, n, 1 - Math.exp(-dt * 8)); b.q = qTurn(b.q, [0, (b.p[0] - x) / BR, 0], 1); }
  function swing(s) { if (!mine() || drag) return; throwIt({ a: clamp(s.side * .07, -.10, .10), p: soft(.08 + .92 * s.power), sx: S.ball.p[0] / .40, sy: Math.abs(s.twist) < 8 ? 0 : clamp(s.twist / 55, -1, 1) }); }
  const A = U.api({ T: { get S() { return S; }, throwIt, zone, hold: letGo, deal, get zoom() { return zoom; }, boom, tidy }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); mo(dt); tick(dt, m); draw(dt, m); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) throwIt(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' || S.phase === 'over' || !m.st.rolls[0].length && !m.st.rolls[1].length) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } }); A.destroy = () => { removeEventListener('keyup', keyUp, true); U.gone(); }; return A;
}
return { create, frames, where, sum };
})();
if (typeof module !== 'undefined') module.exports = Bowling;
