'use strict';
/* Pool, for the Pool Hall set: on the PC behind the player, on a friend's phone at a party, and in the phone app. One file, no
   libraries. Pool.create({ root, base, … }) draws a table that plays by itself to the music until somebody takes a cue.
   Lengths are meters on a table with a 2 x 1 m playfield, seen from above; x runs along it. The table and its room are a picture
   (pool-table.jpg, 4.8 x 3 m around the middle; pool-glow.jpg is the light under the table alone); balls, cue and shadows are live. */
const Pool = (() => {
const R = .03, G = 9.81, DT = 1 / 600, MU_S = .2, MU_R = .011, E_BALL = .95, HEAD = -.5, FOOT = .5;
let E_RAIL = .76;   /* the cushions: livelier (.83) on the Pro challenge */
const CH = ['easy', 'normal', 'hard', 'pro'], CH_RAIL = { easy: .76, normal: .76, hard: .76, pro: .83 };
const POCKETS = [[-1.02, -.52, .062], [0, -.55, .052], [1.02, -.52, .062], [-1.02, .52, .062], [0, .55, .052], [1.02, .52, .062]];
const MOUTH = [[-.985, -.485], [0, -.512], [.985, -.485], [-.985, .485], [0, .512], [.985, .485]];
// the cushions: noses, and the slanted ends that lead into the pockets
const RAILS = (() => {
  const s = [], c = .095, m = .07;
  for (const y of [-.5, .5]) { const o = Math.sign(y) * .056; for (const [a, b, ja, jb] of [[-1 + c, -m, .05, .016], [m, 1 - c, .016, .05]]) s.push([a, y, b, y], [a, y, a - ja, y + o], [b, y, b + jb, y + o]); }
  for (const x of [-1, 1]) { const o = Math.sign(x) * .056; s.push([x, -.5 + c, x, .5 - c], [x, -.5 + c, x + o, -.5 + c - .05], [x, .5 - c, x + o, .5 - c + .05]); }
  return s;
})();
const COLORS = [[.95, .92, .84], [.96, .68, .03], [.02, .12, .55], [.78, .04, .03], [.20, .04, .36], [.95, .27, .02], [.01, .30, .13], [.34, .03, .04], [.012, .012, .014]];
/* the odd games. any: every ball is anybody's, a point each. X is what the table does by itself: a black hole that pulls (K) and swallows
   (r), kegs that blow, balls that swell; null on an ordinary table */
const GAMES = [['eight', 'Eight-ball', 'Solids or stripes, then the eight'], ['nine', 'Nine-ball', 'Lowest number first. The nine wins'], ['hole', 'Black hole', 'It bends every shot and keeps what it swallows. A point a ball'], ['pop', 'Powder kegs', 'Hit a black keg hard and it blows the balls about. A point a ball'], ['swell', 'Swelling balls', 'Every knock makes a ball bigger. Bounce it off a cushion to shrink it'], ['dark', 'Lights out', 'Eight-ball by one swinging lamp. The beat lights the room']], ANY = ['hole', 'pop', 'swell'];
let X = null; const REACH = .42, BLAST = .46, BIG = .068, FITS = .062;
const newX = k => k === 'hole' ? { k, x: 0, y: .27, r: .044, K: .02, sx: 0, sy: .27 } : k === 'pop' || k === 'swell' || k === 'dark' ? { k } : null;
const kind = n => n === 8 ? 'eight' : n < 8 ? 'solid' : 'stripe';

/* ---------- the physics: sliding, rolling, spin, cushions ---------- */
const ball = (n, x, y) => ({ n, r: R, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], sink: 0, px: 0, py: 0 });
function rack(rnd = Math.random) {
  const rest = [1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  rest.splice(4, 0, 8); if (kind(rest[10]) === kind(rest[14])) { const k = rest.findIndex((n, i) => i < 10 && i !== 4 && kind(n) !== kind(rest[14])); [rest[10], rest[k]] = [rest[k], rest[10]]; }   // the eight in the middle, one of each kind at the back corners
  const B = [ball(0, HEAD - .04, 0)], g = R * 2 + .0004; let k = 0;
  for (let r = 0; r < 5; r++) for (let i = 0; i <= r; i++) B.push(ball(rest[k++], FOOT + r * g * .8661, (i - r / 2) * g + (rnd() - .5) * .0003));
  for (const b of B) turn(b.m, rnd() - .5, rnd() - .5, rnd() - .5, 8);
  return B.sort((a, b) => a.n - b.n);
}
function rack9(rnd = Math.random) {
  const rest = [2, 3, 4, 5, 6, 7, 8]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order = [1, rest[0], rest[1], rest[2], 9, rest[3], rest[4], rest[5], rest[6]], rows = [1, 2, 3, 2, 1], B = [ball(0, HEAD - .04, 0)], g = R * 2 + .0004; let k = 0;
  rows.forEach((cnt, r) => { for (let i = 0; i < cnt; i++) B.push(ball(order[k++], FOOT + r * g * .8661, (i - (cnt - 1) / 2) * g + (rnd() - .5) * .0004)); });
  for (let n = 10; n < 16; n++) { const b = ball(n, 0, 0); b.on = false; b.sink = 9; B.push(b); }
  for (const b of B) turn(b.m, rnd() - .5, rnd() - .5, rnd() - .5, 8);
  return B.sort((a, b) => a.n - b.n);
}
const rackFor = k => { const B = k === 'nine' ? rack9() : rack(); if (k === 'pop') for (let n = 16; n < 20; n++) B.push(Object.assign(ball(n, 0, 0), { r: .037, bomb: true, on: false, sink: 9 })); return B; };
/** a keg goes off: everything near it is thrown away from it, and a keg close by goes too */
function boom(B, c, ev) { if (!c.on) return; c.on = false; c.sink = 9; if (ev) ev('boom', c, 1); for (const b of B) { if (!b.on) continue; const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 1e-6; if (d > BLAST) continue; const k = 2.7 * Math.pow(1 - d / BLAST, 1.3); b.vx += dx / d * k; b.vy += dy / d * k; if (b.bomb && d < .2) boom(B, b, ev); } }
function strike(b, a, p, sx = 0, sy = 0) { const v = .12 + 7.4 * Math.pow(p, 1.55), c = Math.cos(a), s = Math.sin(a); b.vx = v * c; b.vy = v * s; b.wx = -b.vy / R * sy; b.wy = b.vx / R * sy; b.wz = -sx * v / R * .9; }
function bounce(b, nx, ny, ev) {   // off something fixed, n pointing at the ball; side spin grips the cushion
  const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return;
  const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, jn = -(1 + E_RAIL) * vn, R = b.r, slip = vt - R * b.wz, j = Math.max(-.16 * jn, Math.min(.16 * jn, -slip * 2 / 7));
  b.vx += jn * nx + j * tx; b.vy += jn * ny + j * ty; b.wz -= 2.5 / R * j; b.wx *= .7; b.wy *= .7; if (ev) ev('rail', b, -vn);
}
function step(B, ev) {
  let live = false;
  for (const b of B) {
    if (!b.on) continue; const v2 = b.vx * b.vx + b.vy * b.vy; if (!v2 && !b.wx && !b.wy && !b.wz) continue; live = true; const R = b.r;
    if (X && X.k === 'hole') { const hx = X.x - b.x, hy = X.y - b.y, d2 = hx * hx + hy * hy, d = Math.sqrt(d2); if (d < X.r) { b.on = false; b.sink = .001; b.eaten = true; b.px = X.x; b.py = X.y; if (ev) ev('ate', b, Math.sqrt(v2)); continue; } if (d < REACH) { const a = X.K * (1 / d2 - 1 / REACH / REACH) * DT / d; b.vx += hx * a; b.vy += hy * a; } }
    const ux = b.vx - b.wy * R, uy = b.vy + b.wx * R, u = Math.hypot(ux, uy);
    if (u > .012) { const k = Math.min(MU_S * G * DT, u * 2 / 7) / u, ax = -k * ux, ay = -k * uy; b.vx += ax; b.vy += ay; b.wx += 2.5 / R * ay; b.wy -= 2.5 / R * ax; }
    else {
      const v = Math.sqrt(v2), d = MU_R * G * DT;
      if (v <= d * 1.5) { b.vx = b.vy = b.wx = b.wy = 0; if (Math.abs(b.wz) < 2) b.wz = 0; } else { const k = 1 - d / v; b.vx *= k; b.vy *= k; b.wx = -b.vy / R; b.wy = b.vx / R; }
    }
    if (b.wz) { const d = 11 * DT; b.wz = Math.abs(b.wz) <= d ? 0 : b.wz - Math.sign(b.wz) * d; }
    b.x += b.vx * DT; b.y += b.vy * DT;
  }
  if (!live) return false;
  const n = B.length, swell = X && X.k === 'swell', kegs = X && X.k === 'pop';
  for (let i = 0; i < n; i++) {
    const a = B[i]; if (!a.on) continue;
    for (let j = i + 1; j < n; j++) {
      const b = B[j]; if (!b.on) continue; const D = a.r + b.r, dx = b.x - a.x; if (dx > D || dx < -D) continue; const dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= D * D || !d2) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (D - d) / 2, vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (vn <= 0) continue;
      if (swell) { const ma = (a.r / R) ** 3, mb = (b.r / R) ** 3, q = vn * (1 + E_BALL) / (1 / ma + 1 / mb); a.vx -= q / ma * nx; a.vy -= q / ma * ny; b.vx += q / mb * nx; b.vy += q / mb * ny; if (vn > .12) for (const c of [a, b]) if (c.n) c.r = Math.min(BIG, c.r * 1.07); }
      else { const q = vn * (1 + E_BALL) / 2; a.vx -= q * nx; a.vy -= q * ny; b.vx += q * nx; b.vy += q * ny; } if (ev) ev('hit', a, vn, b);
      if (kegs && vn > .5 && (a.bomb || b.bomb)) { if (a.bomb) boom(B, a, ev); if (b.bomb) boom(B, b, ev); if (!a.on) break; }
    }
  }
  for (const b of B) {
    if (!b.on || (Math.abs(b.x) < 1 - b.r && Math.abs(b.y) < .5 - b.r)) continue; const R = b.r;
    for (const p of POCKETS) if (Math.hypot(b.x - p[0], b.y - p[1]) < p[2] || Math.abs(b.x) > 1.08 || Math.abs(b.y) > .6) {
      const q = POCKETS.reduce((m, c) => Math.hypot(b.x - c[0], b.y - c[1]) < Math.hypot(b.x - m[0], b.y - m[1]) ? c : m), v = Math.hypot(b.vx, b.vy); b.on = false; b.sink = .001; b.px = q[0]; b.py = q[1]; if (ev) ev('pot', b, v); break;
    }
    if (b.on) for (const [x0, y0, x1, y1] of RAILS) {
      const ex = x1 - x0, ey = y1 - y0, t = Math.max(0, Math.min(1, ((b.x - x0) * ex + (b.y - y0) * ey) / (ex * ex + ey * ey))), dx = b.x - x0 - ex * t, dy = b.y - y0 - ey * t, d = Math.hypot(dx, dy);
      if (d < R && d > 1e-6) { const nx = dx / d, ny = dy / d; b.x += nx * (R - d); b.y += ny * (R - d); const hard = swell && b.n && b.vx * nx + b.vy * ny < -.1; bounce(b, nx, ny, ev); if (hard) b.r = Math.max(.024, b.r * .83); }
    }
  }
  return true;
}
function turn(m, wx, wy, wz, dt) {   // rolls a ball's surface along
  const w = Math.hypot(wx, wy, wz), a = w * dt; if (a < 1e-5) return;
  const x = wx / w, y = wy / w, z = wz / w, c = Math.cos(a), s = Math.sin(a), t = 1 - c, r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], o = m.slice();
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = r[i * 3] * o[j] + r[i * 3 + 1] * o[3 + j] + r[i * 3 + 2] * o[6 + j];
}

/* ---------- eight-ball ---------- */
const newGame = (first, run, solo) => ({ turn: first || 0, groups: [null, null], phase: 'break', hand: true, winner: -1, say: '', nine: run === 'nine', any: ANY.includes(run), solo: !!solo, pts: [0, 0], shots: 0 });
const left = (B, g) => B.filter(b => b.on && b.n && kind(b.n) === g).length;
const lowest = B => { let lo = null; for (const b of B) if (b.on && b.n && (!lo || b.n < lo.n)) lo = b; return lo; };
const legal = (B, g, who) => { if (g.any || g.solo && !g.nine) return B.filter(b => b.on && b.n && !b.bomb); if (g.nine) { const lo = lowest(B); return lo ? [lo] : []; } const k = g.groups[who]; return B.filter(b => b.on && b.n && (k ? (left(B, k) ? kind(b.n) === k : b.n === 8) : b.n !== 8)); };
const other = k => k === 'solid' ? 'stripe' : 'solid';
function judge(B, g, log) {   // after the balls have come to rest: what the shot meant. log: { first, pots, rail, could }
  if (g.any || g.solo) return judgeAny(B, g, log); if (g.nine) return judge9(B, g, log);
  const me = g.turn, o = { ...g, groups: g.groups.slice(), say: '', hand: false, phase: 'aim', foul: false, claimed: false, respot: false }, pots = log.pots.filter(n => n), scratch = log.pots.includes(0); let foul = '';
  if (scratch) foul = 'The white ball went in'; else if (!log.first) foul = 'No ball was hit'; else if (g.phase !== 'break' && !log.could.includes(log.first)) foul = 'Wrong ball first'; else if (!pots.length && !log.rail && g.phase !== 'break') foul = 'Nothing reached a cushion';
  if (pots.includes(8) && g.phase === 'break') { o.respot = true; pots.splice(pots.indexOf(8), 1); }
  else if (pots.includes(8)) { o.phase = 'over'; o.winner = !foul && log.could.length === 1 && log.could[0] === 8 ? me : 1 - me; o.say = o.winner === me ? 'The eight is down' : foul ? `${foul} with the eight` : 'The eight went in too early'; return o; }
  if (!g.groups[me] && pots.length && !foul && g.phase !== 'break') { const k = kind(pots[0]); o.groups[me] = k; o.groups[1 - me] = other(k); o.say = k === 'solid' ? 'solids' : 'stripes'; o.claimed = true; }
  const mine = pots.some(n => !o.groups[me] || kind(n) === o.groups[me]);
  if (foul) { o.turn = 1 - me; o.hand = true; o.say = foul; o.foul = true; } else if (!mine) o.turn = 1 - me;
  return o;
}

