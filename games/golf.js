'use strict';
/* Putting golf in a walled garden at night, for its own set: nine holes, each a green of its own with something to get past (a swinging
   lantern, a bank up to a top tier, a brook with a plank over it, a dogleg, a sand trap, a crown, a hedge with a tunnel, brass posts and a
   bowl). games/golf-base.jpg is the rendered garden, golf-glow.jpg its lights alone, golf-near.jpg the course close up. The ball, the
   pin in play, the lantern on hole 1 and the aim are live. Alone (fewest strokes), against the computer, or two people taking turns.
   Needs games/parlor.js. x right, y away, z up; meters. loudbox-2/games3d/golf.py builds the same course from Golf.COURSE (dumped to
   golf-course.json), so the greens, curbs, cups and obstacles in the picture are the ones the ball meets. */
const Golf = (() => {
const { clamp, mix, ease, pose, qTurn, qAxis, lathe, globe, join, table, room } = Parlor, R = Math.random, GR = 9.81;
const CAM = { eye: [0, -2.6, 4.75], at: [0, 2.5, -.05], up: [0, 0, 1], tx: .62, ty: .52 }, NEAR = [.12137, .22942, .70919, .66913];

// ---- the course: each hole a lane along a path (x, y, half width), round at both ends, with what's on it
const COURSE = (() => {
  const blob = (cx, cy, rx, ry, k) => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 6.2832, f = 1 + .10 * Math.sin(k * a + k) + .05 * Math.cos(2 * k * a); return [+(cx + Math.cos(a) * rx * f).toFixed(4), +(cy + Math.sin(a) * ry * f).toFixed(4)]; });
  const H = [
    { name: 'The Lantern', hint: 'Time it under the swing', par: 2, dy: .15, bump: [[-2.06, .62, .022, .12], [-1.84, 1.00, -.016, .13]], path: [[-1.95, -.18, .27], [-1.95, .55, .27], [-1.93, 1.30, .27]], tee: [-1.95, -.02], cup: [-1.90, 1.12], swing: { x: -1.94, y: .52, z: .585, L: .50, amp: .45, per: 3.0 } },
    { name: 'Two Tiers', hint: 'Up the bank', par: 2, dy: .15, bump: [[-1.08, -.05, -.010, .18]], path: [[-.95, -.18, .28], [-.92, .40, .28], [-.55, .85, .30], [-.38, 1.30, .30]], tee: [-.95, -.02], cup: [-.33, 1.22], plat: [[-.38, 1.12, .52, .11, .075]] },
    { name: 'The Brook', hint: 'Cross on the plank', par: 3, dy: .15, bump: [[.05, .95, .010, .18]], path: [[.20, -.18, .31], [.24, .55, .31], [.24, 1.30, .31]], tee: [.10, -.02], cup: [.30, 1.12], water: [[[-.12, .28], [.05, .25], [.25, .30], [.45, .27], [.58, .30], [.58, .56], [.40, .53], [.22, .58], [.02, .54], [-.12, .57]]], plank: [[.32, .20], [.47, .20], [.47, .65], [.32, .65]], way: [[.395, .00]] },
    { name: 'Dogleg', hint: 'Bank it round the corner', par: 2, dy: .15, bump: [[1.30, .30, .014, .18], [1.95, 1.40, -.012, .2]], path: [[1.30, -.18, .27], [1.30, .70, .27], [1.42, 1.08, .27], [1.75, 1.26, .27], [2.15, 1.28, .27]], tee: [1.30, -.02], cup: [2.05, 1.27], way: [[1.36, .96]] },
    { name: 'Sand Trap', hint: 'Sand slows you down', par: 2, dy: .5, bump: [[-1.65, 2.25, .012, .2], [-1.20, 2.30, -.014, .2], [-.80, 2.45, .012, .14]], path: [[-2.05, 2.20, .30], [-1.40, 2.32, .34], [-.75, 2.28, .30]], tee: [-1.92, 2.20], cup: [-.90, 2.30], sand: [blob(-1.20, 2.30, .24, .22, 3)] },
    { name: 'The Crown', hint: 'Too soft rolls back', par: 2, dy: .5, path: [[-.15, 2.10, .26], [.30, 2.30, .38], [.80, 2.40, .44], [1.08, 2.42, .34]], tee: [-.10, 2.12], cup: [.85, 2.41], plat: [[.80, 2.40, .17, .26, .085]], bump: [[.30, 2.25, -.012, .2], [.80, 2.40, .010, .09]] },
    { name: 'The Tunnel', hint: 'Through the hedge', par: 2, dy: .5, bump: [[1.85, 2.45, .015, .18], [1.75, 3.45, -.012, .16]], path: [[1.80, 2.05, .30], [1.85, 2.90, .30], [1.85, 3.70, .30]], tee: [1.75, 2.22], cup: [1.92, 3.52], block: [[[1.50, 2.86], [1.80, 2.86], [1.80, 3.10], [1.50, 3.10]], [[1.93, 2.86], [2.20, 2.86], [2.20, 3.10], [1.93, 3.10]]], roof: [1.80, 2.86, 1.93, 3.10], way: [[1.865, 2.68]] },
    { name: 'Brass Posts', hint: 'Find the gap', par: 2, dy: 1.05, bump: [[-1.65, 3.62, -.01, .25], [-.75, 3.75, .01, .15]], path: [[-1.95, 3.55, .30], [-1.30, 3.62, .38], [-.78, 3.60, .30]], tee: [-1.82, 3.55], cup: [-.86, 3.60], posts: [[-1.55, 3.48, .028], [-1.55, 3.72, .028], [-1.30, 3.36, .028], [-1.30, 3.60, .028], [-1.30, 3.84, .028], [-1.05, 3.48, .028], [-1.05, 3.72, .028]] },
    { name: 'The Bowl', hint: 'It all runs to the cup', par: 2, dy: 1.05, bump: [[.45, 3.55, .012, .2], [.70, 4.30, -.012, .2]], path: [[-.02, 3.28, .28], [.30, 3.40, .28], [.55, 3.75, .28], [.65, 4.25, .30], [1.05, 4.65, .34], [1.65, 4.72, .36]], tee: [.08, 3.30], cup: [1.55, 4.70], dip: [[1.55, 4.70, -.055, .22]], way: [[.48, 3.62], [.80, 4.45]] },
  ];
  const sm = p => p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p);
  function hgt(x, y, k) {
    const h = H[k]; let z = .006 * y; for (const [bx, by, a, s] of h.bump || []) z += a * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * s * s));
    for (const [cx, cy, r, w, dz] of h.plat || []) z += dz * sm((r + w / 2 - Math.hypot(x - cx, y - cy)) / w); for (const [bx, by, a, s] of h.dip || []) z += a * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * s * s));
    return z;
  }
  function outline(P, step = .03) {   // a ribbon along the path (Catmull-Rom), its width the third number, round at both ends; counter-clockwise
    const n = P.length, at = (i, t) => { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[Math.min(n - 1, i + 1)], p3 = P[Math.min(n - 1, i + 2)], t2 = t * t, t3 = t2 * t; return [0, 1, 2].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)); };
    const C = []; for (let i = 0; i < n - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), m = Math.max(2, Math.ceil(l / step)); for (let j = 0; j < m; j++) C.push(at(i, j / m)); } C.push(P[n - 1].slice());
    const L = [], Rr = []; for (let i = 0; i < C.length; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty), nx = -ty / l, ny = tx / l, w = C[i][2]; L.push([C[i][0] + nx * w, C[i][1] + ny * w]); Rr.push([C[i][0] - nx * w, C[i][1] - ny * w]); }
    const cap = (c, a0, w) => { const o = []; for (let k = 1; k < 12; k++) { const a = a0 + Math.PI * k / 12; o.push([c[0] + Math.cos(a) * w, c[1] + Math.sin(a) * w]); } return o; };
    const e = C[C.length - 1], e2 = C[C.length - 2], ae = Math.atan2(e[1] - e2[1], e[0] - e2[0]), s = C[0], s2 = C[1], as = Math.atan2(s2[1] - s[1], s2[0] - s[0]);
    const O = [...Rr, ...cap(e, ae - Math.PI / 2, e[2]), ...L.slice().reverse(), ...cap(s, as + Math.PI / 2, s[2])].map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]);
    let A = 0; for (let i = 0; i < O.length; i++) { const p = O[i], q = O[(i + 1) % O.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) O.reverse(); return O;
  }
  const sh = (p, d) => Array.isArray(p[0]) ? p.map(q => sh(q, d)) : [p[0], +(p[1] + d).toFixed(4), ...p.slice(2)];
  for (const h of H) { const d = h.dy || 0; for (const k of ['path', 'tee', 'cup', 'water', 'plank', 'sand', 'block', 'posts', 'plat', 'dip', 'way', 'bump']) if (h[k]) h[k] = sh(h[k], d); if (h.roof) h.roof = [h.roof[0], h.roof[1] + d, h.roof[2], h.roof[3] + d]; if (h.swing) h.swing.y = +(h.swing.y + d).toFixed(4); delete h.dy; h.out = outline(h.path); }
  return { H, hgt };
})();
const HOLES = COURSE.H, hz = COURSE.hgt;
const CHL = [{ roll: 1.22, slope: .65, swing: .8, line: 1 }, { roll: 1, slope: 1, swing: 1 }, { roll: .82, slope: 1.3, swing: 1.3 }, { roll: .7, slope: 1.55, swing: 1.6 }];   /* the challenge: easy, normal, hard, pro. roll: how much the grass holds the ball back */
let GK = CHL[1];   /* the challenge the green plays at now: set by the game at the start and at each new hole */
const CR = .054, BR = .0214, ROLL = .50, LIN = .12, SAND = 4.2, MAXV = 2.8, MAXS = 6, PAR = HOLES.reduce((a, h) => a + h.par, 0);
const LV = { easy: { read: .9, ang: .085, pow: .21 }, normal: { read: .6, ang: .058, pow: .14 }, hard: { read: .32, ang: .034, pow: .085 }, auto: { read: .4, ang: .04, pow: .10 } };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const box4 = P => { let a = 9, b = 9, c = -9, d = -9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
const inBox = (x, y, B, m = 0) => x > B[0] - m && y > B[1] - m && x < B[2] + m && y < B[3] + m;
// ---- what the ball meets on each hole, worked out once: its heights and slopes on a 2 cm grid, its walls (the curb's inner face, 18 mm
// in, and the hedge) as segments sorted into 8 cm cells, its posts, the water and the sand
const HG = .02, CS = .08;
const LANE = HOLES.map((h, k) => {
  const bb = box4(h.out), x0 = bb[0] - .04, y0 = bb[1] - .04, nx = Math.ceil((bb[2] - bb[0] + .08) / HG) + 1, ny = Math.ceil((bb[3] - bb[1] + .08) / HG) + 1, Z = new Float32Array(nx * ny), GX = new Float32Array(nx * ny), GY = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * HG, y = y0 + j * HG, e = .002, o = j * nx + i; Z[o] = hz(x, y, k); GX[o] = (hz(x + e, y, k) - hz(x - e, y, k)) / (2 * e); GY[o] = (hz(x, y + e, k) - hz(x, y - e, k)) / (2 * e); }
  const S = [], O = h.out, N = O.length, W = [];
  for (let i = 0; i < N; i++) { const a = O[(i + N - 1) % N], b = O[(i + 1) % N], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); W.push([O[i][0] - ty / l * .018, O[i][1] + tx / l * .018]); }
  for (let i = 0; i < N; i++) S.push(W[i][0], W[i][1], W[(i + 1) % N][0], W[(i + 1) % N][1]);
  for (const P of h.block || []) for (let i = 0; i < P.length; i++) S.push(P[i][0], P[i][1], P[(i + 1) % P.length][0], P[(i + 1) % P.length][1]);
  const sx = Math.ceil((bb[2] - bb[0] + .1) / CS), sy = Math.ceil((bb[3] - bb[1] + .1) / CS), cells = [];
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const cx = bb[0] - .05 + (i + .5) * CS, cy = bb[1] - .05 + (j + .5) * CS, l = []; for (let s = 0; s < S.length; s += 4) if (segD(cx, cy, S, s)[0] < CS * .71 + BR + .01) l.push(s); cells.push(l); }
  return { x0, y0, nx, ny, Z, GX, GY, S, sx, sy, cells, bx: bb[0] - .05, by: bb[1] - .05, bb, wb: (h.water || []).map(box4), sb: (h.sand || []).map(box4) };
});
function segD(x, y, S, s) { const ax = S[s], ay = S[s + 1], ex = S[s + 2] - ax, ey = S[s + 3] - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-9), 0, 1), qx = x - ax - ex * t, qy = y - ay - ey * t; return [Math.hypot(qx, qy), qx, qy]; }
/** height and slope under (x, y) on hole k */
function surf(k, x, y) {
  const L = LANE[k], u = clamp((x - L.x0) / HG, 0, L.nx - 1.001), v = clamp((y - L.y0) / HG, 0, L.ny - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * L.nx + i, n = L.nx;
  const bl = (A) => (A[o] * (1 - fu) + A[o + 1] * fu) * (1 - fv) + (A[o + n] * (1 - fu) + A[o + n + 1] * fu) * fv; return [bl(L.Z), bl(L.GX), bl(L.GY)];
}
const hgt = (k, x, y) => surf(k, x, y)[0];
const wallNear = (k, x, y) => { const L = LANE[k], i = Math.floor((x - L.bx) / CS), j = Math.floor((y - L.by) / CS); return i < 0 || j < 0 || i >= L.sx || j >= L.sy ? null : L.cells[j * L.sx + i]; };
const wet = (k, x, y) => { const h = HOLES[k], L = LANE[k]; if (!h.water) return false; for (let i = 0; i < h.water.length; i++) if (inBox(x, y, L.wb[i]) && inPoly(x, y, h.water[i])) return !inPoly(x, y, h.plank); return false; };
const sandy = (k, x, y) => { const h = HOLES[k], L = LANE[k]; if (!h.sand) return false; for (let i = 0; i < h.sand.length; i++) if (inBox(x, y, L.sb[i]) && inPoly(x, y, h.sand[i])) return true; return false; };
/** the lantern on hole 1 at time T: where it hangs, how high, how fast it moves sideways */
function lantern(sw, T) { const w = 6.2832 / sw.per * GK.swing, th = sw.amp * Math.sin(w * T), dth = sw.amp * w * Math.cos(w * T); return { th, x: sw.x + sw.L * Math.sin(th), z: sw.z - sw.L * Math.cos(th), vx: sw.L * Math.cos(th) * dth }; }
/** one small step of a rolling ball on hole k at time T. sk: how the slopes are read (1 = as they are). Returns '' or what happened */
function step(b, h, sk, ev, k, T) {
  const hl = HOLES[k], [, gx, gy] = surf(k, b.x, b.y), g = GR * 5 / 7 * sk * GK.slope, sand = sandy(k, b.x, b.y), rl = ROLL * GK.roll * (sand ? SAND : 1); let ax = -gx * g, ay = -gy * g; const sp = Math.hypot(b.vx, b.vy);
  if (sp > 1e-5) { const f = rl + LIN * GK.roll * sp * (sand ? 2 : 1); ax -= f * b.vx / sp; ay -= f * b.vy / sp; }
  if (sp < .035 && Math.hypot(gx, gy) * GR * 5 / 7 * GK.slope < rl * .96 && b.over === false) { b.vx = b.vy = 0; return 'stop'; }
  b.vx += ax * h; b.vy += ay * h; b.x += b.vx * h; b.y += b.vy * h; if (sand && ev && sp > .3) ev('sand', sp);
  const cell = wallNear(k, b.x, b.y), S = LANE[k].S;
  if (cell) for (const s of cell) { const [d, qx, qy] = segD(b.x, b.y, S, s); if (d >= BR || d < 1e-7) continue; const nx = qx / d, ny = qy / d; b.x += nx * (BR - d); b.y += ny * (BR - d); const vr = b.vx * nx + b.vy * ny; if (vr < 0) { b.vx -= 1.55 * vr * nx; b.vy -= 1.55 * vr * ny; b.vx *= .92; b.vy *= .92; if (ev) ev(hl.block && s >= hl.out.length * 4 ? 'hedge' : 'wall', -vr); } }
  for (const [px, py, r] of hl.posts || []) { const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), m = r + BR; if (d < m) { const nx = dx / d, ny = dy / d; b.x = px + nx * m; b.y = py + ny * m; const vr = b.vx * nx + b.vy * ny; if (vr < 0) { b.vx -= 1.6 * vr * nx; b.vy -= 1.6 * vr * ny; b.vx *= .93; b.vy *= .93; if (ev) ev('post', -vr); } } }
  if (hl.swing && T != null) { const sw = hl.swing, l = lantern(sw, T); if (l.z - .06 < .062) { const dx = b.x - l.x, dy = b.y - sw.y, d = Math.hypot(dx, dy), m = .058 + BR; if (d < m && d > 1e-6) { const nx = dx / d, ny = dy / d; b.x = l.x + nx * m; b.y = sw.y + ny * m; const vr = (b.vx - l.vx) * nx + b.vy * ny; if (vr < 0) { b.vx -= 1.5 * vr * nx; b.vy -= 1.5 * vr * ny; b.vx *= .9; b.vy *= .9; b.hit = 1; if (ev) ev('lantern', -vr); } } } }
  if (wet(k, b.x, b.y)) return 'water';
  // the cup: over it the ball loses the ground under it and starts to fall; deep enough before the far lip and it's in
  const c = hl.cup, dx = c[0] - b.x, dy = c[1] - b.y, d = Math.hypot(dx, dy);
  if (d < CR) { if (b.over !== true) { b.over = true; b.fz = 0; b.fv = 0; } b.fv += GR * h; b.fz += b.fv * h; const lean = b.fz / BR * GR * .5; b.vx += dx / (d || 1e-6) * lean * h; b.vy += dy / (d || 1e-6) * lean * h; if (b.fz > BR * .95) return 'cup'; return ''; }
  if (b.over === true) { const fz = b.fz; b.over = false; if (fz > BR * .62) { if (ev) ev('rattle', 1); return 'cup'; } if (fz > BR * .12) { const s = 1 - fz / BR * .9, a = (R() - .5) * .5 * fz / BR, cs = Math.cos(a), sn = Math.sin(a), vx = b.vx; b.vx = (vx * cs - b.vy * sn) * s; b.vy = (vx * sn + b.vy * cs) * s; if (ev) ev('lip', Math.hypot(b.vx, b.vy)); } }
  return '';
}
/** a whole putt worked out ahead from time T0: where it stops, drops or splashes, how close it came to c, whether the lantern stopped it */
function roll(k, x, y, a, v, c, sk, T0 = null, Tm = 5) { const b = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, over: false }; let close = 9; for (let t = 0; t < Tm; t += 1 / 90) { const e = step(b, 1 / 90, sk, null, k, T0 == null ? null : T0 + t); close = Math.min(close, Math.hypot(b.x - c[0], b.y - c[1])); if (e === 'cup') return { cup: true, x: b.x, y: b.y, close: 0, hit: b.hit }; if (e === 'water') return { water: true, x: b.x, y: b.y, close: 9, hit: b.hit }; if (e === 'stop') break; } return { cup: false, x: b.x, y: b.y, close, hit: b.hit }; }
/** can the ball run straight from (x0, y0) to (x1, y1) on hole k: no curb, hedge, post or water in the way */
function clear(k, x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .02), S = LANE[k].S, hl = HOLES[k];
  for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (wet(k, x, y)) return false; const cell = wallNear(k, x, y); if (cell) for (const s of cell) if (segD(x, y, S, s)[0] < BR + .006) return false; for (const [px, py, r] of hl.posts || []) if (Math.hypot(x - px, y - py) < r + BR + .006) return false; }
  return true;
}
/** where to play to: the cup if it can be reached straight, or else the furthest of the hole's waypoints that can */
function target(k, x, y) { const hl = HOLES[k], T = [...(hl.way || []), hl.cup]; for (let i = T.length - 1; i >= 0; i--) if (i === T.length - 1 ? clear(k, x, y, ...T[i]) || !hl.way : clear(k, x, y, ...T[i])) return { p: T[i], cup: i === T.length - 1 }; return { p: T[0], cup: false }; }
/** the computer's read: a fan of lines round the straight one, for each the pace that dies a little past the cup (or stops at the
   waypoint, laying up); a line a frame */
