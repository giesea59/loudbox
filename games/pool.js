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
const kind = n => n === 8 ? 'eight' : n < 8 ? 'solid' : 'stripe';

/* ---------- the physics: sliding, rolling, spin, cushions ---------- */
const ball = (n, x, y) => ({ n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], sink: 0, px: 0, py: 0 });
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
function strike(b, a, p, sx = 0, sy = 0) { const v = .12 + 7.4 * Math.pow(p, 1.55), c = Math.cos(a), s = Math.sin(a); b.vx = v * c; b.vy = v * s; b.wx = -b.vy / R * sy; b.wy = b.vx / R * sy; b.wz = -sx * v / R * .9; }
function bounce(b, nx, ny, ev) {   // off something fixed, n pointing at the ball; side spin grips the cushion
  const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return;
  const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, jn = -(1 + E_RAIL) * vn, slip = vt - R * b.wz, j = Math.max(-.16 * jn, Math.min(.16 * jn, -slip * 2 / 7));
  b.vx += jn * nx + j * tx; b.vy += jn * ny + j * ty; b.wz -= 2.5 / R * j; b.wx *= .7; b.wy *= .7; if (ev) ev('rail', b, -vn);
}
function step(B, ev) {
  let live = false;
  for (const b of B) {
    if (!b.on) continue; const v2 = b.vx * b.vx + b.vy * b.vy; if (!v2 && !b.wx && !b.wy && !b.wz) continue; live = true;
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
  const n = B.length;
  for (let i = 0; i < n; i++) {
    const a = B[i]; if (!a.on) continue;
    for (let j = i + 1; j < n; j++) {
      const b = B[j]; if (!b.on) continue; const dx = b.x - a.x; if (dx > 2 * R || dx < -2 * R) continue; const dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R || !d2) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (2 * R - d) / 2, vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (vn <= 0) continue;
      const q = vn * (1 + E_BALL) / 2; a.vx -= q * nx; a.vy -= q * ny; b.vx += q * nx; b.vy += q * ny; if (ev) ev('hit', a, vn, b);
    }
  }
  for (const b of B) {
    if (!b.on || (Math.abs(b.x) < 1 - R && Math.abs(b.y) < .5 - R)) continue;
    for (const p of POCKETS) if (Math.hypot(b.x - p[0], b.y - p[1]) < p[2] || Math.abs(b.x) > 1.08 || Math.abs(b.y) > .6) {
      const q = POCKETS.reduce((m, c) => Math.hypot(b.x - c[0], b.y - c[1]) < Math.hypot(b.x - m[0], b.y - m[1]) ? c : m), v = Math.hypot(b.vx, b.vy); b.on = false; b.sink = .001; b.px = q[0]; b.py = q[1]; if (ev) ev('pot', b, v); break;
    }
    if (b.on) for (const [x0, y0, x1, y1] of RAILS) {
      const ex = x1 - x0, ey = y1 - y0, t = Math.max(0, Math.min(1, ((b.x - x0) * ex + (b.y - y0) * ey) / (ex * ex + ey * ey))), dx = b.x - x0 - ex * t, dy = b.y - y0 - ey * t, d = Math.hypot(dx, dy);
      if (d < R && d > 1e-6) { const nx = dx / d, ny = dy / d; b.x += nx * (R - d); b.y += ny * (R - d); bounce(b, nx, ny, ev); }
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
const newGame = (first, nine) => ({ turn: first || 0, groups: [null, null], phase: 'break', hand: true, winner: -1, say: '', nine: !!nine });
const left = (B, g) => B.filter(b => b.on && b.n && kind(b.n) === g).length;
const lowest = B => { let lo = null; for (const b of B) if (b.on && b.n && (!lo || b.n < lo.n)) lo = b; return lo; };
const legal = (B, g, who) => { if (g.nine) { const lo = lowest(B); return lo ? [lo] : []; } const k = g.groups[who]; return B.filter(b => b.on && b.n && (k ? (left(B, k) ? kind(b.n) === k : b.n === 8) : b.n !== 8)); };
const other = k => k === 'solid' ? 'stripe' : 'solid';
function judge(B, g, log) {   // after the balls have come to rest: what the shot meant. log: { first, pots, rail, could }
  if (g.nine) return judge9(B, g, log);
  const me = g.turn, o = { ...g, groups: g.groups.slice(), say: '', hand: false, phase: 'aim', foul: false, claimed: false, respot: false }, pots = log.pots.filter(n => n), scratch = log.pots.includes(0); let foul = '';
  if (scratch) foul = 'The white ball went in'; else if (!log.first) foul = 'No ball was hit'; else if (g.phase !== 'break' && !log.could.includes(log.first)) foul = 'Wrong ball first'; else if (!pots.length && !log.rail && g.phase !== 'break') foul = 'Nothing reached a cushion';
  if (pots.includes(8) && g.phase === 'break') { o.respot = true; pots.splice(pots.indexOf(8), 1); }
  else if (pots.includes(8)) { o.phase = 'over'; o.winner = !foul && log.could.length === 1 && log.could[0] === 8 ? me : 1 - me; o.say = o.winner === me ? 'The eight is down' : foul ? `${foul} with the eight` : 'The eight went in too early'; return o; }
  if (!g.groups[me] && pots.length && !foul && g.phase !== 'break') { const k = kind(pots[0]); o.groups[me] = k; o.groups[1 - me] = other(k); o.say = k === 'solid' ? 'solids' : 'stripes'; o.claimed = true; }
  const mine = pots.some(n => !o.groups[me] || kind(n) === o.groups[me]);
  if (foul) { o.turn = 1 - me; o.hand = true; o.say = foul; o.foul = true; } else if (!mine) o.turn = 1 - me;
  return o;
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
const free = (B, x0, y0, x1, y1, skip) => { const ex = x1 - x0, ey = y1 - y0, l2 = ex * ex + ey * ey || 1e-9; for (const b of B) { if (!b.on || skip.includes(b)) continue; const t = Math.max(0, Math.min(1, ((b.x - x0) * ex + (b.y - y0) * ey) / l2)); if (Math.hypot(b.x - x0 - ex * t, b.y - y0 - ey * t) < 2 * R * .985) return false; } return true; };
function shots(B, g, who, cx, cy) {   // every ball it may play, with every pocket it could go in, best first
  const cue = B[0], out = [];
  for (const b of legal(B, g, who)) MOUTH.forEach(([px, py], k) => {
    const dx = px - b.x, dy = py - b.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d; if (k % 3 === 1 && Math.abs(uy) < .5) return;
    const gx = b.x - ux * 2 * R, gy = b.y - uy * 2 * R, ax = gx - cx, ay = gy - cy, l = Math.hypot(ax, ay) || 1e-6, cut = (ax * ux + ay * uy) / l; if (cut < .24 || Math.abs(gx) > 1 - R || Math.abs(gy) > .5 - R) return;
    if (!free(B, cx, cy, gx, gy, [cue, b]) || !free(B, b.x, b.y, px, py, [cue, b])) return;
    out.push({ b, k, a: Math.atan2(ay, ax), l, d, cut, q: cut * cut / (1 + l * .45 + d * .75) * (k % 3 === 1 ? .85 * Math.abs(uy) : 1) });
  });
  return out.sort((a, b) => b.q - a.q);
}
const copy = B => B.map(b => ({ ...b }));
function tryShot(B, g, who, s) {
  const C = copy(B), log = { first: 0, pots: [], rail: false, could: legal(B, g, who).map(b => b.n) }; strike(C[0], s.a, s.p, s.sx, s.sy); let n = 0;
  const ev = (t, a, v, b) => { if (t === 'hit') { if (!log.first && (!a.n || !b.n)) log.first = a.n || b.n; } else if (t === 'pot') log.pots.push(a.n); else if (log.first) log.rail = true; };
  while (step(C, ev) && ++n < 7200);
  const r = judge(C, g, log); if (r.phase === 'over') return r.winner === who ? 1e4 : -1e4; if (r.foul) return -400;
  const then = (shots(C, r, r.turn, C[0].x, C[0].y)[0] || { q: 0 }).q; return r.turn !== who ? -60 - then * 60 : 200 + then * 140 + log.pots.length * 4;
}
const LEVELS = { easy: { wobble: .036, look: 2 }, normal: { wobble: .0105, look: 4 }, hard: { wobble: .0012, look: 7 } }, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
function* think(B, g, who, level, ch) {   // yields between tries, so the picture never stops for it; on the Pro challenge it plays its best
  const L0 = LEVELS[level] || LEVELS.normal, L = ch === 'pro' ? { wobble: L0.wobble * .55, look: L0.look + 2 } : L0; let place = null, best = null;
  if (g.phase === 'break') return { a: Math.atan2(-B[0].y, FOOT - B[0].x) + gauss() * .004, p: .93 + Math.random() * .07, sx: 0, sy: .1, place };
  if (g.hand) {
    for (const b of legal(B, g, who)) { for (const [px, py] of MOUTH) { const to = Math.atan2(py - b.y, px - b.x); for (const back of [.22, .4]) for (const off of [0, .25, -.25]) { const x = b.x - Math.cos(to + off) * (back + 2 * R), y = b.y - Math.sin(to + off) * (back + 2 * R); if (!canPlace(B, x, y)) continue; const s = shots(B, g, who, x, y)[0]; if (s && (!best || s.q > best.q)) best = { q: s.q, x, y }; } } yield; }
    if (best) { place = { x: best.x, y: best.y }; B = copy(B); B[0].x = best.x; B[0].y = best.y; best = null; }
  }
  for (const s of shots(B, g, who, B[0].x, B[0].y).slice(0, L.look)) { const need = Math.min(.8, .16 + .17 * s.l + .23 * s.d / Math.max(.35, s.cut)); for (const k of [1, 1.45]) for (const sy of level === 'easy' ? [0] : [0, .7, -.7]) { const t = { a: s.a, p: Math.min(.95, need * k), sx: 0, sy }, v = tryShot(B, g, who, t) + s.q * 30; if (!best || v > best.v) best = { ...t, v }; yield; } }
  if (!best || best.v < 0) for (const b of legal(B, g, who)) { const a = Math.atan2(b.y - B[0].y, b.x - B[0].x), d = Math.hypot(b.y - B[0].y, b.x - B[0].x); for (let i = 0; i < 5; i++) { const t = { a: a + (Math.random() - .5) * 3 * R / d, p: .22 + Math.random() * .4, sx: 0, sy: 0 }, v = tryShot(B, g, who, t); if (!best || v > best.v) best = { ...t, v }; yield; } }
  if (!best || best.v < -300) for (let i = 0; i < 40; i++) { const t = { a: Math.random() * 6.283, p: .35 + Math.random() * .4, sx: 0, sy: 0 }, v = tryShot(B, g, who, t); if (!best || v > best.v) best = { ...t, v }; if (best.v > -300) break; yield; }
  return { a: best.a + gauss() * L.wobble, p: Math.max(.08, Math.min(1, best.p * (1 + gauss() * L.wobble * 4))), sx: 0, sy: best.sy, place };
}
function canPlace(B, x, y, kitchen) { return Math.abs(x) <= 1 - R && Math.abs(y) <= .5 - R && (!kitchen || x <= HEAD + .001) && B.every(b => !b.n || !b.on || Math.hypot(b.x - x, b.y - y) > 2 * R + .001); }

/* ---------- the picture ---------- */
const VS = `#version 300 es
in vec2 a; uniform vec4 Q; uniform vec4 V; uniform vec2 S; uniform float rot; uniform vec2 dir; out vec2 p; out vec2 w;
void main(){ p = a; vec2 q = a*Q.zw; w = Q.xy + vec2(q.x*dir.x - q.y*dir.y, q.x*dir.y + q.y*dir.x); vec2 s = rot > .5 ? vec2(-w.y, -w.x) : vec2(w.x, -w.y); vec2 x = V.xy + s*V.z; gl_Position = vec4(x.x/S.x*2. - 1., 1. - x.y/S.y*2., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 p; in vec2 w; out vec4 O; uniform int mode; uniform sampler2D tab, glow, nums; uniform vec3 tint, base, cloth; uniform float lamp, neon, num, dark, al, ck; uniform mat3 M; uniform vec2 at;
const float R = .03, H = .92;
float ss(float a, float b, float x){ return a < b ? smoothstep(a, b, x) : 1. - smoothstep(b, a, x); }
void main(){
  if (mode == 0){ vec2 u = vec2(w.x/4.8 + .5, .5 - w.y/3.); vec3 c = texture(tab, u).rgb, g = texture(glow, u).rgb; if (ck > 0.){ vec3 l = pow(c, vec3(2.2)); float k = smoothstep(.42, .55, l.g/(l.r + l.g + l.b + 1e-4))*smoothstep(.001, .006, l.g), y = dot(l, vec3(.2126, .7152, .0722)); l = mix(l, cloth*y/.20, k); c = pow(max(l, 0.), vec3(1./2.2)); } float on = ss(1.3, .2, length(w*vec2(.75, 1.3))); c *= 1. + lamp*(.10 + .22*on); c += g*tint*neon; O = vec4(c, 1.); return; }
  if (mode == 1){ float s = 0.; vec2 q = p*R*3.2; for (int i = -1; i < 2; i++){ vec2 o = (at - vec2(float(i)*.64, 0.))*(R/(H - R))*.85; s += .20*ss(R*1.35, R*.35, length(q - o)); } s += .62*ss(R*1.12, R*.25, length(q)); O = vec4(0., .012, .006, min(s, .86)*al); return; }
  if (mode == 2){
    vec2 pp = p*1.03; float r = length(pp), aa = fwidth(r)*1.2; if (r > 1. + aa) discard; float z = sqrt(max(0., 1. - min(r*r, 1.))); vec3 n = vec3(pp, z), l = transpose(M)*n, c = base; vec3 ivory = vec3(.93, .89, .79);
    float e = fwidth(l.z)*1.2 + .004; if (num > 8.5) c = mix(c, ivory, ss(.54 - e, .54 + e, abs(l.z)));
    if (num > .5){ float d = length(l.yz), f = fwidth(d) + .004; if (d < .5){ c = mix(ivory, c, ss(.43 - f, .43 + f, d)); vec2 q = vec2(l.x > 0. ? l.y : -l.y, l.z)/.43; vec2 cell = vec2(mod(num, 4.), floor(num/4.)); float g = abs(q.x) < .98 && abs(q.y) < .98 ? texture(nums, (cell + vec2(q.x, -q.y)*.5 + .5)/4.).r : 0.; c = mix(c, vec3(.02), g*step(d, .42)); } }
    else { float d = min(min(length(l.xy), length(l.yz)), length(l.xz)), f = fwidth(d) + .004; c = mix(vec3(.62, .03, .03), c, ss(.10 - f, .10 + f, d)); }
    vec3 P = vec3(at + pp*R, R + z*R); float di = 0.; vec3 rf = 2.*n.z*n - vec3(0., 0., 1.), env = vec3(0.); vec2 h = P.xy + rf.xy/max(rf.z, .001)*(H - P.z);
    for (int i = -1; i < 2; i++){ vec3 L = vec3(float(i)*.64, 0., H) - P; float d2 = dot(L, L); di += max(dot(n, L), 0.)/sqrt(d2)*.46/(d2 + .12); if (rf.z > 0.){ float d = length(h - vec2(float(i)*.64, 0.)), b = .012 + .02*(1. - rf.z); env += vec3(1., .87, .68)*(5.5*ss(.20 + b, .20 - b, d) + .16*ss(.42, .12, d)); } }
    if (rf.z <= .02) env = vec3(.012, .16, .09)*.9; float F = .042 + .958*pow(1. - n.z, 5.); vec3 bounce = vec3(.02, .30, .17)*pow(1. - n.z, 1.6)*.55;
    vec3 o = c*c*(.10 + di*.78*(1. + lamp*.22)) + c*bounce + env*F*(1. + lamp*.35) + tint*neon*.10*pow(1. - n.z, 3.); o = o/(1. + o*.22)*1.12; o *= mix(1., .62, ss(.86, 1., r)); O = vec4(pow(max(o, 0.), vec3(1./2.05))*(1. - dark), ss(1. + aa*.3, 1. - aa, r)*al); return; }
  if (mode == 3){   // the cue: p.x from the tip (-1) to the butt (1), tapered
    float t = p.x*.5 + .5, wd = mix(.42, 1., t), v = p.y/wd, f = fwidth(p.y)/wd*1.2; if (abs(v) > 1. + f) discard; vec3 c = mix(vec3(.80, .60, .36), vec3(.70, .48, .26), (.5 + .5*sin(t*90. + v*3. + sin(t*31.)*2.))*.5);
    if (t < .006) c = vec3(.10, .28, .52); else if (t < .022) c = vec3(.93, .91, .86);
    else if (t > .56){ vec3 butt = vec3(.12, .034, .02); c = mix(butt, c, t < .66 ? ss(-.06, .06, abs(v) - (t - .56)*11.) : 0.); if (t > .69 && t < .86) c = mix(vec3(.030, .032, .036), vec3(.10), step(.5, fract(t*150. + v*.6))*.5); if (abs(t - .685) < .004 || abs(t - .865) < .004 || t > .985) c = vec3(.80, .62, .30); }
    float s = sqrt(max(0., 1. - v*v)), hi = exp(-pow((v + .25)*5., 2.)); O = vec4(c*(.28 + .72*s) + hi*.34*s, ss(1. + f, 1. - f, abs(v))*al); return; }
  if (mode == 4){ O = vec4(0., 0., 0., ss(1., .1, abs(p.y))*.34*al*ss(1., .96, abs(p.x))); return; }
  if (mode == 5){ O = vec4(tint, al*ss(1., .55, abs(p.y))*(dark > 0. ? .5 - .5*p.x : 1.)); return; }   // an aiming line; dark: it fades out
  float r = length(p), t = fwidth(r); O = vec4(tint, al*ss(num + t*1.5, num, abs(r - .9))); }`;
const CLOTH = { list: [["Tournament green","#218D5D"],["Royal blue","#1F4FA8"],["Wine","#7A1A2A"],["Charcoal","#3A3D42"],["Purple","#5A2A8A"],["Camel","#B08A55"],["Teal","#178A8A"],["Red","#B0242A"],["Black","#1A1A1A"],["Rose","#C25A8A"]], c: null, set(h) { this.h = h; this.c = !h || h === this.list[0][1] ? null : [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)); try { localStorage.setItem('loudbox-pool-cloth', h || ''); } catch (e) { /* private */ } } };
try { const h = localStorage.getItem('loudbox-pool-cloth'); if (/^#[0-9a-f]{6}$/i.test(h || '')) CLOTH.set(h); } catch (e) { /* private */ }
function painter(canvas, base, pics) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('Pool: ' + gl.getShaderInfoLog(x)); return x; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr);
  const u = new Proxy({}, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(pr, k) }); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const P = { gl, ready: false, u }, tex = (i, src) => {
    const t = gl.createTexture(), bind = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, put = im => { bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); };
    if (typeof src !== 'string') return put(src); bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); const im = new Image(); im.onload = () => { put(im); if (i === 0) P.ready = true; }; im.src = src;
  };
  const nc = document.createElement('canvas'); nc.width = nc.height = 1024; const g = nc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let n = 1; n < 16; n++) { g.font = `800 ${n > 9 ? 138 : 170}px "Segoe UI", Roboto, system-ui, sans-serif`; const x = (n % 4) * 256 + 128, y = (n >> 2) * 256 + 138; g.fillText(n, x, y); if (n === 6 || n === 9) g.fillRect(x - 46, y + 66, 92, 14); }
  tex(0, (pics && pics.table) || base + 'pool-table.jpg'); tex(1, (pics && pics.glow) || base + 'pool-glow.jpg'); tex(2, nc); gl.uniform1i(u.tab, 0); gl.uniform1i(u.glow, 1); gl.uniform1i(u.nums, 2);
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
    pot() { hit(.5, 170, .9, .16, 'lowpass'); setTimeout(() => hit(.22, 420, 2, .09), 70); }, cue(p) { hit(.25 + .5 * p, 1500, 1.4, .028); hit(.2 + .3 * p, 340, 1, .04); },
  };
}