/* ---------- anybody's balls, a point each; and by yourself, the fewest shots to clear the table ---------- */
function judgeAny(B, g, log) {
  const me = g.turn, o = { ...g, pts: g.pts.slice(), shots: g.shots + 1, say: '', hand: false, phase: 'aim', foul: false, claimed: false, respot: false, got: 0 }, pots = log.pots.filter(n => n && n < 16); let foul = '';
  if (log.pots.includes(0)) foul = 'The white ball went in'; else if ((log.ate || []).includes(0)) foul = 'The hole took the white ball'; else if (!log.first) foul = 'No ball was hit'; else if (g.nine && !log.could.includes(log.first)) foul = `The ${log.could[0]} had to be hit first`;
  if (!foul) { o.got = pots.length; o.pts[me] += pots.length; } else { o.foul = o.hand = true; o.say = foul; if (g.solo) o.shots++; }
  if (!B.some(b => b.on && b.n && !b.bomb)) { o.phase = 'over'; o.winner = g.solo ? 0 : o.pts[0] === o.pts[1] ? -1 : o.pts[0] > o.pts[1] ? 0 : 1; o.say = `${Math.max(...o.pts)} to ${Math.min(...o.pts)}`; return o; }
  if (!g.solo && (foul || !pots.length)) o.turn = 1 - me; return o;
}

/* ---------- nine-ball: hit the lowest ball first; whoever pots the nine in a fair shot wins ---------- */
function judge9(B, g, log) {
  const me = g.turn, o = { ...g, say: '', hand: false, phase: 'aim', foul: false, claimed: false, respot: false }, pots = log.pots.filter(n => n), scratch = log.pots.includes(0); let foul = '';
  if (scratch) foul = 'The white ball went in'; else if (!log.first) foul = 'No ball was hit'; else if (!log.could.includes(log.first)) foul = `The ${log.could[0]} had to be hit first`; else if (!pots.length && !log.rail && g.phase !== 'break') foul = 'Nothing reached a cushion';
  if (pots.includes(9)) { if (!foul) { o.phase = 'over'; o.winner = me; o.say = 'The nine is down'; return o; } o.respot = 9; }
  if (foul) { o.turn = 1 - me; o.hand = true; o.say = foul; o.foul = true; } else if (!pots.length) o.turn = 1 - me;
  return o;
}

/* ---------- the computer ---------- */
const free = (B, x0, y0, x1, y1, skip, r = R) => { const ex = x1 - x0, ey = y1 - y0, l2 = ex * ex + ey * ey || 1e-9; for (const b of B) { if (!b.on || skip.includes(b)) continue; const t = Math.max(0, Math.min(1, ((b.x - x0) * ex + (b.y - y0) * ey) / l2)); if (Math.hypot(b.x - x0 - ex * t, b.y - y0 - ey * t) < (r + b.r) * .985) return false; } return true; };
function shots(B, g, who, cx, cy) {   // every ball it may play, with every pocket it could go in, best first
  const cue = B[0], out = [];
  for (const b of legal(B, g, who)) if (b.r < FITS) MOUTH.forEach(([px, py], k) => {
    const dx = px - b.x, dy = py - b.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d; if (k % 3 === 1 && Math.abs(uy) < .5) return;
    const gx = b.x - ux * (R + b.r), gy = b.y - uy * (R + b.r), ax = gx - cx, ay = gy - cy, l = Math.hypot(ax, ay) || 1e-6, cut = (ax * ux + ay * uy) / l; if (cut < .24 || Math.abs(gx) > 1 - R || Math.abs(gy) > .5 - R) return;
    if (!free(B, cx, cy, gx, gy, [cue, b]) || !free(B, b.x, b.y, px, py, [cue, b], b.r)) return;
    out.push({ b, k, a: Math.atan2(ay, ax), l, d, cut, q: cut * cut / (1 + l * .45 + d * .75) * (k % 3 === 1 ? .85 * Math.abs(uy) : 1) });
  });
  return out.sort((a, b) => b.q - a.q);
}
const copy = B => B.map(b => ({ ...b }));
function tryShot(B, g, who, s) {
  const C = copy(B), log = { first: 0, pots: [], ate: [], rail: false, could: legal(B, g, who).map(b => b.n) }; strike(C[0], s.a, s.p, s.sx, s.sy); let n = 0;
  const ev = (t, a, v, b) => { if (t === 'hit') { if (!log.first && (!a.n || !b.n)) log.first = a.n || b.n; } else if (t === 'pot') log.pots.push(a.n); else if (t === 'ate') log.ate.push(a.n); else if (log.first) log.rail = true; };
  while (step(C, ev) && ++n < 7200);
  const r = judge(C, g, log); if (r.phase === 'over') return r.winner === who ? 1e4 : -1e4; if (r.foul) return -400;
  const then = (shots(C, r, r.turn, C[0].x, C[0].y)[0] || { q: 0 }).q; return r.turn !== who ? -60 - then * 60 : 200 + then * 140 + log.pots.length * (g.any ? 70 : 4);
}
const LEVELS = { easy: { wobble: .036, look: 2 }, normal: { wobble: .0105, look: 4 }, hard: { wobble: .0012, look: 7 } }, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
function* think(B, g, who, level, ch) {   // yields between tries, so the picture never stops for it; on the Pro challenge it plays its best
  const L0 = LEVELS[level] || LEVELS.normal, L = ch === 'pro' ? { wobble: L0.wobble * .55, look: L0.look + 2 } : X && X.k === 'dark' ? { wobble: L0.wobble * 1.8 + .004, look: L0.look } : L0; let place = null, best = null;
  if (g.phase === 'break') return { a: Math.atan2(-B[0].y, FOOT - B[0].x) + gauss() * .004, p: .93 + Math.random() * .07, sx: 0, sy: .1, place };
  if (g.hand) {
    for (const b of legal(B, g, who)) { for (const [px, py] of MOUTH) { const to = Math.atan2(py - b.y, px - b.x); for (const back of [.22, .4]) for (const off of [0, .25, -.25]) { const x = b.x - Math.cos(to + off) * (back + 2 * R), y = b.y - Math.sin(to + off) * (back + 2 * R); if (!canPlace(B, x, y)) continue; const s = shots(B, g, who, x, y)[0]; if (s && (!best || s.q > best.q)) best = { q: s.q, x, y }; } } yield; }
    if (best) { place = { x: best.x, y: best.y }; B = copy(B); B[0].x = best.x; B[0].y = best.y; best = null; }
  }
  for (const s of shots(B, g, who, B[0].x, B[0].y).slice(0, L.look)) { const need = Math.min(.8, .16 + .17 * s.l + .23 * s.d / Math.max(.35, s.cut)); for (const k of [1, 1.45]) for (const sy of level === 'easy' ? [0] : [0, .7, -.7]) { for (const da of X && X.k === 'hole' ? [0, .025, -.025] : [0]) { const t = { a: s.a + da, p: Math.min(.95, need * k), sx: 0, sy }, v = tryShot(B, g, who, t) + s.q * 30; if (!best || v > best.v) best = { ...t, v }; yield; } } }
  if (!best || best.v < 0) for (const b of legal(B, g, who)) { const a = Math.atan2(b.y - B[0].y, b.x - B[0].x), d = Math.hypot(b.y - B[0].y, b.x - B[0].x); for (let i = 0; i < 5; i++) { const t = { a: a + (Math.random() - .5) * 3 * b.r / d, p: .22 + Math.random() * .4, sx: 0, sy: 0 }, v = tryShot(B, g, who, t); if (!best || v > best.v) best = { ...t, v }; yield; } }
  if (!best || best.v < -300) for (let i = 0; i < 40; i++) { const t = { a: Math.random() * 6.283, p: .35 + Math.random() * .4, sx: 0, sy: 0 }, v = tryShot(B, g, who, t); if (!best || v > best.v) best = { ...t, v }; if (best.v > -300) break; yield; }
  return { a: best.a + gauss() * L.wobble, p: Math.max(.08, Math.min(1, best.p * (1 + gauss() * L.wobble * 4))), sx: 0, sy: best.sy, place };
}
function canPlace(B, x, y, kitchen) { return Math.abs(x) <= 1 - R && Math.abs(y) <= .5 - R && (!kitchen || x <= HEAD + .001) && B.every(b => !b.n || !b.on || Math.hypot(b.x - x, b.y - y) > R + b.r + .001) && !(X && X.k === 'hole' && Math.hypot(X.x - x, X.y - y) < .16); }

/* ---------- the picture ---------- */
const VS = `#version 300 es
in vec2 a; uniform vec4 Q; uniform vec4 V; uniform vec2 S; uniform float rot; uniform vec2 dir; out vec2 p; out vec2 w;
void main(){ p = a; vec2 q = a*Q.zw; w = Q.xy + vec2(q.x*dir.x - q.y*dir.y, q.x*dir.y + q.y*dir.x); vec2 s = rot > .5 ? vec2(-w.y, -w.x) : vec2(w.x, -w.y); vec2 x = V.xy + s*V.z; gl_Position = vec4(x.x/S.x*2. - 1., 1. - x.y/S.y*2., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 p; in vec2 w; out vec4 O; uniform int mode; uniform sampler2D tab, glow, nums; uniform vec3 tint, base, cloth; uniform float lamp, neon, num, dark, al, ck, br, tm; uniform vec4 lit; uniform mat3 M; uniform vec2 at;
#define R br
const float H = .92;
float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3. - 2.*f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7))))*43758.55); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float fb(vec2 q){ return n2(q)*.52 + n2(q*2.1 + 3.7)*.28 + n2(q*4.3 + 9.1)*.2; }
float ss(float a, float b, float x){ return a < b ? smoothstep(a, b, x) : 1. - smoothstep(b, a, x); }
float sp(){ return lit.w + (1. - lit.w)*ss(lit.z, lit.z*.2, length(w - lit.xy)); }   /* how much light falls here: all of it, or a lamp's circle */
vec3 table(vec2 w){ vec2 u = vec2(w.x/4.8 + .5, .5 - w.y/3.); vec3 c = texture(tab, u).rgb, g = texture(glow, u).rgb; if (ck > 0.){ vec3 l = pow(c, vec3(2.2)); float k = smoothstep(.42, .55, l.g/(l.r + l.g + l.b + 1e-4))*smoothstep(.001, .006, l.g), y = dot(l, vec3(.2126, .7152, .0722)); l = mix(l, cloth*y/.20, k); c = pow(max(l, 0.), vec3(1./2.2)); } float on = ss(1.3, .2, length(w*vec2(.75, 1.3))); c *= 1. + lamp*(.10 + .22*on); c += g*tint*neon; return c; }
void main(){
  if (mode == 0){ O = vec4(table(w)*sp(), 1.); return; }
  if (mode == 9){   // the black hole: the cloth behind it bent round it, a ring of light, hot dust falling in
    vec2 d = p*.36; float r = length(d), h = num, E = h*1.55, x = r/h; vec2 dir = d/max(r, 1e-4); float sw = 1.5*exp(-x*.55); vec2 dr = vec2(dir.x*cos(sw) - dir.y*sin(sw), dir.x*sin(sw) + dir.y*cos(sw)); vec3 c = table(at + dr*(r - E*E/max(r, .001)*ss(1., .55, length(p))));
    c *= mix(.12, 1., ss(1., 4.6, x)); float an = atan(d.y, d.x), lr = log(max(x, 1.)); vec2 sp2 = vec2(cos(an + lr*2.6 - tm*1.5), sin(an + lr*2.6 - tm*1.5)); float st = fb(sp2*2.6 + lr*5.) * .75 + .5*fb(sp2*7. + lr*13. + 4.); float disc = ss(1.05, 1.35, x)*exp(-(x - 1.35)*1.25)*st*st*2.1*(1. + .65*cos(an - 2.5));
    vec3 hot = mix(vec3(.85, .16, .03), vec3(1., .78, .46), clamp(disc*.9, 0., 1.)); c += hot*disc*(1. + lamp*.7); float w1 = fwidth(x)*1.2 + .03; c += vec3(1., .86, .66)*.95*ss(w1 + .03, 0., abs(x - 1.1)); c *= ss(1. - w1, 1.03 + w1, x); O = vec4(c, ss(1., .72, length(p))); return; }
  if (mode == 7){   // a keg going off: a ball of fire that rolls up into smoke. num: how far along
    float r = length(p), t = num; vec2 q = p*(2.4 - t*.7) + dark; float k = fb(q*1.7 + fb(q*2.6 - tm*.6)*1.4), e = .28 + .66*(1. - pow(1. - t, 3.2)), body = ss(e + .04, e - .32, r + (k - .5)*.62), heat = clamp(body*(1.25 - t*2.1) + (k - .42)*1.5*(1. - t), 0., 1.);
    vec3 smoke = vec3(.045, .040, .038) + .10*k*k, fire = mix(vec3(.60, .07, .01), mix(vec3(1., .45, .07), vec3(1., .93, .66), ss(.6, .95, heat)), ss(.12, .55, heat)); O = vec4(mix(smoke, fire, ss(.06, .30, heat)), body*(1. - ss(.35, 1., t))*.96); return; }
  if (mode == 8){ float r = length(p) + (fb(p*3.2 + dark) - .5)*.95; O = vec4(.015, .010, .007, al*ss(.95, .15, r)*.72); return; }
  if (mode == 1){ float s = 0.; vec2 q = p*R*3.2; for (int i = -1; i < 2; i++){ vec2 o = (at - vec2(float(i)*.64, 0.))*(R/(H - R))*.85; s += .20*ss(R*1.35, R*.35, length(q - o)); } s += .62*ss(R*1.12, R*.25, length(q)); O = vec4(0., .012, .006, min(s, .86)*al); return; }
  if (mode == 2){
    vec2 pp = p*1.03; float r = length(pp), aa = fwidth(r)*1.2; if (r > 1. + aa) discard; float z = sqrt(max(0., 1. - min(r*r, 1.))); vec3 n = vec3(pp, z), l = transpose(M)*n, c = base; vec3 ivory = vec3(.93, .89, .79);
    float e = fwidth(l.z)*1.2 + .004; if (num > 8.5) c = mix(c, ivory, ss(.54 - e, .54 + e, abs(l.z)));
    if (num > .5){ float d = length(l.yz), f = fwidth(d) + .004; if (d < .5){ c = mix(ivory, c, ss(.43 - f, .43 + f, d)); vec2 q = vec2(l.x > 0. ? l.y : -l.y, l.z)/.43; vec2 cell = vec2(mod(num, 4.), floor(num/4.)); float g = abs(q.x) < .98 && abs(q.y) < .98 ? texture(nums, (cell + vec2(q.x, -q.y)*.5 + .5)/4.).r : 0.; c = mix(c, vec3(.02), g*step(d, .42)); } }
    else { float d = min(min(length(l.xy), length(l.yz)), length(l.xz)), f = fwidth(d) + .004; c = mix(vec3(.62, .03, .03), c, ss(.10 - f, .10 + f, d)); } float em = 0.;
    if (num < -.5){ float a = fwidth(l.x)*1.2 + .004; float ax = abs(l.x); c = mix(vec3(.15, .15, .17), vec3(.10, .10, .12), ss(-.2, .2, sin(atan(l.y, l.z)*7.))); c = mix(c, vec3(.86, .55, .15), ss(.09 + e, .09 - e, abs(ax - .52))); c = mix(c, vec3(.05, .045, .045), ss(.86 - a, .86 + a, ax)); c = mix(c, vec3(.86, .55, .15), ss(.022 + a, .022 - a, abs(ax - .87))); em = ss(.955 - a, .955 + a, ax)*(.72 + .28*sin(tm*11. + 5.*n2(vec2(tm*7., num)))); c = mix(c, vec3(1., .42, .10), em); }
    vec3 P = vec3(at + pp*R, R + z*R); float di = 0.; vec3 rf = 2.*n.z*n - vec3(0., 0., 1.), env = vec3(0.); vec2 h = P.xy + rf.xy/max(rf.z, .001)*(H - P.z);
    for (int i = -1; i < 2; i++){ vec3 L = vec3(float(i)*.64, 0., H) - P; float d2 = dot(L, L); di += max(dot(n, L), 0.)/sqrt(d2)*.46/(d2 + .12); if (rf.z > 0.){ float d = length(h - vec2(float(i)*.64, 0.)), b = .012 + .02*(1. - rf.z); env += vec3(1., .87, .68)*(5.5*ss(.20 + b, .20 - b, d) + .16*ss(.42, .12, d)); } }
    if (rf.z <= .02) env = vec3(.012, .16, .09)*.9; float F = .042 + .958*pow(1. - n.z, 5.); vec3 bounce = vec3(.02, .30, .17)*pow(1. - n.z, 1.6)*.55;
    vec3 o = c*c*(.10 + di*.78*(1. + lamp*.22)) + c*bounce + env*F*(1. + lamp*.35) + tint*neon*.10*pow(1. - n.z, 3.); o = o/(1. + o*.22)*1.12; o *= mix(1., .62, ss(.86, 1., r)); o += vec3(1., .34, .06)*em*.9; O = vec4(pow(max(o, 0.), vec3(1./2.05))*(1. - dark)*max(sp(), em), ss(1. + aa*.3, 1. - aa, r)*al); return; }
  if (mode == 3){   // the cue: p.x from the tip (-1) to the butt (1), tapered
    float t = p.x*.5 + .5, wd = mix(.42, 1., t), v = p.y/wd, f = fwidth(p.y)/wd*1.2; if (abs(v) > 1. + f) discard; vec3 c = mix(vec3(.80, .60, .36), vec3(.70, .48, .26), (.5 + .5*sin(t*90. + v*3. + sin(t*31.)*2.))*.5);
    if (t < .006) c = vec3(.10, .28, .52); else if (t < .022) c = vec3(.93, .91, .86);
    else if (t > .56){ vec3 butt = vec3(.12, .034, .02); c = mix(butt, c, t < .66 ? ss(-.06, .06, abs(v) - (t - .56)*11.) : 0.); if (t > .69 && t < .86) c = mix(vec3(.030, .032, .036), vec3(.10), step(.5, fract(t*150. + v*.6))*.5); if (abs(t - .685) < .004 || abs(t - .865) < .004 || t > .985) c = vec3(.80, .62, .30); }
    float s = sqrt(max(0., 1. - v*v)), hi = exp(-pow((v + .25)*5., 2.)); O = vec4((c*(.28 + .72*s) + hi*.34*s)*max(sp(), .3), ss(1. + f, 1. - f, abs(v))*al); return; }
  if (mode == 4){ O = vec4(0., 0., 0., ss(1., .1, abs(p.y))*.34*al*ss(1., .96, abs(p.x))); return; }
  if (mode == 5){ O = vec4(tint, al*ss(1., .55, abs(p.y))*(dark > 0. ? .5 - .5*p.x : 1.)); return; }   // an aiming line; dark: it fades out
  float r = length(p), t = fwidth(r); O = vec4(tint, al*ss(num + t*1.5, num, abs(r - .9))); }`;
