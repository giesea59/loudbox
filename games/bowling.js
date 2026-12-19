'use strict';
/* Ten-pin bowling for the "Starlite Lanes" set. games/bowling-base.jpg is the rendered alley, bowling-glow.jpg its lamps alone and
   bowling-near.jpg the pin deck close up, for when the view follows the ball. Ball and pins are live: the pins are solid bodies that
   tip, spin and knock each other over. Alone, against the computer, two people taking turns, or a friend on their phone.
   Needs games/parlor.js. x right, y down the lane (foul line 0, head pin 8.4), z up; meters, with a lane about half as long as a real one. */
const Bowling = (() => {
const { clamp, mix, ease, V, pose, qTurn, qRot, lathe, globe, crate, table, room } = Parlor, R = Math.random, HEAD = 8.4, END = HEAD + 1.12, HALF = .525, WALL = .765, GZ = -.089, Y0 = .22;
let BR = .108, MB = 6.4, MP = 1.5, CG = .147;   /* the ball and pins in play: ten-pin, or duckpin below */
const CAM = { eye: [0, -2.6, 1.55], at: [0, 8, .10], up: [0, 0, 1], tx: .85, ty: .60 }, NEAR = [.5 - .30 / 1.7, 1 - (.5 + .20 / 1.2), .60 / 1.7, .36 / 1.2], SPOTS = []; for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) SPOTS.push([(c - r / 2) * .3048, HEAD + r * .264]);
const LV = { easy: .024, normal: .012, hard: .0048, auto: .008 };
/* the challenge, for everyone on the lane: bumpers in the gutters (bump), how heavy the pins are (pw, left at 1: heavier or lighter pins both carried more strikes), how much the dry back end grabs a hook (hook), and how hard the oil breaks a ball to one side (brk, meters a second a second) */
const KS = [{ bump: true, pw: 1, hook: 1, brk: 0 }, { bump: false, pw: 1, hook: 1, brk: 0 }, { bump: false, pw: 1, hook: 1.35, brk: .18 }, { bump: false, pw: 1, hook: 1.5, brk: .34 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let K = KS[1];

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
const spinBy = (b, t) => { if (b.ball) { const k = 1 / (.4 * MB * BR * BR); return [t[0] * k, t[1] * k, t[2] * k]; } const a = b.a, d = V.dot(a, t); return [0, 1, 2].map(i => (a[i] * d * IA + (t[i] - a[i] * d) * IT) / K.pw); };
const kick = (b, j, r, s) => { const m = s / (b.ball ? MB : MP * K.pw), w = spinBy(b, V.cross(r, j)); for (let i = 0; i < 3; i++) { b.v[i] += j[i] * m; b.w[i] += w[i] * s; } if (b.ball) b.v[2] = 0; };
const velAt = (b, r) => { const w = b.w, v = b.v; return [v[0] + w[1] * r[2] - w[2] * r[1], v[1] + w[2] * r[0] - w[0] * r[2], v[2] + w[0] * r[1] - w[1] * r[0]]; };
const give = (b, r, n) => { const c = V.cross(spinBy(b, V.cross(r, n)), r); return (b.ball ? 1 / MB : 1 / (MP * K.pw)) + V.dot(c, n); };
const floorAt = (x, y) => y > END ? -.55 : Math.abs(x) < HALF ? 0 : GZ;
/** one small step of everything on the pin deck */
function world(pins, ball, dt, hit) {
  const C = [], live = pins.filter(b => b.on && !b.gone);
  for (const b of live) { b.a = ax(b); b.c = CH.map(([z]) => [b.p[0] + b.a[0] * z, b.p[1] + b.a[1] * z, b.p[2] + b.a[2] * z]); }
  const add = (A, B, p, n, d, e, mu) => {
    const ra = V.sub(p, A.p), rb = B ? V.sub(p, B.p) : null, vn = V.dot(V.sub(velAt(A, ra), B ? velAt(B, rb) : [0, 0, 0]), n);
    C.push({ A, B, ra, rb, n, jn: 0, jt: [0, 0, 0], mu, k: 1 / (give(A, ra, n) + (B ? give(B, rb, n) : 0)), want: (vn < -.35 ? -e * vn : 0) + clamp((d - .0015) * .18 / dt, 0, .9) }); return -vn;
  };
  if (ball && ball.p[1] > HEAD - .5 && !ball.gone) for (const b of live) {
    const dx = b.p[0] - ball.p[0], dy = b.p[1] - ball.p[1]; if (dx * dx + dy * dy > .16) continue; let best = null;
    for (let i = 0; i < 8; i++) { const d = V.sub(b.c[i], ball.p), l = V.len(d), q = BR + CH[i][1] - l; if (q > 0 && (!best || q > best.q)) best = { q, n: d.map(v => v / l), i }; }
    if (best) { b.awake = true; b.rest = 0; const s = add(b, ball, b.c[best.i].map((v, k) => v - best.n[k] * CH[best.i][1]), best.n, best.q, .50, .12); if (s > .3) hit(s * 1.3, true); }
  }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j]; if (!a.awake && !b.awake || Math.abs(a.p[0] - b.p[0]) > .37 || Math.abs(a.p[1] - b.p[1]) > .37 || Math.abs(a.p[2] - b.p[2]) > .37) continue; let best = null, two = null;
    for (let m = 0; m < 8; m++) for (let n = 0; n < 8; n++) { const A = a.c[m], B = b.c[n], x = A[0] - B[0], y = A[1] - B[1], z = A[2] - B[2], s = CH[m][1] + CH[n][1], l2 = x * x + y * y + z * z; if (l2 >= s * s) continue; const l = Math.sqrt(l2) || 1e-5, q = s - l, o = { q, m, n: [x / l, y / l, z / l] }; if (!best || q > best.q) { two = best; best = o; } else if (!two || q > two.q) two = o; }
    for (const o of [best, two]) if (o) { for (const k of [a, b]) if (!k.awake) { k.awake = true; k.rest = 0; } const s = add(a, b, a.c[o.m].map((v, k) => v - o.n[k] * CH[o.m][1]), o.n, o.q, .58, .14); if (s > .4 && o === best) hit(s); }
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
  for (const b of live) if (b.awake) b.v[2] -= 9.81 * dt;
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
/* the game in play picks the rules: GM is 'ten', 'duck' or 'nine' (nine-pin no-tap: nine on a full rack is a strike) */
const GMS = { ten: 'Ten-pin', duck: 'Duckpin', nine: '9-pin no-tap' }, GMD = { ten: 'Ten frames, two balls a frame.', duck: 'Short, squat pins and a small ball with no holes. Three balls a frame; strikes are rare.', nine: 'Ten-pin, but nine down with your first ball counts as a strike.' };
let GM = 'ten'; const fr = r => GM === 'duck' ? framesD(r) : frames(r), wh = r => GM === 'duck' ? whereD(r) : where(r), sm = r => GM === 'duck' ? sumD(r) : sum(r);

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  let lastWhy, gmode = keep.get('bowling-mode'); if (!GMS[gmode]) gmode = 'ten';   /* the game on this lane, kept on this phone */
  const gmRow = d => { const el = document.createElement('div'); el.innerHTML = `<p>Game</p><div class="lv">${Object.keys(GMS).map(k => `<button type="button" data-do="gm:${k}"${k === gmode ? ' class="go"' : ''}>${GMS[k]}</button>`).join('')}</div><p style="opacity:.8">${GMD[gmode]}</p>`; const h = d.querySelector('h2'); if (h) h.after(el); else d.prepend(el); };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'bowling', challenge: 'Easy puts bumpers in the gutters; Hard has oil that breaks the ball to one side and a back end that grabs a hook; Pro breaks and grabs harder.', onChallenge: () => bar(), looksTitle: "Lane colors", looks: [["Starlite","#0E5158","#C4472C","#FF8A3A"],["Cherry soda","#5E1020","#E8B84A","#FF5A86"],["Space age","#1C2C58","#E3A72A","#55D6FF"],["Avocado","#4A5A20","#E07B2A","#FFB347"],["Bubblegum","#B85A82","#2AAFA2","#FF7FCF"],["Midnight","#16181E","#A0A8B4","#5B8CFF"],["Grape","#3C2060","#E8C547","#B46CFF"],["Tangerine","#C25A14","#1E4A5A","#FFB050"]], motion: "Tilt the phone to move the ball, then swing it forward to bowl. Turn your wrist as you let go to curve it.", swing: s => swing(s), name: 'Bowling', cpu: 'Against the computer:', solo: 'By yourself, for your best score', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FFF4E2', pt2: '#D9B98E', pbg: '28,14,7', pac: '#F2B23E', pon: '#2A1404' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, menu: d => gmRow(d), press: k => { if (!k.startsWith('gm:') || !GMS[k.slice(3)]) return; gmode = k.slice(3); keep.set('bowling-mode', gmode); U.menu(lastWhy); },
    note: why => { if ((lastWhy = why) !== 'again' || !S) return ''; const t = S.rolls.map(sm); return U.who.length < 2 ? `<p>${t[0]} points${t[0] >= S.best && t[0] ? ', your best game yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.bowling .pl small{letter-spacing:.06em;font-variant-numeric:tabular-nums;color:#EBCB9C}.bowling .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'bowling-base.jpg'), glow = G.texture(B + 'bowling-glow.jpg'), mask = G.texture(B + 'bowling-mask.jpg'), near = G.texture(B + 'bowling-near.jpg');
  const W = [.74, .71, .64, .10], D = [.58, .015, .012, .12], pinM = G.mesh(lathe([[0, 0, [.2, .2, .2, .5]], [.0257, 0, W], [.0286, .008, W], [.036, .030, W], [.0515, .070, W], [.0590, .098, W], [.0605, .114, W], [.0590, .132, W], [.0530, .165, W], [.0415, .205, W], [.0300, .236, W], [.0262, .247, D], [.0245, .258, W], [.0228, .276, W], [.0229, .281, D], [.0238, .292, W], [.0275, .314, W], [.0318, .338, W], [.0323, .347, W], [.0300, .362, W], [.0220, .375, W], [.0110, .3805, W], [0, .381]].map(([r, z, c]) => [r, z - CG, c]), 28));
  const pinD = G.mesh(lathe([[0, 0, [.2, .2, .2, .5]], [.0175, 0, W], [.0200, .005, W], [.0290, .018, W], [.0410, .037, W], [.0490, .058, W], [.0518, .078, W], [.0512, .092, W], [.0480, .112, W], [.0405, .134, W], [.0310, .152, W], [.0242, .166, W], [.0222, .171, D], [.0214, .176, D], [.0212, .179, W], [.0213, .182, D], [.0218, .186, D], [.0232, .192, W], [.0247, .202, W], [.0250, .210, W], [.0238, .222, W], [.0200, .231, W], [.0130, .238, W], [0, .2413]].map(([r, z, c]) => [r, z - KINDS.duck.CG, c]), 28));
  const ballD = [[.36, .085, .045], [.035, .11, .30]].map(c => G.mesh(globe(4, (x, y, z) => { const k = .5 + .5 * Math.sin(y * 7 + 2.2 * Math.sin(z * 5 + x * 3) + 1.6 * Math.sin(x * 6 - y * 2)); return [...c.map(v => v * mix(.5, 1.45, k * k)), .07]; })));
  const holes = [[.16, .30], [-.16, .30], [0, -.12]].map(([x, y]) => V.norm([x, y, 1])), ballM = [[.010, .055, .30], [.42, .018, .016]].map(c => G.mesh(globe(4, (x, y, z) => { if (holes.some(h => V.dot(h, [x, y, z]) > .9935)) return [.004, .004, .005, .6]; const k = .5 + .5 * Math.sin(x * 6 + 2.4 * Math.sin(y * 4 + z * 3) + 2 * Math.sin(z * 5 - x * 2)); return [...c.map(v => v * mix(.45, 1.5, k * k)), .08]; })));
  const barM = G.mesh(crate(.74, .022, .075, [.045, .016, .007, .25])), trimM = G.mesh(crate(.74, .024, .006, [.6, .36, .10, .15], [0, 0, .05])), bumpM = G.mesh(crate(.022, (HEAD - .2) / 2, .028, [.62, .30, .08, .2], [0, (HEAD - .2) / 2, .01])), laneM = G.mesh(crate(HALF, END / 2, .001, [0, 0, 0, 1], [0, END / 2, -.002])), beamM = G.mesh(crate(WALL, .01, .70, [0, 0, 0, 1], [0, HEAD - .40, .655 + .70])), divM = G.mesh(crate(.40, .95, .34, [0, 0, 0, 1], [WALL + .40, HEAD + .2, .32]));
  let time = 0, zoom = 0, fx = [], clack = 0, drag = null, waits = null; const ball0 = x => ({ ball: true, p: [x || 0, Y0, BR], v: [0, 0, 0], w: [0, 0, 0], q: V.norm([.35, .1, .2]).map(v => v * .4).concat(Math.sqrt(1 - .16)), hook: 0, gone: false, in: 1 });
  const fresh = () => { const gm = on() ? gmode : 'ten'; GM = gm; kind(gm === 'duck' ? 'duck' : 'ten'); return { gm, turn: 0, rolls: [[], []], pins: SPOTS.map((_, i) => pin(i)), ball: ball0(0), phase: 'aim', t: 0, best: best(on() ? U.challenge : 'normal'), ck: on() ? U.challenge : 'normal', a: 0, sw: null, think: null }; }, on = () => U && U.on();
  const bestKey = k => (GM === 'ten' ? 'bowling-best-' : `bowling-${GM}-best-`) + k, best = k => +keep.get(bestKey(k)) || (k === 'normal' && GM === 'ten' ? +keep.get('bowling-best') || 0 : 0), rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; }, tag = () => (GM !== 'ten' ? ' · ' + GMS[GM] : '') + (S.ck !== 'normal' ? ' · ' + CHN[KS.indexOf(K)] : '');
  const brk = () => K.brk && U.on() ? K.brk * ((wh(S.rolls[S.turn]).f * 7 + S.turn * 3) % 2 ? 1 : -1) : 0;   /* the oil breaks one way this frame, the same on both phones */
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  function bar() {
    if (!U.on()) return; const line = r => fr(r).map(f => f.m.join('')).filter(Boolean).slice(-5).join(' '); U.bar(U.who.map((w, i) => ({ name: w.name, big: sm(S.rolls[i]), small: line(S.rolls[i]) || 'Frame 1' + (i === 0 ? tag() : ''), on: U.who.length > 1 && i === S.turn && S.phase !== 'over' }))); const f = wh(S.rolls[S.turn]);
    U.hint(S.phase !== 'aim' ? '' : me().far ? `${me().name} is bowling.` : me().cpu ? '' : S.rolls[S.turn].length < 2 ? (U.touch ? 'Slide the ball sideways to place it. Flick it up the lane to throw; bend the flick for a curve.' : 'Drag the ball sideways to place it, then flick it up the lane and let go.') : `Frame ${f.f + 1} of 10${tag()}`);
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, rolls: S.rolls.map(r => r.slice()), pins: S.pins.filter(b => b.on && !b.gone).map(b => [b.i, +b.p[0].toFixed(4), +b.p[1].toFixed(4)]), over: S.phase === 'over', gm: S.gm });
  function load(st) { S.gm = GMS[st.gm] ? st.gm : 'ten'; GM = S.gm; kind(GM === 'duck' ? 'duck' : 'ten'); S.rolls = [0, 1].map(i => (st.rolls[i] || []).map(v => clamp(v | 0, 0, 10)).slice(0, 30)); S.turn = st.turn ? 1 : 0; S.pins = SPOTS.map((_, i) => { const b = pin(i), f = st.pins.find(p => p[0] === i); if (!f) b.on = false; else { b.p[0] = +f[1]; b.p[1] = +f[2]; } return b; }); S.phase = st.over ? 'over' : 'aim'; S.ck = U.challenge; rules(); S.t = 0; S.ball = ball0(0); S.sw = null; bar(); if (st.over) U.say(won(S.rolls.map(sm)), 3000, true); }
  function start() { S = fresh(); rules(); fx = []; drag = null; waits = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); } function stop() { S = fresh(); rules(); drag = null; waits = null; }
  /** a throw: a = direction, p = how hard, sx = where from, sy = curve */
  function throwIt(s, from) {
    if (S.phase !== 'aim') return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); const b = S.ball, v = 5.4 + 3.6 * clamp(s.p, 0, 1), a = clamp(s.a, -.12, .12); b.p = [clamp(s.sx, -1, 1) * .40, Y0, BR]; b.v = [Math.sin(a) * v, Math.cos(a) * v, 0]; b.hook = clamp(s.sy, -1, 1); b.brk = brk(); b.in = 0; b.w = [-v / BR, b.hook * -8, 0];
    S.phase = 'roll'; S.t = 0; S.late = 0; S.up0 = S.pins.filter(up).length; S.gut = false; drag = null; U.hint(''); snd.wake(); snd.noise(.4, 140, .28, { type: 'lowpass', to: 50 }); snd.tone(.25, 85, .2, { to: 45 });
  }
  function think(m, dt) {
    const auto = !U.on(), e = auto ? LV.auto : LV[U.level]; if (S.think == null) { S.think = auto ? 1 + R() : 1 + R() * .8; S.aimX = (R() - .5) * .34; } S.think -= dt; const b = S.ball, x = b.p[0]; b.p[0] = mix(x, S.aimX, 1 - Math.exp(-dt * 4)); b.q = qTurn(b.q, [0, (b.p[0] - x) / BR, 0], 1); if (S.think > 0 || S.think > -.7 && !m.onKick) return; S.think = null;
    const stand = S.pins.filter(up), x0 = b.p[0]; let t = [x0 > 0 ? .062 : -.062, HEAD]; if (stand.length < 10 && stand.length) { const f = stand.reduce((a, c) => c.p[1] < a.p[1] - .01 ? c : a), mx = stand.reduce((s, c) => s + c.p[0], 0) / stand.length; t = [f.p[0] - clamp(mx - f.p[0], -.06, .06) * .7, f.p[1]]; }
    const p = .55 + R() * .35, h = (R() - .5) * .5, v = 5.4 + 3.6 * p, T = Math.max(0, HEAD - 3.8) / v; throwIt({ a: Math.atan2(t[0] - x0 - (h * .95 * K.hook + brk() * (1 + (R() - .5) * e * 30)) * T * T * .5, t[1] - Y0) + (R() + R() + R() - 1.5) * 1.15 * e, p, sx: x0 / .40, sy: h });
  }
  const hitSound = (s, big) => { if (time - clack < .012) return; clack = time; const k = clamp(s / 6, 0, 1); snd.noise(.16 * k + .02, 1500 + R() * 1400, .05 + .04 * k, { q: 1.2 }); snd.tone(.20 * k + .015, 620 + R() * 620, .07, { type: 'triangle', to: 420 }); if (big && s > 2) { snd.noise(.55 * k, 420, .22, { type: 'lowpass', to: 90 }); snd.tone(.3 * k, 170, .16, { to: 70 }); } };
  function score() {
    const left = S.pins.filter(up).length, r = S.rolls[S.turn], was = wh(r), auto = !U.on(); let hit = clamp(S.up0 - left, 0, 10); const tap = GM === 'nine' && was.fresh && hit === 9; if (tap) hit = 10; S.hit = hit; r.push(hit); const now = wh(r), strike = hit === 10 && was.fresh, spare = !strike && !left, done = now.over || now.f !== was.f, two = U.who.length > 1;
    if (strike || spare) { (strike ? [0, 4, 7, 12, 16] : [0, 5, 9]).forEach((q, i) => snd.tone(.12, 392 * Math.pow(2, q / 12), .30, { at: i * .08, type: 'triangle' })); for (let i = 0; i < (strike ? 70 : 34); i++) fx.push({ p: [(R() - .5) * 1.2, HEAD - .42, .70 + R() * .06], v: [(R() - .5) * 1.5, -.4 - R() * 1.6, .6 + R() * 2.2], t: 0, life: 1 + R() * 1.1, c: [[1, .70, .22], [.95, .24, .12], [.18, .78, .78], [1, .92, .72]][R() * 4 | 0], r: .007 + R() * .009, s: R() * 6 }); if (U.touch && !auto && navigator.vibrate) navigator.vibrate(strike ? [40, 40, 60] : 40); }
    if (!auto) U.say(tap ? 'Nine, no-tap: strike!' : strike ? 'Strike!' : spare ? 'Spare!' : S.gut && !hit ? 'Gutter ball' : hit ? `${hit} ${hit === 1 ? 'pin' : 'pins'}` : 'Missed', strike || spare ? 1700 : 1200, strike || spare);
    S.sw = { t: 0, full: now.fresh || done }; S.phase = 'sweep'; S.t = 0; S.next = two && done ? 1 - S.turn : S.turn; if (auto && now.over) S.rolls = [[], []]; S.ends = !auto && (two ? wh(S.rolls[0]).over && wh(S.rolls[1]).over : now.over); bar();
    if (U.net && !U.guest && o.send) { const st = state(); st.turn = S.next; st.over = !!S.ends; st.pins = S.sw.full ? SPOTS.map((p, i) => [i, ...p]) : S.pins.filter(up).map(b => [b.i, +b.p[0].toFixed(4), +b.p[1].toFixed(4)]); o.send({ k: 'state', st }); }
  }
  function after() {
    S.ball = ball0(0); S.sw = null; S.t = 0; if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1100); return; }
    if (S.ends) { S.phase = 'over'; const t = S.rolls[0]; if (U.who[0].you && sm(t) > S.best) { S.best = sm(t); keep.set(bestKey(S.ck), S.best); } bar(); if (!U.guest) U.menu('again'); return; }
    const sw = S.turn !== S.next; S.turn = S.next; S.phase = 'aim'; S.think = null; bar(); if (sw && U.on()) U.say(me().you ? 'Your turn' : me().name, 1100);
  }
  function sweep(dt) {   // the rest comes down, the standing pins are lifted, the fallen are swept away
    const w = S.sw, was = w.t, t = w.t += dt, at = v => was < v && t >= v;
    if (at(.7)) { w.go = true; for (const p of S.pins) { p.st = up(p); p.awake = false; if (p.st) p.from = p.p.slice(); } snd.noise(.14, 700, .5, { q: 2, to: 420 }); }
    if (w.go) {
      const L = ease(clamp((t - .9) / .5, 0, 1)); w.y = t < 2.1 ? mix(HEAD - .34, END + .10, ease(clamp((t - 1.5) / .6, 0, 1))) : mix(END + .10, HEAD - .34, ease(clamp((t - 2.1) / .45, 0, 1))); w.z = t < 2.5 ? mix(.80, .085, ease(clamp((t - .7) / .3, 0, 1))) : mix(.085, .80, ease(clamp((t - 2.55) / .3, 0, 1)));
      if (t < 2.2) for (const p of S.pins) { if (p.st) p.p[2] = CG + L * .75; else if (p.on && !p.gone && t > 1.5) { if (p.p[1] < w.y + .07) { p.q = qTurn(p.q, [-(w.y + .07 - p.p[1]) * 6, 0, 0], 1); p.p[1] = w.y + .07; } if (p.p[1] > END) { p.p[2] -= dt * 3; if (p.p[2] < -.3) p.gone = true; } } }
    }
    if (at(1.5)) snd.noise(.2, 500, .6, { to: 900, q: 1.5 }); if (at(2.2)) { if (w.full) S.pins = SPOTS.map((_, i) => pin(i)); else for (const p of S.pins) { if (p.st) p.p = p.from.slice(); else p.on = false; } } if (t > 2.2) { const k = 1 - ease(clamp((t - 2.75) / .55, 0, 1)); for (const p of S.pins) if (p.on) p.p[2] = CG + k * .75; }
    if (at(3.25)) { snd.noise(.16, 900, .06); snd.tone(.10, 240, .08, { to: 150 }); } if (t > 3.35) after();
  }
  function roll(dt) {
    const b = S.ball, n = Math.max(3, Math.ceil(dt * 300)), h = dt / n;
    for (let k = 0; k < n; k++) {
      if (!b.gone) {
        if (!S.gut && b.p[1] > 2.6 && b.p[1] < HEAD) b.v[0] += (b.hook * .95 * K.hook + (b.brk || 0)) * clamp((b.p[1] - 2.6) / 2.5, 0, 1) * h; if (K.bump && !S.gut && Math.abs(b.p[0]) > HALF - BR * .55 && b.p[1] < HEAD - .2) { b.p[0] = Math.sign(b.p[0]) * (HALF - BR * .55); if (b.v[0] * b.p[0] > 0) { b.v[0] *= -.45; hitSound(2.5); } } for (let i = 0; i < 2; i++) b.p[i] += b.v[i] * h; b.v[1] *= 1 - .03 * h; b.q = qTurn(b.q, [-b.v[1] / BR, b.v[0] / BR, 0], h);
        if (!S.gut && Math.abs(b.p[0]) > HALF + .01 && b.p[1] < HEAD + .9) { S.gut = true; snd.noise(.35, 260, .25, { type: 'lowpass', to: 80 }); }
        if (S.gut) { const g = Math.sign(b.p[0]) * .6425; b.v[0] += ((g - b.p[0]) * 190 - b.v[0] * 9) * h; b.p[2] = Math.max(b.p[2] - 1.7 * h, GZ + BR + (b.p[0] - g) ** 2 * 1.5); } if (Math.abs(b.p[0]) > WALL - BR) { b.p[0] = Math.sign(b.p[0]) * (WALL - BR); b.v[0] *= -.3; }
        if (b.p[1] > END) { b.p[2] -= ((b.p[1] - END) * 9 + .4) * h; b.v[1] *= 1 - 3 * h; if (b.p[1] > END + .24 || b.p[2] < -.3) { b.gone = true; snd.noise(.5, 180, .3, { type: 'lowpass', to: 50 }); } } if (Math.hypot(b.v[0], b.v[1]) < .25) b.gone = true;
      }
      world(S.pins, b, h, hitSound);
    }
    if (!b.gone && (S.rumble = (S.rumble || 0) - dt) < 0) { S.rumble = .09; const k = clamp(b.v[1] / 8, 0, 1); snd.noise(.20 * k * (S.gut ? 1.5 : 1), 150 + 60 * k, .2, { type: 'lowpass', atk: .05 }); }
    if (b.gone || S.t > 6) S.late += dt; if (S.late > .7 && (!S.pins.some(p => p.awake && (p.a && p.a[2] > .5 || V.len(p.v) > .5)) || S.late > 3.2)) score();
  }
  function tick(dt, m) {
    time += dt; for (const f of fx) { f.t += dt; f.v[2] -= 3.2 * dt; for (let i = 0; i < 3; i++) { f.v[i] *= Math.exp(-dt * 1.1); f.p[i] += f.v[i] * dt; } } fx = fx.filter(f => f.t < f.life); if (U.open() && U.on() && S.phase === 'aim') return; const b = S.ball; S.t += dt;
    if (S.phase === 'aim') { b.in = Math.max(0, b.in - dt * 1.8); if (!U.on() || me().cpu) think(m, dt); } else if (S.phase === 'roll') roll(dt); else if (S.phase === 'sweep') sweep(dt);
    const want = S.phase === 'roll' ? (b.gone ? 1 : ease(clamp((b.p[1] - 1.6) / 5.4, 0, 1))) : S.phase === 'sweep' && S.sw && S.sw.t < 2.5 ? 1 : 0; zoom += (want - zoom) * (1 - Math.exp(-dt * (S.phase === 'roll' ? 9 : 3.4)));
  }
  // ---- the picture
  const f0 = RM.pic(0, Y0, BR * .5), fd = RM.pic(0, HEAD + .3, .15);
  function look(m) {
    const I = U.ins, on = U.on(), t = I.t + (on ? 64 : 4), b = I.b + (on && U.up ? 20 : 4), W = G.W, H = G.H, w = W - I.l - I.r, h = H - t - b, port = h > w * .9; let s = Math.max(port ? w / .50 : h / .64, W / 1.70, H / 1.2), cy = 0;
    for (let i = 0; i < 16; i++) { cy = on ? t + h * .90 + s * f0[1] : t + h * (port ? .40 : .34) + s * fd[1]; if (cy + s * .6 < H - .5 || cy - s * .6 > .5) s *= 1.04; else break; } cy = clamp(cy, H - s * .6, s * .6);
    const z = zoom * (on ? 1 : .8), s1 = Math.max(s, Math.min(w / .152, h / .115)), s2 = Math.exp(mix(Math.log(s), Math.log(s1), z)), cx0 = I.l + w / 2, k = s1 > s ? (s2 - s) / (s1 - s) : 0, ty = t + h * .50 + s1 * fd[1]; RM.look(s2 * (1 + .003 * (m.kick || 0)), clamp(cx0, W - s2 * .85, s2 * .85), clamp(mix(cy, ty, k), H - s2 * .6, s2 * .6)); return z;
  }
  const flip = M => { const o = new Float32Array(M); for (const i of [2, 6, 10, 14]) o[i] = -o[i]; return o; }, I4 = pose([0, 0, 0], [0, 0, 0, 1]), hide = { al: 0, deep: true };
  function draw(dt, m) {
    if (!U.layout()) return; const duck = KIND === 'duck', pM = duck ? pinD : pinM, bMs = duck ? ballD : ballM, ps = duck ? .84 : 1, pl = duck ? .09 : .14, bs = BR / .108; const z = look(m), k = m.kick || 0, g = .28 + .45 * k + .30 * (m.bass || 0), L = 1 + .18 * g; G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .05 * k, nearTex: near, near: clamp(z * 2.6 - .3, 0, 1), X: NEAR });
    G.lights = [[0, HEAD - .36, 1.0, .22, [1.9 * L, 1.75 * L, 1.55 * L]], [-.5, 3.4, 2.7, 1.6, [5.4 * L, 4.2 * L, 3.0 * L]], [0, -3.6, 2.7, 2.5, [9, 7.4, 5.8]], [-2.4, 1.2, 2.6, 1, [4.2 * L, 3 * L, 1.9 * L]], [2.4, 1.2, 2.6, 1, [4.2 * L, 3 * L, 1.9 * L]]]; G.sky = [.34, .26, .18]; G.gnd = [.22, .12, .05];
    const b = S.ball, bM = bMs[U.on() && S.turn ? 1 : 0], e = S.phase === 'aim' ? b.in : 0, P = [b.p[0], b.p[1] - 1.5 * e * e, b.p[2]], showB = !b.gone && S.phase !== 'sweep', pins = S.pins.filter(p => p.on && !p.gone), onLane = p => Math.abs(p.p[0]) < HALF && p.p[1] < END && p.p[2] < .5; G.solid();
    for (const p of pins) if (onLane(p)) G.draw(pM, flip(pose(p.p, p.q)), { al: .34, deep: true, shine: .4 }); if (showB && Math.abs(P[0]) < HALF) G.draw(bM, flip(pose(P, b.q, BR)), { al: mix(.13, .34, clamp(P[1] / HEAD, 0, 1)), deep: true, shine: .4 }); G.clearDepth();
    for (const p of pins) if (onLane(p)) { const a = p.a || [0, 0, 1], l = Math.hypot(a[0], a[1]); G.flat(p.p[0], p.p[1] + .012, 0, (.062 + pl * l) * ps, .062 * ps, [0, 0, 0], .60 * clamp(1 - (p.p[2] - .05) / .5, 0, 1), 'shade', 0, Math.atan2(a[1], a[0])); } if (showB && Math.abs(P[0]) < HALF) { G.flat(P[0], P[1] + .015 * bs, 0, .135 * bs, .135 * bs, [0, 0, 0], .62); G.flat(P[0], P[1], 0, .05 * bs, .05 * bs, [0, 0, 0], .7); } G.flush(); G.solid();
    G.draw(laneM, I4, hide); G.draw(beamM, I4, hide); G.draw(divM, I4, hide); G.draw(divM, pose([-2 * (WALL + .40), 0, 0], [0, 0, 0, 1]), hide);   // what stands in front of the live things
    for (const p of pins) G.draw(pM, pose(p.p, p.q), { shine: .8 }); if (showB) G.draw(bM, pose(P, b.q, BR), { shine: 1.1 }); if (K.bump) for (const s of [-1, 1]) G.draw(bumpM, pose([s * (HALF + .02), 0, 0], [0, 0, 0, 1]), { shine: .6 });   /* the bumpers, on Easy */
    const bk = mine() || S.phase === 'roll' && !b.gone && b.p[1] < 2.3 ? (S.phase === 'roll' ? b.brk || 0 : brk()) : 0; if (bk) { const d = Math.sign(bk), c = [1, .82, .42], A = Math.atan2(-.22, .07 * d), B = Math.atan2(.22, .07 * d); for (let i = 0; i < 3; i++) { const x = (i - 1) * .13 * d, y = 2.3; G.flat(x, y + .11, .001, .116, .016, c, .85, 'disc', 1, A); G.flat(x, y - .11, .001, .116, .016, c, .85, 'disc', 1, B); } }   /* the oil break: chevrons on the lane, pointing the way it pulls */
    if (S.sw && S.sw.go && S.sw.z < .79) { const M = pose([0, S.sw.y, S.sw.z], [0, 0, 0, 1]); G.draw(barM, M); G.draw(trimM, M); }
    if (mine() && !drag && b.in <= 0) { const q = G.at(P[0], P[1], .02), r = BR * RM.s / q[3] * (1.35 + .10 * Math.sin(time * 3)); G.spot(q[0], q[1], r, r * .55, [1, .80, .42], .55, 'ring'); }
    if (S.keys && mine()) for (let i = 0; i < 9; i++) { const y = .9 + i * .75; G.flat(P[0] + Math.sin(S.a) * (y - Y0), y, .001, .020, .05, [1, .82, .42], .75 * (1 - i / 10), 'disc', 1); }
    for (const f of fx) { const q = G.at(...f.p), u = f.t / f.life, r = Math.max(1.6, f.r * RM.s / q[3] * 1.5), a = f.s + f.t * 9, w = r * .6 * Math.abs(Math.cos(a * .7)) + .5; G.line(q[0] - Math.cos(a) * r, q[1] - Math.sin(a) * r, q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, w, w, f.c, clamp((1 - u) * 3, 0, 1), 'line', 0); } G.flush();
  }
  // ---- your hand
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: S.ball.p[0], pts: [[x, y, performance.now()]] }; S.keys = false; S.ball.in = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 80) P.shift();
    if (!drag.up && Math.abs(y - drag.y) < Math.max(28, Math.abs(x - drag.x) * .8)) { const Y = G.at(0, Y0, BR)[1], d = RM.hit(x, Y, [0, 0, 1], BR)[0] - RM.hit(drag.x, Y, [0, 0, 1], BR)[0], b = S.ball, n = clamp(drag.x0 + d, -.40, .40); b.q = qTurn(b.q, [0, (n - b.p[0]) / BR, 0], 1); b.p[0] = n; } else if (drag.y - y > 28) drag.up = true;
  });
  cv.addEventListener('pointerup', e => {   // a flick: its last half second says where, how hard, and which way it bends
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const i = P.length - 1, E = P[i]; let low = i; while (low > 0 && now - P[low][2] < 480 && P[low - 1][1] >= P[low][1] - 1) low--; const s = P[low], rise = s[1] - E[1], ms = Math.max(16, E[2] - s[2]); if (rise < Math.max(34, G.H * .045) || now - E[2] > 160) return;
    const mid = P[Math.round((low + i) / 2)], an = (p, q) => Math.atan2(q[0] - p[0], Math.max(8, p[1] - q[1])), bend = i - low > 3 ? clamp(an(mid, E) - an(s, mid), -1.2, 1.2) : 0; throwIt({ a: clamp((an(s, E) - bend * .42) * .36, -.10, .10), p: clamp(rise / G.H / ms * 1000 / 2.6, .08, 1), sx: S.ball.p[0] / .40, sy: Math.abs(bend) < .10 ? 0 : clamp(bend * 1.15, -1, 1) });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  function key(e) { if (!mine()) return false; const b = S.ball, d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { S.keys = true; if (e.shiftKey) S.a = clamp(S.a + d * .004, -.1, .1); else { b.p[0] = clamp(b.p[0] + d * .03, -.40, .40); b.q = qTurn(b.q, [0, d * .03 / BR, 0], 1); } return true; } if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) throwIt({ a: S.a, p: .65, sx: b.p[0] / .40, sy: 0 }); return true; } return false; }
  // ---- motion: tilt places the ball, a swing bowls it
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag || S.ball.in > 0) return; const b = S.ball, n = clamp(M.tilt[0] / 18 * .40, -.40, .40), x = b.p[0]; b.p[0] = mix(x, n, 1 - Math.exp(-dt * 8)); b.q = qTurn(b.q, [0, (b.p[0] - x) / BR, 0], 1); }
  function swing(s) { if (!mine() || drag) return; throwIt({ a: clamp(s.side * .07, -.10, .10), p: .08 + .92 * s.power, sx: S.ball.p[0] / .40, sy: Math.abs(s.twist) < 8 ? 0 : clamp(s.twist / 55, -1, 1) }); }
  return U.api({ T: { get S() { return S; }, throwIt }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); mo(dt); tick(dt, m); draw(dt, m); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) throwIt(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' || S.phase === 'over' || !m.st.rolls[0].length && !m.st.rolls[1].length) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, frames, where, sum };
})();
if (typeof module !== 'undefined') module.exports = Bowling;