function* solver(k, x, y, sk, T0 = null) {
  const tg = target(k, x, y), c = tg.p, a0 = Math.atan2(c[1] - y, c[0] - x), D = Math.hypot(c[0] - x, c[1] - y), past = tg.cup ? .28 : .04; let best = null;
  for (let q = 0; q <= 20; q++) {
    const a = a0 + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * (tg.cup ? .035 : .02), ux = Math.cos(a), uy = Math.sin(a); let lo = .15, hi = MAXV, v = Math.sqrt(2 * ROLL * (D + .3)), r = null;
    for (let i = 0; i < 9; i++) { r = roll(k, x, y, a, v, c, sk, T0); const f = r.cup ? (tg.cup ? 0 : 1) : r.water ? -1 : (r.x - c[0]) * ux + (r.y - c[1]) * uy - past; if (f === 0) break; if (r.water && i > 2) break; if (f < 0) lo = v; else hi = v; v = (lo + hi) / 2; }
    const s = tg.cup ? (r.cup ? Math.ceil(q / 2) * .001 : r.water ? 9 : r.close + .05) : r.water ? 9 : Math.hypot(r.x - c[0], r.y - c[1]) + (clear(k, r.x, r.y, ...HOLES[k].cup) ? 0 : .15);
    if (!best || s < best.s) best = { a, v, s }; if (tg.cup && r.cup && q > 3) break; if (!tg.cup && q > 8 && best.s < .06) break; yield;
  }
  return best;
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const total = i => S.cards[i].reduce((a, v) => a + (v || 0), 0), played = i => S.cards[i].filter(v => v).length, toPar = i => { const n = played(i); if (!n) return 'E'; const d = total(i) - S.cards[i].reduce((a, v, k) => a + (v ? HOLES[k].par : 0), 0); return d ? (d > 0 ? '+' : '') + d : 'E'; };
  const won = () => { const a = total(0), b = total(1); return a === b ? 'A tie' : U.who[a < b ? 0 : 1].you ? 'You won' : `${U.who[a < b ? 0 : 1].name} won`; };
  const U = table(o, { id: 'golf', challenge: 'harder makes the greens quicker, the slopes steeper and the lantern swing faster. Easy slows the greens, flattens them and shows where a putt will roll.', onChallenge: () => { if (!U.on() || S.phase === 'over') chSet(); }, motion: 'Tilt the phone to aim, then swing it like a putter: a short swing for a short putt.', swing: s => swing(s), name: 'Golf', cpu: 'Against the computer, nine holes, fewest strokes wins:', solo: 'By yourself, nine holes in as few strokes as you can', two: 'Two players, taking turns here', friend: false,
    colors: { pt1: '#F3EFE4', pt2: '#B7C2AE', pbg: '8,15,11', pac: '#E9B95A', pon: '#1A1405' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const t = total(0); return `<p>${t} strokes, ${toPar(0) === 'E' ? 'level par' : toPar(0) + ' on par ' + PAR}${t <= S.best && t ? ', your best yet' : S.best ? `. Your best is ${S.best}` : ''}.</p>`; } return `<p>${won()}, ${Math.min(total(0), total(1))} to ${Math.max(total(0), total(1))}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.golf .pl small{font-variant-numeric:tabular-nums}.golf .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'
    + '.golf .gi{position:absolute;left:50%;top:calc(var(--it,0px) + 84px);transform:translate(-50%,-6px);padding:10px 20px 11px;border-radius:14px;background:rgba(8,15,11,.80);box-shadow:inset 0 0 0 1px rgba(233,185,90,.35);text-align:center;color:#F3EFE4;opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;white-space:nowrap}'
    + '.golf .gi.on{opacity:1;transform:translate(-50%,0)}.golf .gi small{display:block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#E9B95A}.golf .gi b{display:block;font-size:22px;margin:2px 0 1px}.golf .gi i{display:block;font-style:normal;font-size:13px;color:#B7C2AE}';
  U.root.append(st); const gi = document.createElement('div'); gi.className = 'gi'; U.root.append(gi); let giT = 0, giOn = false;
  function intro(k) { const h = HOLES[k]; gi.innerHTML = `<small>Hole ${k + 1} · par ${h.par}</small><b>${h.name}</b><i>${h.hint}</i>`; gi.classList.add('on'); giOn = true; U.hint(''); clearTimeout(giT); giT = setTimeout(() => { gi.classList.remove('on'); giOn = false; bar(); }, 2300); }
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'golf-base.jpg'), glow = G.texture(B + 'golf-glow.jpg'), near = G.texture(B + 'golf-near.jpg');
  const ballM = G.mesh(globe(2, [.94, .94, .91, .55])), I0 = [0, 0, 0, 1], K = [0, 0, 0, 1];
  const boxM = (x0, y0, x1, y1, z0, z1) => { const a = [], n = [], c = [], i = []; const f = (p, q) => { const b = a.length / 3; a.push(...p.flat()); for (let j = 0; j < 4; j++) { n.push(...q); c.push(...K); } i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]); f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]); f([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]); f([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0]); f([[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [0, 1, 0]); return { a, n, c, i }; };
  // what stands up out of the picture and can hide the ball: the hedge and its tunnel roof, the brass posts (drawn only into the depth)
  const hide = HOLES.map((h, k) => { const m = []; for (const P of h.block || []) { const b = box4(P); m.push(boxM(b[0], b[1], b[2], b[3], -.05, .30)); } if (h.roof) m.push(boxM(h.roof[0] - .01, h.roof[1], h.roof[2] + .01, h.roof[3], .088, .30)); for (const [x, y, r] of h.posts || []) { const p = lathe([[r, -.02, K], [r, .10, K], [0, .105]], 16); p.a = p.a.map((v, i) => i % 3 === 0 ? v + x : i % 3 === 1 ? v + y : v + hz(x, y, k)); m.push(p); } return m.length ? G.mesh(join(...m)) : null; });
  const lipM = G.mesh(lathe([[CR, 0, K], [CR + .09, 0]], 40));
  const pinM = G.mesh(join(lathe([[.0055, 0, [.92, .89, .80, .5]], [.0055, .46, [.92, .89, .80, .5]], [.009, .465, [.92, .89, .80, .5]], [0, .47]], 10),
    { a: [0, 0, .455, .15, 0, .43, .15, 0, .36, 0, 0, .365, 0, 0, .455, .15, 0, .43, .15, 0, .36, 0, 0, .365], n: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], c: Array(8).fill([.62, .07, .05, .25]).flat(), i: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6] }));
  // the lantern on hole 1, hung from its pivot: an iron rod, a cap and a base, warm glass between
  const IRON = [.035, .03, .028, .45], sw0 = HOLES[0].swing, rod = sw0.L - .07;
  const lanIron = G.mesh(join(lathe([[.004, -rod, IRON], [.004, 0, IRON], [0, .004]], 8), lathe([[0, -sw0.L + .028, IRON], [.040, -sw0.L + .028, IRON], [.055, -sw0.L + .034, IRON], [.050, -sw0.L + .042, IRON], [.019, -sw0.L + .066, IRON], [0, -sw0.L + .068]], 16), lathe([[0, -sw0.L - .06, IRON], [.054, -sw0.L - .058, IRON], [.057, -sw0.L - .046, IRON], [.045, -sw0.L - .042, IRON], [0, -sw0.L - .042]], 16)));
  const lanGlass = G.mesh(lathe([[.041, -sw0.L - .043, [1, .82, .55, .2]], [.045, -rod - .065, [1, .82, .55, .2]], [.038, -rod - .040, [1, .82, .55, .2]], [0, -rod - .040]], 16));
  let time = 0, flash = 0, drag = null, kb = null, rumble = 0, view = null, splash = [];
  const ball0 = k => ({ x: HOLES[k].tee[0], y: HOLES[k].tee[1], vx: 0, vy: 0, q: [0, 0, 0, 1], ph: 'rest', t: 0, over: false, in: 1 });
  const fresh = () => ({ hole: 0, turn: 0, cards: [Array(9).fill(0), Array(9).fill(0)], n: 0, done: [false, false], b: ball0(0), from: null, phase: 'aim', t: 0, best: bestGet(), think: null, gen: null, plan: null, aim: null, wait: 0 });
  const bestK = () => 'golf-best-' + U.challenge, chTag = (s = '', i = 0) => { const c = i || U.challenge === 'normal' ? '' : U.challenge[0].toUpperCase() + U.challenge.slice(1); return s && c ? s + ' · ' + c : s || c; };
  function bestGet() { const v = keep.get(bestK()); return +(v !== null ? v : U.challenge === 'normal' ? keep.get('golf-best') : 0) || 0; }   /* the old single best counts as Normal's */
  function chSet() { GK = U.on() && CHL[U.ch()] || CHL[1]; }   /* a change in the menu waits for the next hole, so both players play each hole alike */
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && S.b.ph === 'rest' && !me().cpu && !U.open();
  const toCup = () => { const c = target(S.hole, S.b.x, S.b.y).p; return Math.atan2(c[1] - S.b.y, c[0] - S.b.x); };
  function bar() {
    if (!U.on()) return; const p = HOLES[S.hole].par;
    U.bar(U.who.map((w, i) => ({ name: w.name, big: total(i) + (i === S.turn && S.phase !== 'over' ? S.n : 0), small: S.phase === 'over' ? chTag(toPar(i), i) : i === S.turn ? `Hole ${S.hole + 1} · par ${p}${S.n ? ` · ${S.n} so far` : ''}${chTag() ? ' · ' + chTag() : ''}` : toPar(i), on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(giOn || S.phase !== 'aim' || me().cpu || S.hole > 0 || S.n ? '' : U.touch ? 'Pull back from the ball and let go to putt: the further, the harder. The drifting specks show which way the green falls.' : 'Drag back from the ball and let go to putt: the further, the harder. Arrow keys and Space work too. The drifting specks show the slope.');
  }
  function start() { chSet(); S = fresh(); drag = kb = null; view = null; intro(0); bar(); if (U.mode === 'two') setTimeout(() => U.on() && U.say(U.who[0].name, 1000), 2400); }
  function stop() { GK = CHL[1]; S = fresh(); drag = kb = null; gi.classList.remove('on'); giOn = false; clearTimeout(giT); }
  /** a putt: a = which way, v = how fast (meters a second) */
  function putt(a, v) { if (S.phase !== 'aim' || S.b.ph !== 'rest') return; const b = S.b; S.from = [b.x, b.y]; b.vx = Math.cos(a) * clamp(v, .05, MAXV); b.vy = Math.sin(a) * clamp(v, .05, MAXV); b.ph = 'roll'; b.over = false; b.in = 0; b.t = 0; b.T0 = time; S.phase = 'roll'; S.t = 0; if (U.on()) S.n++; drag = kb = null; U.hint(''); gi.classList.remove('on'); bar(); snd.wake(); snd.tone(.22, 1750, .045, { type: 'triangle', to: 1300 }); snd.noise(.12, 4200, .025); }
  let sandT = 0;
  function ev(k, s) {
    const g = clamp(s / 1.5, 0, 1);
    if (k === 'wall' || k === 'post' || k === 'hedge') { if (g < .03) return; if (k === 'post') { snd.tone(.14 * g + .02, 1320, .09, { type: 'triangle', to: 1180 }); snd.tone(.06 * g, 2640, .05); } else { snd.noise(.25 * g + .03, k === 'hedge' ? 900 : 380, .06, { type: 'lowpass', to: 140 }); snd.tone(.10 * g, k === 'hedge' ? 300 : 170, .07, { to: 110 }); } }
    else if (k === 'lantern') { snd.tone(.18 * g + .04, 880, .12, { type: 'triangle', to: 820 }); snd.tone(.08 * g, 1760, .08); }
    else if (k === 'sand') { if ((sandT -= 1 / 240) < 0) { sandT = .07; snd.noise(.03 * g + .01, 1800, .06, { type: 'bandpass' }); } }
    else if (k === 'lip') { snd.tone(.12, 760, .05, { type: 'triangle', to: 520 }); snd.noise(.08, 2600, .03); } else if (k === 'rattle') { snd.noise(.14, 2400, .03, { at: .02 }); }
  }
  function dropped() {
    const b = S.b; b.ph = 'drop'; b.t = 0; S.phase = 'show'; S.t = 0;
    snd.tone(.20, 430, .08, { type: 'triangle', to: 300 }); for (let k = 0; k < 3; k++) snd.noise(.16 - k * .04, 2200 - k * 300, .03, { at: .05 + k * .07 }); if (!U.on()) return;
    const p = HOLES[S.hole].par, d = S.n - p, name = S.n === 1 ? 'Hole in one!' : d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : `${S.n} strokes`;
    flash = d < 0 ? 1 : .4; if (d <= 0) for (let j = 0; j < (d < 0 ? 5 : 3); j++) snd.tone(.10, 523 * Math.pow(2, [0, 4, 7, 12, 16][j] / 12), .25, { at: .25 + j * .08, type: 'triangle' });
    U.say(name, 1400, d < 0); if (U.touch && navigator.vibrate && !me().cpu) navigator.vibrate(d < 0 ? [20, 40, 30] : 18);
  }
  function wetBall() { const b = S.b; b.ph = 'splash'; b.t = 0; S.phase = 'show'; S.t = 0; splash.push({ x: b.x, y: b.y, t: 0 }); snd.noise(.22, 900, .18, { type: 'lowpass', to: 300 }); snd.tone(.10, 220, .14, { to: 90 }); snd.noise(.08, 3000, .25, { at: .08 }); if (U.on()) { S.n++; U.say('Splash · one stroke added', 1500); bar(); } }
  function advance() {   // this player is done with the hole: the next one, or the next hole
    const i = S.turn; if (!U.on()) { S.hole = (S.hole + 1) % 9; S.b = ball0(S.hole); S.phase = 'aim'; S.think = S.gen = null; return; }
    S.cards[i][S.hole] = S.n; S.done[i] = true; S.n = 0; const two = U.who.length > 1;
    if (two && !S.done[1 - i]) { S.turn = 1 - i; S.b = ball0(S.hole); S.phase = 'aim'; S.think = S.gen = null; bar(); U.say(me().you ? 'Your turn' : me().name, 1100); return; }
    if (S.hole === 8) { S.phase = 'over'; if (!two && (!S.best || total(0) < S.best)) { S.best = total(0); keep.set(bestK(), S.best); } bar(); if (two) U.say(won(), 2600, true); else U.say(`${total(0)} strokes`, 2000, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, two ? 1800 : 900); return; }
    S.hole++; chSet(); S.done = [false, false]; S.turn = 0; S.b = ball0(S.hole); S.phase = 'aim'; S.think = S.gen = null; bar(); intro(S.hole); if (two) setTimeout(() => U.on() && S.phase === 'aim' && U.say(me().you ? 'Your turn' : me().name, 1000), 2400);
  }
  function rested() {   // the ball has stopped short of the cup
    const b = S.b; b.ph = 'rest'; b.vx = b.vy = 0; S.think = S.gen = null;
    if (U.on() && S.n >= MAXS) { S.phase = 'show'; S.t = 0; b.picked = true; U.say('Picked up', 1100); return; }
    S.phase = 'aim'; if (U.motion.on) U.motion.center(); bar();
  }
  function cpu(m, dt) {   // the computer reads the green (well or less well), works out a line and a pace, then putts on a beat (or when the lantern is out of the way)
    const auto = !U.on(), E = auto ? LV.auto : LV[U.level] || LV.normal, b = S.b, sw = HOLES[S.hole].swing;
    if (S.think == null) { S.think = auto ? 1.2 + R() * 1.4 : .8 + R() * .8; S.gen = solver(S.hole, b.x, b.y, 1 + gauss() * E.read); S.plan = null; S.wait = 0; }
    if (S.gen) { const r = S.gen.next(); if (r.done) { S.gen = null; const p = r.value || { a: toCup(), v: 1 }; S.plan = { a: p.a + gauss() * E.ang, v: p.v * (1 + gauss() * E.pow), a0: p.a, v0: p.v }; } }
    S.think -= dt; if (S.plan) S.aim = { a: S.plan.a, v: S.plan.v }; if (!S.plan || S.think > 0) return;
    if (sw) { S.wait += dt; const r = roll(S.hole, b.x, b.y, S.plan.a0, S.plan.v0, HOLES[S.hole].cup, 1, time, 3); if (r.hit && S.wait < 6) return; }
    else if (S.think > -.8 && !m.onKick) return;
    const p = S.plan; S.think = null; S.plan = null; S.aim = null; putt(p.a, p.v);
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); S.t += dt; const b = S.b; b.in = Math.max(0, b.in - dt * 2); for (const s of splash) s.t += dt; splash = splash.filter(s => s.t < 1.6);
    if (U.open() && U.on() && S.phase === 'aim') return;
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'roll') {
      const n = Math.max(2, Math.ceil(dt * 240)), h = dt / n; let e = ''; for (let k = 0; k < n; k++) { e = step(b, h, 1, ev, S.hole, b.T0 + b.t + k * h); if (e) break; } b.t += dt;
      const sp = Math.hypot(b.vx, b.vy); b.q = qTurn(b.q, [-b.vy / BR, b.vx / BR, 0], dt); if ((rumble -= dt) < 0 && sp > .25) { rumble = .09; snd.noise(.035 * clamp(sp, 0, 1.5), 260, .12, { type: 'lowpass', atk: .03 }); }
      if (e === 'cup') dropped(); else if (e === 'water') wetBall(); else if (e === 'stop' || b.t > 14) rested();
    } else if (S.phase === 'show') {
      if (b.ph === 'drop' || b.ph === 'splash') b.t += dt;
      if (S.t > 1.5) { if (b.ph === 'splash') { S.b = ball0(S.hole); S.b.x = S.from[0]; S.b.y = S.from[1]; if (U.on() && S.n >= MAXS) { S.b.picked = true; S.phase = 'show'; S.t = 0; U.say('Picked up', 1100); return; } S.phase = 'aim'; S.think = S.gen = null; bar(); } else advance(); }
    }
  }
  // ---- the picture: the hole in play framed on the screen, the camera easing from hole to hole
  const FR = HOLES.map((h, k) => h.out.filter((p, i) => i % 5 === 0).map(p => [p[0], p[1], hz(p[0], p[1], k)]));
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), bt = I.b + (on ? 10 : 4), w = W - I.l - I.r, hh = H - t - bt, k = S.hole, hl = HOLES[k], b = S.b;
    const P = FR[k].map(p => RM.pic(p[0], p[1], p[2])); P.push(RM.pic(hl.cup[0], hl.cup[1], hz(...hl.cup, k) + .47), RM.pic(b.x, b.y, hgt(k, b.x, b.y)));
    let x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])); const pad = on ? .025 : .06; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    let s = Math.min(w / (x1 - x0), hh / (y1 - y0)); s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty));
    const cx = I.l + w / 2 - s * (x0 + x1) / 2, cy = t + hh / 2 + s * (y0 + y1) / 2;
    const want = { s, cx, cy }; if (!view) view = want; const kk = 1 - Math.exp(-(m.dt || .016) * 2.2); view = { s: Math.exp(mix(Math.log(view.s), Math.log(want.s), kk)), cx: mix(view.cx, want.cx, kk), cy: mix(view.cy, want.cy, kk) };
    const vs = Math.max(view.s, W / (2 * CAM.tx), H / (2 * CAM.ty)); RM.look(vs * (1 + .002 * (m.kick || 0)), clamp(view.cx, W - vs * CAM.tx, vs * CAM.tx), clamp(view.cy, H - vs * CAM.ty, vs * CAM.ty), 0);
  }
  const zb = b => b.ph === 'drop' ? hz(...HOLES[S.hole].cup, S.hole) + BR - .07 * ease(clamp(b.t / .25, 0, 1)) : b.ph === 'splash' ? hgt(S.hole, b.x, b.y) - .03 + BR - .05 * ease(clamp(b.t / .4, 0, 1)) : hgt(S.hole, b.x, b.y) + BR - (b.over === true ? (b.fz || 0) : 0);
  /** the aim: the speed a pull, keys or a plan stand for, as dots along the line as far as it would roll on the flat */
  const flatRun = v => { let d = 0, s = v; while (s > .02) { const h = .02; d += s * h; s -= (ROLL + LIN * s) * GK.roll * h; } return d; };
  /** on Easy, the way your putt will really go: the roll worked out ahead over the slopes, as far as the cup */
  function easyRun(A) { const b = { x: S.b.x, y: S.b.y, vx: Math.cos(A.a) * A.v, vy: Math.sin(A.a) * A.v, over: false }, pts = [], h = 1 / 120; let d = 0, px = b.x, py = b.y;
    for (let i = 0; i < 1200; i++) { const e = step(b, h, 1, null, S.hole, time + i * h); d += Math.hypot(b.x - px, b.y - py); px = b.x; py = b.y; if (d >= .05) { d = 0; pts.push([b.x, b.y]); } if (e) { if (e === 'cup') pts.push([...HOLES[S.hole].cup]); break; } }
    return pts; }
  function aimNow() { if (drag && drag.a != null) return drag; if (kb) return kb; if (S.aim) return S.aim; if (mine() && U.motion.on) return { a: toCup() - clamp(U.motion.tilt[0] / 24, -1, 1) * .45, v: null }; return null; }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, g = .22 + .35 * k + .22 * (m.bass || 0) + .7 * flash, b = S.b, hk = S.hole, hl = HOLES[hk];
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .035 * k, nearTex: near, near: 1, X: NEAR });
    const sw = HOLES[0].swing, lz = lantern(sw, time); G.lights = [[lz.x, sw.y, lz.z, .6, [2.2, 1.5, .8]], [-1.0, 1.6, 2.4, 1, [1.4, 1.1, .75]], [.9, 3.2, 2.4, 1, [1.4, 1.1, .75]], [-.6, 4.8, 2.4, 1, [1.3, 1.0, .7]], [1.2, .6, 2.4, 1, [1.3, 1.05, .72]]]; G.sky = [.10, .12, .20]; G.gnd = [.03, .06, .03];
    const show = !(b.ph === 'drop' && b.t > .3) && !(b.ph === 'splash' && b.t > .35), z = zb(b), cz = hz(...hl.cup, hk);
    // the green's fall: specks drifting downhill round the ball and the cup, while you read the putt
    if (S.phase === 'aim' && b.ph === 'rest' && (mine() || !U.on() || me().cpu)) {
      const c = target(hk, b.x, b.y).p, cx0 = Math.min(b.x, c[0]) - .3, cx1 = Math.max(b.x, c[0]) + .3, cy0 = Math.min(b.y, c[1]) - .3, cy1 = Math.max(b.y, c[1]) + .3, gs = Math.max(.07, Math.sqrt((cx1 - cx0) * (cy1 - cy0) / 90)), on = mine() ? .75 : .35;
      for (let x = Math.ceil(cx0 / gs) * gs; x < cx1; x += gs) for (let y = Math.ceil(cy0 / gs) * gs; y < cy1; y += gs) {
        if (!inPoly(x, y, hl.out)) continue; const [zz, gx, gy] = surf(hk, x, y), sl = Math.hypot(gx, gy); if (sl < .004 || wet(hk, x, y)) continue; const ph = ((time * .5 + Math.sin(x * 12.9 + y * 7.3) * 9) % 1 + 1) % 1, dl = .06 * ph, px = x - gx / sl * dl, py = y - gy / sl * dl;
        if (Math.hypot(px - b.x, py - b.y) < .05 || !inPoly(px, py, hl.out)) continue; const q = G.at(px, py, zz + .001), r = Math.max(1.6, .008 * RM.s / q[3]); G.spot(q[0], q[1], r, r * .8, [.90, 1, .84], on * Math.sin(ph * Math.PI) * clamp(sl / .035, .3, 1), 'glow');
      }
    }
    const A = (S.phase === 'aim' && b.ph === 'rest') ? aimNow() : null;
    if (A && A.a != null && A.v != null && GK.line && mine()) { const pts = easyRun(A), n = pts.length;
      pts.forEach(([x, y], i) => { const q = G.at(x, y, hgt(hk, x, y) + .002), r = Math.max(2.6, .020 * RM.s / q[3] * (1 - .45 * i / n)); G.spot(q[0], q[1], r, r * .75, [1, .9, .7], .95 * (1 - .6 * i / n), 'glow'); }); }
    else if (A && A.a != null) { const L = A.v == null ? .5 : Math.min(flatRun(A.v), 5), n = Math.max(2, Math.floor(L / .05)), ca = Math.cos(A.a), sa = Math.sin(A.a);
      for (let i = 1; i <= n; i++) { const d = i * .05, x = b.x + ca * d, y = b.y + sa * d; if (!inPoly(x, y, hl.out)) break; const q = G.at(x, y, hgt(hk, x, y) + .002), r = Math.max(2.6, .020 * RM.s / q[3] * (1 - .45 * i / n)); G.spot(q[0], q[1], r, r * .75, [1, .9, .7], (me().cpu || !U.on() ? .4 : .95) * (1 - .6 * i / n), 'glow'); } }
    for (const s of splash) { const zw = hgt(hk, s.x, s.y) - .03; for (let j = 0; j < 3; j++) { const t = s.t - j * .22; if (t <= 0) continue; const r = .02 + t * .09; G.flat(s.x, s.y, zw, r, r, [.75, .85, .95], .5 * (1 - t / 1.4) * (1 - j * .25), 'ring', 1); } }
    if (show && b.ph === 'rest' || b.ph === 'roll') G.flat(b.x + .006, b.y + .01, hgt(hk, b.x, b.y) + .0008, BR * 1.25, BR * 1.05, [0, 0, 0], .5);
    G.flush(); G.solid();
    if (hide[hk]) G.draw(hide[hk], pose([0, 0, 0], I0), { al: 0, deep: true });
    G.draw(lipM, pose([hl.cup[0], hl.cup[1], cz + .0006], I0), { al: 0, deep: true });
    if (show) G.draw(ballM, pose([b.x, b.y, z], b.q, BR), { shine: 1.3 });
    const q = qAxis(0, 1, 0, -lz.th), P0 = [sw.x, sw.y, sw.z]; G.draw(lanIron, pose(P0, q), { shine: .6 }); G.draw(lanGlass, pose(P0, q), { emis: [1.5 + .5 * k, 1.0 + .3 * k, .45], shine: .3 });
    const nearCup = b.ph === 'roll' && Math.hypot(b.x - hl.cup[0], b.y - hl.cup[1]) < .5 || b.ph === 'drop'; S.pinA = mix(S.pinA == null ? 1 : S.pinA, nearCup ? .2 : 1, .12);
    G.draw(pinM, pose([hl.cup[0], hl.cup[1], cz], qAxis(0, 0, 1, .25 * Math.sin(time * 1.1) + .08 * k), 1), { al: S.pinA, shine: .6 });
    if (mine() && !drag && !kb && b.in <= 0 && !U.motion.on) { const p = G.at(b.x, b.y, hgt(hk, b.x, b.y) + .002), r = BR * RM.s / p[3] * (2 + .15 * Math.sin(time * 3)); G.spot(p[0], p[1], r, r * .8, [1, .85, .55], .45, 'ring'); }
    G.flush();
  }
  // ---- your hand: pull back from the ball, let go to putt
  const cv = U.cv, pull = (x, y) => { const z = hgt(S.hole, S.b.x, S.b.y) + BR, p = RM.hit(x, y, [0, 0, 1], z), p0 = RM.hit(drag.x, drag.y, [0, 0, 1], z), dx = p0[0] - p[0], dy = p0[1] - p[1], px = Math.hypot(x - drag.x, y - drag.y), f = clamp(px / (Math.min(G.W, G.H) * .42), 0, 1); return px < 14 ? { a: null } : { a: Math.atan2(dy, dx), v: .12 + (MAXV - .12) * Math.pow(f, 1.6), f }; };
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, a: null }; kb = null; S.b.in = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'crosshair' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), p = pull(x, y); drag.a = p.a; drag.v = p.v; });
  cv.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), d = pull(x, y); drag = null; if (d.a == null) return; putt(d.a + gauss() * .002, d.v * (1 + gauss() * .01)); });
  cv.addEventListener('pointercancel', () => { drag = null; });
  function key(e) { if (!mine()) return false; const d = { ArrowLeft: 1, ArrowRight: -1, ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!kb) kb = { a: toCup(), v: 1.0 }; if (d && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { kb.a += d * (e.shiftKey ? .002 : .012); return true; } if (d) { kb.v = clamp(kb.v * (1 + d * (e.shiftKey ? .01 : .04)), .12, MAXV); U.say(`${Math.round(flatRun(kb.v) * 10) / 10} m on the flat`, 700); return true; } if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) putt(kb.a, kb.v); return true; } return false; }
  // ---- motion: tilt turns the line off the cup, a putting swing sets the pace
  function swing(s) { if (!mine() || drag) return; const t = s.early || s.tilt, a = toCup() - clamp(t[0] / 24, -1, 1) * .45; putt(a, .15 + (MAXV - .15) * Math.pow(s.power, 1.35)); }
  return U.api({ T: { get S() { return S; }, putt, roll, solver, step, hgt, surf, target, HOLES, flatRun, get time() { return time; } }, frame(dt, m) { if (!G.size()) return; m.dt = dt; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok });
}
return { create, step, roll, solver, surf, target, clear, COURSE, HOLES };
})();
if (typeof window !== 'undefined') window.Golf = Golf;
if (typeof module !== 'undefined') module.exports = Golf;