const CLOTH = { list: [["Tournament green","#218D5D"],["Royal blue","#1F4FA8"],["Wine","#7A1A2A"],["Charcoal","#3A3D42"],["Purple","#5A2A8A"],["Camel","#B08A55"],["Teal","#178A8A"],["Red","#B0242A"],["Black","#1A1A1A"],["Rose","#C25A8A"]], c: null, set(h) { this.h = h; this.c = !h || h === this.list[0][1] ? null : [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)); try { localStorage.setItem('loudbox-pool-cloth', h || ''); } catch (e) { /* private */ } } };
try { const h = localStorage.getItem('loudbox-pool-cloth'); if (/^#[0-9a-f]{6}$/i.test(h || '')) CLOTH.set(h); } catch (e) { /* private */ }
function painter(canvas, base, pics) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, par = gl.getExtension('KHR_parallel_shader_compile'), pr = gl.createProgram(), till = performance.now() + 5000;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  const u = new Proxy({}, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(pr, k) }); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  /* the program is made beside the page and asked for its answer when it's done: waiting for it here held the page for half a second */
  const P = { gl, ready: false, u, on: false, warm() { if (P.on) return true; if (par && !gl.isContextLost() && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR) && performance.now() < till) return false; if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) console.warn('Pool: ' + gl.getProgramInfoLog(pr)); gl.useProgram(pr); gl.uniform1i(u.tab, 0); gl.uniform1i(u.glow, 1); gl.uniform1i(u.nums, 2); canvas.style.visibility = ''; return P.on = true; } }, tex = (i, src) => {
    const t = gl.createTexture(), bind = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, put = im => { bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); };
    if (typeof src !== 'string') return put(src); bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); const im = new Image(), done = b => { if (gl.isContextLost()) return; put(b); if (b.close) b.close(); if (i === 0) P.ready = true; }; im.onload = () => done(im);
    fetch(src).then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none' })).then(done, () => { im.src = src; });   // unpacked beside the page
  };
  const nc = document.createElement('canvas'); nc.width = nc.height = 1024; const g = nc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let n = 1; n < 16; n++) { g.font = `800 ${n > 9 ? 138 : 170}px "Segoe UI", Roboto, system-ui, sans-serif`; const x = (n % 4) * 256 + 128, y = (n >> 2) * 256 + 138; g.fillText(n, x, y); if (n === 6 || n === 9) g.fillRect(x - 46, y + 66, 92, 14); }
  tex(0, (pics && pics.table) || base + 'pool-table.jpg'); tex(1, (pics && pics.glow) || base + 'pool-glow.jpg'); tex(2, nc); canvas.style.visibility = 'hidden';
  P.quad = (mode, x, y, hw, hh, a = 0) => { gl.uniform1i(u.mode, mode); gl.uniform4f(u.Q, x, y, hw, hh); gl.uniform2f(u.dir, Math.cos(a), Math.sin(a)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }; return P;
}