const CSS = `.pool{position:absolute;inset:0;font:15px/1.3 system-ui,"Segoe UI",Roboto,sans-serif;color:#F7EFE0;-webkit-user-select:none;user-select:none;overflow:hidden}
.pool *{box-sizing:border-box}.pool [hidden]{display:none!important}.pool canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}.pool button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation}
.pool .pb{position:absolute;left:50%;translate:-50% 0;top:calc(var(--pt,0px) + 8px);display:flex;align-items:stretch;gap:8px;width:min(620px,calc(100% - 20px));pointer-events:none}.pool:not(.up) .pb{width:min(620px,calc(100% - 2 * (var(--pr,0px) + 182px)))}
.pool .pl{flex:1 1 0;min-width:0;padding:7px 12px 8px;border-radius:12px;background:rgba(14,7,5,.78);display:grid;gap:5px;box-shadow:inset 0 0 0 1px rgba(255,220,160,.13);transition:box-shadow .25s}.pool .pl:last-child{text-align:right;justify-items:end}.pool .pl[data-on]{box-shadow:inset 0 0 0 2px #EBBE6A}
.pool .pl b{font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.pool .bl{display:flex;gap:3px;height:13px}.pool .bl small{font-size:12px;line-height:13px;color:#CDB79C}.pool .bl i{width:13px;height:13px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),transparent 34%),var(--c)}.pool .bl i.s{background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),transparent 34%),linear-gradient(#EFE6D2 24%,var(--c) 24% 76%,#EFE6D2 76%)}.pool .bl i.x{background:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
.pool .say{position:absolute;left:50%;top:var(--sy,40%);translate:-50% -50%;padding:11px 22px;border-radius:30px;background:rgba(14,7,5,.88);font-size:19px;font-weight:650;text-align:center;width:max-content;max-width:calc(100% - 32px);pointer-events:none;opacity:0;transition:opacity .25s}.pool .say.on{opacity:1}
.pool .pw{position:absolute;left:calc(var(--pl,0px) + 10px);top:var(--sy,50%);translate:0 -50%;width:46px;height:min(46%,330px);border-radius:23px;background:rgba(14,7,5,.72);box-shadow:inset 0 0 0 1px rgba(255,220,160,.2);touch-action:none;cursor:grab;overflow:hidden}.pool .pw i{position:absolute;inset:0;background:linear-gradient(#7BD38A,#F0C64F 45%,#E2462E);clip-path:inset(0 0 calc(100% - var(--p,0)*100%) 0)}.pool .pw u{position:absolute;left:5px;right:5px;top:calc(5px + (100% - 46px)*var(--p,0));height:36px;border-radius:18px;background:#F4E7CC;box-shadow:0 2px 8px rgba(0,0,0,.5)}.pool .pw u::after{content:"";position:absolute;inset:15px 9px;border-block:2px solid rgba(60,30,10,.45)}
.pool .pw::before{content:"Pull";position:absolute;left:0;right:0;bottom:16px;text-align:center;font-size:13px;font-weight:600;color:#CDB79C}.pool.up .pw{left:calc(var(--pl,0px) + 98px);right:calc(var(--pr,0px) + 78px);top:auto;bottom:calc(var(--pb,0px) + 14px);translate:none;width:auto;height:46px}.pool.up .pw::before{content:"Pull to shoot";left:52px;bottom:14px}.pool.up .pw i{background:linear-gradient(90deg,#7BD38A,#F0C64F 45%,#E2462E);clip-path:inset(0 calc(100% - 23px - var(--p,0)*(100% - 46px)) 0 0)}.pool.up .pw u{top:5px;right:auto;width:52px;left:calc(5px + (100% - 62px)*var(--p,0))}.pool.up .pw u::after{inset:9px 20px;border-block:0;border-inline:2px solid rgba(60,30,10,.45)}.pool .sp{position:absolute;right:calc(var(--pr,0px) + 10px);bottom:calc(var(--pb,0px) + 10px);width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff,#EEE4CE 45%,#A99B80);box-shadow:0 3px 12px rgba(0,0,0,.55);touch-action:none;transition:width .16s,height .16s}.pool .sp.big{width:168px;height:168px}.pool .sp i{position:absolute;left:calc(50% + var(--x,0)*36%);top:calc(50% - var(--y,0)*36%);translate:-50% -50%;width:17%;height:17%;border-radius:50%;background:#B3201B}
.pool .pa{position:absolute;right:calc(var(--pr,0px) + 10px);top:calc(var(--pt,0px) + 8px);display:flex;gap:8px}.pool .pa button,.pool .mn button{min-height:44px;padding:0 17px;border-radius:22px;background:rgba(14,7,5,.8);box-shadow:inset 0 0 0 1px rgba(255,220,160,.2);font-weight:600}.pool.up .pa{top:auto;right:auto;left:calc(var(--pl,0px) + 10px);bottom:calc(var(--pb,0px) + 14px)}
.pool.up .pa [data-do=menu]:not([hidden])+button{display:none}.pool .mn{position:absolute;inset:0;display:grid;place-items:center;background:rgba(8,3,2,.5);padding:14px}.pool .mn>div{width:min(390px,100%);max-height:100%;overflow:auto;padding:22px;border-radius:20px;background:#1B0D09;box-shadow:0 20px 60px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,220,160,.16);display:grid;gap:10px}.pool .mn h2{margin:0 0 4px;font:700 25px/1.1 inherit;font-family:inherit;color:inherit}.pool .mn p{margin:0;color:#CDB79C}
.mn .lk p{margin:12px 0 6px;font-weight:600}.mn .lk .sw{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:min(200px,28vh);overflow:auto;padding:2px}.mn .lk .sw button{min-height:40px;font-size:13.5px;display:flex;align-items:center;gap:8px;padding:0 10px;text-align:left;border-radius:20px;width:100%}.mn .lk i{width:20px;height:20px;border-radius:50%;flex:none;background:var(--a);box-shadow:0 0 0 1px rgba(255,255,255,.35)}.mn .lk .sw button.on{box-shadow:inset 0 0 0 2px #E5A23A}.mn .lk label{display:flex;align-items:center;gap:8px;margin:8px 0 4px;font-size:14px}.mn .lk input{width:40px;height:32px;border:0;padding:0;background:none}.pool .mn button{width:100%;min-height:50px;border-radius:25px;background:#34190F;font-size:16px}.pool .mn button.go{background:#EBBE6A;color:#1B0D09;box-shadow:none}.pool .lv{display:flex;gap:6px}.pool .lv.ch button.on,.pool .lv.gm button.on{background:#CDB79C;color:#1B0D09;font-weight:700;box-shadow:none}.pool .lv.gm{margin-bottom:2px}.pool .bl small.ch{margin-left:auto;padding-left:6px;color:#EBBE6A;font-weight:650}.pool .lv button{flex:1;padding:0 6px}.pool button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pool .ht{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--pb,0px) + 18px);width:max-content;max-width:calc(100% - 150px);padding:8px 15px;border-radius:18px;background:rgba(14,7,5,.72);color:#E6D6BD;font-size:14px;text-align:center;pointer-events:none}.pool.up .ht{bottom:calc(var(--pb,0px) + 70px);max-width:calc(100% - 130px)}`;
const clean2 = s => String(s).replace(/[<>&]/g, ''), clean = s => String(s == null ? '' : s).replace(/[<>&"]/g, '').slice(0, 24);

/* ---------- a table ----------
   create({ root, base, pics, audio, you, friends, onMode, send, sharp, noStop }): root: the element it fills; base: where its pictures
   are; friends: { label, run } if friends can join here; send(m): what the other side of a game with a friend has to know. */
function create(o) {
  if (!document.getElementById('poolCss')) { const s = document.createElement('style'); s.id = 'poolCss'; s.textContent = CSS; document.head.append(s); }
  const root = document.createElement('div'), $ = q => root.querySelector(q); root.className = 'pool';
  root.innerHTML = `<canvas></canvas><div class="pb" hidden><div class="pl"><b></b><div class="bl"></div></div><div class="pl"><b></b><div class="bl"></div></div></div><div class="pw" role="slider" aria-label="Power" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i><u></u></div><button type="button" class="sp" aria-label="Where the cue hits the ball" hidden><i></i></button><div class="ht" hidden></div><div class="pa" hidden><button type="button" data-do="menu">Game</button><button type="button" data-do="stop">Done</button></div><div class="say" role="status"></div><div class="mn" hidden><div></div></div>`; o.root.append(root);
  const cv = $('canvas'), P = painter(cv, o.base || 'games/', o.pics), snd = sounds(o.audio); if (!P) { root.remove(); return null; } if (o.noStop) $('[data-do=stop]').hidden = true;
  const AUTO = () => [{ name: 'Computer', cpu: 'hard' }, { name: 'Computer', cpu: 'normal' }];
  const T = { B: rack(), g: newGame(), mode: 'auto', who: AUTO(), aim: 0, pow: 0, sx: 0, sy: 0, roll: false, log: null, brain: null, plan: null, wait: 0, cue: 0, hit: 0, acc: 0, time: 0, view: null, touch: matchMedia('(pointer: coarse)').matches, drag: null, sound: true, seen: 0, pend: null, shown: 0, net: false, guest: false, shot: null, at0: null, ch: 'normal', game: 'eight' };
  try { const c = localStorage.getItem('loudbox-pool-challenge'); if (CH.includes(c)) T.ch = c; if (localStorage.getItem('loudbox-pool-game') === 'nine') T.game = 'nine'; } catch (e) { /* a private window */ }
  const rules = () => { E_RAIL = CH_RAIL[T.mode === 'auto' ? 'normal' : T.ch] || .76; };   /* the cushions follow the challenge; between games it plays at Normal */
  const chName = () => T.ch[0].toUpperCase() + T.ch.slice(1);
  const cue = () => T.B[0], mine = () => T.mode !== 'auto' && !T.roll && T.g.phase !== 'over' && !T.plan && !T.brain && !T.hit && !T.who[T.g.turn].cpu && !T.who[T.g.turn].far && $('.mn').hidden;
  let sayT = 0; const say = (t, ms = 1900) => { const e = $('.say'); e.textContent = t; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms); };
  // ---- where the table is on the screen
  let ins = { t: 0, r: 0, b: 0, l: 0 }, W = 0, H = 0, dpr = 1;
  function layout() {
    const r = root.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return null; dpr = Math.min((typeof o.sharp === 'function' ? o.sharp() : o.sharp) || 2, devicePixelRatio || 1); const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const up = H > W * 1.08, play = T.mode !== 'auto', side = play && T.touch && !up ? 62 : 8, t = ins.t + (play ? 64 : 0), b = ins.b + (play && up ? 78 : play ? 8 : 0), l = ins.l + side, fw = W - l - ins.r - side, fh = H - t - b;
    const s = play || up ? Math.min(fw / (up ? 1.31 : 2.31), fh / (up ? 2.31 : 1.31)) : Math.max(Math.min(W / 2.75, (H - ins.b) / 1.42), W / 4.8, H / 3), hw = up ? 1.5 : 2.4, hh = up ? 2.4 : 1.5; root.classList.toggle('up', up); root.style.setProperty('--sy', `${t + fh / 2}px`); for (const k in ins) root.style.setProperty('--p' + k, ins[k] + 'px');
    const S = Math.max(s, W / hw / 2, H / hh / 2); return { s: S, cx: Math.min(Math.max(l + fw / 2, W - hw * S), hw * S), cy: Math.min(Math.max(t + fh / 2, H - hh * S), hh * S), up };   // the picture always reaches the edges
  }
  const toW = (X, Y) => { const v = T.view, a = (X - v.cx) / v.s, b = (Y - v.cy) / v.s; return v.up ? [-b, -a] : [a, -b]; }, dirS = a => T.view.up ? [-Math.sin(a), -Math.cos(a)] : [Math.cos(a), -Math.sin(a)];
  // ---- turns
  const dot = b => `<i class="${b.on ? (b.n > 8 ? 's' : '') : 'x'}" style="--c:rgb(${COLORS[b.n > 8 ? b.n - 8 : b.n].map(c => Math.round(255 * Math.pow(c, .6)))})"></i>`;
  function hud() {
    const on = T.mode !== 'auto', me = mine(), g = T.g, h = $('.ht'); $('.pb').hidden = !on || T.mode === 'free'; $('.pa').hidden = !on; $('[data-do=menu]').hidden = T.guest; $('.sp').hidden = !me; $('.pw').hidden = !me || !T.touch; h.hidden = !me || T.seen > 2;
    if (me) h.textContent = g.hand ? (g.phase === 'break' ? 'Drag the white ball along the line, then aim and shoot' : 'Put the white ball where you want it') : T.touch ? `Drag to aim. Pull the slider ${T.view && T.view.up ? 'right' : 'down'} and let go.` : 'Point, hold the button, pull back and let go.';
    root.querySelectorAll('.pl').forEach((e, i) => { const k = g.groups[i]; e.toggleAttribute('data-on', g.phase !== 'over' && g.turn === i); e.firstChild.textContent = T.who[i].name; const L = k ? T.B.filter(b => b.n && kind(b.n) === k) : [], tag = i === 0 && T.ch !== 'normal' ? `<small class="ch">${chName()}</small>` : ''; if (g.nine) { const lo = lowest(T.B); e.lastChild.innerHTML = (g.phase === 'over' || !lo ? '' : `<small>Next ball: ${lo.n}</small>${dot(lo)}`) + tag; return; } e.lastChild.innerHTML = (k || g.phase === 'over' ? '' : '<small>Open table</small>') + L.map(dot).join('') + (k && L.every(b => !b.on) ? '<i style="--c:#111"></i>' : '') + tag; });
  }
  function nextUp() {   // somebody's turn begins
    const g = T.g, w = T.who[g.turn]; T.pow = T.sx = T.sy = T.acc = 0; spinShow(); T.brain = T.plan = null;
    if (!cue().on) { Object.assign(cue(), ball(0, HEAD, 0)); for (let i = 0; i < 60 && !canPlace(T.B, cue().x, cue().y); i++) { cue().x = HEAD - Math.random() * .4; cue().y = (Math.random() - .5) * .7; } }
    if (w.cpu) { T.wait = T.mode === 'auto' ? .9 : .5; T.brain = think(T.B, g, g.turn, w.cpu, T.mode === 'auto' ? 'normal' : T.ch); } else if (T.mode !== 'auto') { const s = shots(T.B, g, g.turn, cue().x, cue().y)[0]; T.aim = g.phase === 'break' ? Math.atan2(-cue().y, FOOT - cue().x) : s ? Math.atan2(s.b.y - cue().y, s.b.x - cue().x) : T.aim; } hud();
  }
  const state = () => ({ b: T.B.map(b => b.on ? [+b.x.toFixed(5), +b.y.toFixed(5)] : 0), g: T.g, who: T.who.map(w => w.name), ch: T.ch });   /* a friend plays at the host's challenge */
  function shoot(s, from) {   // a = direction, p = how hard, sx/sy = where the cue hits the ball
    if (s.place) { cue().x = s.place.x; cue().y = s.place.y; } if (!from && o.send && T.net) o.send({ k: 'shot', s: { a: s.a, p: s.p, sx: s.sx, sy: s.sy }, st: state() });
    T.aim = s.a; T.pow = s.p; T.hit = .0001; T.plan = T.brain = null; T.shot = s; T.at0 = [cue().x, cue().y]; if (!from && mine) T.seen++; hud();
  }
  const event = (t, a, v, b) => { const L = T.log, loud = T.mode !== 'auto' && T.sound; if (t === 'hit') { if (!L.first && (!a.n || !b.n)) L.first = a.n || b.n; if (loud && v > .05) snd.ball(v); } else if (t === 'pot') { L.pots.push(a.n); if (loud) snd.pot(); } else { if (L.first) L.rail = true; if (loud && v > .12) snd.rail(v); } };
  function settled() {
    T.roll = false; const was = T.g;
    if (T.mode === 'free') { T.g = { ...was, phase: 'aim', hand: !cue().on }; if (!T.B.some(b => b.n && b.on)) { T.B = rack(); T.g = newGame(); } return nextUp(); }
    if (T.guest) { if (T.pend) { const p = T.pend; T.pend = null; load(p); } return hud(); }   // the PC says what the shot meant
    const g = T.g = judge(T.B, was, T.log); if (g.respot) { const rn = g.respot === true ? 8 : g.respot, e = T.B[rn]; Object.assign(e, ball(rn, FOOT, 0)); while (T.B.some(b => b !== e && b.on && Math.hypot(b.x - e.x, b.y - e.y) < 2 * R)) e.x += R * .5; }
    if (g.phase === 'over') { T.wait = 3.5; hud(); if (T.mode !== 'auto') { const w = T.who[g.winner]; say(w.you ? `You win! ${g.say}.` : `${w.name} wins. ${g.say}.`, 3200); setTimeout(() => { if (T.g === g && T.mode !== 'auto') menu('again'); }, 3000); } }
    else { nextUp(); news(was); }
    if (T.net && o.send) o.send({ k: 'state', st: state(), was: was.turn });
  }
  function news(was) { if (T.mode === 'auto') return; const g = T.g, w = T.who[g.turn], p = T.who[was.turn]; if (g.foul) say(`${g.say}. ${w.you ? 'You place' : w.name + ' places'} the white ball.`, 2600); else if (g.claimed) say(`${p.you ? 'You have' : p.name + ' has'} the ${g.say}`, 2200); else if (g.turn !== was.turn) say(w.you ? 'Your turn' : `${w.name}’s turn`, 1200); }
  function load(st, was) {
    st.b.forEach((p, i) => { const b = T.B[i]; if (p) Object.assign(b, { on: true, sink: 0, x: p[0], y: p[1], vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 }); else if (b.on) { b.on = false; b.sink = 9; } }); T.g = st.g; if (CH.includes(st.ch)) T.ch = st.ch; rules(); T.roll = false; T.hit = 0; $('.mn').hidden = true;
    if (st.g.phase === 'over') { hud(); say(T.who[st.g.winner].you ? 'You win!' : `${T.who[st.g.winner].name} wins.`, 6000); } else { nextUp(); if (was != null) news({ turn: was }); }
  }
  // ---- choosing a game
  function start(mode, who) {
    snd.wake(); const you = { name: clean(o.you) || 'You', you: true }; T.net = mode === 'friend'; T.guest = false; T.mode = T.net ? 'two' : mode; T.level = mode === 'cpu' ? who || 'normal' : T.level; T.friend = T.net ? who : null;
    T.who = mode === 'cpu' ? [you, { name: 'Computer', cpu: T.level }] : T.net ? [you, { name: clean(who) || 'Friend', far: true }] : [{ name: 'Player 1' }, { name: 'Player 2' }]; const nine = T.game === 'nine' && mode !== 'free'; T.B = nine ? rack9() : rack(); T.g = newGame(0, nine); rules(); T.roll = false; T.hit = 0; T.log = null; $('.mn').hidden = true; if (o.onMode) o.onMode(T.mode); nextUp(); if (T.net && o.send) o.send({ k: 'state', st: state() });
  }
  function stop(quiet) {
    if (T.net && o.send && !quiet) o.send({ k: 'end' }); T.net = T.guest = false; T.mode = 'auto'; T.who = AUTO(); $('.mn').hidden = true; $('.say').classList.remove('on'); T.drag = null;
    if (T.g.phase === 'over' || !T.B.some(b => b.n && b.on)) { T.B = rack(); T.g = newGame(); } rules(); if (o.onMode) o.onMode('auto'); if (!T.roll && !T.hit) nextUp(); hud();
  }
  function menu(why) {
    T.why = why; const run = T.mode !== 'auto' && why !== 'again', f = o.friends, d = $('.mn>div'), b = (k, t, c) => `<button type="button" data-do="${k}"${c ? ` class="${c}"` : ''}>${t}</button>`, lv = T.level || 'normal'; $('.mn').hidden = false;
    d.innerHTML = `<h2>${why === 'again' ? 'Another one?' : 'Pool'}</h2>${why === 'again' && T.net ? b('rematch', `Play ${clean(T.friend)} again`, 'go') : ''}<div class="lv gm">${[['eight', 'Eight-ball'], ['nine', 'Nine-ball']].map(([k, t]) => `<button type="button" data-do="game:${k}"${k === T.game ? ' class="on"' : ''}>${t}</button>`).join('')}</div><p>Challenge, for everyone playing: Easy shows where both balls go; Hard shortens the aiming line and hides the object ball's path; Pro leaves only a short cue line, livelier cushions and the computer at its best.</p><div class="lv ch">${CH.map(k => `<button type="button" data-do="ch:${k}"${k === T.ch ? ' class="on"' : ''}>${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div><p>${T.game === 'nine' ? 'Nine' : 'Eight'}-ball against the computer:</p><div class="lv">${['easy', 'normal', 'hard'].map(k => `<button type="button" data-cpu="${k}"${k === lv ? ' class="go"' : ''}>${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>${f ? b('friend', f.label) : ''}${b('two', 'Two players, taking turns here')}${b('free', 'Just practice')}<div class="lk"><p>Cloth</p><div class="sw">${CLOTH.list.map(([n, h]) => `<button type="button" data-do="cloth:${h}"${h === (CLOTH.h || CLOTH.list[0][1]) ? ' class="on"' : ''} style="--a:${h}"><i></i>${n}</button>`).join('')}</div><label>Your own: <input type="color" value="${CLOTH.h || CLOTH.list[0][1]}" aria-label="Cloth color"></label></div>${b('sound', T.sound ? 'Turn the ball sounds off' : 'Turn the ball sounds on')}${run ? b('back', 'Back to the game') : ''}${o.noStop ? '' : b('stop', 'Back to the music')}`; hud(); d.querySelector('button.go').focus({ preventScroll: true }); const ci = d.querySelector('.lk input'); if (ci) ci.addEventListener('input', () => { CLOTH.set(ci.value); d.querySelectorAll('.lk .on').forEach(e => e.classList.remove('on')); });
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-do],[data-cpu]'); if (!b) return; e.stopPropagation(); if (b.dataset.cpu) return start('cpu', b.dataset.cpu); const k = b.dataset.do;
    if (k.startsWith('ch:') || k.startsWith('game:')) { const ch = k.startsWith('ch:'); if (ch) T.ch = k.slice(3); else T.game = k.slice(5); try { localStorage.setItem(ch ? 'loudbox-pool-challenge' : 'loudbox-pool-game', ch ? T.ch : T.game); } catch (e) { /* a private window */ } if (ch) { b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); if (T.mode !== 'auto') rules(); hud(); if (T.net && o.send && !T.guest) o.send({ k: 'state', st: state() }); return; } return menu(T.why); } if (k.startsWith('cloth:')) { CLOTH.set(k.slice(6)); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); return; } if (k === 'menu') menu(); else if (k === 'stop') stop(); else if (k === 'back') { $('.mn').hidden = true; hud(); } else if (k === 'sound') { T.sound = !T.sound; b.textContent = T.sound ? 'Turn the ball sounds off' : 'Turn the ball sounds on'; } else if (k === 'friend') o.friends.run(); else if (k === 'rematch') start('friend', T.friend); else start(k);
  });
  // ---- aiming
  let sentAt = 0; const send = () => { const n = performance.now(); if (T.net && o.send && n - sentAt > 120) { sentAt = n; o.send({ k: 'aim', a: +T.aim.toFixed(4), p: +T.pow.toFixed(2), x: +cue().x.toFixed(4), y: +cue().y.toFixed(4) }); } };
  const spot = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, aimAt = (X, Y) => { const [x, y] = toW(X, Y), c = cue(); if (Math.hypot(x - c.x, y - c.y) > R * .8) T.aim = Math.atan2(y - c.y, x - c.x); };
  const near = (X, Y) => { const [x, y] = toW(X, Y); return Math.hypot(x - cue().x, y - cue().y) * T.view.s; };
  cv.addEventListener('pointerdown', e => {
    if (T.mode !== 'auto') snd.wake(); if (!T.view || !mine() || e.button) return; T.touch = e.pointerType !== 'mouse'; hud(); const [X, Y] = spot(e), [x, y] = toW(X, Y), c = cue(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } e.preventDefault(); $('.sp').classList.remove('big');
    if (T.g.hand && near(X, Y) < Math.max(T.touch ? 44 : 22, R * T.view.s * 1.6)) T.drag = { k: 'place', ox: c.x - x, oy: c.y - y }; else if (T.touch) T.drag = { k: 'aim', a: T.aim, f: Math.atan2(y - c.y, x - c.x), X, Y, t: performance.now(), tap: true }; else { aimAt(X, Y); T.drag = { k: 'pull', X, Y }; }
  });
  cv.addEventListener('pointermove', e => {
    if (!T.view) return; const [X, Y] = spot(e), d = T.drag; if (!d) { if (e.pointerType === 'mouse') { if (mine()) { aimAt(X, Y); cv.style.cursor = T.g.hand && near(X, Y) < 24 ? 'grab' : 'crosshair'; send(); } else cv.style.cursor = ''; } return; } if (!mine()) { T.drag = null; return; }
    const [x, y] = toW(X, Y), c = cue();
    if (d.k === 'place') { const nx = Math.max(-1 + R, Math.min(T.g.phase === 'break' ? HEAD : 1 - R, x + d.ox)), ny = Math.max(-.5 + R, Math.min(.5 - R, y + d.oy)); if (canPlace(T.B, nx, ny)) { c.x = nx; c.y = ny; } }
    else if (d.k === 'aim') { if (Math.hypot(X - d.X, Y - d.Y) > 7) d.tap = false; if (!d.tap) { const q = Math.atan2(y - c.y, x - c.x) - d.f; T.aim = d.a + Math.atan2(Math.sin(q), Math.cos(q)); } }
    else if (d.k === 'pull') { const [sx, sy] = dirS(T.aim); T.pow = Math.max(0, Math.min(1, ((d.X - X) * sx + (d.Y - Y) * sy) / (Math.min(W, H) * .34))); } send();
  });
  const drop = e => { const d = T.drag; if (!d || d.k === 'power') return; T.drag = null; if (!mine()) return; if (d.k === 'aim' && d.tap && performance.now() - d.t < 350) aimAt(...spot(e)); else if (d.k === 'pull') { if (T.pow > .035 && e.type === 'pointerup') shoot({ a: T.aim, p: T.pow, sx: T.sx, sy: T.sy }); else T.pow = 0; } };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  const pw = $('.pw'); pw.addEventListener('pointerdown', e => { if (!mine()) return; snd.wake(); try { pw.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } T.drag = { k: 'power', x: e.clientX, y: e.clientY }; e.preventDefault(); });
  pw.addEventListener('pointermove', e => { if (!T.drag || T.drag.k !== 'power') return; T.pow = Math.max(0, Math.min(1, T.view.up ? (e.clientX - T.drag.x) / (pw.offsetWidth - 62) : (e.clientY - T.drag.y) / (pw.offsetHeight - 60))); pw.style.setProperty('--p', T.pow); pw.setAttribute('aria-valuenow', Math.round(T.pow * 100)); send(); });
  for (const ev of ['pointerup', 'pointercancel']) pw.addEventListener(ev, () => { if (!T.drag || T.drag.k !== 'power') return; T.drag = null; const p = T.pow; pw.style.setProperty('--p', 0); if (p > .035 && ev === 'pointerup' && mine()) { try { if (navigator.vibrate) navigator.vibrate(Math.round(8 + p * 22)); } catch (x) { /* not here */ } shoot({ a: T.aim, p, sx: T.sx, sy: T.sy }); } else T.pow = 0; });
  const sp = $('.sp'); let spd = false; function spinShow() { $('.sp').style.setProperty('--x', T.sx); $('.sp').style.setProperty('--y', T.sy); }
  const spin = e => { const r = sp.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width - .5) / .36, y = -((e.clientY - r.top) / r.height - .5) / .36; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0; T.sx = x; T.sy = y; spinShow(); };
  sp.addEventListener('pointerdown', e => { if (!sp.classList.contains('big')) { sp.classList.add('big'); return; } spd = true; try { sp.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } spin(e); }); sp.addEventListener('pointermove', e => { if (spd) spin(e); }); for (const ev of ['pointerup', 'pointercancel']) sp.addEventListener(ev, () => { if (spd) { spd = false; setTimeout(() => sp.classList.remove('big'), 260); } });
  const onKey = e => {
    if (T.mode === 'auto' && $('.mn').hidden || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!$('.mn').hidden && T.g.phase !== 'over' && T.mode !== 'auto') { $('.mn').hidden = true; hud(); } else if (!o.noStop) stop(); return; }
    if (!mine() || (e.target.closest && e.target.closest('button,input,select,textarea'))) return; const f = e.shiftKey ? .002 : .014;
    if (e.key === 'ArrowLeft') T.aim += f; else if (e.key === 'ArrowRight') T.aim -= f; else if (e.key === 'ArrowUp') T.pow = Math.min(1, T.pow + .05); else if (e.key === 'ArrowDown') T.pow = Math.max(0, T.pow - .05); else if (e.key === 'Enter' && T.pow > .03) shoot({ a: T.aim, p: T.pow, sx: T.sx, sy: T.sy }); else return; e.preventDefault(); e.stopImmediatePropagation(); send();
  }; addEventListener('keydown', onKey, true);
  // ---- time goes by
  function tick(dt, m) {   // m: the music: { kick, onKick, bass, level }
    T.time += dt; const g = T.g;
    if (T.hit) {
      T.hit += dt; if (T.hit > .085 && T.shot) { const s = T.shot; T.shot = null; T.roll = true; T.acc = 0; T.log = { first: 0, pots: [], rail: false, could: legal(T.B, g, g.turn).map(b => b.n) }; strike(cue(), s.a, s.p, s.sx || 0, s.sy || 0); if (T.mode !== 'auto' && T.sound) snd.cue(s.p); hud(); }
      if (T.hit > .42) T.hit = 0;
    }
    if (T.roll) { T.acc += dt; let n = 0, live = true; while (T.acc > DT && live && n++ < 60) { live = step(T.B, event); T.acc -= DT; } if (n > 59) T.acc = 0; if (!live && !T.hit) settled(); }
    else if (T.hit) { /* the cue is on its way */ }
    else if (g.phase === 'over') { if (T.mode === 'auto' && (T.wait -= dt) < 0) { T.B = rack(); T.g = newGame(1 - g.turn); nextUp(); } }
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
    for (const b of T.B) { if (!b.on || !b.n) continue; const ex = b.x - c.x, ey = b.y - c.y, p = ex * dx + ey * dy; if (p <= 0) continue; const h = ex * ex + ey * ey - p * p; if (h >= 4 * R * R) continue; const t = p - Math.sqrt(4 * R * R - h); if (t < best.t) best = { t, b }; }
    const tx = dx > 0 ? (1 - R - c.x) / dx : dx < 0 ? (-1 + R - c.x) / dx : 9, ty = dy > 0 ? (.5 - R - c.y) / dy : dy < 0 ? (-.5 + R - c.y) / dy : 9, t = Math.min(tx, ty); if (t < best.t) best = { t, nx: tx < ty, ny: ty <= tx }; return { ...best, x: c.x + dx * best.t, y: c.y + dy * best.t };
  }
  function draw(dt, m, tint) {
    const want = layout(); if (!want) return; if (!T.view || T.view.up !== want.up) T.view = { ...want }; const v = T.view, k = 1 - Math.exp(-dt * 7); v.s += (want.s - v.s) * k; v.cx += (want.cx - v.cx) * k; v.cy += (want.cy - v.cy) * k; m = m || {}; tint = tint || [1, .35, .18];
    const { gl, u, quad } = P, f = (n, x) => gl.uniform1f(u[n], x), col = c => gl.uniform3fv(u.tint, c); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u.S, cv.width, cv.height); gl.uniform4f(u.V, v.cx * dpr, v.cy * dpr, v.s * dpr, 0); f('rot', v.up ? 1 : 0); f('lamp', (m.kick || 0) * .55 + (m.drop || 0) * .6); f('ck', CLOTH.c ? 1 : 0); if (CLOTH.c) gl.uniform3fv(u.cloth, CLOTH.c); f('neon', .22 + .75 * (m.bass || 0) + (m.drop || 0) * .7); tint = tint.map(c => Math.pow(c, 2.1)); col(tint); f('al', 1); f('dark', 0); quad(0, 0, 0, 2.4, 1.5);
    const up = T.B.filter(b => b.on || (b.sink > 0 && b.sink < 1)), c = cue(), white = [1, .97, .88], lw = Math.max(.0016, .9 / v.s), line = (x0, y0, x1, y1, al, fade) => { const l = Math.hypot(x1 - x0, y1 - y0); if (l < .002) return; col(white); f('al', al); f('dark', fade ? 1 : 0); quad(5, (x0 + x1) / 2, (y0 + y1) / 2, l / 2, lw, Math.atan2(y1 - y0, x1 - x0)); }, ring = (x, y, r, al, wd) => { col(white); f('al', al); f('num', wd); quad(6, x, y, r / .9, r / .9); };
    const still = !T.roll && T.g.phase !== 'over' && c.on, me = mine(), ca = Math.cos(T.aim), sa = Math.sin(T.aim);
    if (still && me) {
      const h = look(T.aim), ch = T.ch, easy = ch === 'easy', far = Math.hypot(h.x - c.x, h.y - c.y), cap = ch === 'pro' ? .2 : ch === 'hard' ? .45 : 9;
      if (ch === 'pro' || far > cap) line(c.x + ca * R, c.y + sa * R, c.x + ca * Math.min(far, cap), c.y + sa * Math.min(far, cap), .62, true);   /* Hard and Pro: a shorter line */
      else { line(c.x + ca * R, c.y + sa * R, h.x, h.y, .62); ring(h.x, h.y, R, .75, Math.min(.07, lw / R * .8)); }
      if (ch !== 'hard' && ch !== 'pro')
      if (h.b) { const ex = h.b.x - h.x, ey = h.b.y - h.y, l = Math.hypot(ex, ey), nx = ex / l, ny = ey / l, cut = ca * nx + sa * ny, edge = Math.min(nx ? ((nx > 0 ? 1 : -1) - h.b.x) / nx : 9, ny ? ((ny > 0 ? .5 : -.5) - h.b.y) / ny : 9), q0 = easy ? Math.max(R, edge) : Math.max(R, Math.min(edge, R + .06 + .26 * cut)), qx = ca - nx * cut, qy = sa - ny * cut, q = Math.hypot(qx, qy), ql = easy ? .34 : .16; line(h.b.x + nx * R, h.b.y + ny * R, h.b.x + nx * q0, h.b.y + ny * q0, .85, !easy); if (q > .05) line(h.x + qx / q * R, h.y + qy / q * R, h.x + qx / q * (R + ql * q), h.y + qy / q * (R + ql * q), .4, true); }   /* Easy: the object ball's whole path to the cushion, and more of the white's */
      else line(h.x, h.y, h.x + ca * (h.nx ? -1 : 1) * (easy ? .4 : .16), h.y + sa * (h.ny ? -1 : 1) * (easy ? .4 : .16), .35, true);
      if (T.g.hand) ring(c.x, c.y, R * (1.5 + .12 * Math.sin(T.time * 5)), .55, .05);
    }
    f('dark', 0); for (const b of up) { f('al', b.on ? 1 : Math.max(0, 1 - b.sink * 3)); gl.uniform2f(u.at, b.x, b.y); quad(1, b.x, b.y, R * 3.2, R * 3.2); }
    col(tint); f('al', 1); for (const b of up) { const s = b.on ? 0 : b.sink, r = R * (1 - .22 * s) * 1.03; f('dark', Math.min(1, s * 1.15)); f('num', b.n); gl.uniform3fv(u.base, COLORS[b.n > 8 ? b.n - 8 : b.n]); gl.uniformMatrix3fv(u.M, true, b.m); gl.uniform2f(u.at, b.x, b.y); quad(2, b.x, b.y, r, r); }
    T.cue += ((T.hit || still ? 1 : 0) - T.cue) * Math.min(1, dt * 9);
    if (T.cue > .02) { const p = T.hit ? (T.hit < .085 ? T.pow * (1 - Math.pow(T.hit / .085, 2)) : -.06) : T.pow, at = T.hit || !still ? T.at0 || [c.x, c.y] : [c.x, c.y], gap = R + .008 + p * .24, len = .74, mx = at[0] - ca * (gap + len) + sa * T.sx * R * .6, my = at[1] - sa * (gap + len) - ca * T.sx * R * .6; f('al', T.cue); f('dark', 0); quad(4, mx + .012, my - .016, len, .019, T.aim + Math.PI); quad(3, mx, my, len, .0145, T.aim + Math.PI); }
  }
  layout(); nextUp();
  return {
    el: root, T, start, stop, menu, tick, draw, state, frame(dt, m, tint) { dt = Math.min(.05, Math.max(0, dt)); tick(dt, m); draw(dt, m, tint); }, insets(x) { Object.assign(ins, x); }, get mode() { return T.mode; }, ready: () => P.ready,
    // the friend's side of a game: their phone is told everything and only sends its shots
    join(st, me) { T.guest = T.net = true; T.mode = 'two'; T.who = st.who.map((n, i) => ({ name: i === me ? 'You' : n === 'You' ? 'The PC' : clean(n), you: i === me, far: i !== me })); load(st); if (o.onMode) o.onMode('two'); },
    hear(m) {
      if (m.k === 'shot') { if (!T.guest && !T.who[T.g.turn].far) return; if (m.st) m.st.b.forEach((p, i) => { const b = T.B[i]; if (p && b.on && (T.guest || !i)) { b.x = p[0]; b.y = p[1]; } }); T.roll = false; shoot(m.s, true); }
      else if (m.k === 'state') { if (T.roll || T.hit) T.pend = m.st; else load(m.st, m.was); } else if (m.k === 'aim') { if (T.who[T.g.turn].far && !T.roll && !T.hit) { T.aim = m.a; T.pow = m.p; if (T.g.hand && canPlace(T.B, m.x, m.y, T.g.phase === 'break')) { cue().x = m.x; cue().y = m.y; } } } else if (m.k === 'end') stop(true);
    },
    hush(t) { $('.mn').hidden = false; $('.mn>div').innerHTML = `<h2>Pool</h2><p>${clean2(t)}</p><button type="button" data-do="menu">Play something else</button>${o.noStop ? '' : '<button type="button" data-do="stop">Back to the music</button>'}`; },
    destroy() { removeEventListener('keydown', onKey, true); root.remove(); },
  };
}
return { create, _: { rack, rack9, step, strike, judge, newGame, think, legal, shots, R, left, rail: v => { if (v != null) E_RAIL = v; return E_RAIL; } } };
})();
if (typeof module !== 'undefined') module.exports = Pool;
