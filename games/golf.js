'use strict';
/* Putting golf in a walled garden at night, for its own set: nine holes, each a green of its own with something to get past (a swinging
   lantern, a bank up to a top tier, a brook with a plank over it, a dogleg, a sand trap, a crown, a hedge with a tunnel, brass posts and a
   bowl). games/golf-base.jpg is the rendered garden, golf-glow.jpg its lights alone, golf-near.jpg the course close up. The ball, the
   pin in play, the lantern on hole 1 and the aim are live. Alone (fewest strokes), against the computer, or two people taking turns.
   Needs games/parlor.js. x right, y away, z up; meters. loudbox-2/games3d/golf.py builds the same course from Golf.COURSE (dumped to
   golf-course.json), so the greens, curbs, cups and obstacles in the picture are the ones the ball meets. */
const Golf = (() => {
const { clamp, mix, ease, pose, qTurn, qAxis, lathe, globe, join, table, room } = Parlor, P = Parlor, V = P.V, R = Math.random, GR = 9.81;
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
const CR = .054, BR = .0214, BALL = BR, ROLL = .50, LIN = .12, SAND = 4.2, MAXV = 2.8, MAXS = 6, PAR = HOLES.reduce((a, h) => a + h.par, 0);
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
// ---- the odd modes: a ball that is a die, a cup on top of a volcano, and a hedgehog who gets up and walks
const CUBE = .025, VO = { h: .125, rr: .074, rf: .25, dip: .024 };   /* half the die's side; the volcano: how high, its rim, its foot, how far the crater falls to the cup */
let QUICK = null; const COURSES = { nine: [0, 1, 2, 3, 4, 5, 6, 7, 8], square: [1, 3, 4, 7, 8], volcano: [0, 1, 2, 3, 6], hog: [0, 3, 4, 6, 8] };
const cone = r => r >= VO.rf ? 0 : r > VO.rr ? VO.h * Math.pow(1 - (r - VO.rr) / (VO.rf - VO.rr), 1.5) : VO.h - VO.dip * (1 - r * r / VO.rr / VO.rr);
const WAYS = { square: { r: .029, cube: true, par: 1, sd: 1 }, hog: { r: .034, fur: 1.25, par: 0 }, volcano: { par: 1, add(k, x, y) { const c = HOLES[k].cup, dx = x - c[0], dy = y - c[1], r = Math.hypot(dx, dy); if (r > VO.rf || r < 1e-6) return [r ? 0 : cone(0), 0, 0]; const s = (cone(r + .002) - cone(Math.max(0, r - .002))) / (.002 + Math.min(r, .002)); return [cone(r), s * dx / r, s * dy / r]; } } };
let MX = null;   /* the odd mode being played, or null */
const chance = i => { const v = Math.sin(i * 127.1 + (MX.sd || 0) * 311.7) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };   /* the same for the same putt, so a line worked out ahead is the line it takes */
/** the die goes over an edge: a little slower, and a little to one side */
function tumble(b, sp, ev, turn) { b.tn = (b.tn || 0) + 1; const a = chance(b.tn) * turn, c = Math.cos(a), s = Math.sin(a), vx = b.vx; b.vx = (vx * c - b.vy * s) * .973; b.vy = (vx * s + b.vy * c) * .973; if (ev) ev('clonk', sp); }
/** height and slope under (x, y) on hole k */
function surf(k, x, y) {
  const L = LANE[k], u = clamp((x - L.x0) / HG, 0, L.nx - 1.001), v = clamp((y - L.y0) / HG, 0, L.ny - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * L.nx + i, n = L.nx;
  const bl = (A) => (A[o] * (1 - fu) + A[o + 1] * fu) * (1 - fv) + (A[o + n] * (1 - fu) + A[o + n + 1] * fu) * fv; const s = [bl(L.Z), bl(L.GX), bl(L.GY)]; if (MX && MX.add) { const e = MX.add(k, x, y); s[0] += e[0]; s[1] += e[1]; s[2] += e[2]; } return s;
}
const hgt = (k, x, y) => surf(k, x, y)[0];
const wallNear = (k, x, y) => { const L = LANE[k], i = Math.floor((x - L.bx) / CS), j = Math.floor((y - L.by) / CS); return i < 0 || j < 0 || i >= L.sx || j >= L.sy ? null : L.cells[j * L.sx + i]; };
const wet = (k, x, y) => { const h = HOLES[k], L = LANE[k]; if (!h.water) return false; for (let i = 0; i < h.water.length; i++) if (inBox(x, y, L.wb[i]) && inPoly(x, y, h.water[i])) return !inPoly(x, y, h.plank); return false; };
const sandy = (k, x, y) => { const h = HOLES[k], L = LANE[k]; if (!h.sand) return false; for (let i = 0; i < h.sand.length; i++) if (inBox(x, y, L.sb[i]) && inPoly(x, y, h.sand[i])) return true; return false; };
/** the lantern on hole 1 at time T: where it hangs, how high, how fast it moves sideways */
function lantern(sw, T) { const w = 6.2832 / sw.per * GK.swing, th = sw.amp * Math.sin(w * T), dth = sw.amp * w * Math.cos(w * T); return { th, x: sw.x + sw.L * Math.sin(th), z: sw.z - sw.L * Math.cos(th), vx: sw.L * Math.cos(th) * dth }; }
/** one small step of a rolling ball on hole k at time T. sk: how the slopes are read (1 = as they are). Returns '' or what happened */
function step(b, h, sk, ev, k, T) {
  const hl = HOLES[k], die = MX && MX.cube, BR = MX && MX.r || BALL, [, gx, gy] = surf(k, b.x, b.y), g = GR * 5 / 7 * sk * GK.slope * (die ? .55 : 1), sand = sandy(k, b.x, b.y), rl = ROLL * GK.roll * (sand ? SAND : 1) * (die ? .55 : MX && MX.fur || 1); let ax = -gx * g, ay = -gy * g; const sp = Math.hypot(b.vx, b.vy);
  if (sp > 1e-5) { const f = rl + LIN * GK.roll * sp * (sand ? 2 : 1); ax -= f * b.vx / sp; ay -= f * b.vy / sp; }
  if (sp < .035 && Math.hypot(gx, gy) * GR * 5 / 7 * GK.slope < rl * .96 && b.over === false) { b.vx = b.vy = 0; return 'stop'; }
  if (die) { b.tr = (b.tr || 0) + sp * h; if (b.tr >= CUBE * 2) { b.tr = 0; tumble(b, sp, ev, .10 * (1.25 - Math.min(1, sp))); if (sp < .30 && b.over === false) { b.vx = b.vy = 0; return 'stop'; } } else if (sp < .06 && b.over === false && b.tn) { b.vx = b.vy = 0; return 'stop'; } }
  b.vx += ax * h; b.vy += ay * h; b.x += b.vx * h; b.y += b.vy * h; if (sand && ev && sp > .3) ev('sand', sp);
  const cell = wallNear(k, b.x, b.y), S = LANE[k].S;
  if (cell) for (const s of cell) { const [d, qx, qy] = segD(b.x, b.y, S, s); if (d >= BR || d < 1e-7) continue; const nx = qx / d, ny = qy / d; b.x += nx * (BR - d); b.y += ny * (BR - d); const vr = b.vx * nx + b.vy * ny; if (vr < 0) { b.vx -= 1.55 * vr * nx; b.vy -= 1.55 * vr * ny; b.vx *= .92; b.vy *= .92; if (die) tumble(b, sp, null, .3); if (ev) ev(hl.block && s >= hl.out.length * 4 ? 'hedge' : 'wall', -vr); } }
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

/** clay: soft shapes out of rounded sticks. parts: [[a, b, radius at a, radius at b, color]…]; h: how fine; k: how softly they melt together; paint(x, y, z, c) may change a color */
function clay(parts, h, k = .05, paint) {
  const lo = [0, 1, 2].map(i => Math.min(...parts.map(p => Math.min(p[0][i] - p[2], p[1][i] - p[3]))) - h * 2 - k), hi = [0, 1, 2].map(i => Math.max(...parts.map(p => Math.max(p[0][i] + p[2], p[1][i] + p[3]))) + h * 2 + k), N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const f = (x, y, z, col) => { let s = 0, cs = 0; const c = [0, 0, 0, 0]; for (const [a, b, ra, rb, cl] of parts) { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1), d = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t) - mix(ra, rb, t); if (col) { const q = Math.exp(-d * 4 / k); cs += q; for (let j = 0; j < 4; j++) c[j] += q * cl[j]; } else s += Math.exp(-d / k); } return col ? c.map(v => v / (cs || 1)) : -k * Math.log(s + 1e-300); };
  const [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz), at = (i, j, l) => i + nx * (j + ny * l); for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, l)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + l * h);
  const id = new Int32Array(F.length).fill(-1), o = { a: [], n: [], c: [], i: [] }, E = []; for (let e = 0; e < 8; e++) for (const b of [1, 2, 4]) if (!(e & b)) E.push([e, e | b]);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = e => F[at(i + (e & 1), j + (e >> 1 & 1), l + (e >> 2))]; let n = 0, x = 0, y = 0, z = 0; for (const [p, q] of E) { const a = v(p), b = v(q); if (a < 0 === b < 0) continue; const t = a / (a - b); n++; x += mix(p & 1, q & 1, t); y += mix(p >> 1 & 1, q >> 1 & 1, t); z += mix(p >> 2, q >> 2, t); } if (!n) continue;
    const P = [lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (l + z / n) * h], e = h * .4, g = V.norm([f(P[0] + e, P[1], P[2]) - f(P[0] - e, P[1], P[2]), f(P[0], P[1] + e, P[2]) - f(P[0], P[1] - e, P[2]), f(P[0], P[1], P[2] + e) - f(P[0], P[1], P[2] - e)]); id[at(i, j, l)] = o.a.length / 3; o.a.push(...P); o.n.push(...g); const c = f(...P, true); o.c.push(...(paint ? paint(...P, c) || c : c)); }
  const d = [1, nx, nx * ny]; for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const p = at(i, j, l), a = F[p]; for (let x = 0; x < 3; x++) { if (a < 0 === F[p + d[x]] < 0) continue; const u = d[(x + 1) % 3], w = d[(x + 2) % 3], q = [id[p - u - w], id[p - w], id[p], id[p - u]]; if (a < 0) o.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); else o.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return o;
}
const MODES = [['nine', 'Nine holes', 'Fewest strokes over the whole garden'], ['square', 'Square ball', 'It’s a die. It tumbles off line, and a six on top is a free stroke'], ['volcano', 'Volcano', 'Every cup is a crater. Putt up it while it’s quiet'], ['hog', 'Hedgehog', 'He rolls, then gets up and walks to an apple. Each apple takes a stroke off']];
const HOW = { goal: 'Get the ball into the cup in as few strokes as you can. Six on one hole and you pick it up.',
  keys: [['← →', 'Turn the line. With Shift, a little at a time'], ['Hold Space', 'Swing back. The bar goes up and down; let go to putt'], ['N P', 'In practice: the next hole, the one before'], ['T', 'In practice: back to the tee']],
  mouse: [['Point', 'Set the line, from the ball to the pointer'], ['Hold the button', 'Swing back, let go to putt']],
  touch: [['Pull back from the ball', 'Set the line and how hard. The further, the harder', 'pull'], ['Let go', 'Putt', 'tap']],
  two: { keys: [['Take turns', 'each plays the hole out, with the same keys']], touch: [['Take turns', 'each plays the hole out']] },
  tips: ['The gold is how hard this line needs. If no speed on it goes in, the gold leaves you closest.', 'The drifting specks run downhill. Aim to the high side of the cup.', 'A little too hard beats too soft: a ball that never gets there never drops.', 'On the Lantern, count the swing and let go as it passes.'] };

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const total = i => S.cards[i].reduce((a, v) => a + (v || 0), 0), played = i => S.cards[i].filter(v => v).length, toPar = i => { const n = played(i); if (!n) return 'E'; const d = total(i) - S.cards[i].reduce((a, v, k) => a + (v ? parOf(k) : 0), 0); return d ? (d > 0 ? '+' : '') + d : 'E'; };
  const won = () => { const a = total(0), b = total(1); return a === b ? 'A tie' : U.who[a < b ? 0 : 1].you ? 'You won' : `${U.who[a < b ? 0 : 1].name} won`; };
  const U = table(o, { id: 'golf', short: q => { QUICK = q ? COURSES.nine.slice().sort(() => Math.random() - .5).slice(0, 3).sort((a, b) => a - b) : null; }, challenge: 'harder makes the greens quicker, the slopes steeper and the lantern swing faster. Easy slows the greens, flattens them and shows where a putt will roll.', onChallenge: () => { if (!U.on() || S.phase === 'over') chSet(); }, motion: 'Tilt the phone to aim, then swing it like a putter: a short swing for a short putt.', swing: s => swing(s), name: 'Golf', cpu: 'Against the computer, fewest strokes wins:', solo: 'By yourself, in as few strokes as you can', two: 'Two players, taking turns here', friend: false,
    colors: { pt1: '#F3EFE4', pt2: '#B7C2AE', pbg: '8,15,11', pac: '#E9B95A', pon: '#1A1405' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, modes: MODES, how: HOW, practice: 'Practice, no limit',
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const t = total(0); return `<p>${t} strokes, ${toPar(0) === 'E' ? 'level par' : toPar(0) + ' on par ' + holes().reduce((a, k) => a + parOf(k), 0)}${t <= S.best && t ? ', your best yet' : S.best ? `. Your best is ${S.best}` : ''}.</p>`; } return `<p>${won()}, ${Math.min(total(0), total(1))} to ${Math.max(total(0), total(1))}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.golf .pl small{font-variant-numeric:tabular-nums}.golf .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'
    + '.golf .gi{position:absolute;left:50%;top:calc(var(--it,0px) + 84px);transform:translate(-50%,-6px);padding:10px 20px 11px;border-radius:14px;background:rgba(8,15,11,.80);box-shadow:inset 0 0 0 1px rgba(233,185,90,.35);text-align:center;color:#F3EFE4;opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;white-space:nowrap}'
    + '.golf .gi.on{opacity:1;transform:translate(-50%,0)}.golf .gi small{display:block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#E9B95A}.golf .gi b{display:block;font-size:22px;margin:2px 0 1px}.golf .gi i{display:block;font-style:normal;font-size:13px;color:#B7C2AE}'
    + '.golf .pk{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 14px);display:flex;gap:6px}.golf.up .pk{bottom:calc(var(--ib,0px) + 70px)}.golf .pk[hidden]{display:none}.golf .pk button{min-height:42px;padding:0 15px;border-radius:21px;background:rgba(8,15,11,.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600;font-size:14px;white-space:nowrap}';
  U.root.append(st); const gi = document.createElement('div'); gi.className = 'gi'; U.root.append(gi); let giT = 0, giOn = false;
  const pk = document.createElement('div'); pk.className = 'pk'; pk.hidden = true; pk.innerHTML = '<button type="button" data-p="p">Hole before</button><button type="button" data-p="t">Back to the tee</button><button type="button" data-p="n">Next hole</button>'; U.root.insertBefore(pk, U.root.querySelector('.say')); pk.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { e.stopPropagation(); goTo(b.dataset.p); } });
  /** practice: another hole, or back to this one's tee */
  function goTo(w) { if (!U.free || !U.on() || S.phase === 'over') return; const L = holes(); if (w !== 't') { S.idx = (S.idx + (w === 'n' ? 1 : L.length - 1)) % L.length; S.hole = L[S.idx]; S.ap = null; chSet(); intro(S.hole); } S.b = ball0(S.hole); S.n = 0; S.phase = 'aim'; S.line = null; S.think = S.gen = null; if (md() === 'hog') S.ap = apples(S.hole); bar(); }
  function intro(k) { const h = HOLES[k]; gi.innerHTML = `<small>Hole ${S.idx + 1} · par ${parOf(k)}</small><b>${h.name}</b><i>${{ square: 'It never goes quite straight', volcano: 'Up the side, while it’s quiet', hog: 'An apple is a stroke off' }[md()] || h.hint}</i>`; gi.classList.add('on'); giOn = true; U.hint(''); clearTimeout(giT); giT = setTimeout(() => { gi.classList.remove('on'); giOn = false; bar(); }, 2300); }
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
  // ---- the odd modes, drawn and moved
  const md = () => U && U.on() ? U.run : 'nine', holes = () => QUICK && md() === 'nine' ? QUICK : COURSES[md()] || COURSES.nine, parOf = k => HOLES[k].par + (MX && MX.par || 0), cupZ = k => hgt(k, ...HOLES[k].cup);
  const made = {}, once = (k, f) => made[k] || (made[k] = f());
  const pips = [[0, 0, 1, [[0, 0]]], [0, 0, -1, [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]], [1, 0, 0, [[-1, -1], [1, 1]]], [-1, 0, 0, [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]]], [0, 1, 0, [[-1, -1], [0, 0], [1, 1]]], [0, -1, 0, [[-1, -1], [-1, 1], [1, -1], [1, 1]]]], FACE = [1, 6, 2, 5, 3, 4];
  const dieM = () => once('die', () => G.mesh(globe(5, (x, y, z, p) => { for (const [a, b, c, L] of pips) { if (p[0] * a + p[1] * b + p[2] * c < .96) continue; const u = a ? p[1] : p[0], v = c ? p[1] : p[2]; for (const [i, j] of L) { const d = Math.hypot(u - i * .47, v - j * .47); if (d < .2) return [.03, .03, .035, .25]; if (d < .235) return [.4, .39, .37, .35]; } } return [.93, .91, .86, .32]; }, (x, y, z) => Math.pow(x ** 10 + y ** 10 + z ** 10, -.1))));
  /** the number on top of the die */
  const top = q => { let m = -9, n = 1; pips.forEach(([a, b, c], i) => { const z = P.qRot(q, [a, b, c])[2]; if (z > m) { m = z; n = FACE[i]; } }); return n; };
  /** where the die stands in the middle of a tumble: up on its leading edge and over */
  function diePose(b) { const sp = Math.hypot(b.vx, b.vy), hx = sp > .01 ? b.vx / sp : b.hx || 1, hy = sp > .01 ? b.vy / sp : b.hy || 0, e = CUBE * 2; if (sp > .01) { b.hx = hx; b.hy = hy; } if (b.Q == null) { b.Q = [0, 0, 0, 1]; b.seen = b.tn || 0; }
    while (b.seen < (b.tn || 0)) { b.Q = P.qMul(qAxis(-hy, hx, 0, Math.PI / 2), b.Q); b.seen++; } let f = clamp((b.tr || 0) / e, 0, 1); if (b.ph !== 'roll') { b.set = (b.set == null ? f : b.set) * .8; f = b.set > .5 ? b.set : b.set; } else b.set = null;
    const th = f * Math.PI / 2, off = e / 2 - e / Math.SQRT2 * Math.cos(Math.PI / 4 + th) - f * e; return { x: b.x + hx * off, y: b.y + hy * off, z: e / Math.SQRT2 * Math.sin(Math.PI / 4 + th), q: P.qMul(qAxis(-hy, hx, 0, th), b.Q) }; }
  // the volcano: rock with a ragged foot, lava in the crater and down the side
  const vr = a => 1 + .035 * Math.sin(a * 3 + 1) + .03 * Math.sin(a * 7 + 2) + .015 * Math.sin(a * 13);
  const volM = () => once('vol', () => { const N = 72, L = [0, .02, .04, .054, .062, .068, .072, .076, .082, .09, .10, .115, .13, .15, .17, .19, .21, .23, .25, .262], o = { a: [], n: [], c: [], i: [] }, pt = (r, a) => { const rr = r > VO.rr ? VO.rr + (r - VO.rr) * vr(a) : r, rim = Math.exp(-(((r - VO.rr) / .012) ** 2)), z = cone(Math.min(r, VO.rf)) + rim * .0025 * Math.sin(a * 5 + 1) + (r > VO.rr && r < .245 ? .0042 * Math.sin(a * 9 + 2.4 * Math.sin(r * 26)) * Math.sin((r - VO.rr) / (.245 - VO.rr) * Math.PI) : 0) - (r > VO.rf ? .003 : 0); return [Math.cos(a) * rr, Math.sin(a) * rr, z]; };
    for (const r of L) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, p = pt(r, a), q = pt(r + .002, a), s = pt(r, a + .02), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], n = r ? P.V.norm(P.V.cross(u, v)) : [0, 0, 1], h = clamp(p[2] / VO.h, 0, 1), hot = r < VO.rr ? 1 : clamp((h - .72) * 3.2, 0, 1), w = .8 + .25 * Math.sin(a * 9 + r * 70), c = [mix(.050, .10, hot) * w, mix(.040, .034, hot) * w, mix(.038, .025, hot) * w, .85]; if (r > .21) { const g = clamp((r - .21) / .035, 0, 1); c[0] = mix(c[0], .016, g); c[1] = mix(c[1], .013, g); c[2] = mix(c[2], .011, g); } o.a.push(...p); o.n.push(...n); o.c.push(...c); }
    for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < N; i++) { const b = j * (N + 1) + i, d = b + N + 1; o.i.push(b, d, b + 1, b + 1, d, d + 1); }
    const rocks = []; for (let i = 0; i < 46; i++) { const a = i * 2.39996 + .3, r = .236 + .03 * ((i * 7) % 10) / 10, s = .007 + .013 * ((i * 37) % 17) / 17, m = globe(2, (x, y, z) => { const g = .7 + .3 * Math.sin(x * 4 + i) * Math.sin(y * 5); return [.058 * g, .046 * g, .042 * g, .85]; }, (x, y, z) => s * (.82 + .18 * Math.sin(x * 3 + i) * Math.sin(y * 4 + i * 2) + .12 * Math.sin(z * 5 + i))); const px = Math.cos(a) * r * vr(a), py = Math.sin(a) * r * vr(a), pz = cone(Math.min(r, VO.rf)) + s * .25; for (let j = 0; j < m.a.length; j++) m.a[j] += [px, py, pz][j % 3]; rocks.push(m); } return G.mesh(join(o, ...rocks)); });
  const lavaM = () => once('lava', () => { const o = { a: [], n: [], c: [], i: [] }, C = [.55, .10, .012, .35]; for (const [a0, r1, w0, wob] of [[-1.9, .215, .011, .9], [-.7, .165, .008, -.7], [.9, .19, .009, .8], [2.5, .20, .010, -1]]) { const n = 22, b = o.a.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, r = mix(VO.rr - .012, r1, t), a = a0 + wob * .16 * Math.sin(t * 5), w = w0 * (1 - .55 * t) * (1 + .25 * Math.sin(t * 17)) * (i === n ? .25 : 1); for (const s of [-1, 0, 1]) { const rr = r > VO.rr ? VO.rr + (r - VO.rr) * vr(a) : r, x = Math.cos(a) * rr - Math.sin(a) * s * w, y = Math.sin(a) * rr + Math.cos(a) * s * w; o.a.push(x, y, cone(r) + (s ? .0015 : .0075) * (1 - .6 * t)); o.n.push(-Math.sin(a) * s * .7 + Math.cos(a) * .2, Math.cos(a) * s * .7 + Math.sin(a) * .2, .7); o.c.push(...C); } if (i < n) for (const s of [0, 1]) { const p = b + i * 3 + s; o.i.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); } } } return G.mesh(o); });
  const poolM = () => once('pool', () => { const o = { a: [], n: [], c: [], i: [] }, N = 48, M = 14; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, r = j / M, x = Math.cos(a) * r, y = Math.sin(a) * r, v = Math.sin(x * 7 + 2.2 * Math.sin(y * 5)) * Math.sin(y * 8 + 2 * Math.sin(x * 6)), k = clamp((v - .12) * 5, 0, 1); o.a.push(x, y, .05 * k); o.n.push(0, 0, 1); o.c.push(mix(.62, .04, k), mix(.13, .012, k), mix(.015, .008, k), mix(.3, .8, k)); if (j < M && i < N) { const b = j * (N + 1) + i, d = b + N + 1; o.i.push(b, d, b + 1, b + 1, d, d + 1); } } return G.mesh(o); });
  const bombM = () => once('bomb', () => G.mesh(globe(2, (x, y, z) => Math.sin(x * 5) * Math.sin(y * 6 + 1) * Math.sin(z * 5) > .1 ? [1, .4, .08, .4] : [.12, .05, .035, .8], (x, y, z) => .8 + .22 * Math.sin(x * 4 + 1) * Math.sin(y * 5) + .1 * Math.sin(z * 7))));
  let bombs = [], vt = 0, shook = 0;
  const angry = () => md() === 'volcano' && vt > 6.6, stirring = () => md() === 'volcano' && vt > 5.4;
  function volcano(dt, m) {
    if (md() !== 'volcano') { bombs = []; return; } const k = S.hole, c = HOLES[k].cup, was = vt; vt += dt; if (m.onDrop && vt < 5.4) vt = 5.4;
    if (was < 5.4 && vt >= 5.4) { snd.noise(.22, 160, 1.3, { type: 'lowpass', atk: .5, to: 90 }); if (S.phase === 'aim' && mine()) U.say('It’s about to go', 1000); } if (vt > 5.4 && vt < 6.6) shook = (vt - 5.4) / 1.2; else shook = Math.max(0, shook - dt * 1.5);
    if (was < 6.6 && vt >= 6.6) { snd.noise(.34, 420, .8, { type: 'lowpass', to: 90 }); snd.tone(.2, 70, .6, { to: 34 }); flash = Math.max(flash, .5); for (let i = 0; i < 26; i++) { const a = R() * 6.2832, v = .18 + R() * .55; bombs.push({ x: c[0], y: c[1], z: cupZ(k) + .01, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.3 + R() * 1.3, s: .006 + R() * .009, q: [0, 0, 0, 1], w: [R() * 20 - 10, R() * 20 - 10, 0], t: -R() * .55, h: 1, sq: 0 }); } }
    if (vt >= 7.7) vt = 0; const b = S.b; if (angry() && b.ph === 'roll') { const dx = b.x - c[0], dy = b.y - c[1], d = Math.hypot(dx, dy); if (d < VO.rf && d > .01 && b.over !== true) { b.vx += dx / d * 4 * dt; b.vy += dy / d * 4 * dt; } }
    for (const p of bombs) { p.t += dt; if (p.t < 0) continue; p.vz -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.h = Math.max(0, p.h - dt * .42); p.sq = Math.max(0, p.sq - dt * 6); p.q = qTurn(p.q, p.w, dt); const g = inPoly(p.x, p.y, HOLES[k].out) ? hgt(k, p.x, p.y) : -.02; if (p.z < g + p.s * .7) { p.z = g + p.s * .7; if (p.vz < -.35) { snd.noise(.03, 700, .05, { type: 'lowpass' }); p.sq = 1; } p.vz *= -.36; p.vx *= .6; p.vy *= .6; p.w = p.w.map(v => v * .5); } } bombs = bombs.filter(p => p.t < 3.2);
  }
  /** a ball that drops in while it erupts comes straight back out */
  function spat() { const b = S.b, k = S.hole, c = HOLES[k].cup, a = Math.atan2(S.from[1] - c[1], S.from[0] - c[0]); let to = S.from; for (const d of [.62, .52, .42, .34]) { const x = c[0] + Math.cos(a) * d, y = c[1] + Math.sin(a) * d; if (inPoly(x, y, HOLES[k].out) && !wet(k, x, y) && clear(k, x, y, x + .02, y)) { to = [x, y]; break; } } b.ph = 'fly'; b.t = 0; b.over = false; b.f0 = [c[0], c[1], cupZ(k)]; b.f1 = [to[0], to[1], hgt(k, ...to)]; S.phase = 'fly'; S.t = 0; snd.noise(.3, 500, .3, { type: 'lowpass', to: 120 }); snd.tone(.14, 300, .5, { to: 900, type: 'triangle' }); U.say('Spat out', 1300, true); }
  function flying(dt) { const b = S.b; b.t += dt; const f = clamp(b.t / .85, 0, 1); b.x = mix(b.f0[0], b.f1[0], f); b.y = mix(b.f0[1], b.f1[1], f); b.z = mix(b.f0[2], b.f1[2], f) + .42 * 4 * f * (1 - f); b.q = qTurn(b.q, [9, 5, 0], dt); if (f >= 1) { b.z = null; snd.noise(.2, 500, .07, { type: 'lowpass' }); rested(); } }
  // the hedgehog: curled he is a ball of spines, awake he has a face and feet
  const spine = (n, d, r, l, w, out) => { const u = P.V.norm(P.V.cross(d, Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), v = P.V.cross(d, u), tip = n.map((q, i) => q + d[i] * l), b = out.a.length / 3; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = [0, 1, 2].map(j => u[j] * Math.cos(a) + v[j] * Math.sin(a)); out.a.push(...n.map((q, j) => q + s[j] * w)); out.n.push(...P.V.norm(s.map((q, j) => q * .7 + d[j] * .7))); out.c.push(.12, .06, .032, .7); out.a.push(...n.map((q, j) => q + d[j] * l * .55 + s[j] * w * .55)); out.n.push(...P.V.norm(s.map((q, j) => q * .7 + d[j] * .7))); out.c.push(.36, .22, .12, .7); } out.a.push(...tip); out.n.push(...d); out.c.push(.86, .76, .60, .6); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; out.i.push(b + i * 2, b + j * 2, b + i * 2 + 1, b + i * 2 + 1, b + j * 2, b + j * 2 + 1, b + i * 2 + 1, b + j * 2 + 1, b + 8); } };
  const fib = n => Array.from({ length: n }, (_, i) => { const z = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - z * z), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const curlM = () => once('curl', () => { const o = { a: [], n: [], c: [], i: [] }; for (const d of fib(230)) { const k = P.V.norm([d[0] + .25 * Math.sin(d[1] * 40), d[1] + .25 * Math.sin(d[2] * 37), d[2] + .2 * Math.sin(d[0] * 31)]); spine(d.map(v => v * .72), k, 0, .34, .075, o); } return G.mesh(join(globe(3, [.10, .05, .03, .9], () => .78), o)); });
  const hogM = () => once('hog', () => {
    const T = [.62, .42, .26, .8], T2 = [.78, .60, .42, .8], K = [.02, .015, .015, .08], dot = (r, p, c) => { const m = globe(2, c, () => r); for (let i = 0; i < m.a.length; i++) m.a[i] += p[i % 3]; return m; }, o = { a: [], n: [], c: [], i: [] };
    for (const d of fib(330)) { if (d[2] < -.12 + .25 * Math.max(0, d[0]) || d[0] > .55) continue; const p = [d[0] * .90 - .18, d[1] * .70, d[2] * .62 + .56], k = P.V.norm([d[0] * .7 - .62, d[1] * .9, d[2] * .9 + .1]); spine(p, k, 0, .36, .062, o); }
    return { body: G.mesh(join(clay([[[-.35, 0, .52], [.15, 0, .5], .52, .5, [.16, .085, .045, .9]], [[-.3, 0, .32], [.35, 0, .34], .42, .36, T]], .062, .09), o)), head: G.mesh(join(clay([[[0, 0, 0], [.22, 0, -.01], .40, .32, T], [[.25, 0, -.05], [.66, 0, -.12], .25, .10, T2], [[-.02, .33, .20], [-.02, .43, .30], .13, .12, T], [[-.02, -.33, .20], [-.02, -.43, .30], .13, .12, T]], .052, .08, (x, y, z, c) => x < .0 && x > -.2 && Math.abs(y) > .36 && z > .12 && x > -.05 ? [.72, .36, .30, .7] : c), dot(.098, [.77, 0, -.11], K), dot(.082, [.36, .20, .185], K), dot(.082, [.36, -.20, .185], K), dot(.027, [.40, .225, .255], [.95, .95, .95, .2]), dot(.027, [.40, -.175, .255], [.95, .95, .95, .2]))), foot: G.mesh(clay([[[0, 0, .1], [.12, 0, .07], .11, .09, T2]], .04, .04)) }; });
  const appleM = () => once('apple', () => { const m = globe(3, (x, y, z) => { const g = clamp((z - .55) * 1.6, 0, 1) * .5 + .08 * Math.sin(Math.atan2(y, x) * 9); return [mix(.62, .72, g), mix(.045, .42, g), mix(.03, .08, g), .18]; }, (x, y, z) => 1 - .34 * Math.exp(-(((z - 1) / .13) ** 2)) - .15 * Math.exp(-(((z + 1) / .13) ** 2)) - .06 * z * z + (z < 0 ? .05 * z : 0)); return G.mesh(join(m, lathe([[.05, .55, [.10, .055, .025, .8]], [.035, 1.12, [.13, .07, .03, .8]], [0, 1.13]], 8), { a: [0, 0, .95, .30, .16, 1.10, .62, .06, 1.02, .30, -.10, 1.05], n: [0, 0, 1, 0, .4, .9, .3, 0, .95, 0, -.4, .9], c: Array(4).fill([.10, .30, .05, .4]).flat(), i: [0, 2, 1, 0, 3, 2] })); });
  /** three apples on a green, one of them not far from the cup */
  function apples(k) { const h = HOLES[k], L = h.path, A = [], free = (x, y) => inPoly(x, y, h.out) && !wet(k, x, y) && clear(k, x, y, x + .02, y) && clear(k, x, y, x - .02, y) && Math.hypot(x - h.cup[0], y - h.cup[1]) > .15 && Math.hypot(x - h.tee[0], y - h.tee[1]) > .28 && A.every(q => Math.hypot(q.x - x, q.y - y) > .2); for (const [f, s] of [[.42, .55], [.66, -.6], [.93, .5]]) for (let j = 0; j < 14; j++) { const u = clamp(f + (j % 2 ? 1 : -1) * j * .025, .1, .98) * (L.length - 1), i = Math.min(L.length - 2, u | 0), t = u - i, dx = L[i + 1][0] - L[i][0], dy = L[i + 1][1] - L[i][1], l = Math.hypot(dx, dy), w = mix(L[i][2], L[i + 1][2], t) * s * (k % 2 ? -1 : 1), x = mix(L[i][0], L[i + 1][0], t) - dy / l * w, y = mix(L[i][1], L[i + 1][1], t) + dx / l * w; if (free(x, y)) { A.push({ x, y, on: true, t: 9 }); break; } } return A; }
  function eat(q) { q.on = false; q.t = 0; S.n = Math.max(0, S.n - 1); [0, .16, .32].forEach(t => snd.noise(.13, 1900, .05, { at: t, type: 'bandpass' })); snd.tone(.09, 620, .16, { type: 'triangle', to: 930, at: .1 }); U.say('An apple, one stroke off', 1400); bar(); }
  /** he has stopped rolling: up he gets, and off to the nearest apple he can see */
  function wake() { const b = S.b; b.ph = 'walk'; b.t = 0; b.vx = b.vy = 0; b.left = .34; b.yaw = b.hx == null ? 0 : Math.atan2(b.hy, b.hx); S.phase = 'walk'; let m = 1.1; b.to = null; for (const q of S.ap || []) { const d = Math.hypot(q.x - b.x, q.y - b.y); if (q.on && d < m && clear(S.hole, b.x, b.y, q.x, q.y)) { m = d; b.to = q; } } snd.tone(.05, 1300, .06, { to: 1700, type: 'triangle' }); }
  function walking(dt) {
    const b = S.b, q = b.to; b.t += dt; if (b.t < .55) return; if (!q || b.done) { if (b.t > (b.done || .9)) { b.done = 0; if (U.on()) rested(); else advance(); } return; }
    const a = Math.atan2(q.y - b.y, q.x - b.x), da = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += clamp(da, -dt * 7, dt * 7); if (Math.abs(da) > .5) return; const d = Math.hypot(q.x - b.x, q.y - b.y), s = Math.min(.21 * dt, b.left, d); b.x += Math.cos(a) * s; b.y += Math.sin(a) * s; b.left -= s; b.go = (b.go || 0) + s; if (Math.floor(b.go / .035) !== Math.floor((b.go - s) / .035)) snd.noise(.02, 2600, .02);
    const c = HOLES[S.hole].cup; if (Math.hypot(b.x - c[0], b.y - c[1]) < CR * .8) { dropped(); U.say('He walked in', 1500, true); return; } if (d < .045) { eat(q); b.done = b.t + .75; } else if (b.left <= 1e-5) b.done = b.t + .35;
  }
  function drawBall(show, z) {
    const b = S.b, k = S.hole, way = md();
    if (way === 'square') { if (!show) return; if (b.ph === 'drop') { G.draw(dieM(), pose([b.x, b.y, z + .002], b.Q || [0, 0, 0, 1], CUBE), { shine: .9 }); return; } const d = diePose(b); G.draw(dieM(), pose([d.x, d.y, hgt(k, b.x, b.y) + d.z], d.q, CUBE), { shine: .9 }); return; }
    if (way === 'hog') {
      for (const q of S.ap || []) { q.t += .016; const s = q.on ? 1 : clamp(1 - Math.floor(q.t / .16 + 1) * .3, 0, 1); if (s > 0) G.draw(appleM(), pose([q.x, q.y, hgt(k, q.x, q.y) + .0205 * s], qAxis(.3, .2, .93, q.x * 40), .0225 * s), { shine: .9 }); } if (!show) return; const up = b.ph === 'rest' || b.ph === 'walk'; b.up = mix(b.up == null ? 1 : b.up, up ? 1 : 0, up ? .16 : .5); const g = hgt(k, b.x, b.y), u = b.up, w = b.ph === 'walk' && b.go && !b.done && b.to ? 1 : 0;
      if (u < .55) { G.draw(curlM(), pose([b.x, b.y, (b.ph === 'drop' ? z : g + .037 * (1 - u * .3)) + .002], b.q, .038 * (1 + u * .25)), { shine: .4 }); return; }
      if (b.ph === 'rest') { const A = aimNow(), a = A && A.a != null ? A.a : toCup(); if (b.yaw == null) b.yaw = a; const d = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += d * .12; } const Q = hogM(), K = .043 * (.7 + .3 * u), ph = (b.go || 0) * 90, br = 1 + .02 * Math.sin(time * 3.2), q = P.qMul(qAxis(0, 0, 1, b.yaw + (b.t < .55 && b.ph === 'walk' ? .5 * Math.sin(b.t * 11) : 0)), qAxis(1, 0, 0, w * .07 * Math.sin(ph))), ca = Math.cos(b.yaw), sa = Math.sin(b.yaw); G.draw(Q.body, pose([b.x, b.y, g + .001 + w * .0012 * Math.abs(Math.sin(ph)) + (b.done ? .0015 * Math.sin(b.t * 26) : 0)], q, K * br), { shine: .5 }); { const look = b.ph === 'rest' ? .62 + .22 * Math.sin(time * .9) : b.done ? -.25 + .12 * Math.sin(b.t * 24) : w ? .3 : .7, side = b.ph === 'rest' ? .35 * Math.sin(time * .7) * Math.sin(time * .23) : 0; G.draw(Q.head, pose([b.x + ca * .46 * K, b.y + sa * .46 * K, g + .54 * K + w * .0012 * Math.abs(Math.sin(ph))], P.qMul(qAxis(0, 0, 1, b.yaw + side), qAxis(0, 1, 0, -look)), K), { shine: .6 }); }
      for (const [fx, fy, o] of [[.42, .3, 0], [.42, -.3, 3.14], [-.42, .32, 3.14], [-.42, -.32, 0]]) { const s = w * Math.sin(ph + o), x = (fx + s * .16) * K, y = fy * K; G.draw(Q.foot, pose([b.x + ca * x - sa * y, b.y + sa * x + ca * y, g + w * Math.max(0, Math.cos(ph + o)) * .003], qAxis(0, 0, 1, b.yaw), K), { shine: .3 }); } return;
    }
    if (show) G.draw(ballM, pose([b.x, b.y, z], b.q, BR), { shine: 1.3 });
  }
  function drawVolcano(k, kick) { const c = HOLES[k].cup, z = hz(...c, k), hot = 1 + .5 * kick + 1.6 * (angry() ? 1 : 0) + .9 * shook, j = shook * .0022, at = [c[0] + j * Math.sin(time * 61), c[1] + j * Math.sin(time * 53), z + j * Math.sin(time * 71)], I = [0, 0, 0, 1]; G.draw(volM(), pose(at, I), { shine: .35, rock: .5, seed: 3 }); const f = .8 + .2 * Math.sin(time * 2.1); G.draw(lavaM(), pose(at, I), { emis: [.62 * hot * f, .10 * hot * f, .006 * hot], shine: .4 }); G.draw(poolM(), pose([c[0], c[1], at[2] + VO.h - .0095 + .003 * shook * Math.sin(time * 30)], qAxis(0, 0, 1, time * .25), .0605), { emis: [.55 * hot, .11 * hot, .008 * hot], shine: .3 }); for (const p of bombs) if (p.t > 0) { const h = p.h, M = pose([p.x, p.y, p.z], p.q, p.s * clamp((3.2 - p.t) * 2, 0, 1) * (1 + .3 * p.sq)); G.draw(bombM(), M, { emis: [.95 * h * h, .19 * h * h, .015 * h], shine: .5 }); } }
  let time = 0, flash = 0, drag = null, rumble = 0, view = null, splash = [];
  const ball0 = k => ({ x: HOLES[k].tee[0], y: HOLES[k].tee[1], vx: 0, vy: 0, q: [0, 0, 0, 1], ph: 'rest', t: 0, over: false, in: 1 });
  const fresh = () => ({ hole: holes()[0], idx: 0, line: null, pw: 0, ap: null, made: 0, putts: 0, turn: 0, cards: [Array(9).fill(0), Array(9).fill(0)], n: 0, done: [false, false], b: ball0(holes()[0]), from: null, phase: 'aim', t: 0, best: bestGet(), think: null, gen: null, plan: null, aim: null, wait: 0 });
  const bestK = () => 'golf-best-' + (md() === 'nine' ? '' : md() + '-') + U.challenge, chTag = (s = '', i = 0) => { const c = i || U.challenge === 'normal' ? '' : U.challenge[0].toUpperCase() + U.challenge.slice(1); return s && c ? s + ' · ' + c : s || c; };
  function bestGet() { const v = keep.get(bestK()); return +(v !== null ? v : U.challenge === 'normal' && md() === 'nine' ? keep.get('golf-best') : 0) || 0; }   /* the old single best counts as Normal's */
  function chSet() { GK = U.on() && CHL[U.ch()] || CHL[1]; MX = U.on() && WAYS[md()] || null; if (MX) MX.sd = R() * 99; }   /* a change in the menu waits for the next hole, so both players play each hole alike */
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && S.b.ph === 'rest' && !me().cpu && !U.open();
  const toCup = () => { const c = target(S.hole, S.b.x, S.b.y).p; return Math.atan2(c[1] - S.b.y, c[0] - S.b.x); };
  function bar() {
    if (!U.on()) return; const p = parOf(S.hole); if (U.free) { U.bar([{ name: 'You', big: S.made, small: `in, of ${S.putts} putts · hole ${S.idx + 1}${chTag() ? ' · ' + chTag() : ''}` }]); U.hint(''); return; }
    U.bar(U.who.map((w, i) => ({ name: w.name, big: total(i) + (i === S.turn && S.phase !== 'over' ? S.n : 0), small: S.phase === 'over' ? chTag(toPar(i), i) : i === S.turn ? `Hole ${S.idx + 1} · par ${p}${S.n ? ` · ${S.n} so far` : ''}${chTag() ? ' · ' + chTag() : ''}` : toPar(i), on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(giOn || S.phase !== 'aim' || me().cpu || S.idx > 0 || S.n ? '' : U.touch ? 'Pull back from the ball and let go to putt: the further, the harder. The drifting specks show which way the green falls.' : 'Point where to putt, hold the button and let go in the gold. ← → and Space work too.');
  }
  function start() { U.root.style.setProperty('--sy', 'calc(var(--it,0px) + 98px)'); chSet(); S = fresh(); if (md() === 'hog') S.ap = apples(S.hole); vt = 0; bombs = []; drag = null; view = null; intro(S.hole); bar(); if (U.mode === 'two') setTimeout(() => U.on() && U.say(U.who[0].name, 1000), 2400); }
  function stop() { GK = CHL[1]; MX = null; S = fresh(); bombs = []; pk.hidden = true; drag = null; gi.classList.remove('on'); giOn = false; clearTimeout(giT); }
  /** a putt: a = which way, v = how fast (meters a second) */
  function putt(a, v) { if (S.phase !== 'aim' || S.b.ph !== 'rest') return; const b = S.b; S.from = [b.x, b.y]; b.vx = Math.cos(a) * clamp(v, .05, MAXV); b.vy = Math.sin(a) * clamp(v, .05, MAXV); b.ph = 'roll'; b.over = false; b.in = 0; b.t = 0; b.T0 = time; b.tr = 0; b.tn = 0; b.seen = 0; S.phase = 'roll'; S.t = 0; if (U.on()) S.n++; S.putts++; S.line = null; S.pw = 0; drag = null; U.hint(''); gi.classList.remove('on'); bar(); snd.wake(); snd.tone(.22, 1750, .045, { type: 'triangle', to: 1300 }); snd.noise(.12, 4200, .025); }
  let sandT = 0;
  function ev(k, s) {
    const g = clamp(s / 1.5, 0, 1);
    if (k === 'clonk') { snd.noise(.05 * g + .02, 1500, .03, { type: 'bandpass' }); snd.tone(.03 * g + .01, 420 + 60 * R(), .03, { type: 'triangle' }); }
    else if (k === 'wall' || k === 'post' || k === 'hedge') { if (g < .03) return; if (k === 'post') { snd.tone(.14 * g + .02, 1320, .09, { type: 'triangle', to: 1180 }); snd.tone(.06 * g, 2640, .05); } else { snd.noise(.25 * g + .03, k === 'hedge' ? 900 : 380, .06, { type: 'lowpass', to: 140 }); snd.tone(.10 * g, k === 'hedge' ? 300 : 170, .07, { to: 110 }); } }
    else if (k === 'lantern') { snd.tone(.18 * g + .04, 880, .12, { type: 'triangle', to: 820 }); snd.tone(.08 * g, 1760, .08); }
    else if (k === 'sand') { if ((sandT -= 1 / 240) < 0) { sandT = .07; snd.noise(.03 * g + .01, 1800, .06, { type: 'bandpass' }); } }
    else if (k === 'lip') { snd.tone(.12, 760, .05, { type: 'triangle', to: 520 }); snd.noise(.08, 2600, .03); } else if (k === 'rattle') { snd.noise(.14, 2400, .03, { at: .02 }); }
  }
  function dropped() {
    if (angry()) return spat(); const b = S.b; b.ph = 'drop'; b.t = 0; S.phase = 'show'; S.t = 0; S.n = Math.max(1, S.n); if (U.free) { S.made++; bar(); }
    snd.tone(.20, 430, .08, { type: 'triangle', to: 300 }); for (let k = 0; k < 3; k++) snd.noise(.16 - k * .04, 2200 - k * 300, .03, { at: .05 + k * .07 }); if (!U.on()) return;
    const p = parOf(S.hole), d = S.n - p, name = S.n === 1 ? 'Hole in one!' : d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : `${S.n} strokes`;
    flash = d < 0 ? 1 : .4; if (d <= 0) for (let j = 0; j < (d < 0 ? 5 : 3); j++) snd.tone(.10, 523 * Math.pow(2, [0, 4, 7, 12, 16][j] / 12), .25, { at: .25 + j * .08, type: 'triangle' });
    U.say(name, 1400, d < 0); if (U.touch && navigator.vibrate && !me().cpu) navigator.vibrate(d < 0 ? [20, 40, 30] : 18);
  }
  function wetBall() { const b = S.b; b.ph = 'splash'; b.t = 0; S.phase = 'show'; S.t = 0; splash.push({ x: b.x, y: b.y, t: 0 }); snd.noise(.22, 900, .18, { type: 'lowpass', to: 300 }); snd.tone(.10, 220, .14, { to: 90 }); snd.noise(.08, 3000, .25, { at: .08 }); if (U.on()) { S.n++; U.say('Splash · one stroke added', 1500); bar(); } }
  function advance() {   // this player is done with the hole: the next one, or the next hole
    const i = S.turn; if (!U.on()) { S.hole = (S.hole + 1) % 9; S.b = ball0(S.hole); S.phase = 'aim'; S.think = S.gen = null; return; }
    if (U.free) { S.b = ball0(S.hole); S.n = 0; S.phase = 'aim'; S.line = null; if (md() === 'hog') S.ap = apples(S.hole); bar(); return; }
    S.cards[i][S.hole] = S.n; S.done[i] = true; S.n = 0; const two = U.who.length > 1;
    if (two && !S.done[1 - i]) { S.turn = 1 - i; if (md() === 'hog') S.ap = apples(S.hole); S.b = ball0(S.hole); S.phase = 'aim'; S.think = S.gen = null; bar(); U.say(me().you ? 'Your turn' : me().name, 1100); return; }
    if (S.idx >= holes().length - 1) { S.phase = 'over'; if (!two && (!S.best || total(0) < S.best)) { S.best = total(0); keep.set(bestK(), S.best); } bar(); if (two) U.say(won(), 2600, true); else U.say(`${total(0)} strokes`, 2000, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, two ? 1800 : 900); return; }
    S.hole = holes()[++S.idx]; chSet(); if (md() === 'hog') S.ap = apples(S.hole); vt = 0; S.done = [false, false]; S.turn = 0; S.b = ball0(S.hole); S.phase = 'aim'; S.think = S.gen = null; bar(); intro(S.hole); if (two) setTimeout(() => U.on() && S.phase === 'aim' && U.say(me().you ? 'Your turn' : me().name, 1000), 2400);
  }
  function rested() {   // the ball has stopped short of the cup
    const b = S.b; if (md() === 'hog' && b.ph === 'roll') return wake(); b.ph = 'rest'; b.vx = b.vy = 0; S.think = S.gen = null; S.line = null; if (MX) MX.sd = R() * 99; if (md() === 'square' && b.Q && top(b.Q) === 6 && S.n) { S.n--; U.say('Six on top, that one’s free', 1500); snd.tone(.12, 660, .16, { type: 'triangle' }); snd.tone(.12, 990, .2, { type: 'triangle', at: .12 }); }
    if (U.on() && !U.free && S.n >= MAXS) { S.phase = 'show'; S.t = 0; b.picked = true; U.say('Picked up', 1100); return; }
    S.phase = 'aim'; if (U.motion.on) U.motion.center(); bar();
  }
  function cpu(m, dt) {   // the computer reads the green (well or less well), works out a line and a pace, then putts on a beat (or when the lantern is out of the way)
    const auto = !U.on(), E = auto ? LV.auto : LV[U.level] || LV.normal, b = S.b, sw = HOLES[S.hole].swing;
    if (S.think == null) { S.think = auto ? 1.2 + R() * 1.4 : .8 + R() * .8; S.gen = solver(S.hole, b.x, b.y, 1 + gauss() * E.read); S.plan = null; S.wait = 0; }
    if (S.gen) { const r = S.gen.next(); if (r.done) { S.gen = null; const p = r.value || { a: toCup(), v: 1 }; S.plan = { a: p.a + gauss() * E.ang, v: p.v * (1 + gauss() * E.pow), a0: p.a, v0: p.v }; } }
    S.think -= dt; if (md() === 'volcano' && S.plan && S.think < .3 && vt > 3.6) S.think = .3; if (S.plan) S.aim = { a: S.plan.a, v: S.plan.v }; if (!S.plan || S.think > 0) return;
    if (sw) { S.wait += dt; const r = roll(S.hole, b.x, b.y, S.plan.a0, S.plan.v0, HOLES[S.hole].cup, 1, time, 3); if (r.hit && S.wait < 6) return; }
    else if (S.think > -.8 && !m.onKick) return;
    const p = S.plan; S.think = null; S.plan = null; S.aim = null; putt(p.a, p.v);
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); S.t += dt; const b = S.b; b.in = Math.max(0, b.in - dt * 2); for (const s of splash) s.t += dt; splash = splash.filter(s => s.t < 1.6); volcano(dt, m); { const show = U.free && mine() && !U.open() && !drag && !S.pw; if (pk.hidden === show) pk.hidden = !show; }
    if (U.open() && U.on() && S.phase === 'aim') return;
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'roll') {
      const n = Math.max(2, Math.ceil(dt * 240)), h = dt / n; let e = ''; for (let k = 0; k < n; k++) { e = step(b, h, 1, ev, S.hole, b.T0 + b.t + k * h); if (e) break; } b.t += dt;
      const sp = Math.hypot(b.vx, b.vy); b.q = qTurn(b.q, [-b.vy / BR, b.vx / BR, 0], dt); if ((rumble -= dt) < 0 && sp > .25) { rumble = .09; snd.noise(.035 * clamp(sp, 0, 1.5), 260, .12, { type: 'lowpass', atk: .03 }); }
      if (md() === 'hog') { if (sp > .06) { b.hx = b.vx / sp; b.hy = b.vy / sp; } for (const q of S.ap || []) if (q.on && Math.hypot(q.x - b.x, q.y - b.y) < .046) eat(q); }
      if (e === 'cup') dropped(); else if (e === 'water') wetBall(); else if (e === 'stop' || b.t > 14) rested();
    } else if (S.phase === 'walk') walking(dt); else if (S.phase === 'fly') flying(dt); else if (S.phase === 'show') {
      if (b.ph === 'drop' || b.ph === 'splash') b.t += dt;
      if (S.t > 1.5) { if (b.ph === 'splash') { S.b = ball0(S.hole); S.b.x = S.from[0]; S.b.y = S.from[1]; if (U.on() && !U.free && S.n >= MAXS) { S.b.picked = true; S.phase = 'show'; S.t = 0; U.say('Picked up', 1100); return; } S.phase = 'aim'; S.think = S.gen = null; bar(); } else advance(); }
    }
  }
  // ---- the picture: the hole in play framed on the screen, the camera easing from hole to hole
  const FR = HOLES.map((h, k) => h.out.filter((p, i) => i % 5 === 0).map(p => [p[0], p[1], hz(p[0], p[1], k)]));
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), bt = I.b + (on ? 10 : 4), w = W - I.l - I.r, hh = H - t - bt, k = S.hole, hl = HOLES[k], b = S.b;
    const P = FR[k].map(p => RM.pic(p[0], p[1], p[2])); P.push(RM.pic(hl.cup[0], hl.cup[1], cupZ(k) + .47), RM.pic(b.x, b.y, hgt(k, b.x, b.y)));
    let x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])); const pad = on ? .025 : .06; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    let s = Math.min(w / (x1 - x0), hh / (y1 - y0)); s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty));
    const cx = I.l + w / 2 - s * (x0 + x1) / 2, cy = t + hh / 2 + s * (y0 + y1) / 2;
    const want = { s, cx, cy }; if (!view) view = want; const kk = 1 - Math.exp(-(m.dt || .016) * 2.2); view = { s: Math.exp(mix(Math.log(view.s), Math.log(want.s), kk)), cx: mix(view.cx, want.cx, kk), cy: mix(view.cy, want.cy, kk) };
    const vs = Math.max(view.s, W / (2 * CAM.tx), H / (2 * CAM.ty)); RM.look(vs * (1 + .002 * (m.kick || 0)), clamp(view.cx, W - vs * CAM.tx, vs * CAM.tx), clamp(view.cy, H - vs * CAM.ty, vs * CAM.ty), 0);
  }
  const zb = b => b.z != null ? b.z + BR : b.ph === 'drop' ? cupZ(S.hole) + BR - .07 * ease(clamp(b.t / .25, 0, 1)) : b.ph === 'splash' ? hgt(S.hole, b.x, b.y) - .03 + BR - .05 * ease(clamp(b.t / .4, 0, 1)) : hgt(S.hole, b.x, b.y) + BR - (b.over === true ? (b.fz || 0) : 0);
  /** the aim: the speed a pull, keys or a plan stand for, as dots along the line as far as it would roll on the flat */
  const flatRun = v => { let d = 0, s = v; while (s > .02) { const h = .02; d += s * h; s -= (ROLL + LIN * s) * GK.roll * h; } return d; };
  /** on Easy, the way your putt will really go: the roll worked out ahead over the slopes, as far as the cup */
  function easyRun(A) { const b = { x: S.b.x, y: S.b.y, vx: Math.cos(A.a) * A.v, vy: Math.sin(A.a) * A.v, over: false }, pts = [], h = 1 / 120; let d = 0, px = b.x, py = b.y;
    for (let i = 0; i < 1200; i++) { const e = step(b, h, 1, null, S.hole, time + i * h); d += Math.hypot(b.x - px, b.y - py); px = b.x; py = b.y; if (d >= .05) { d = 0; pts.push([b.x, b.y]); } if (e) { if (e === 'cup') pts.push([...HOLES[S.hole].cup]); break; } }
    return pts; }
  function aimNow() { if (drag && drag.a != null) return drag; if (S.aim) return S.aim; if (mine() && !U.touch && !U.motion.on && !drag) { const g = gold(); return { a: line(), v: S.pw ? vOf(S.pw) : g ? (g.a + g.b) / 2 : 1 }; } if (mine() && U.motion.on) return { a: toCup() - clamp(U.motion.tilt[0] / 24, -1, 1) * .45, v: null }; return null; }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, g = .22 + .35 * k + .22 * (m.bass || 0) + .7 * flash, b = S.b, hk = S.hole, hl = HOLES[hk];
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .035 * k, nearTex: near, near: 1, X: NEAR });
    const sw = HOLES[0].swing, lz = lantern(sw, time); G.lights = [[lz.x, sw.y, lz.z, .6, [2.2, 1.5, .8]], [-1.0, 1.6, 2.4, 1, [1.4, 1.1, .75]], [.9, 3.2, 2.4, 1, [1.4, 1.1, .75]], [-.6, 4.8, 2.4, 1, [1.3, 1.0, .7]], [1.2, .6, 2.4, 1, [1.3, 1.05, .72]]]; G.sky = [.10, .12, .20]; G.gnd = [.03, .06, .03];
    const show = !(b.ph === 'drop' && b.t > .3) && !(b.ph === 'splash' && b.t > .35), z = zb(b), cz = cupZ(hk), vol = md() === 'volcano'; if (vol) { G.lights[4] = [hl.cup[0], hl.cup[1], cz + .12, .03, [.10 + .16 * shook, .03 + .04 * shook, .006]]; if (angry()) G.lights[4][4] = [.5, .15, .02]; }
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
    if (vol) { G.flat(hl.cup[0] + .02, hl.cup[1] + .02, hz(...hl.cup, hk) + .0006, VO.rf * 1.13, VO.rf * 1.13, [0, 0, 0], .55, 'shade'); for (const p of bombs) if (p.t > 0 && inPoly(p.x, p.y, hl.out)) G.flat(p.x, p.y, hgt(hk, p.x, p.y) + .001, p.s * 1.3, p.s * 1.3, [0, 0, 0], .4); }
    if (S.ap && md() === 'hog') for (const q of S.ap) if (q.on) G.flat(q.x + .004, q.y + .006, hgt(hk, q.x, q.y) + .0008, .026, .023, [0, 0, 0], .5);
    if (show && b.ph === 'rest' || b.ph === 'roll' || b.ph === 'walk') { const r = BR * (md() === 'hog' ? 2 : md() === 'square' ? 1.7 : 1); G.flat(b.x + .006, b.y + .01, hgt(hk, b.x, b.y) + .0008, r * 1.25, r * 1.05, [0, 0, 0], .5); }
    G.flush(); G.solid();
    if (hide[hk]) G.draw(hide[hk], pose([0, 0, 0], I0), { al: 0, deep: true });
    if (!vol) G.draw(lipM, pose([hl.cup[0], hl.cup[1], cz + .0006], I0), { al: 0, deep: true });
    drawBall(show, z); if (vol) drawVolcano(hk, k);
    const q = qAxis(0, 1, 0, -lz.th), P0 = [sw.x, sw.y, sw.z]; G.draw(lanIron, pose(P0, q), { shine: .6 }); G.draw(lanGlass, pose(P0, q), { emis: [1.5 + .5 * k, 1.0 + .3 * k, .45], shine: .3 });
    const nearCup = b.ph === 'roll' && Math.hypot(b.x - hl.cup[0], b.y - hl.cup[1]) < .5 || b.ph === 'drop'; S.pinA = mix(S.pinA == null ? 1 : S.pinA, nearCup ? .2 : 1, .12);
    if (!vol) G.draw(pinM, pose([hl.cup[0], hl.cup[1], cz], qAxis(0, 0, 1, .25 * Math.sin(time * 1.1) + .08 * k), 1), { al: S.pinA, shine: .6 });
    if (mine() && U.touch && !drag && b.in <= 0 && !U.motion.on) { const p = G.at(b.x, b.y, hgt(hk, b.x, b.y) + .002), r = BR * RM.s / p[3] * (2 + .15 * Math.sin(time * 3)); G.spot(p[0], p[1], r, r * .8, [1, .85, .55], .45, 'ring'); }
    G.flush();
  }
  // ---- your hand: pull back from the ball, let go to putt
  const cv = U.cv, pull = (x, y) => { const z = hgt(S.hole, S.b.x, S.b.y) + BR, p = RM.hit(x, y, [0, 0, 1], z), p0 = RM.hit(drag.x, drag.y, [0, 0, 1], z), dx = p0[0] - p[0], dy = p0[1] - p[1], px = Math.hypot(x - drag.x, y - drag.y), f = clamp(px / (Math.min(G.W, G.H) * .42), 0, 1); return px < 14 ? { a: null } : { a: Math.atan2(dy, dx), v: .12 + (MAXV - .12) * Math.pow(f, 1.6), f }; };
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, a: null }; S.b.in = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'crosshair' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), p = pull(x, y); drag.a = p.a; drag.v = p.v; });
  cv.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), d = pull(x, y); drag = null; if (d.a == null) return; putt(d.a + gauss() * .002, d.v * (1 + gauss() * .01)); });
  cv.addEventListener('pointercancel', () => { drag = null; });
  // ---- point, hold, let go in the gold. The gold is worked out from the putt as it stands: the speeds that go in on this line, or that leave it closest
  const line = () => S.line == null ? toCup() : S.line, GOLD = [{ w: .17, near: .15 }, { w: .13, near: .11 }, { w: .055, near: .07 }, { w: .04, near: .05 }];
  /** the top of the bar on this putt: enough for nearly twice the way */
  const vTop = () => { const c = target(S.hole, S.b.x, S.b.y).p, D = Math.hypot(c[0] - S.b.x, c[1] - S.b.y) * 1.9 + .25; let v = Math.sqrt(2 * ROLL * GK.roll * D) + .14 * D; if (md() === 'volcano') v = Math.sqrt(v * v + 2.3 * GK.slope); if (md() === 'square') v *= 1.35; if (md() === 'hog') v *= 1.12; return clamp(v * 1.18, .9, MAXV); };
  const VT = { k: '', v: 1 }, vm = () => { const k = [S.hole, S.b.x, S.b.y, U.ch(), md()].join(); if (VT.k !== k) { VT.k = k; VT.v = vTop(); } return VT.v; }, vOf = p => .1 + (vm() - .1) * Math.pow(p, 1.1), pOf = v => Math.pow(clamp((v - .1) / (vm() - .1), 0, 1), 1 / 1.1);
  let gKey = '', gVal = null, gAt = -9;
  function gold() {
    const b = S.b, k = S.hole, key = [line().toFixed(4), b.x.toFixed(4), b.y.toFixed(4), k, U.ch(), md(), MX && MX.sd].join(); if (key === gKey || gVal && gVal.at === b.x + b.y * 9 && (S.pw || time - gAt < .045 && time >= gAt)) return gVal; gKey = key; gAt = time;
    const c = target(k, b.x, b.y).p, top = vm(), N = 26, at = i => .1 + (top - .1) * i / N, far = v => { const r = roll(k, b.x, b.y, line(), v, c, 1, null, 6); return r.cup ? -1 : r.water ? 9 : Math.hypot(r.x - c[0], r.y - c[1]); }, F = [9]; for (let i = 1; i <= N; i++) F.push(far(at(i)));
    let lo = 0, hi = -1, lim = 0; for (let i = 1; i <= N; i++) if (F[i] < 0) { let j = i; while (j < N && F[j + 1] < 0) j++; if (hi < lo || j - i > hi - lo) { lo = i; hi = j; } i = j; }
    let a, z; const edge = (p, q) => { for (let i = 0; i < 6; i++) { const m = (p + q) / 2; if (far(m) < lim) q = m; else p = m; } return q; };   /* p misses, q is good */
    let m = 1; for (let i = 2; i <= N; i++) if (F[i] < F[m]) m = i; if (hi < lo) { let best = null; if (F[m] < .5) for (let j = -7; j < 8; j++) { const v = at(m) + (top / N) * j / 8; if (far(v) < 0) best = v; } if (best) { a = edge(best - top / N, best); z = edge(best + top / N, best); } } else { a = edge(at(lo - 1), at(lo)); z = hi === N ? top : edge(at(hi + 1), at(hi)); }
    const inn = a != null; if (!inn) { if (F[m] > 8) return gVal = null; lim = F[m] + GOLD[U.ch()].near; let i = m, j = m; while (i > 1 && F[i - 1] < lim) i--; while (j < N && F[j + 1] < lim) j++; a = i > 1 ? edge(at(i - 1), at(i)) : at(1); z = j < N ? edge(at(j + 1), at(j)) : top; }
    const w = GOLD[U.ch()].w, mid = (pOf(a) + pOf(z)) / 2, half = Math.max(w, pOf(z) - pOf(a)) / 2, p0 = clamp(mid - half, .02, .99 - w), p1 = clamp(mid + half, p0 + w, 1); return gVal = { a, b: z, p0, p1, in: inn, at: b.x + b.y * 9 };
  }
  U.hold({ can: () => mine() && !U.motion.on && !drag, rate: 1.35, get label() { const g = !U.ch() && mine() && gold(); return g ? g.in ? 'This line goes in' : 'Hold' : 'Hold'; },
    point: (x, y) => { const p = RM.hit(x, y, [0, 0, 1], hgt(S.hole, S.b.x, S.b.y)), dx = p[0] - S.b.x, dy = p[1] - S.b.y; if (Math.hypot(dx, dy) > .06) S.line = Math.atan2(dy, dx); }, nudge: x => { S.line = line() - x * .55; S.b.in = 0; }, zone: () => { const g = gold(); return g ? [g.p0, g.p1] : null; }, lift: p => { S.pw = p; },
    go: p => { const g = gold(), a = line(); let v = vOf(p); if (g) { const m = (g.a + g.b) / 2, h = (g.b - g.a) * .42; v = p < g.p0 ? v * (m - h) / vOf(g.p0) : p > g.p1 ? v * (m + h) / vOf(g.p1) : m - h + 2 * h * (p - g.p0) / (g.p1 - g.p0); } S.pw = 0; putt(a, v); } });
  function key(e) { const k = e.key.toLowerCase(); if (U.free && S.phase !== 'over' && (k === 'n' || k === 'p' || k === 't')) { goTo(k); return true; } return false; }
  // ---- motion: tilt turns the line off the cup, a putting swing sets the pace
  function swing(s) { if (!mine() || drag) return; const t = s.early || s.tilt, a = toCup() - clamp(t[0] / 24, -1, 1) * .45; putt(a, .15 + (MAXV - .15) * Math.pow(s.power, 1.35)); }
  return U.api({ T: { get S() { return S; }, set line(a) { S.line = a; }, gold, goTo, vOf, pOf, apples, get vt() { return vt; }, set vt(v) { vt = v; }, putt, roll, solver, step, hgt, surf, target, HOLES, flatRun, get time() { return time; } }, frame(dt, m) { if (!G.size()) return; m.dt = dt; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok });
}
return { create, step, roll, solver, surf, target, clear, COURSE, HOLES };
})();
if (typeof window !== 'undefined') window.Golf = Golf;
if (typeof module !== 'undefined') module.exports = Golf;