/* ---------- the clack of the balls ---------- */
function sounds(get) {
  let c = null, noise = null;
  const on = () => { if (c) return c; try { c = get ? get() : new (window.AudioContext || window.webkitAudioContext)(); if (!c) return null; noise = c.createBuffer(1, c.sampleRate * .25, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { c = null; } return c; };
  const hit = (v, f, q, len, type = 'bandpass') => { if (!c || c.state !== 'running' || v < .004) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(b); b.connect(g); g.connect(c.destination); s.start(t, Math.random() * .1, len + .02); };
  return {
    wake() { const x = on(); if (x && x.state === 'suspended') x.resume().catch(() => {}); },
    ball(v) { const k = Math.min(1, v / 4); hit(.9 * Math.pow(k, .8), 2600 + 900 * k, 2.2, .035); hit(.35 * k, 5200, 1, .012); }, rail(v) { hit(.35 * Math.min(1, v / 3), 260, 1.1, .07); },
    pot() { hit(.5, 170, .9, .16, 'lowpass'); setTimeout(() => hit(.22, 420, 2, .09), 70); }, boom() { hit(1, 120, .5, .7, 'lowpass'); hit(.7, 700, .6, .28); setTimeout(() => hit(.3, 240, .7, .5, 'lowpass'), 60); }, gulp() { hit(.6, 190, 2, .5, 'lowpass'); setTimeout(() => hit(.3, 110, 2, .5, 'lowpass'), 120); }, cue(p) { hit(.25 + .5 * p, 1500, 1.4, .028); hit(.2 + .3 * p, 340, 1, .04); },
  };
}

const CSS = `.pool{position:absolute;inset:0;font:15px/1.3 system-ui,"Segoe UI",Roboto,sans-serif;font-family:var(--sans,inherit);color:#F7EFE0;--pbg:14,7,5;--pac:#EBBE6A;--pon:#1B0D09;--pt1:#F7EFE0;--pt2:#CDB79C;-webkit-user-select:none;user-select:none;overflow:hidden}
.pool *{box-sizing:border-box}.pool [hidden]{display:none!important}.pool canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}.pool button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation}
.pool .pb{position:absolute;left:50%;translate:-50% 0;top:calc(var(--pt,0px) + 8px);display:flex;align-items:stretch;gap:8px;width:min(620px,calc(100% - 20px));pointer-events:none}.pool:not(.up) .pb{width:min(620px,calc(100% - 2 * (var(--pr,0px) + 182px)))}
.pool .pl{flex:1 1 0;min-width:0;padding:7px 12px 8px;border-radius:12px;background:rgba(14,7,5,.78);display:grid;gap:5px;box-shadow:inset 0 0 0 1px rgba(255,220,160,.13);transition:box-shadow .25s}.pool .pl:last-child{text-align:right;justify-items:end}.pool .pl[data-on]{box-shadow:inset 0 0 0 2px #EBBE6A}
.pool .pl b{font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.pool .bl{display:flex;gap:3px;height:13px}.pool .bl small{font-size:12px;line-height:13px;color:#CDB79C}.pool .bl i{width:13px;height:13px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),transparent 34%),var(--c)}.pool .bl i.s{background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),transparent 34%),linear-gradient(#EFE6D2 24%,var(--c) 24% 76%,#EFE6D2 76%)}.pool .bl i.x{background:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
.pool .say{position:absolute;left:50%;top:var(--st,40%);translate:-50% -50%;padding:11px 22px;border-radius:30px;background:rgba(14,7,5,.88);font-size:19px;font-weight:650;text-align:center;width:max-content;max-width:calc(100% - 32px);pointer-events:none;opacity:0;transition:opacity .25s}.pool .say.on{opacity:1}
.pool .pw{position:absolute;left:calc(var(--pl,0px) + 10px);top:var(--sy,50%);translate:0 -50%;width:46px;height:min(46%,330px);border-radius:23px;background:rgba(14,7,5,.72);box-shadow:inset 0 0 0 1px rgba(255,220,160,.2);touch-action:none;cursor:grab;overflow:hidden}.pool .pw i{position:absolute;inset:0;background:linear-gradient(#7BD38A,#F0C64F 45%,#E2462E);clip-path:inset(0 0 calc(100% - var(--p,0)*100%) 0)}.pool .pw u{position:absolute;left:5px;right:5px;top:calc(5px + (100% - 46px)*var(--p,0));height:36px;border-radius:18px;background:#F4E7CC;box-shadow:0 2px 8px rgba(0,0,0,.5)}.pool .pw u::after{content:"";position:absolute;inset:15px 9px;border-block:2px solid rgba(60,30,10,.45)}
.pool .pw::before{content:"Pull";position:absolute;left:0;right:0;bottom:16px;text-align:center;font-size:13px;font-weight:600;color:#CDB79C}.pool.up .pw{left:calc(var(--pl,0px) + 98px);right:calc(var(--pr,0px) + 78px);top:auto;bottom:calc(var(--pb,0px) + 14px);translate:none;width:auto;height:46px}.pool.up .pw::before{content:"Pull to shoot";left:52px;bottom:14px}.pool.up .pw i{background:linear-gradient(90deg,#7BD38A,#F0C64F 45%,#E2462E);clip-path:inset(0 calc(100% - 23px - var(--p,0)*(100% - 46px)) 0 0)}.pool.up .pw u{top:5px;right:auto;width:52px;left:calc(5px + (100% - 62px)*var(--p,0))}.pool.up .pw u::after{inset:9px 20px;border-block:0;border-inline:2px solid rgba(60,30,10,.45)}.pool .sp{position:absolute;right:calc(var(--pr,0px) + 10px);bottom:calc(var(--pb,0px) + 10px);width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#EEE4CE 45%,#A99B80);box-shadow:0 3px 12px rgba(0,0,0,.55);touch-action:none;transition:width .16s,height .16s}.pool .sp.big{width:168px;height:168px}.pool .sp i{position:absolute;left:calc(50% + var(--x,0)*36%);top:calc(50% - var(--y,0)*36%);translate:-50% -50%;width:17%;height:17%;border-radius:50%;background:#B3201B}
.pool .pa{position:absolute;right:calc(var(--pr,0px) + 10px);top:calc(var(--pt,0px) + 8px);display:flex;gap:8px}.pool .pa button,.pool .mn button{min-height:44px;padding:0 17px;border-radius:22px;background:rgba(14,7,5,.8);box-shadow:inset 0 0 0 1px rgba(255,220,160,.2);font-weight:600}.pool.up .pa{top:auto;right:auto;left:calc(var(--pl,0px) + 10px);bottom:calc(var(--pb,0px) + 14px)}
.pool.up .pa [data-do=menu]:not([hidden])+button{display:none}
.mn .lk p{margin:12px 0 6px;font-weight:600}.mn .lk .lks{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:min(200px,28vh);overflow:auto;padding:2px}.mn .lk .lks button{min-height:40px;font-size:13.5px;display:flex;align-items:center;gap:8px;padding:0 10px;text-align:left;border-radius:20px;width:100%}.mn .lk i{width:20px;height:20px;border-radius:50%;flex:none;background:var(--a);box-shadow:0 0 0 1px rgba(255,255,255,.35)}.mn .lk .lks button.on{box-shadow:inset 0 0 0 2px #E5A23A}.mn .lk label{display:flex;align-items:center;gap:8px;margin:8px 0 4px;font-size:14px}.mn .lk input{width:40px;height:32px;border:0;padding:0;background:none}.pool .lv{display:flex;gap:6px}.pool .lv.gm{margin-bottom:2px}.pool .bl small.ch{margin-left:auto;padding-left:6px;color:#EBBE6A;font-weight:650}.pool .lv button{flex:1;padding:0 6px}.pool button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pool .ht{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--pb,0px) + 18px);width:max-content;max-width:calc(100% - 150px);padding:8px 15px;border-radius:18px;background:rgba(14,7,5,.72);color:#E6D6BD;font-size:14px;text-align:center;pointer-events:none}.pool.up .ht{bottom:calc(var(--pb,0px) + 70px);max-width:calc(100% - 130px)}
.pool .bl strong{font-size:19px;line-height:13px;font-weight:750;font-variant-numeric:tabular-nums}.pool .bl{align-items:center}.pool .pa .q{width:44px;padding:0}.pool.up.tc .pa .q{display:none}.pool:not(.up) .pb{width:min(620px,calc(100% - 2 * (var(--pr,0px) + 234px)))}
.pool .hb{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--pb,0px) + 62px);width:min(270px,56%);height:16px;border-radius:9px;background:rgba(14,7,5,.78);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22),0 2px 10px rgba(0,0,0,.3);pointer-events:none;opacity:.7}.pool .hb.on{opacity:1}.pool.up .hb{left:calc(50% + 20px);width:min(230px,44%);bottom:calc(var(--pb,0px) + 24px)}.pool .hb i{position:absolute;top:3px;bottom:3px;border-radius:6px}.pool .hb .z{left:calc(3px + var(--z0,0)*(100% - 6px));width:calc((var(--z1,0) - var(--z0,0))*(100% - 6px));background:#F2B632;opacity:.85}.pool .hb .f{left:3px;width:calc(var(--p,0)*(100% - 6px));background:rgba(255,255,255,.42)}.pool .hb .k{left:calc(2px + var(--p,0)*(100% - 6px));width:4px;top:-4px;bottom:-4px;background:#fff;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.35);opacity:0}.pool .hb.on .k{opacity:1}.pool .hb b{position:absolute;left:50%;translate:-50% 0;bottom:21px;font-size:13px;font-weight:600;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 10px rgba(0,0,0,.7)}
.pool .pk{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--pb,0px) + 12px);display:flex;gap:6px}.pool.up .pk{bottom:calc(var(--pb,0px) + 70px)}.pool .pk button{min-height:42px;padding:0 15px;border-radius:21px;background:rgba(14,7,5,.82);box-shadow:inset 0 0 0 1px rgba(255,220,160,.2);font-weight:600;font-size:14px;white-space:nowrap}.pool .pk button:disabled{opacity:.45}.pool .pk:not([hidden])~.ht{bottom:calc(var(--pb,0px) + 104px)}.pool.up .pk:not([hidden])~.ht{bottom:calc(var(--pb,0px) + 120px)}
.pool kbd{display:inline-grid;place-items:center;min-width:28px;height:28px;padding:0 8px;border-radius:7px;background:rgba(255,255,255,.13);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16),inset 0 -2px 0 rgba(0,0,0,.35);font:650 14px/1 inherit;font-family:inherit;vertical-align:middle;margin:1px 1px}
.pool .mn button small{display:block;color:inherit;font-size:12.5px;font-weight:400;opacity:.74;line-height:1.25;padding:2px 0 0}.pool .mn button.mo{min-height:58px;line-height:1.2;padding:6px 17px}
.pool .pg h3{margin:12px 0 7px;font-size:14px;font-weight:650;color:#CDB79C}.pool .mn .pg .hgl{font-size:16px;line-height:1.4;color:#F7EFE0}.pool .hr{display:grid;grid-template-columns:minmax(118px,auto) 1fr;gap:8px 16px;align-items:center;line-height:1.35}.pool .hk{display:flex;align-items:center;gap:8px;font-weight:600}.pool .hs ul{margin:0;padding:0 0 0 18px;display:grid;gap:5px;line-height:1.38}
.pool .hk svg{width:46px;height:46px;flex:none;border-radius:11px;background:rgba(255,255,255,.07)}.pool .hk svg path{fill:none;stroke:rgba(255,255,255,.28);stroke-width:2;stroke-dasharray:3 4;stroke-linecap:round}.pool .hk svg circle{fill:#EBBE6A}
@media (prefers-reduced-motion:no-preference){.pool .hk .tp{animation:qTap 1.5s infinite;transform-origin:24px 26px}.pool .hk .pu{animation:qPu 1.9s infinite}.pool .hk .dr{animation:qDr 2.2s infinite ease-in-out}}
@keyframes qTap{0%,55%,100%{scale:1;opacity:.55}30%{scale:.7;opacity:1}}@keyframes qPu{0%,10%{translate:0 0;opacity:1}60%{translate:0 25px;opacity:1}75%{translate:0 25px;opacity:.15}100%{translate:0 0;opacity:0}}@keyframes qDr{0%,100%{translate:-14px 0}50%{translate:14px 0}}
/* the menu: the same as in games/parlor.js (see there) */
.pool .mn{position:absolute;inset:0;display:grid;grid-template-rows:minmax(0,1fr);place-items:end start;padding:calc(var(--it,0px) + 14px) calc(var(--ir,0px) + 14px) calc(var(--ib,0px) + 14px) calc(var(--il,0px) + 14px);overscroll-behavior:contain;background:radial-gradient(95% 110% at 0 100%,rgba(var(--pbg),.92),rgba(var(--pbg),.7) 44%,rgba(var(--pbg),0) 82%),linear-gradient(to top,rgba(var(--pbg),.8),rgba(var(--pbg),0) 34%);--mt:var(--text,#F3F1EC);--mm:var(--muted,#B9BCC6);--mb:var(--deep,#15141D);--mr:var(--raise,#272632);--ml:var(--line,#3A3946);--k:var(--r,1)}.pool .mn.s{background:linear-gradient(to top,rgba(var(--pbg),.9),rgba(var(--pbg),.4))}
.pool .mn>div{--mg:clamp(0px,3vw,48px);--mv:clamp(2px,3.6vh,40px);min-width:0;max-height:calc(100% - var(--mv));width:min(680px,calc(100% - var(--mg)));margin:0 0 var(--mv) var(--mg);display:flex;flex-direction:column;align-items:flex-start;gap:14px;scrollbar-width:thin;scrollbar-color:var(--ml) transparent}.pool.up .mn{background:linear-gradient(to top,rgba(var(--pbg),.96),rgba(var(--pbg),.74) 38%,rgba(var(--pbg),0) 78%)}.pool.low .mn>div{margin-left:6px;margin-bottom:8px;width:min(680px,calc(100% - 6px))}.pool.up .mn>div{--mg:0px;--mv:0px;width:100%}.pool .mn>div.pmf{overflow:auto;padding:4px 0 4px 15px;margin-left:calc(var(--mg) - 15px)}.pool.low .mn>div.pmf{margin-left:-9px}.pool .mn>div.pmf>.pmopt,.pool .mn>div.pmo>:not(.pmopt){display:none}.pool .mn>div.pmo{align-items:stretch}
.pool .mn h2{margin:0;font-weight:400;font-size:clamp(40px,5vw,66px);line-height:1.04;font-family:var(--marker,inherit);color:var(--pt1);text-shadow:0 2px 20px rgba(var(--pbg),.9),0 1px 3px rgba(var(--pbg),.7)}.pool .mn p{margin:0;color:var(--pt2)}.pool .mn .pmnote,.pool .mn>div.pmf>p{max-width:54ch;line-height:1.4;text-shadow:0 1px 8px rgba(var(--pbg),.95)}.pool .mn .pmnote{display:grid;gap:8px;justify-self:stretch}
.pool .mn button{-webkit-tap-highlight-color:transparent;width:100%;min-height:46px;padding:5px 17px;border-radius:calc(23px*var(--k));background:var(--mr);color:inherit;font-size:15.5px;font-weight:600;box-shadow:none}.pool .mn button:disabled{opacity:.4;cursor:default}.pool .mn button.go,.pool .mn button.on{background:var(--pac);color:var(--pon);box-shadow:none}.pool .mn button.on{font-weight:700}.mn button small{display:block;font-size:13px;font-weight:400;opacity:.76;line-height:1.25;padding-bottom:6px}.mn button.mo{min-height:58px;line-height:1.2;padding-top:6px}.pool .lv{display:flex;gap:6px}.pool .lv button{flex:1;padding:0 6px}.pool button:focus-visible{outline:2px solid var(--pt1);outline-offset:2px}
.pool .mn .pmfb{display:grid;gap:6px;justify-items:start;max-width:100%}.pool .mn button.pmbig{width:auto;min-width:min(310px,100%);max-width:100%;min-height:66px;padding:9px 32px 10px 26px;border-radius:calc(33px*var(--k));font-size:22px;font-weight:700;line-height:1.15;text-align:left;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:16px;align-items:center;box-shadow:0 10px 34px rgba(0,0,0,.4)}.pool .mn button.pmbig::before{content:"";grid-row:1/3;border-left:16px solid;border-top:10px solid transparent;border-bottom:10px solid transparent}.pool .mn button.pmbig>*{grid-column:2}.pool .mn button.pmbig small{font-size:13.5px;font-weight:500;opacity:.82;padding:1px 0 0}.pool .mn button.pmbig:hover,.pool .mn .pmfoot .go:hover{filter:brightness(1.08)}.pool.up .mn button.pmbig{width:100%}
.pool .mn .pmlinks{display:flex;flex-wrap:wrap;gap:0 2px;margin:0 0 0 -13px;max-width:calc(100% + 13px)}.pool .mn .pmlinks button{width:auto;min-height:44px;padding:0 13px;background:none;color:var(--pt1);border-radius:calc(12px*var(--k));text-shadow:0 1px 8px rgba(var(--pbg),.95)}.pool .mn .pmlinks button:hover{background:rgba(var(--pbg),.6)}.pool .mn .pmlinks .pmout{color:var(--pt2)}
.pool .mn .pmopt,.pool .mn>div.pg{--pt1:var(--mt);--pt2:var(--mm);color:var(--mt);background:var(--mb);background:color-mix(in srgb,var(--mb) 90%,transparent);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border-radius:calc(20px*var(--k));box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 0 0 1px var(--ml)}.pool .mn .pmopt{min-height:0;display:flex;flex-direction:column;overflow:hidden}
.pool .mn>div.pg{display:grid;align-items:start;gap:10px;width:min(560px,100%);padding:22px;overflow:auto}.pool .mn>div.pg h2{font-size:28px;line-height:1.15;text-shadow:none;margin:0 0 2px}.pool .mn>div.pg p.sm,.pool .mn .pmopt p.sm{font-size:13.5px;line-height:1.35}
.pool .mn .pmtabs{display:flex;gap:2px;padding:0 10px;box-shadow:inset 0 1px 0 var(--ml);flex:none}.pool .mn .pmtabs button{width:auto;min-height:48px;padding:0 14px;background:none;color:var(--mm);border-radius:0}.pool .mn .pmtabs button:hover{color:var(--mt)}.pool .mn .pmtabs button.pmcur{color:var(--mt);box-shadow:inset 0 3px 0 var(--pac)}.pool .mn .pmpanes{min-height:0;overflow:auto;-webkit-mask-image:linear-gradient(#000 calc(100% - 20px),transparent);mask-image:linear-gradient(#000 calc(100% - 20px),transparent);overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--ml) transparent}.pool .mn .pmpane{display:none;align-content:start;gap:14px;padding:18px 18px 24px;min-width:0}.pool .mn .pmpane.pmcur{display:grid}.pool .mn .pmpane>*{min-width:0}.pool .mn .pmpane p+.lv,.pool .mn .pmpane p+.md,.pool .mn .pmpane p+div{margin-top:7px}
.pool .mn .pmfoot{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:4px 18px 14px;flex:none}.pool .mn .pmfoot{flex-wrap:nowrap}.pool .mn .pmfoot button{width:auto;min-width:96px;flex:none}.pool .mn .pmfoot .go{flex:0 1 auto;min-width:0;min-height:52px;padding:6px 26px 7px;text-align:left;line-height:1.15;font-size:17px;font-weight:700}.pool .mn .pmfoot .go[data-do=back]{flex:none;min-height:46px;padding:5px 24px;text-align:center}.pool .mn .pmfoot:has([data-do=back]) [data-do=go]{margin-left:auto}.pool.up .mn .pmfoot:has([data-do=back]){flex-wrap:wrap}.pool.up .mn .pmfoot .go[data-do=back]{flex:1 0 100%;order:-1}.pool .mn .pmfoot .go small{font-size:12.5px;font-weight:500;opacity:.82;padding:1px 0 0}
.pool .pmkeys{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--pb,0px) + 66px);width:max-content;max-width:calc(100% - 24px);padding:7px 16px;border-radius:calc(20px*var(--r,1));background:rgba(var(--pbg),.84);font-size:14.5px;line-height:1.5;display:flex;flex-wrap:wrap;justify-content:center;gap:2px 20px;pointer-events:none;transition:opacity .5s}.pool .pmkeys.by{opacity:0}.pool .pmkeys span,.pool .pmkeys i{font-style:normal;color:var(--pt2)}.pool .pmkeys b{color:var(--pt1);font-weight:650}.pool:has(.hb:not([hidden])) .pmkeys{bottom:calc(var(--pb,0px) + 116px)}
.pool .mn .pmopt kbd,.pool .mn>div.pg kbd{background:var(--mr);box-shadow:inset 0 0 0 1px var(--ml),inset 0 -2px 0 var(--ml)}
.pool .md{display:grid;grid-template-columns:repeat(auto-fill,minmax(172px,1fr));gap:7px}.pool.up .md{grid-template-columns:1fr 1fr}.pool .mn .md button{min-height:56px;border-radius:calc(15px*var(--k));padding:8px 12px;text-align:left;font-size:15px;line-height:1.2;display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch}.pool .md small{display:block;color:inherit;font-size:12.5px;font-weight:400;opacity:.74;line-height:1.25;padding:2px 0 0}.pool .mn .md button.on small{opacity:1;font-weight:550}
.pool .mn .pmopt .pmpane button{min-height:44px}.pool .mn .lk p{margin:0 0 7px}.pool .mn .lk .lks{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));max-height:none;overflow:visible;padding:0}
.pool .mn .hb2{display:grid;gap:8px;position:sticky;bottom:-22px;margin:6px -22px -22px;padding:12px 22px 20px;background:var(--mb);box-shadow:inset 0 1px 0 var(--ml);border-radius:0 0 calc(20px*var(--k)) calc(20px*var(--k))}.pool .mn .hk svg{background:var(--mr)}.pool .mn .hk svg path{stroke:var(--mm)}.pool .mn .pg h3,.pool .mn .pg .hgl{color:inherit}.pool .mn .pg h3{color:var(--mm)}.pool .mn .lk .lks button.on{box-shadow:none}`;
const HOW = { goal: 'Eight-ball: put all of your kind down, solids or stripes, then the eight. Nine-ball: always hit the lowest number first.',
  keys: [['← →', 'Turn the aim. With Shift, a little at a time'], ['Hold Space', 'The bar goes up and down. Let go to shoot'], ['W S', 'Hit the white ball high to run on, low to come back'], ['A D', 'Hit it on one side, for spin off the cushions'], ['Q', 'Hit it in the middle again'], ['W A S D', 'With the white ball in hand: move it'], ['Z R', 'In practice: the same shot again, a new rack']],
  mouse: [['Point', 'Set the aim'], ['Hold the button', 'The bar goes up and down. Let go to shoot'], ['The big white ball', 'Click it, then where the cue should hit'], ['Drag the white ball', 'When it’s yours to place']],
  touch: [['Drag on the table', 'Turn the aim', 'drag'], ['Tap', 'Aim straight there', 'tap'], ['Pull the slider', 'How hard. Let go to shoot', 'pull'], ['The big white ball', 'Tap it, then where the cue should hit', 'tap'], ['Drag the white ball', 'When it’s yours to place', 'drag']],
  two: { keys: [['Take turns', 'with the same mouse and keys']], touch: [['Take turns', 'and pass it over']] },
  tips: ['Gold on the bar: this line puts a ball down, from there to there. No gold: turn a little.', 'The ring is where the white ball will be when it hits.', 'Hit low and the white ball comes back to you. Hit high and it runs on.', 'A soft ball drops off the edge of a pocket. A hard one can bounce out.'] };
const GEST = { tap: '<circle class="tp" cx="24" cy="26" r="7"/>', pull: '<path d="M24 10V38"/><circle class="pu" cx="24" cy="12" r="6"/>', drag: '<path d="M8 26H40"/><circle class="dr" cx="24" cy="26" r="6"/>' };
const clean2 = s => String(s).replace(/[<>&]/g, ''), clean = s => String(s == null ? '' : s).replace(/[<>&"]/g, '').slice(0, 24);

/* ---------- a table ----------
   create({ root, base, pics, audio, you, friends, onMode, send, sharp, noStop }): root: the element it fills; base: where its pictures
   are; friends: { label, run } if friends can join here; send(m): what the other side of a game with a friend has to know. */
function create(o) {
  if (!document.getElementById('poolCss')) { const s = document.createElement('style'); s.id = 'poolCss'; s.textContent = CSS; document.head.append(s); }
  const root = document.createElement('div'), $ = q => root.querySelector(q); root.className = 'pool';
  root.innerHTML = `<canvas></canvas><div class="pb" hidden><div class="pl"><b></b><div class="bl"></div></div><div class="pl"><b></b><div class="bl"></div></div></div><div class="pw" role="slider" aria-label="Power" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i><u></u></div><button type="button" class="sp" aria-label="Where the cue hits the ball" hidden><i></i></button><div class="pk" hidden><button type="button" data-do="same">Same shot again</button><button type="button" data-do="rerack">New rack</button></div><div class="ht" hidden></div><div class="hb" hidden><i class="z"></i><i class="f"></i><i class="k"></i><b></b></div><div class="pa" hidden><button type="button" class="q" data-do="howto" aria-label="How to play">?</button><button type="button" data-do="menu">Game</button><button type="button" data-do="stop">Done</button></div><div class="say" role="status"></div><div class="mn" hidden><div></div></div>`; o.root.append(root);
  const cv = $('canvas'), P = painter(cv, o.base || 'games/', o.pics), snd = sounds(o.audio); if (!P) { root.remove(); return null; } if (o.noStop) $('[data-do=stop]').hidden = true;
  const AUTO = () => [{ name: 'Computer', cpu: 'hard' }, { name: 'Computer', cpu: 'normal' }];
  const T = { B: rack(), g: newGame(), mode: 'auto', who: AUTO(), aim: 0, pow: 0, sx: 0, sy: 0, roll: false, log: null, brain: null, plan: null, wait: 0, cue: 0, hit: 0, acc: 0, time: 0, view: null, touch: matchMedia('(pointer: coarse)').matches, drag: null, sound: true, seen: 0, pend: null, shown: 0, net: false, guest: false, shot: null, at0: null, ch: 'normal', game: 'eight', run: 'eight', hold: '', dir: 1, hm: true, gold: null, gg: null, gk: '', gw: 0, turn: 0, fast: 0, slow: false, fx: [], burn: [], shake: 0, snap: null, tries: 0, downs: 0, best: 0 };
  try { const c = localStorage.getItem('loudbox-pool-challenge'); if (CH.includes(c)) T.ch = c; const k = localStorage.getItem('loudbox-pool-game'); if (GAMES.some(m => m[0] === k)) T.game = k; T.hm = localStorage.getItem('loudbox-mouse') !== 'flick'; } catch (e) { /* a private window */ }
  const rules = () => { E_RAIL = CH_RAIL[T.mode === 'auto' ? 'normal' : T.ch] || .76; };   /* the cushions follow the challenge; between games it plays at Normal */
  const chName = () => T.ch[0].toUpperCase() + T.ch.slice(1);
  const cue = () => T.B[0], mine = () => T.mode !== 'auto' && !T.roll && T.g.phase !== 'over' && !T.plan && !T.brain && !T.hit && !T.who[T.g.turn].cpu && !T.who[T.g.turn].far && $('.mn').hidden;
  let sayT = 0; const say = (t, ms = 1900) => { const e = $('.say'); e.textContent = t; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms); };
  // ---- where the table is on the screen
  let ins = { t: 0, r: 0, b: 0, l: 0 }, W = 0, H = 0, dpr = 1;
  function layout() {
    const r = root.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return null; dpr = Math.min((typeof o.sharp === 'function' ? o.sharp() : o.sharp) || 2, devicePixelRatio || 1); const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const up = H > W * 1.08, play = T.mode !== 'auto', side = play && T.touch && !up ? 62 : 8, t = ins.t + (play ? 64 : 0), b = ins.b + (play && up ? 78 : play ? 8 : 0), l = ins.l + side, fw = W - l - ins.r - side, fh = H - t - b;
    const s = play || up ? Math.min(fw / (up ? 1.31 : 2.31), fh / (up ? 2.31 : 1.31)) : Math.max(Math.min(W / 2.75, (H - ins.b) / 1.42), W / 4.8, H / 3), hw = up ? 1.5 : 2.4, hh = up ? 2.4 : 1.5; root.classList.toggle('up', up); root.classList.toggle('wide', !up && W > 760 && H > 420); root.classList.toggle('tc', T.touch); root.style.setProperty('--sy', `${t + fh / 2}px`); root.style.setProperty('--st', `${play ? Math.max(t + 24, t + fh / 2 - (up ? 1.08 : .59) * s) : t + fh / 2}px`); for (const k in ins) root.style.setProperty('--p' + k, ins[k] + 'px');
    const S = Math.max(s, W / hw / 2, H / hh / 2); return { s: S, cx: Math.min(Math.max(l + fw / 2, W - hw * S), hw * S), cy: Math.min(Math.max(t + fh / 2, H - hh * S), hh * S), up };   // the picture always reaches the edges
  }
  const toW = (X, Y) => { const v = T.view, a = (X - v.cx) / v.s, b = (Y - v.cy) / v.s; return v.up ? [-b, -a] : [a, -b]; }, dirS = a => T.view.up ? [-Math.sin(a), -Math.cos(a)] : [Math.cos(a), -Math.sin(a)];
  // ---- turns
  const dot = b => `<i class="${b.on ? (b.n > 8 ? 's' : '') : 'x'}" style="--c:rgb(${COLORS[b.n > 8 ? b.n - 8 : b.n].map(c => Math.round(255 * Math.pow(c, .6)))})"></i>`;
  const bestKey = () => 'loudbox-pool-best-' + T.run + '-' + T.ch, bestGet = () => { try { return +localStorage.getItem(bestKey()) || 0; } catch (e) { return 0; } }, count = () => T.B.filter(b => b.on && b.n && !b.bomb).length;
  function hud() {
    const on = T.mode !== 'auto', me = mine(), g = T.g, h = $('.ht'); $('.pb').hidden = !on; $('.pa').hidden = !on; $('[data-do=menu]').hidden = T.guest; $('.sp').hidden = !me; $('.pw').hidden = !me || !T.touch; h.hidden = !me || T.seen > 2; $('.pk').hidden = !me || T.mode !== 'free' || !!T.hold; $('[data-do=same]').disabled = !T.snap;
    if (me) h.textContent = g.hand && (T.mode !== 'free' || g.phase === 'break') ? (g.phase === 'break' ? 'Drag the white ball along the line, then aim and shoot' : 'Put the white ball where you want it') : T.touch ? `Drag to aim. Pull the slider ${T.view && T.view.up ? 'right' : 'down'} and let go.` : T.hm ? 'Point, hold the button and let go in the gold.' : 'Point, hold the button, pull back and let go.';
    root.querySelectorAll('.pl').forEach((e, i) => {
      e.hidden = !T.who[i]; if (!T.who[i]) return; const k = g.groups[i]; e.toggleAttribute('data-on', !g.solo && g.phase !== 'over' && g.turn === i); e.firstChild.textContent = T.who[i].name; const L = k ? T.B.filter(b => b.n && kind(b.n) === k) : [], tag = i === 0 && T.ch !== 'normal' ? `<small class="ch">${chName()}</small>` : '', put = t => { e.lastChild.innerHTML = t + tag; };
      if (T.mode === 'free') return put(`<small>Practice. ${T.downs} down in ${T.tries} ${T.tries === 1 ? 'shot' : 'shots'}</small>`); if (g.solo) return put(`<small>${g.shots} ${g.shots === 1 ? 'shot' : 'shots'}, ${count()} left${T.best ? `. Best: ${T.best}` : ''}</small>`); if (g.any) return put(`<strong>${g.pts[i]}</strong><small>${g.pts[i] === 1 ? 'ball' : 'balls'}${i ? '' : `, ${count()} left`}</small>`);
      if (g.nine) { const lo = lowest(T.B); return put(g.phase === 'over' || !lo ? '' : `<small>Next ball: ${lo.n}</small>${dot(lo)}`); } put((k || g.phase === 'over' ? '' : '<small>Open table</small>') + L.map(dot).join('') + (k && L.every(b => !b.on) ? '<i style="--c:#111"></i>' : ''));
    });
  }
  /** between shots: the black hole wanders off somewhere else, and new kegs are rolled out */
  function between() {
    if (!X) return; const far = (x, y, d) => T.B.every(b => !b.on || Math.hypot(b.x - x, b.y - y) > d);
    if (X.k === 'hole') { const n = T.log ? T.log.ate.filter(v => v).length : 0; X.K = Math.min(.045, X.K * Math.pow(1.12, n)); X.r = Math.min(.066, X.r + .003 * n); for (let i = 0; i < 80; i++) { const x = (Math.random() - .5) * 1.4, y = (Math.random() - .5) * .58; if (far(x, y, i < 50 ? .2 : .12) && Math.hypot(x - X.x, y - X.y) > .25) { X.x = x; X.y = y; break; } } }
    if (X.k === 'pop') { let n = T.B.filter(b => b.bomb && b.on).length; for (const b of T.B) if (b.bomb && !b.on && n < 3) for (let i = 0; i < 60; i++) { const x = (Math.random() - .5) * 1.6, y = (Math.random() - .5) * .76; if (!far(x, y, .13)) continue; Object.assign(b, ball(b.n, x, y), { r: .037, bomb: true, born: T.time }); turn(b.m, 0, -1, 0, 1.15 + Math.random() * .5); turn(b.m, 0, 0, 1, Math.random() * 6); n++; break; } }
  }
  /** practice: the shot you've just played, once more */
  function same() { if (T.mode !== 'free' || !T.snap || T.hold) return; const s = T.snap; T.B = s.b.map(b => ({ ...b, m: b.m.slice() })); X = s.x && { ...s.x }; T.g = { ...s.g }; T.roll = false; T.hit = 0; T.shot = null; nextUp(); T.aim = s.a; hud(); }
  function rerack() { if (T.mode !== 'free' || T.hold) return; T.B = rackFor(T.run); X = newX(T.run); T.g = newGame(0, T.run, true); T.roll = false; T.hit = 0; T.shot = null; T.snap = null; T.burn = []; nextUp(); }
  function nextUp() {   // somebody's turn begins
    const g = T.g, w = T.who[g.turn]; T.pow = T.sx = T.sy = T.acc = 0; T.hold = ''; T.gk = ''; T.gold = null; spinShow(); T.brain = T.plan = null;
    if (!cue().on) { Object.assign(cue(), ball(0, HEAD, 0)); for (let i = 0; i < 60 && !canPlace(T.B, cue().x, cue().y); i++) { cue().x = HEAD - Math.random() * .4; cue().y = (Math.random() - .5) * .7; } }
    if (w.cpu) { T.wait = T.mode === 'auto' ? .9 : .5; T.brain = think(T.B, g, g.turn, w.cpu, T.mode === 'auto' ? 'normal' : T.ch); } else if (T.mode !== 'auto') { const s = shots(T.B, g, g.turn, cue().x, cue().y)[0]; T.aim = g.phase === 'break' ? Math.atan2(-cue().y, FOOT - cue().x) : s ? Math.atan2(s.b.y - cue().y, s.b.x - cue().x) : T.aim; } hud();
  }
  const state = () => ({ gm: T.run, x: X && { ...X }, b: T.B.map(b => b.on ? [+b.x.toFixed(5), +b.y.toFixed(5), ...(b.r === R ? [] : [+b.r.toFixed(5)])] : 0), g: T.g, who: T.who.map(w => w.name), ch: T.ch });   /* a friend plays at the host's challenge */
  function shoot(s, from) {   // a = direction, p = how hard, sx/sy = where the cue hits the ball
    if (s.place) { cue().x = s.place.x; cue().y = s.place.y; } if (!from && o.send && T.net) o.send({ k: 'shot', s: { a: s.a, p: s.p, sx: s.sx, sy: s.sy }, st: state() });
    if (T.mode === 'free') T.snap = { b: T.B.map(b => ({ ...b, m: b.m.slice() })), x: X && { ...X }, g: { ...T.g }, a: s.a }; T.hold = '';
    T.aim = s.a; T.pow = s.p; T.hit = .0001; T.plan = T.brain = null; T.shot = s; T.at0 = [cue().x, cue().y]; if (!from && mine) T.seen++; hud();
  }
  const event = (t, a, v, b) => { const L = T.log, loud = T.mode !== 'auto' && T.sound; if (t === 'hit') { if (!L.first && (!a.n || !b.n)) L.first = a.n || b.n; if (loud && v > .05) snd.ball(v); } else if (t === 'pot') { L.pots.push(a.n); if (loud) snd.pot(); } else if (t === 'boom') { T.fx.push({ x: a.x, y: a.y, t: 0, s: Math.random() * 9 }); T.burn.push({ x: a.x, y: a.y, s: Math.random() * 9 }); if (T.burn.length > 9) T.burn.shift(); T.shake = 1; if (loud) snd.boom(); } else if (t === 'ate') { L.ate.push(a.n); if (loud) snd.gulp(); } else { if (L.first) L.rail = true; if (loud && v > .12) snd.rail(v); } };
  function settled() {
    T.roll = false; const was = T.g;
    if (T.mode === 'free') { T.tries++; T.downs += T.log.pots.filter(n => n && n < 16).length; T.g = { ...was, phase: 'aim', hand: true }; if (!count()) return rerack(); between(); return nextUp(); }
    if (T.guest) { if (T.pend) { const p = T.pend; T.pend = null; load(p); } return hud(); }   // the PC says what the shot meant
    const g = T.g = judge(T.B, was, T.log); if (g.respot) { const rn = g.respot === true ? 8 : g.respot, e = T.B[rn]; Object.assign(e, ball(rn, FOOT, 0)); while (T.B.some(b => b !== e && b.on && Math.hypot(b.x - e.x, b.y - e.y) < 2 * R)) e.x += R * .5; }
    if (g.phase !== 'over') between();
    if (g.phase === 'over') { T.wait = 3.5; if (g.solo) { const b = bestGet(); T.fin = `All down in ${g.shots} shots${b && b <= g.shots ? `. Your best is ${b}` : ', your best yet'}`; if (!b || g.shots < b) { T.best = g.shots; try { localStorage.setItem(bestKey(), g.shots); } catch (e) { /* a private window */ } } } hud(); if (T.mode !== 'auto') { const w = T.who[g.winner]; say(g.solo ? `${T.fin}.` : !w ? `A tie, ${g.say}.` : g.any ? `${w.you ? 'You win' : w.name + ' wins'}, ${g.say}.` : w.you ? `You win! ${g.say}.` : `${w.name} wins. ${g.say}.`, 3200); setTimeout(() => { if (T.g === g && T.mode !== 'auto') menu('again'); }, 3000); } }
    else { nextUp(); news(was); }
    if (T.net && o.send) o.send({ k: 'state', st: state(), was: was.turn });
  }
  function news(was) { if (T.mode === 'auto') return; const g = T.g, w = T.who[g.turn], p = T.who[was.turn]; const ate = T.log ? T.log.ate.filter(v => v).length : 0; if (g.foul) say(g.solo ? `${g.say}. One shot added.` : `${g.say}. ${w.you ? 'You place' : w.name + ' places'} the white ball.`, 2600); else if (ate) say(ate === 1 ? 'The hole kept one' : `The hole kept ${ate}`, 1500); else if (g.got > 1) say(`${g.got} at once`, 1500); else if (g.claimed) say(`${p.you ? 'You have' : p.name + ' has'} the ${g.say}`, 2200); else if (g.turn !== was.turn) say(w.you ? 'Your turn' : `${w.name}’s turn`, 1200); }
  function load(st, was) {
    if (st.gm && st.gm !== T.run && GAMES.some(m => m[0] === st.gm)) { T.run = st.gm; T.B = rackFor(T.run); T.fx = []; T.burn = []; } X = newX(T.run); if (X && st.x) for (const k of ['x', 'y', 'r', 'K']) if (k in X) X[k] = Math.max(-1, Math.min(1, +st.x[k] || 0));
    st.b.forEach((p, i) => { const b = T.B[i]; if (!b) return; if (p) Object.assign(b, { on: true, sink: 0, eaten: false, r: p[2] ? Math.max(.02, Math.min(BIG, +p[2])) : R, x: p[0], y: p[1], vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 }); else if (b.on) { b.on = false; b.sink = 9; } }); T.g = st.g; if (CH.includes(st.ch)) T.ch = st.ch; rules(); T.roll = false; T.hit = 0; $('.mn').hidden = true;
    if (st.g.phase === 'over') { const w = T.who[st.g.winner]; hud(); say(!w ? 'A tie.' : w.you ? 'You win!' : `${w.name} wins.`, 6000); } else { nextUp(); if (was != null) news({ turn: was }); }
  }
  // ---- choosing a game
  let after = null; const howKey = 'loudbox-how-pool', seenHow = () => { try { return localStorage.getItem(howKey) === '1'; } catch (e) { return true; } };
  function start(mode, who, go) {
    const first = !go && mode !== 'friend' && !seenHow(); snd.wake(); const you = { name: clean(o.you) || 'You', you: true }; T.net = mode === 'friend'; T.guest = false; T.mode = T.net ? 'two' : mode; T.level = mode === 'cpu' ? who || 'normal' : T.level; T.friend = T.net ? who : null;
    T.who = mode === 'cpu' ? [you, { name: 'Computer', cpu: T.level }] : T.net ? [you, { name: clean(who) || 'Friend', far: true }] : mode === 'solo' || mode === 'free' ? [you] : [{ name: 'Player 1' }, { name: 'Player 2' }]; T.run = T.game; T.B = rackFor(T.run); X = newX(T.run); T.g = newGame(0, T.run, mode === 'solo' || mode === 'free'); T.tries = T.downs = 0; T.snap = null; T.fx = []; T.burn = []; T.best = bestGet(); rules(); T.roll = false; T.hit = 0; T.log = null; $('.mn').hidden = true; if (o.onMode) o.onMode(T.mode); nextUp(); if (T.net && o.send) o.send({ k: 'state', st: state() });
    if (WAY[mode] && !go) { T.way = mode; mem('loudbox-pool-way', mode); mem('loudbox-pool-level', T.level || 'normal'); } if (first) keys2();   /* the big button starts it this way the next time; the first game shows its two keys */
  }
  function stop(quiet) {
    if (T.net && o.send && !quiet) o.send({ k: 'end' }); const odd = T.run !== 'eight' || T.g.solo; T.net = T.guest = false; T.mode = 'auto'; T.who = AUTO(); T.run = 'eight'; X = null; T.hold = ''; T.fx = []; T.burn = []; $('.mn').hidden = true; k2.hidden = true; $('.say').classList.remove('on'); T.drag = null;
    if (odd || T.g.phase === 'over' || !T.B.some(b => b.n && b.on)) { T.B = rack(); T.g = newGame(); T.roll = false; T.hit = 0; T.shot = null; } rules(); if (o.onMode) o.onMode('auto'); if (!T.roll && !T.hit) nextUp(); hud();
  }
  /* the menu, as in games/parlor.js: in front of the table the title, one big button and a few quiet words; the rest behind Options, in three parts */
  const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* a private window */ } return null; }, capL = s => s[0].toUpperCase() + s.slice(1), keyCaps = s => s.split(' ').map(w => /^([←→↑↓]|[A-Z0-9]|Space|Shift|Enter)$/.test(w) ? `<kbd>${w}</kbd>` : w).join(' ');
  const WAY = { solo: 'By yourself, clear it in as few shots as you can', free: 'Practice, no limit', cpu: 'Against the computer', two: 'Two players, taking turns here' }; T.way = WAY[mem('loudbox-pool-way')] ? mem('loudbox-pool-way') : 'cpu'; T.level = ['easy', 'normal', 'hard'].includes(mem('loudbox-pool-level')) ? mem('loudbox-pool-level') : T.level || 'normal';
  const k2 = document.createElement('div'); k2.className = 'pmkeys'; k2.hidden = true; root.insertBefore(k2, $('.mn')); let k2T = 0, howFrom = '';
  const keys2 = () => { const l = T.touch ? HOW.touch : HOW.keys; mem(howKey, '1'); k2.innerHTML = l.slice(0, 2).map(([k, t]) => `<span><b>${keyCaps(k)}</b> ${t}</span>`).join('') + `<i>${T.touch ? 'More behind ?' : 'More: <kbd>?</kbd>'}</i>`; k2.classList.remove('by'); k2.hidden = false; clearTimeout(k2T); k2T = setTimeout(() => { k2.classList.add('by'); k2T = setTimeout(() => { k2.hidden = true; }, 600); }, 8000); };
  const wayText = () => { const m = GAMES.find(m => m[0] === T.game); return [m && m !== GAMES[0] && m[1], WAY[T.way].split(',')[0], T.way === 'cpu' && capL(T.level)].filter(Boolean).join(' · '); }, go = w => w === 'cpu' ? start('cpu', T.level) : start(w);
  const wayShow = () => { const d = $('.mn>div'), x = d.querySelector('.pmopt ' + (T.way === 'cpu' ? `[data-cpu=${T.level}]` : `[data-do=${T.way}]`)); d.querySelectorAll('.pmopt [data-do=solo],.pmopt [data-do=two],.pmopt [data-do=free],.pmopt [data-cpu]').forEach(e => e.classList.toggle('on', e === x)); d.querySelectorAll('[data-do=go] small').forEach(e => { e.textContent = wayText(); }); };
  const face = opts => { const mn = $('.mn'), d = $('.mn>div'); d.classList.toggle('pmo', opts); d.classList.toggle('pmf', !opts); mn.classList.toggle('s', opts); d.scrollTop = 0; const x = opts ? d.querySelector('.pmtabs .pmcur') : d.querySelector('.pmfb button'); if (x) x.focus({ preventScroll: true }); };
  const tab = k => { const d = $('.mn>div'); T.tab = k; d.querySelectorAll('.pmtabs button').forEach(e => { const c = e.dataset.do === 'tab:' + k; e.classList.toggle('pmcur', c); e.setAttribute('aria-selected', c); }); d.querySelectorAll('.pmpane').forEach(e => e.classList.toggle('pmcur', e.dataset.t === k)); d.querySelector('.pmpanes').scrollTop = 0; };
  const walk = v => { const b = [...$('.mn>div').querySelectorAll('button,input')].filter(e => e.offsetParent && !e.disabled); if (!b.length) return; const now = document.activeElement, i = b.indexOf(now); if (i < 0) return b[0].focus(); const r = now.getBoundingClientRect(), mx = (r.left + r.right) / 2, my = (r.top + r.bottom) / 2; let best = null, bd = 1e9; for (const e of b) { if (e === now) continue; const q = e.getBoundingClientRect(), dx = (q.left + q.right) / 2 - mx, dy = (q.top + q.bottom) / 2 - my, al = dx * v[0] + dy * v[1], off = Math.abs(dx * v[1]) + Math.abs(dy * v[0]); if (al < 6 || v[0] && off > r.height * .7) continue; const s = al + off * (v[0] ? 3 : .35); if (s < bd) { bd = s; best = e; } } if (best) best.focus(); }, ARR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  /** How to play, in place of the menu. then: what Play starts */
  function how(then) {
    after = then || null; try { localStorage.setItem(howKey, '1'); } catch (e) { /* a private window */ } T.hold = ''; howFrom = $('.mn').hidden ? 'game' : $('.mn>div').classList.contains('pg') ? howFrom : 'menu'; k2.hidden = true; $('.mn').classList.add('s'); const caps = s => s.split(' ').map(w => /^([←→↑↓]|[A-Z0-9]|Space|Shift|Enter)$/.test(w) ? `<kbd>${w}</kbd>` : w).join(' '), sec = (t, l) => `<div class="hs"><h3>${t}</h3><div class="hr">${l.map(([k, t, g]) => `<span class="hk">${g ? `<svg viewBox="0 0 48 48" aria-hidden="true">${GEST[g]}</svg>` : ''}<span>${caps(k)}</span></span><span>${t}</span>`).join('')}</div></div>`, on = T.mode !== 'auto' && T.g.phase !== 'over', d = $('.mn>div'), odd = GAMES.find(m => m[0] === (on ? T.run : T.game));
    $('.mn').hidden = false; d.className = 'pg'; d.innerHTML = `<h2>How to play pool</h2><p class="hgl">${HOW.goal}${ANY.includes(odd[0]) || odd[0] === 'dark' ? ` ${odd[1]}: ${odd[2][0].toLowerCase() + odd[2].slice(1)}.` : ''}</p>${T.touch ? sec('Touch', HOW.touch) + sec('Two players', HOW.two.touch) : sec('Keyboard', HOW.keys) + sec('Mouse or trackpad', HOW.mouse) + sec('Two players', HOW.two.keys)}<div class="hs"><h3>Good to know</h3><ul>${HOW.tips.slice(T.touch ? 1 : 0).map(t => `<li>${t}</li>`).join('')}</ul></div><div class="hb2"><button type="button" class="go" data-do="${after ? 'hgo' : on ? 'back' : 'menu'}">${after ? 'Play' : on ? 'Back to the game' : 'Back to the menu'}</button></div>`; d.scrollTop = 0; hud(); d.querySelector('.go').focus({ preventScroll: true });
  }
  function menu(why, pg) {
    T.why = why; T.hold = ''; after = null; const run = T.mode !== 'auto' && why !== 'again', net = why === 'again' && T.net, f = o.friends, mn = $('.mn'), d = $('.mn>div'), b = (k, t, c) => `<button type="button" data-do="${k}"${c ? ` class="${c}"` : ''}>${t}</button>`, big = (k, t, s) => `<button type="button" data-do="${k}" class="go pmbig"><b>${t}</b>${s == null ? '' : `<small>${s}</small>`}</button>`, seg = (k, l, now) => `<div class="lv">${l.map(([v, t]) => `<button type="button" data-do="${k}:${v}"${v === now ? ' class="on"' : ''}>${t}</button>`).join('')}</div>`, pane = (k, t, h) => `<div class="pmpane" data-t="${k}" role="tabpanel" aria-label="${t}">${h}</div>`;
    const opts = pg ? pg === 'opts' : !mn.hidden && d.classList.contains('pmo'); mn.hidden = false; k2.hidden = true;
    d.className = 'm2'; d.innerHTML = `<h2>${why === 'again' ? 'Another one?' : 'Pool'}</h2>${why === 'again' && T.g.solo && T.fin ? `<div class="pmnote"><p>${T.fin}.</p></div>` : ''}<div class="pmfb">${run ? big('back', 'Back to the game') : net ? big('rematch', `Play ${clean(T.friend)} again`) : big('go', why === 'again' ? 'Play again' : 'Play', '')}<div class="pmlinks">${run || net ? b('go', 'New game') : ''}${b('two', 'Two players')}${b('howto', 'How to play')}${b('opts', 'Options')}${o.noStop ? '' : b('stop', 'Back to the music', 'pmout')}</div></div><div class="pmopt"><div class="pmpanes">${pane('game', 'Game', `<div><p>Mode</p><div class="md">${GAMES.map(([k, n, t]) => `<button type="button" data-do="game:${k}"${k === T.game ? ' class="on"' : ''}>${n}<small>${t}</small></button>`).join('')}</div></div><div><p>Challenge, for everyone playing</p><div class="lv ch">${CH.map(k => `<button type="button" data-do="ch:${k}"${k === T.ch ? ' class="on"' : ''}>${capL(k)}</button>`).join('')}</div><p class="sm" style="margin-top:7px">Easy shows where both balls go. Hard shortens the aiming line and hides where the ball will go. Pro leaves only a short cue line, with livelier cushions and the computer at its best.</p></div>`)}${pane('who', 'Players', `${b('solo', WAY.solo)}${b('free', WAY.free)}<div><p>${WAY.cpu}</p><div class="lv">${['easy', 'normal', 'hard'].map(k => `<button type="button" data-cpu="${k}">${capL(k)}</button>`).join('')}</div></div>${b('two', WAY.two)}${f ? b('friend', f.label) : ''}`)}${pane('look', 'Look and sound', `<div class="lk"><p>Cloth</p><div class="lks">${CLOTH.list.map(([n, h]) => `<button type="button" data-do="cloth:${h}"${h === (CLOTH.h || CLOTH.list[0][1]) ? ' class="on"' : ''} style="--a:${h}"><i></i>${n}</button>`).join('')}</div><label>Your own: <input type="color" value="${CLOTH.h || CLOTH.list[0][1]}" aria-label="Cloth color"></label></div><div><p>Ball sounds</p>${seg('snd', [['1', 'On'], ['0', 'Off']], T.sound ? '1' : '0')}</div>${T.touch ? '' : `<div><p>Mouse</p>${seg('ms', [['hold', 'Aim, hold, let go'], ['flick', 'Pull back and let go']], T.hm ? 'hold' : 'flick')}</div>`}`)}</div><div class="pmtabs" role="tablist">${[['game', 'Game'], ['who', 'Players'], ['look', 'Look and sound']].map(([k, t]) => `<button type="button" role="tab" data-do="tab:${k}">${t}</button>`).join('')}</div><div class="pmfoot">${b('front', 'Back')}${run ? b('go', 'New game') + b('back', 'Back to the game', 'go') : '<button type="button" data-do="go" class="go"><b>Play</b><small></small></button>'}</div></div>`;
    tab(T.tab || 'game'); wayShow(); face(opts); hud(); const ci = d.querySelector('.lk input'); if (ci) ci.addEventListener('input', () => { CLOTH.set(ci.value); d.querySelectorAll('.lk .on').forEach(e => e.classList.remove('on')); });
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-do],[data-cpu]'); if (!b) return; e.stopPropagation(); const inOp = !!b.closest('.pmopt'); if (b.dataset.cpu) { if (!inOp) return start('cpu', b.dataset.cpu); T.way = 'cpu'; T.level = b.dataset.cpu; mem('loudbox-pool-way', 'cpu'); mem('loudbox-pool-level', T.level); return wayShow(); } const k = b.dataset.do;
    if (inOp && WAY[k]) { T.way = k; mem('loudbox-pool-way', k); return wayShow(); } if (k === 'go') return go(T.way); if (k === 'opts') return face(true); if (k === 'front') return face(false); if (k.startsWith('tab:')) return tab(k.slice(4)); if (k.startsWith('snd:') || k.startsWith('ms:')) { if (k.startsWith('snd:')) T.sound = k === 'snd:1'; else { T.hm = k === 'ms:hold'; mem('loudbox-mouse', T.hm ? 'hold' : 'flick'); } b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); return; }
    if (k.startsWith('ch:') || k.startsWith('game:')) { const ch = k.startsWith('ch:'); if (ch) T.ch = k.slice(3); else T.game = k.slice(5); try { localStorage.setItem(ch ? 'loudbox-pool-challenge' : 'loudbox-pool-game', ch ? T.ch : T.game); } catch (e) { /* a private window */ } if (ch) { b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); if (T.mode !== 'auto') rules(); hud(); if (T.net && o.send && !T.guest) o.send({ k: 'state', st: state() }); return; } menu(T.why); const x = $(`.mn [data-do="${k}"]`); if (x) x.focus({ preventScroll: true }); return; } if (k.startsWith('cloth:')) { CLOTH.set(k.slice(6)); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); return; } if (k === 'menu') menu(); else if (k === 'stop') stop(); else if (k === 'back') { $('.mn').hidden = true; hud(); } else if (k === 'howto') how(); else if (k === 'hgo') { const g = after; after = null; if (g) g(); } else if (k === 'same') same(); else if (k === 'rerack') rerack(); else if (k === 'friend') o.friends.run(); else if (k === 'rematch') start('friend', T.friend); else start(k);
  });
  // ---- aiming
  let sentAt = 0; const send = () => { const n = performance.now(); if (T.net && o.send && n - sentAt > 120) { sentAt = n; o.send({ k: 'aim', a: +T.aim.toFixed(4), p: +T.pow.toFixed(2), x: +cue().x.toFixed(4), y: +cue().y.toFixed(4) }); } };
  const spot = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, aimAt = (X, Y) => { const [x, y] = toW(X, Y), c = cue(); if (Math.hypot(x - c.x, y - c.y) > R * .8) T.aim = Math.atan2(y - c.y, x - c.x); };
  const near = (X, Y) => { const [x, y] = toW(X, Y); return Math.hypot(x - cue().x, y - cue().y) * T.view.s; };
  cv.addEventListener('pointerdown', e => {
    if (T.mode !== 'auto') snd.wake(); if (!T.view || !mine() || e.button) return; T.touch = e.pointerType !== 'mouse'; hud(); const [X, Y] = spot(e), [x, y] = toW(X, Y), c = cue(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } e.preventDefault(); $('.sp').classList.remove('big');
    if (T.g.hand && near(X, Y) < Math.max(T.touch ? 44 : 22, R * T.view.s * 1.6)) T.drag = { k: 'place', ox: c.x - x, oy: c.y - y }; else if (T.touch) T.drag = { k: 'aim', a: T.aim, f: Math.atan2(y - c.y, x - c.x), X, Y, t: performance.now(), tap: true }; else { aimAt(X, Y); if (T.hm) lift('m'); else T.drag = { k: 'pull', X, Y }; }
  });
  cv.addEventListener('pointermove', e => {
    if (!T.view || T.hold) return; const [X, Y] = spot(e), d = T.drag; if (!d) { if (e.pointerType === 'mouse') { if (mine()) { aimAt(X, Y); cv.style.cursor = T.g.hand && near(X, Y) < 24 ? 'grab' : 'crosshair'; send(); } else cv.style.cursor = ''; } return; } if (!mine()) { T.drag = null; return; }
    const [x, y] = toW(X, Y), c = cue();
    if (d.k === 'place') { const nx = Math.max(-1 + R, Math.min(T.g.phase === 'break' ? HEAD : 1 - R, x + d.ox)), ny = Math.max(-.5 + R, Math.min(.5 - R, y + d.oy)); if (canPlace(T.B, nx, ny)) { c.x = nx; c.y = ny; } }
    else if (d.k === 'aim') { if (Math.hypot(X - d.X, Y - d.Y) > 7) d.tap = false; if (!d.tap) { const q = Math.atan2(y - c.y, x - c.x) - d.f; T.aim = d.a + Math.atan2(Math.sin(q), Math.cos(q)); } }
    else if (d.k === 'pull') { const [sx, sy] = dirS(T.aim); T.pow = Math.max(0, Math.min(1, ((d.X - X) * sx + (d.Y - Y) * sy) / (Math.min(W, H) * .34))); } send();
  });
  const lift = s => { T.hold = s; T.pow = 0; T.dir = 1; T.drag = null; hud(); }, letGo = () => { const p = T.pow; T.hold = ''; if (p < .06 || !mine()) { T.pow = 0; hud(); return; } shoot({ a: T.aim, p, sx: T.sx, sy: T.sy }); };
  /** which strengths put a ball down on this line: the whole table played out ahead for each, a little every picture */
  function* golden() {
    const g = T.g, who = g.turn, N = 42, ok = [], at = i => .08 + .92 * i / (N - 1), a = T.aim, sx = T.sx, sy = T.sy;
    for (let i = 0; i < N; i++) { const C = copy(T.B), log = { first: 0, pots: [], ate: [], rail: false, could: legal(T.B, g, who).map(b => b.n) }, ev = (t, a, v, b) => { if (t === 'hit') { if (!log.first && (!a.n || !b.n)) log.first = a.n || b.n; } else if (t === 'pot') log.pots.push(a.n); else if (t === 'ate') log.ate.push(a.n); else if (log.first) log.rail = true; }; strike(C[0], a, at(i), sx, sy); let n = 0; while (step(C, ev) && ++n < 5400) if (n % 400 === 0) yield; const r = judge(C, g, log); ok.push(!r.foul && log.pots.some(q => log.could.includes(q)) && (r.phase !== 'over' || r.winner === who)); yield; }
    let lo = 0, hi = -1; for (let i = 0; i < N; i++) if (ok[i]) { let j = i; while (ok[j + 1]) j++; if (hi < lo || j - i > hi - lo) { lo = i; hi = j; } i = j; } if (hi <= lo) return null; let z0 = at(lo) - .009, z1 = Math.min(1, at(hi) + .009); const w = { easy: .6, normal: .34, hard: .17, pro: .11 }[T.ch]; if (z1 - z0 > w) { z0 = z0 + (z1 - z0 - w) * .35; z1 = z0 + w; } return [z0, z1];
  }
  const hb = $('.hb'); function holding(dt) {
    const me = mine() && !T.drag; if (T.hold && !me) { T.hold = ''; T.pow = 0; } if (me && T.turn && !T.hold) { T.fast = Math.min(1, T.fast + dt * 1.6); T.aim += T.turn * dt * (.10 + 1.1 * T.fast * T.fast) * (T.slow ? .18 : 1); send(); } else T.fast = 0;
    if (T.hold) { T.pow += dt / 1.45 * T.dir; if (T.pow >= 1) { T.pow = 2 - T.pow; T.dir = -1; } if (T.pow <= 0) { T.pow = -T.pow; T.dir = 1; } send(); }
    const show = me && !T.touch && (T.hm || !!T.hold); if (hb.hidden === show) hb.hidden = !show; if (!show) return; const c = cue();
    if (T.g.phase === 'break') T.gold = [.82, 1]; else { const k = [T.aim.toFixed(4), T.sx.toFixed(2), T.sy.toFixed(2), c.x.toFixed(4), c.y.toFixed(4)].join(); if (k !== T.gk) { T.gk = k; T.gold = T.gg = null; T.gw = .09; } if (T.gw > 0) { T.gw -= dt; if (T.gw <= 0) T.gg = golden(); } if (T.gg) { const t0 = performance.now(); let r; do r = T.gg.next(); while (!r.done && performance.now() - t0 < 6); if (r.done) { T.gg = null; T.gold = r.value; } } }
    const s = hb.style, z = T.gold; s.setProperty('--p', T.pow.toFixed(3)); hb.classList.toggle('on', !!T.hold); hb.children[0].hidden = !z; if (z) { s.setProperty('--z0', z[0].toFixed(3)); s.setProperty('--z1', z[1].toFixed(3)); } const t = T.hold ? z ? 'Let go in the gold' : 'Let go' : 'Hold'; if (hb.lastChild.textContent !== t) hb.lastChild.textContent = t;
  }
  const drop = e => { if (T.hold === 'm') { if (e.type === 'pointerup') letGo(); else { T.hold = ''; T.pow = 0; hud(); } return; } const d = T.drag; if (!d || d.k === 'power') return; T.drag = null; if (!mine()) return; if (d.k === 'aim' && d.tap && performance.now() - d.t < 350) aimAt(...spot(e)); else if (d.k === 'pull') { if (T.pow > .035 && e.type === 'pointerup') shoot({ a: T.aim, p: T.pow, sx: T.sx, sy: T.sy }); else T.pow = 0; } };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  const pw = $('.pw'); pw.addEventListener('pointerdown', e => { if (!mine()) return; snd.wake(); try { pw.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } T.drag = { k: 'power', x: e.clientX, y: e.clientY }; e.preventDefault(); });
  pw.addEventListener('pointermove', e => { if (!T.drag || T.drag.k !== 'power') return; T.pow = Math.max(0, Math.min(1, T.view.up ? (e.clientX - T.drag.x) / (pw.offsetWidth - 62) : (e.clientY - T.drag.y) / (pw.offsetHeight - 60))); pw.style.setProperty('--p', T.pow); pw.setAttribute('aria-valuenow', Math.round(T.pow * 100)); send(); });
  for (const ev of ['pointerup', 'pointercancel']) pw.addEventListener(ev, () => { if (!T.drag || T.drag.k !== 'power') return; T.drag = null; const p = T.pow; pw.style.setProperty('--p', 0); if (p > .035 && ev === 'pointerup' && mine()) { try { if (navigator.vibrate) navigator.vibrate(Math.round(8 + p * 22)); } catch (x) { /* not here */ } shoot({ a: T.aim, p, sx: T.sx, sy: T.sy }); } else T.pow = 0; });
  const sp = $('.sp'); let spd = false; function spinShow() { $('.sp').style.setProperty('--x', T.sx); $('.sp').style.setProperty('--y', T.sy); }
  const spin = e => { const r = sp.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width - .5) / .36, y = -((e.clientY - r.top) / r.height - .5) / .36; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0; T.sx = x; T.sy = y; spinShow(); };
  sp.addEventListener('pointerdown', e => { if (!sp.classList.contains('big')) { sp.classList.add('big'); return; } spd = true; try { sp.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } spin(e); }); sp.addEventListener('pointermove', e => { if (spd) spin(e); }); for (const ev of ['pointerup', 'pointercancel']) sp.addEventListener(ev, () => { if (spd) { spd = false; setTimeout(() => sp.classList.remove('big'), 260); } });
  let tabbed = false; const offTab = () => { tabbed = false; }; addEventListener('pointerdown', offTab, true);
  const onKey = e => {
    if (T.mode === 'auto' && $('.mn').hidden || document.querySelector('dialog[open]')) return; if (e.key === 'Tab') { tabbed = true; return; } if (e.ctrlKey || e.altKey || e.metaKey || /^F\d+$/.test(e.key)) return;
    const tg = e.target.closest ? e.target : document.body, btn = tg.closest('button,input,select,a'); if (tg.closest('textarea,select,input:not([type=range]):not([type=checkbox]):not([type=color])')) return; e.stopImmediatePropagation();   /* while a game is up the keyboard is the game's, not the player's */
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); const d = $('.mn>div'), op = !$('.mn').hidden; if (op && d.classList.contains('pmo')) face(false); else if (op && d.classList.contains('pg') && howFrom === 'menu') menu(T.why); else if (!$('.mn').hidden && T.g.phase !== 'over' && T.mode !== 'auto') { $('.mn').hidden = true; hud(); } else if (!o.noStop) stop(); return; }
    if (!$('.mn').hidden) { if (e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); return; } if (ARR[e.key]) { e.preventDefault(); walk(ARR[e.key]); } else if (e.key === ' ' && !(btn && root.contains(btn))) e.preventDefault(); return; } if (btn && tabbed) return; if (btn) btn.blur(); if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); const k = e.key.toLowerCase(); if (k === '?' || k === 'h') { how(); return; } if (T.mode === 'free' && !T.hold && (k === 'z' || k === 'r')) { if (k === 'z') same(); else if (!T.roll) rerack(); return; } if (!mine()) return; const c = cue();
    if (k === 'arrowleft' || k === 'arrowright') { T.turn = k === 'arrowleft' ? 1 : -1; T.slow = e.shiftKey; } else if (k === ' ' || k === 'enter') { if (!e.repeat && !T.hold) { snd.wake(); T.touch = false; lift(e.key); } }
    else if ('wasd'.includes(k) && k.length === 1 && !T.hold) { let dx = { a: -1, d: 1 }[k] || 0, dy = { w: 1, s: -1 }[k] || 0; if (T.g.hand && T.mode !== 'free') { if (T.view.up) [dx, dy] = [dy, -dx]; const st = e.shiftKey ? .004 : .018, x = Math.max(-1 + R, Math.min(T.g.phase === 'break' ? HEAD : 1 - R, c.x + dx * st)), y = Math.max(-.5 + R, Math.min(.5 - R, c.y + dy * st)); if (canPlace(T.B, x, y)) { c.x = x; c.y = y; } } else { let x = T.sx + dx * .25, y = T.sy + dy * .25; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } T.sx = x; T.sy = y; spinShow(); } } else if (k === 'q') { T.sx = T.sy = 0; spinShow(); } else return; e.preventDefault(); send();
  }, onUp = e => { if (e.key.startsWith('Arrow')) T.turn = 0; if (T.hold === e.key) letGo(); }, onBlur = () => { T.turn = 0; if (T.hold) { T.hold = ''; T.pow = 0; hud(); } }; addEventListener('keyup', onUp, true); addEventListener('blur', onBlur);
  addEventListener('keydown', onKey, true);
  // ---- time goes by
  function tick(dt, m) {   // m: the music: { kick, onKick, bass, level }
    T.time += dt; holding(dt); const g = T.g; T.shake = Math.max(0, T.shake - dt * 2.4); for (const e of T.fx) e.t += dt / 1.25; if (T.fx.length && T.fx[0].t >= 1) T.fx.shift();
    if (T.hit) {
      T.hit += dt; if (T.hit > .085 && T.shot) { const s = T.shot; T.shot = null; T.roll = true; T.acc = 0; T.log = { first: 0, pots: [], ate: [], rail: false, could: legal(T.B, g, g.turn).map(b => b.n) }; strike(cue(), s.a, s.p, s.sx || 0, s.sy || 0); if (T.mode !== 'auto' && T.sound) snd.cue(s.p); hud(); }
      if (T.hit > .42) T.hit = 0;
    }
    if (T.roll) { T.acc += dt; let n = 0, live = true; while (T.acc > DT && live && n++ < 60) { live = step(T.B, event); T.acc -= DT; } if (n > 59) T.acc = 0; if (!live && !T.hit) settled(); }
    else if (T.hit) { /* the cue is on its way */ }
    else if (g.phase === 'over') { if (T.mode === 'auto' && (T.wait -= dt) < 0) { T.B = rackFor(T.run); T.g = newGame(1 - g.turn); nextUp(); } }
    else if (T.brain && $('.mn').hidden) {
      const t0 = performance.now(); let r; if (!T.plan) { do r = T.brain.next(); while (!r.done && performance.now() - t0 < (T.mode === 'auto' ? 1.5 : 5)); if (r.done) { T.plan = r.value; T.plan.t = -T.wait; T.from = T.aim; if (T.plan.place) { cue().x = T.plan.place.x; cue().y = T.plan.place.y; T.plan.place = null; } T.brain = null; } } T.wait = Math.max(0, T.wait - dt);
    } else if (T.plan && $('.mn').hidden) {
      const p = T.plan; p.t += dt; const u = Math.max(0, Math.min(1, p.t / .9)), e = u * u * (3 - 2 * u); let d = p.a - T.from; d = Math.atan2(Math.sin(d), Math.cos(d)); T.aim = T.from + d * e; T.pow = p.p * Math.max(0, Math.min(1, (p.t - .8) / .5));
      if (p.t > 1.4 && (T.mode !== 'auto' || !m || !m.level || m.onKick || p.t > 3.2)) shoot(p);   // by itself it strikes on the beat
    }
    for (const b of T.B) { if (b.on) turn(b.m, b.wx, b.wy, b.wz, dt); else if (b.sink && b.sink < 1) { const k = Math.min(1, dt * 16); b.sink += dt * 4.2; b.x += (b.px - b.x) * k; b.y += (b.py - b.y) * k; turn(b.m, b.wx, b.wy, 0, dt); if (b.sink >= 1) b.sink = 9; } }
  }
  function look(a) {   // from the white ball: the first thing it meets
    const c = cue(), dx = Math.cos(a), dy = Math.sin(a); let best = { t: 9 };
    for (const b of T.B) { if (!b.on || !b.n) continue; const ex = b.x - c.x, ey = b.y - c.y, p = ex * dx + ey * dy; if (p <= 0) continue; const h = ex * ex + ey * ey - p * p, D = R + b.r; if (h >= D * D) continue; const t = p - Math.sqrt(D * D - h); if (t < best.t) best = { t, b }; }
    const tx = dx > 0 ? (1 - R - c.x) / dx : dx < 0 ? (-1 + R - c.x) / dx : 9, ty = dy > 0 ? (.5 - R - c.y) / dy : dy < 0 ? (-.5 + R - c.y) / dy : 9, t = Math.min(tx, ty); if (t < best.t) best = { t, nx: tx < ty, ny: ty <= tx }; return { ...best, x: c.x + dx * best.t, y: c.y + dy * best.t };
  }
  /** near the black hole nothing goes straight: the white ball's way, worked out at this strength, up to the first thing it meets */
  function bent(cap) {
    const c = { ...cue() }, P2 = [[c.x, c.y]]; let d = 0, hit = null; strike(c, T.aim, T.hold || T.drag ? Math.max(.06, T.pow) : T.gold ? (T.gold[0] + T.gold[1]) / 2 : .42, T.sx, T.sy); const C = [c];
    for (let i = 1; i < 1500; i++) { const x = c.x, y = c.y; if (!step(C) || !c.on) break; d += Math.hypot(c.x - x, c.y - y); hit = T.B.find(b => b.n && b.on && Math.hypot(b.x - c.x, b.y - c.y) < R + b.r); const end = hit || Math.abs(c.x) > 1 - R - .001 || Math.abs(c.y) > .5 - R - .001 || d > cap; if (end || i % 12 === 0) P2.push([c.x, c.y]); if (end) break; }
    return { P: P2, hit, x: c.x, y: c.y, vx: c.vx, vy: c.vy, in: !c.on };
  }
  function draw(dt, m, tint) {
    const want = layout(); if (!want) return; if (!T.view || T.view.up !== want.up) T.view = { ...want }; const v = T.view, k = 1 - Math.exp(-dt * 7); v.s += (want.s - v.s) * k; v.cx += (want.cx - v.cx) * k; v.cy += (want.cy - v.cy) * k; m = m || {}; tint = tint || [1, .35, .18];
    const { gl, u, quad } = P, f = (n, x) => gl.uniform1f(u[n], x), col = c => gl.uniform3fv(u.tint, c); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u.S, cv.width, cv.height); const jx = T.shake * T.shake * 7 * Math.sin(T.time * 71), jy = T.shake * T.shake * 7 * Math.sin(T.time * 83), hole = X && X.k === 'hole' && T.mode !== 'auto' ? X : null; gl.uniform4f(u.V, (v.cx + jx) * dpr, (v.cy + jy) * dpr, v.s * dpr, 0); f('br', R); f('tm', T.time); if (X && X.k === 'dark' && T.mode !== 'auto') { const k = m.kick || 0; gl.uniform4f(u.lit, .74 * Math.sin(T.time * .62), .24 * Math.sin(T.time * .97 + 1), .66 + .2 * k, .085 + .6 * k * k); } else gl.uniform4f(u.lit, 0, 0, 9, 1); f('rot', v.up ? 1 : 0); f('lamp', (m.kick || 0) * .55 + (m.drop || 0) * .6); f('ck', CLOTH.c ? 1 : 0); if (CLOTH.c) gl.uniform3fv(u.cloth, CLOTH.c); f('neon', .22 + .75 * (m.bass || 0) + (m.drop || 0) * .7); tint = tint.map(c => Math.pow(c, 2.1)); col(tint); f('al', 1); f('dark', 0); quad(0, 0, 0, 2.4, 1.5); for (const b of T.burn) { f('al', 1); f('dark', b.s); quad(8, b.x, b.y, .17, .17); }
    if (hole) { const k = 1 - Math.exp(-dt * 3.5); hole.sx += (hole.x - hole.sx) * k; hole.sy += (hole.y - hole.sy) * k; f('num', hole.r * (1 + .03 * Math.sin(T.time * 2.3) + .08 * (m.kick || 0))); gl.uniform2f(u.at, hole.sx, hole.sy); quad(9, hole.sx, hole.sy, .36, .36); } f('al', 1); f('dark', 0);
    const up = T.B.filter(b => b.on || (b.sink > 0 && b.sink < 1)), c = cue(), white = [1, .97, .88], lw = Math.max(.0016, .9 / v.s), line = (x0, y0, x1, y1, al, fade) => { const l = Math.hypot(x1 - x0, y1 - y0); if (l < .002) return; col(white); f('al', al); f('dark', fade ? 1 : 0); quad(5, (x0 + x1) / 2, (y0 + y1) / 2, l / 2, lw, Math.atan2(y1 - y0, x1 - x0)); }, ring = (x, y, r, al, wd) => { col(white); f('al', al); f('num', wd); quad(6, x, y, r / .9, r / .9); };
    const still = !T.roll && T.g.phase !== 'over' && c.on, me = mine(), ca = Math.cos(T.aim), sa = Math.sin(T.aim);
    if (still && me && hole) {
      const ch = T.ch, h = bent(ch === 'pro' ? .22 : ch === 'hard' ? .5 : 3); for (let i = 1; i < h.P.length; i++) line(...h.P[i - 1], ...h.P[i], .62 * (h.in ? 1 - .7 * i / h.P.length : 1)); if (h.hit || !h.in) ring(h.x, h.y, R, .75, Math.min(.07, lw / R * .8));
      if (h.hit && ch !== 'hard' && ch !== 'pro') { const ex = h.hit.x - h.x, ey = h.hit.y - h.y, l = Math.hypot(ex, ey) || 1, q = ch === 'easy' ? .5 : .22; line(h.hit.x + ex / l * R, h.hit.y + ey / l * R, h.hit.x + ex / l * q, h.hit.y + ey / l * q, .85, true); } if (T.g.hand) ring(c.x, c.y, R * (1.5 + .12 * Math.sin(T.time * 5)), .55, .05);
    } else if (still && me) {
      const h = look(T.aim), ch = T.ch, easy = ch === 'easy', far = Math.hypot(h.x - c.x, h.y - c.y), cap = ch === 'pro' ? .2 : ch === 'hard' ? .45 : 9;
      if (ch === 'pro' || far > cap) line(c.x + ca * R, c.y + sa * R, c.x + ca * Math.min(far, cap), c.y + sa * Math.min(far, cap), .62, true);   /* Hard and Pro: a shorter line */
      else { line(c.x + ca * R, c.y + sa * R, h.x, h.y, .62); ring(h.x, h.y, R, .75, Math.min(.07, lw / R * .8)); }
      if (ch !== 'hard' && ch !== 'pro')
      if (h.b) { const Rb = h.b.r, ex = h.b.x - h.x, ey = h.b.y - h.y, l = Math.hypot(ex, ey), nx = ex / l, ny = ey / l, cut = ca * nx + sa * ny, edge = Math.min(nx ? ((nx > 0 ? 1 : -1) - h.b.x) / nx : 9, ny ? ((ny > 0 ? .5 : -.5) - h.b.y) / ny : 9), q0 = easy ? Math.max(Rb, edge) : Math.max(Rb, Math.min(edge, Rb + .06 + .26 * cut)), qx = ca - nx * cut, qy = sa - ny * cut, q = Math.hypot(qx, qy), ql = easy ? .34 : .16; line(h.b.x + nx * Rb, h.b.y + ny * Rb, h.b.x + nx * q0, h.b.y + ny * q0, .85, !easy); if (q > .05) line(h.x + qx / q * R, h.y + qy / q * R, h.x + qx / q * (R + ql * q), h.y + qy / q * (R + ql * q), .4, true); }   /* Easy: the object ball's whole path to the cushion, and more of the white's */
      else line(h.x, h.y, h.x + ca * (h.nx ? -1 : 1) * (easy ? .4 : .16), h.y + sa * (h.ny ? -1 : 1) * (easy ? .4 : .16), .35, true);
      if (T.g.hand) ring(c.x, c.y, R * (1.5 + .12 * Math.sin(T.time * 5)), .55, .05);
    }
    f('dark', 0); for (const b of up) { f('al', b.on ? 1 : Math.max(0, 1 - b.sink * 3)); f('br', b.r); gl.uniform2f(u.at, b.x, b.y); quad(1, b.x, b.y, b.r * 3.2, b.r * 3.2); }
    col(tint); f('al', 1); for (const b of up) { const s = b.on ? 0 : b.sink, up2 = b.born ? Math.min(1, (T.time - b.born) * 3.2) : 1, r = b.r * (b.eaten ? 1 - s : 1 - .22 * s) * 1.03 * (up2 < 1 ? up2 * (1 + .5 * Math.sin(up2 * Math.PI)) : 1); f('br', b.r); f('dark', b.eaten ? s * .6 : Math.min(1, s * 1.15)); f('num', b.bomb ? -1 : b.n); gl.uniform3fv(u.base, COLORS[b.bomb ? 8 : b.n > 8 ? b.n - 8 : b.n]); gl.uniformMatrix3fv(u.M, true, b.m); gl.uniform2f(u.at, b.x, b.y); quad(2, b.x, b.y, r, r); }
    f('br', R); for (const e of T.fx) { f('num', Math.min(1, e.t)); f('dark', e.s); f('al', 1); const z = .26 + .10 * e.t; quad(7, e.x, e.y, z, z); } f('dark', 0);
    T.cue += ((T.hit || still ? 1 : 0) - T.cue) * Math.min(1, dt * 9);
    if (T.cue > .02) { const p = T.hit ? (T.hit < .085 ? T.pow * (1 - Math.pow(T.hit / .085, 2)) : -.06) : T.pow, at = T.hit || !still ? T.at0 || [c.x, c.y] : [c.x, c.y], gap = R + .008 + p * .24, len = .74, mx = at[0] - ca * (gap + len) + sa * T.sx * R * .6, my = at[1] - sa * (gap + len) - ca * T.sx * R * .6; f('al', T.cue); f('dark', 0); quad(4, mx + .012, my - .016, len, .019, T.aim + Math.PI); quad(3, mx, my, len, .0145, T.aim + Math.PI); }
  }
  layout(); nextUp();
  return {
    el: root, T, start, stop, menu, tick, draw, state, frame(dt, m, tint) { if (!P.warm()) return; dt = Math.min(.05, Math.max(0, dt)); tick(dt, m); draw(dt, m, tint); }, insets(x) { Object.assign(ins, x); for (const k of 'trbl') root.style.setProperty('--i' + k, ins[k] + 'px'); }, get mode() { return T.mode; }, get open() { return !$('.mn').hidden; }, ready: () => P.ready && P.on,
    // the friend's side of a game: their phone is told everything and only sends its shots
    join(st, me) { T.guest = T.net = true; T.mode = 'two'; T.who = st.who.map((n, i) => ({ name: i === me ? 'You' : n === 'You' ? 'The PC' : clean(n), you: i === me, far: i !== me })); load(st); if (o.onMode) o.onMode('two'); },
    hear(m) {
      if (m.k === 'shot') { if (!T.guest && !T.who[T.g.turn].far) return; if (m.st) m.st.b.forEach((p, i) => { const b = T.B[i]; if (p && b && b.on && (T.guest || !i)) { b.x = p[0]; b.y = p[1]; if (p[2]) b.r = Math.max(.02, Math.min(BIG, +p[2])); } }); T.roll = false; shoot(m.s, true); }
      else if (m.k === 'state') { if (T.roll || T.hit) T.pend = m.st; else load(m.st, m.was); } else if (m.k === 'aim') { if (T.who[T.g.turn].far && !T.roll && !T.hit) { T.aim = m.a; T.pow = m.p; if (T.g.hand && canPlace(T.B, m.x, m.y, T.g.phase === 'break')) { cue().x = m.x; cue().y = m.y; } } } else if (m.k === 'end') stop(true);
    },
    hush(t) { $('.mn').hidden = false; $('.mn').classList.add('s'); $('.mn>div').className = 'pg'; $('.mn>div').innerHTML = `<h2>Pool</h2><p>${clean2(t)}</p><button type="button" data-do="menu">Play something else</button>${o.noStop ? '' : '<button type="button" data-do="stop">Back to the music</button>'}`; },
    destroy() { clearTimeout(k2T); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onUp, true); removeEventListener('blur', onBlur); removeEventListener('pointerdown', offTab, true); root.remove(); },
  };
}
return { create, _: { rack, rack9, step, strike, judge, newGame, think, legal, shots, R, left, rail: v => { if (v != null) E_RAIL = v; return E_RAIL; } } };
})();
if (typeof module !== 'undefined') module.exports = Pool;
