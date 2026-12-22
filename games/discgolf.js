'use strict';
/* Disc golf in a wooded park at golden hour, for the Games tab: six holes, each a fairway between oaks, maples, pines and birches to a
   chain basket on a pole. games/discgolf-<n>-base.jpg is hole n rendered from high behind its tees, -glow.jpg its lamps and the lit
   band of its basket alone, -near.jpg the basket's end sharp (loudbox-2/games3d/discgolf.py, built from Discgolf.COURSE dumped to
   discgolf-course.json, so the trees in the picture are the ones the disc meets). Pull back to aim and set the power, bow the pull to
   bank the throw (hyzer curves left, anhyzer right), let go to throw; pick a driver, a midrange or a putter. The disc flies with glide,
   turn, fade and wind, clips trees and kicks, and rattles into the chains. Alone (fewest throws), against the computer, two people
   taking turns here, or a friend at the party. Needs games/parlor.js. x right, y away down the hole, z up; meters. Each hole has its
   own frame: the long (back) tee at the origin. */
const Discgolf = (() => {
const { clamp, mix, ease, V, mul, view: look3, lens, pose, qMul, qAxis, lathe, globe, join, table, room } = Parlor, R = Math.random, GR = 9.81;
/** a small seeded random, so the course and every throw come out the same everywhere */
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ---- the course. path: the fairway's middle line [x, y, half width] from the long tee to the basket; front: how far along it the short
// tee is (Easy plays from there); trees: ones placed by hand [x, y, kind, size]; water: ponds { x, y, rx, ry, a }
const KIND = { oak: { tr: .34, cr: 4.6, cz: 7.2, ch: 3.9, h: 11.5 }, maple: { tr: .28, cr: 3.8, cz: 6.4, ch: 3.4, h: 10 }, pine: { tr: .26, cr: 2.9, cz: 8.6, ch: 6.8, h: 16 }, birch: { tr: .14, cr: 2.2, cz: 7.4, ch: 3.6, h: 11.5 } };
const COURSE = (() => {
  const H = [
    { name: 'The Gate', hint: 'Through the two oaks', par: 3, path: [[0, 0, 7], [0, 30, 6.5], [1, 57, 7]], front: 14, seed: 11, mix: ['oak', 'oak', 'maple', 'birch'], trees: [[-6.2, 27, 'oak', 1.1], [6.4, 29, 'oak', 1.05]] },
    { name: 'Hyzer Bend', hint: 'Lay it over: it bends left', par: 3, path: [[0, 0, 6.5], [-1, 30, 6], [-9, 50, 6], [-22, 63, 7]], front: 13, seed: 23, mix: ['maple', 'oak', 'pine', 'birch'], trees: [[6, 44, 'pine', 1.1], [-10, 33, 'maple', 1]] },
    { name: 'Lily Pond', hint: 'All carry over the water', par: 3, path: [[0, 0, 7], [2, 26, 8], [4, 50, 7]], front: 12, seed: 37, mix: ['birch', 'maple', 'oak', 'oak'], water: [{ x: 1, y: 26, rx: 13, ry: 7.5, a: .12 }], trees: [[-11, 40, 'birch', 1], [12, 38, 'maple', 1.05]] },
    { name: 'The Long Woods', hint: 'Two good throws and a putt', par: 4, path: [[0, 0, 6], [0, 40, 5.5], [5, 66, 5.5], [15, 88, 6.5]], front: 16, seed: 41, mix: ['pine', 'pine', 'oak', 'birch'], trees: [[-5, 52, 'pine', 1.05], [10, 58, 'pine', 1]] },
    { name: 'Island Green', hint: 'The basket sits by the water', par: 3, path: [[0, 0, 6.5], [3, 30, 6.5], [6, 58, 6]], front: 13, seed: 53, mix: ['maple', 'maple', 'oak', 'birch'], water: [{ x: 15.5, y: 50, rx: 8, ry: 13, a: -.2 }, { x: -9, y: 64, rx: 6, ry: 4.5, a: .4 }], trees: [[-6, 24, 'maple', 1]] },
    { name: 'Birch Alley', hint: 'Turn it right, then straight', par: 3, path: [[0, 0, 6], [8, 24, 5], [12, 46, 4.6], [12, 68, 6]], front: 14, seed: 67, mix: ['birch', 'birch', 'birch', 'oak'], trees: [[3, 38, 'birch', 1], [17, 30, 'birch', 1.1]] },
  ];
  const segD = (x, y, P) => { let d = 1e9, w = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey), 0, 1), q = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); if (q < d) { d = q; w = mix(a[2], b[2], t); } } return [d, w]; };
  const along = (P, s) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === P.length - 2) { const t = clamp(s / l, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]; } s -= l; } };
  const inW = (x, y, w, m = 0) => { const c = Math.cos(-w.a), s = Math.sin(-w.a), dx = x - w.x, dy = y - w.y, u = dx * c - dy * s, v = dx * s + dy * c; return (u / (w.rx + m)) ** 2 + (v / (w.ry + m)) ** 2 < 1; };
  const shape = (x, y, kind, s, seed) => { const k = KIND[kind]; return { x: +x.toFixed(2), y: +y.toFixed(2), kind, s: +s.toFixed(3), tr: +(k.tr * s).toFixed(3), cr: +(k.cr * s).toFixed(2), cz: +(k.cz * s).toFixed(2), ch: +(k.ch * s).toFixed(2), h: +(k.h * s).toFixed(2), seed }; };
  for (const h of H) {
    const P = h.path, L = P.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0), r = rng(h.seed * 977), T = [];
    h.len = Math.round(L); h.basket = [P[P.length - 1][0], P[P.length - 1][1]]; h.tees = [[0, 0, Math.atan2(P[1][1], P[1][0])], along(P, h.front)].map(t => t.map(v => +v.toFixed(3))); h.water = h.water || [];
    const ok = (x, y, t, m) => { const [d, w] = segD(x, y, P); if (d < w + t.cr * .45 + m) return false; if (h.water.some(q => inW(x, y, q, 1.5 + t.tr))) return false; if (Math.hypot(x - h.basket[0], y - h.basket[1]) < 7) return false; if (h.tees.some(e => Math.hypot(x - e[0], y - e[1]) < 5)) return false; if (y < 4 && Math.abs(x) < 20) return false; return T.every(o => Math.hypot(o.x - x, o.y - y) > (o.cr + t.cr) * .62); };
    for (const [x, y, kind, s] of h.trees) T.push(shape(x, y, kind, s, T.length + h.seed * 100));
    for (let n = 0, tries = 0; n < 52 && tries < 4000; tries++) {
      const kind = h.mix[Math.floor(r() * h.mix.length)], s = .8 + r() * .4, t = shape(0, 0, kind, s, 0); let x, y;
      if (r() < .72) { const [px, py, a] = along(P, -6 + r() * (L + 22)), side = r() < .5 ? -1 : 1, [, w] = segD(px, py, P), off = w + t.cr * .5 + .5 + Math.abs(Math.log(1 - r() * .98)) * 7; x = px - Math.sin(a) * off * side; y = py + Math.cos(a) * off * side; }
      else { x = -46 + r() * 92; y = -8 + r() * (L + 40); }
      if (Math.abs(x) > 52 || y > L + 34 || !ok(x, y, t, 0)) continue; T.push(shape(x, y, kind, s, T.length + h.seed * 100)); n++;
    }
    h.trees = T;
    /* the camera: high behind the long tee, looking down the hole at the middle of everything on it */
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    h.cam = { eye: [+(cx * .2).toFixed(2), +(-20 - L * .15).toFixed(2), +(30 + L * .42).toFixed(2)], at: [+(cx * .9).toFixed(2), +(cy * 1.04).toFixed(2), 0], up: [0, 0, 1], tx: .5, ty: .5 };
    const b = h.basket; h.near = [b[0] - 13, b[1] - 9, b[0] + 13, b[1] + 11];   /* the sharp picture: the ground round the basket, and the trees' feet */
    delete h.mix; delete h.seed;
  }
  return { H, inW, segD };
})();
let LAST = COURSE.H.length - 1; const HOLES = COURSE.H, PAR = HOLES.reduce((a, h) => a + h.par, 0);
// ---- the discs and the challenge. v: the fastest it leaves the hand (m/s); glide: its lift; turn: how far it rolls right while fast;
// fade: how hard it hooks left as it slows; up: the launch angle; grab: how fast it may hit the chains and still stay
const MODES = [['round', 'Six holes', 'Tee to basket in as few throws as you can'], ['bump', 'Bumpers', 'Rubber bumpers fire the disc on. Points for every one it hits'], ['fetch', 'Fetch', 'A dog, eight throws. The farther he catches it, the better'], ['ufo', 'Flying saucer', 'Steer it after it leaves your hand, and beam up the cows', 'here']];
const HOW = { goal: 'Throw a disc into the chains of the basket, in as few throws as you can. Where it lands is where you throw from next.',
  keys: [['← →', 'Aim left or right'], ['↑ ↓', 'Land it farther or nearer. Shift goes slowly'], ['Hold Space', 'Wind up. Let go while the bar is in the gold'], ['A D', 'Tilt the disc: A bends it left, D bends it right'], ['1 2 3', 'Driver, midrange, putter'], ['T P N', 'In practice: back to the tee, a putt, the next hole']],
  mouse: [['Point', 'Aim at where it should come down'], ['Hold and let go', 'Wind up, then throw when the bar is in the gold'], ['Wheel', 'Tilt the disc to bend it left or right']],
  touch: [['Pull back, let go', 'Throw. The farther you pull, the farther it goes', 'pull'], ['Bow the pull', 'The flight bends that way', 'curve'], ['Tap a disc', 'Driver for far, putter for close', 'tap']],
  tips: ['The dotted line is the flight, with the wind and the bend in it. Tree in the way? Tilt the disc and go around.', 'Every disc hooks left as it slows down. A driver most of all.', 'Inside 15 meters, throw the putter.'] };
const DISCS = [
  { id: 'driver', name: 'Driver', v: 29, glide: 1.0, turn: .55, fade: 1.25, up: .13, grab: 8, col: [.93, .34, .10, .32] },
  { id: 'mid', name: 'Midrange', v: 19.5, glide: 1.05, turn: .25, fade: .8, up: .10, grab: 9.5, col: [.96, .80, .16, .32] },
  { id: 'putter', name: 'Putter', v: 14.5, glide: .95, turn: .05, fade: .55, up: .07, grab: 11.5, col: [.25, .62, .95, .32] }];
/* the challenge, for everyone playing: the wind (m/s, low to high), its gusts, how much of a crown a disc can clip and get through
   (1 = all of it counts), which tee, how much of the throw's line is drawn ahead, and whether the ponds are out of bounds. On Easy and
   Normal a tree only slows a disc (soft: how much pace it keeps), the basket reaches out a little (ring, m; grab: how fast it still
   holds), and the aim allows for the wind and the bank by itself (help: how much of a slip inside the gold is also put right). tol, near: how close (m) a throw in the gold comes down */
const CHL = [{ wind: [0, 0], gust: 0, forgive: .6, tee: 1, line: 1, ob: false, soft: .92, ring: .24, grab: 1.9, help: .68, tol: 5, near: 1.7 }, { wind: [0, 1.5], gust: .08, forgive: .78, tee: 0, line: 1, ob: false, soft: .74, ring: .11, grab: 1.3, help: .5, tol: 4.4, near: 1.2 },
  { wind: [2, 4.6], gust: .35, forgive: 1, tee: 0, line: .3, ob: false, tol: 2.4, near: .9 }, { wind: [3, 6.2], gust: .75, forgive: 1, tee: 0, line: .2, ob: true, tol: 1.7, near: .6 }];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const LV = { easy: { ang: .055, pow: .09, bank: .2 }, normal: { ang: .03, pow: .05, bank: .12 }, hard: { ang: .015, pow: .025, bank: .06 }, auto: { ang: .02, pow: .035, bank: .08 } };
const CL0 = .15, CLA = 1.4, CD0 = .045, CDA = 1.2, RHO = .2, FK = 1.5, TK = .9, Z0 = 1.0, MAXT = 9, BR = .105;
const SUN = (() => { const s = [-.62, .70, .34], l = Math.hypot(...s); return s.map(v => v / l); })();   /* the low sun, as in the pictures */
const BASK = { ring: .30, top: 1.30, band: 1.40, rim: .72, tray: .52, tr: .345, pole: .024, cap: 1.52 };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
/** a whole throw on hole k, worked out ahead: from (x, y) toward a (radians), speed v, bank (+ hyzer, bends left), disc d, wind [wx, wy],
   seed for the branches it meets; forgive: how much of each crown counts. Returns the path (x, y, z, bank every 1/60 s), what happened
   on the way ([t, kind, strength, x, y, z]) and how it ended: 'rest', 'chains', 'tray', 'water' */
function flight(k, x, y, a, v, bank, d, w, seed, how = 1, opt = {}) {
  const gk = typeof how === 'object' ? how : { forgive: how }, forgive = gk.forgive, soft = gk.soft || 0, rg = gk.ring || 0, grab = gk.grab || 1, bumps = opt.bumps, DT = opt.dt || 1 / 120, hit = [];
  const D = DISCS[d], h = HOLES[k], T = opt.clear ? [] : h.trees, bx = h.basket[0], by = h.basket[1], rnd = rng(seed | 0), path = [], ev = [], LOFT = .3, up = D.up + (v < 14 ? LOFT * (1 - v / 14) : 0);
  const p = [x, y, Z0], u = [Math.cos(a) * Math.cos(up) * v, Math.sin(a) * Math.cos(up) * v, Math.sin(up) * v]; let ph = bank, t = 0, end = '', skid = false, lastDry = [x, y], leaves = 0, chainT = -1;
  const near = T.filter(q => { const ex = Math.cos(a), ey = Math.sin(a), dx = q.x - x, dy = q.y - y, al = dx * ex + dy * ey; return al > -q.cr - 6 && al < v * 4.2 + q.cr && Math.abs(dx * ey - dy * ex) < q.cr + 6 + v * 1.3; });
  for (let i = 0; t < MAXT; i++, t += DT) {
    if (opt.dt || i % 2 === 0) path.push(p[0], p[1], p[2], ph);
    if (skid) {   /* sliding on the grass after it came down */
      const s = Math.hypot(u[0], u[1]); if (s < .25) { end = 'rest'; break; } const f = Math.max(0, s - 7.5 * DT) / s; u[0] *= f; u[1] *= f; const c = ph * .9 * DT; [u[0], u[1]] = [u[0] * Math.cos(c) - u[1] * Math.sin(c), u[0] * Math.sin(c) + u[1] * Math.cos(c)]; p[0] += u[0] * DT; p[1] += u[1] * DT;
      for (const q of near) { const dx = p[0] - q.x, dy = p[1] - q.y, dd = Math.hypot(dx, dy); if (dd < q.tr + BR) { u[0] = u[1] = 0; end = 'rest'; ev.push([t, 'trunk', .3, p[0], p[1], p[2]]); } } if (end) break;
      if (h.water.some(q => COURSE.inW(p[0], p[1], q))) { end = 'water'; break; } else lastDry = [p[0], p[1]]; continue;
    }
    const va = [u[0] - w[0], u[1] - w[1], u[2]], s = Math.hypot(...va) || 1e-6, f = [va[0] / s, va[1] / s, va[2] / s];
    let ux = -f[2] * f[0], uy = -f[2] * f[1], uz = 1 - f[2] * f[2]; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const rx = f[1] * uz - f[2] * uy, ry = f[2] * ux - f[0] * uz, rz = f[0] * uy - f[1] * ux, cb = Math.cos(ph), sb = Math.sin(ph), aoa = clamp(up - Math.atan2(f[2], Math.hypot(f[0], f[1])), -.4, .5), L = RHO * s * s * (CL0 + CLA * aoa) * D.glide * (aoa > .38 ? .6 : 1), Dr = RHO * s * s * (CD0 + CDA * aoa * aoa);
    u[0] += ((ux * cb - rx * sb) * L - f[0] * Dr) * DT; u[1] += ((uy * cb - ry * sb) * L - f[1] * Dr) * DT; u[2] += ((uz * cb - rz * sb) * L - f[2] * Dr - GR) * DT;
    ph += (D.fade * FK * clamp(1 - s / (D.v * .72), 0, 1) - D.turn * TK * clamp((s - D.v * .62) / (D.v * .3), 0, 1)) * DT; ph = clamp(ph, -1.3, 1.3);
    p[0] += u[0] * DT; p[1] += u[1] * DT; p[2] += u[2] * DT;
    if (!h.water.some(q => COURSE.inW(p[0], p[1], q))) lastDry = [p[0], p[1]];
    // the trees: a trunk turns it back; a crown may let it through, or a branch takes most of its pace and sends it off
    for (const q of near) {
      const dx = p[0] - q.x, dy = p[1] - q.y, dd = Math.hypot(dx, dy);
      if (p[2] < q.cz && dd < q.tr + BR) { const nx = dx / dd, ny = dy / dd, vr = u[0] * nx + u[1] * ny; if (vr < 0 && soft) { const sd = u[0] * -ny + u[1] * nx < 0 ? -1 : 1; ev.push([t, 'trunk', clamp(-vr / 18, .1, .7), p[0], p[1], p[2]]); p[0] = q.x - ny * sd * (q.tr + BR + .03); p[1] = q.y + nx * sd * (q.tr + BR + .03); for (let j = 0; j < 3; j++) u[j] *= soft; } else if (vr < 0) { u[0] -= 1.4 * vr * nx; u[1] -= 1.4 * vr * ny; u[0] *= .45; u[1] *= .45; u[2] *= .5; p[0] = q.x + nx * (q.tr + BR); p[1] = q.y + ny * (q.tr + BR); ev.push([t, 'trunk', clamp(-vr / 15, .1, 1), p[0], p[1], p[2]]); } continue; }
      const cr = q.cr * forgive, chh = q.ch * forgive, qq = (dx / cr) ** 2 + (dy / cr) ** 2 + ((p[2] - q.cz) / chh) ** 2;
      if (qq < 1) { const sp = Math.hypot(...u), deep = 1 - Math.sqrt(qq); if (rnd() < sp * DT * (.22 + 1.3 * deep) * (soft ? .5 : 1)) { const keep = soft ? soft + rnd() * (1 - soft) * .6 : .18 + rnd() * .4, tw = (rnd() - .5) * (soft ? .5 : 2.4), c = Math.cos(tw), sn = Math.sin(tw); [u[0], u[1]] = [(u[0] * c - u[1] * sn) * keep, (u[0] * sn + u[1] * c) * keep]; u[2] = u[2] * keep - rnd() * (soft ? .3 : 2); ph += (rnd() - .5) * (soft ? .3 : 1.2); ev.push([t, 'leaf', clamp(sp / 20, .15, 1), p[0], p[1], p[2], q.kind]); leaves++; } }
    }
    // the rubber bumpers: whatever hits one is fired on, roughly at the basket; hitting it off center sends it wide
    if (bumps) for (let j = 0; j < bumps.length; j++) { const q = bumps[j], dx = p[0] - q.x, dy = p[1] - q.y, dd = Math.hypot(dx, dy); if (p[2] > q.h || dd > q.r + BR || hit.includes(j)) continue; const nx = dx / (dd || 1), ny = dy / (dd || 1), off = clamp((nx * u[1] - ny * u[0]) / (Math.hypot(u[0], u[1]) || 1), -1, 1), to = Math.atan2(by - q.y, bx - q.x), far = Math.hypot(bx - q.x, by - q.y), c = to + off * .16, s = clamp(8 + far * .36, 9, 25); hit.push(j); u[0] = Math.cos(c) * s; u[1] = Math.sin(c) * s; u[2] = 2.4; ph = 0; p[0] = q.x + Math.cos(c) * (q.r + BR + .05); p[1] = q.y + Math.sin(c) * (q.r + BR + .05); p[2] = Math.max(p[2], .9); ev.push([t, 'bump', 1, q.x, q.y, p[2], j]); }
    // the basket: into the chains slow enough or square enough and it stays; the band and the pole knock it down; from above, the tray
    const ex = p[0] - bx, ey = p[1] - by, er = Math.hypot(ex, ey);
    if (er < BASK.ring + rg && p[2] > BASK.rim - rg * .8 && p[2] < BASK.top + rg) { const sp = Math.hypot(u[0], u[1]), off = Math.abs(ex * u[1] - ey * u[0]) / (sp || 1); if (sp < D.grab * grab * (1 - off / (BASK.ring + rg) * .5)) { end = 'chains'; ev.push([t, 'chains', clamp(sp / 12, .3, 1), bx, by, p[2]]); chainT = t; break; } const nx = ex / (er || 1), ny = ey / (er || 1); u[0] = -u[0] * .2 + nx * 1.2; u[1] = -u[1] * .2 + ny * 1.2; u[2] = -1; p[0] = bx + nx * (BASK.ring + rg + .02); p[1] = by + ny * (BASK.ring + rg + .02); ev.push([t, 'spit', clamp(sp / 15, .3, 1), p[0], p[1], p[2]]); }
    else if (er < BASK.tr && p[2] < BASK.rim && p[2] > BASK.tray && u[2] < 0 && er < BASK.tr - .04) { end = 'tray'; ev.push([t, 'tray', .6, bx, by, p[2]]); break; }
    else if (er < BASK.tr + BR && er > BASK.tr - .06 && p[2] < BASK.rim + .02 && p[2] > BASK.tray) { const nx = ex / (er || 1), ny = ey / (er || 1), vr = u[0] * nx + u[1] * ny; if (vr < 0 === er > BASK.tr - .03) { u[0] = -u[0] * .3; u[1] = -u[1] * .3; ev.push([t, 'clank', .5, p[0], p[1], p[2]]); } }
    else if (er < BASK.ring + .04 && p[2] >= BASK.top && p[2] < BASK.band + .05) { u[0] *= -.25; u[1] *= -.25; u[2] = Math.min(u[2], 0) - .5; ev.push([t, 'band', .6, p[0], p[1], p[2]]); }
    else if (er < BASK.pole + BR * .5 && p[2] < BASK.tray) { u[0] *= -.3; u[1] *= -.3; ev.push([t, 'clank', .4, p[0], p[1], p[2]]); }
    if (p[2] <= .02) {   /* down: the water, or it skids on the grass */
      p[2] = .02; if (h.water.some(q => COURSE.inW(p[0], p[1], q))) { end = 'water'; ev.push([t, 'splash', 1, p[0], p[1], 0]); break; }
      const s = Math.hypot(u[0], u[1]), steep = clamp(-u[2] / (s + .1), 0, 2); u[0] *= .55 - .2 * steep / 2; u[1] *= .55 - .2 * steep / 2; u[2] = 0; skid = true; ev.push([t, 'land', clamp(s / 15, .1, 1), p[0], p[1], 0]);
    }
  }
  if (!end) end = 'rest';
  path.push(p[0], p[1], p[2], ph); return { path, ev, end, x: p[0], y: p[1], z: p[2], dry: lastDry, t, leaves, chainT, hit, holed: end === 'chains' || end === 'tray' };
}
const pickDisc = dist => dist > 44 ? 0 : dist > 15 ? 1 : 2, REACH = [74, 56, 24];
/** where to throw to from (x, y): the basket if this disc gets there, else the furthest point along the fairway it can reach */
function target(k, x, y, d) {
  const h = HOLES[k], b = h.basket, D = Math.hypot(b[0] - x, b[1] - y); if (D < REACH[d]) return { p: b, cup: true };
  const P = h.path; let best = null; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j <= 20; j++) { const t = j / 20, px = mix(P[i][0], P[i + 1][0], t), py = mix(P[i][1], P[i + 1][1], t), r = Math.hypot(px - x, py - y), left = Math.hypot(b[0] - px, b[1] - py); if (r < REACH[d] * .92 && r > 8 && (!best || left < best.left)) best = { p: [px, py], left }; }
  return best ? { p: best.p, cup: false } : { p: b, cup: true };
}
/** the throw that comes down at to = [x, y], in open air: its direction (help: allowing for the wind and the bank; else straight at it),
    and the share of the arm (0…1) that carries it there. gold: how much of the arm still comes down close enough */
const armV = (d, p) => DISCS[d].v * (.1 + .9 * Math.pow(clamp(p, 0, 1), 1.15));
function aimFor(k, x, y, to, d, bank, w, gk, bumps) {
  const a0 = Math.atan2(to[1] - y, to[0] - x), D = Math.max(.5, Math.hypot(to[0] - x, to[1] - y)), b = HOLES[k].basket, cup = Math.hypot(to[0] - b[0], to[1] - b[1]) < 1.6, close = cup && D < 24, o = { clear: true, dt: close ? 1 / 120 : 1 / 60, bumps: null }, ux = Math.cos(a0), uy = Math.sin(a0); let a = a0, p = .5, r = null;
  const run = q => flight(k, x, y, a, armV(d, q), bank, d, w, 7, gk, o), fwd = q => (q.x - x) * ux + (q.y - y) * uy;
  for (let n = 0; n < (gk.help ? 4 : 1); n++) { let lo = 0, hi = 1; for (let i = 0; i < 9; i++) { p = (lo + hi) / 2; r = run(p); if (r.holed) break; if (fwd(r) < D + (close ? .5 : 0)) lo = p; else hi = p; } if (r.holed) break; a -= ((r.x - x) * -uy + (r.y - y) * ux) / D; }
  const N = 40, got = Array.from({ length: N + 1 }, (_, i) => { if (i < 2) return 0; const q = run(i / N); return q.holed ? 2 : (close ? Math.hypot(q.x - b[0], q.y - b[1]) < gk.near : Math.abs(fwd(q) - D) < gk.tol) ? 1 : 0; });
  const longest = v => { let best = null; for (let i = 0, on = -1; i <= N + 1; i++) if (got[i] >= v) { if (on < 0) on = i; } else if (on >= 0) { if (!best || i - on > best[1] - best[0]) best = [on, i]; on = -1; } return best; };
  const g = close && longest(2) || longest(1), gold = g ? [(g[0] - .5) / N, Math.min(1, (g[1] - .5) / N)] : [Math.max(.05, p - .02), Math.min(1, p + .02)]; const mid = (gold[0] + gold[1]) / 2, h0 = (gold[1] - gold[0]) / 2, half = Math.max(.022, h0, Math.min(h0 / (1 - (gk.help || 0)), (gk.help || 0) * .22)); return { a, p: mid, gold: [Math.max(.05, mid - half), Math.min(1, mid + half)] };
}
/** the computer's read: a fan of lines and banks round the straight one, for each the pace that gets there (bisected); a line a frame */
function* solver(k, x, y, d, w, forgive) {
  const tg = target(k, x, y, d), c = tg.p, a0 = Math.atan2(c[1] - y, c[0] - x), D = Math.hypot(c[0] - x, c[1] - y), Dd = DISCS[d]; let best = null;
  const fan = tg.cup && D < 20 ? [[0, 0], [.02, 0], [-.02, 0], [.04, 0], [-.04, 0]] : [[0, 0], [.08, .3], [-.08, -.3], [.15, .3], [-.15, -.3], [0, .3], [0, -.3], [.25, .5], [-.25, -.5], [.1, 0], [-.1, 0], [.3, -.2], [-.3, .2]];
  for (const [da, bk] of fan) {
    const a = a0 + da, ux = Math.cos(a0), uy = Math.sin(a0); let lo = Dd.v * .1, hi = Dd.v, v = Dd.v * .6, r = null;
    for (let i = 0; i < 10; i++) { r = flight(k, x, y, a, v, bk, d, w, 7, forgive); if (r.holed) break; const f = (r.x - x) * ux + (r.y - y) * uy - D - (tg.cup && D < 20 ? .4 : 0); if (f < 0) lo = v; else hi = v; v = (lo + hi) / 2; }
    const s = r.holed ? Math.abs(da) * .01 : (r.end === 'water' ? 40 : 0) + Math.hypot(r.x - c[0], r.y - c[1]) + (tg.cup ? 0 : Math.hypot(r.x - HOLES[k].basket[0], r.y - HOLES[k].basket[1]) * .3);
    if (!best || s < best.s) best = { a, v, bank: bk, s }; if (r.holed && tg.cup) break; yield;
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

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const total = i => S.cards[i].reduce((a, v) => a + (v || 0), 0), played = i => S.cards[i].filter(v => v).length, toPar = i => { if (!played(i)) return 'E'; const d = total(i) - S.cards[i].reduce((a, v, k) => a + (v ? HOLES[k].par : 0), 0); return d ? (d > 0 ? '+' : '') + d : 'E'; };
  const md = () => U && U.on() ? U.run : 'round', rounds = () => md() === 'round', UN = { bump: 'points', fetch: 'meters', ufo: 'cows' }, TRIES = { fetch: 8, ufo: 3 };
  const won = () => { const a = rounds() ? total(0) : -S.pts[0], b = rounds() ? total(1) : -S.pts[1]; return a === b ? 'A tie' : U.who[a < b ? 0 : 1].you ? 'You won' : `${U.who[a < b ? 0 : 1].name} won`; };
  const U = table(o, { id: 'discgolf', short: q => { LAST = q ? 1 : HOLES.length - 1; }, modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => { if (!rounds()) { U.run = 'round'; start(); } return lesson(); }, challenge: 'Easy plays from the short tees with no wind and a basket that grabs; on Normal trees only slow the disc; Hard brings wind and every branch counts; Pro adds gusts, and the ponds are out of bounds (a throw in costs a stroke).', onChallenge: () => { if (!U.on() || S.phase === 'over') chSet(); bar(); },
    motion: 'Hold the phone like a disc and swing it across you, backhand: the harder, the further; tilt to aim, roll your wrist to bank it.', swing: s => swing(s), name: 'Disc Golf', cpu: 'Against the computer, six holes, fewest throws wins:', solo: 'By yourself, six holes in as few throws as you can', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F6EEDD', pt2: '#C9BFA4', pbg: '16,20,12', pac: '#F0A63C', pon: '#1A1004' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, press,
    extra: '', note: why => { if (why !== 'again' || !S) return ''; if (!rounds()) return U.who.length < 2 ? `<p>${S.pts[0]} ${UN[md()]}${S.pts[0] >= S.best && S.pts[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won()}, ${Math.max(...S.pts)} to ${Math.min(...S.pts)} ${UN[md()]}.</p>`; if (U.who.length < 2) { const t = total(0); return `<p>${t} throws, ${toPar(0) === 'E' ? 'level par' : toPar(0) + ' on par ' + PAR}${t <= S.best && t ? ', your best yet' : S.best ? `. Your best is ${S.best}` : ''}.</p>${card()}`; } return `<p>${won()}, ${Math.min(total(0), total(1))} to ${Math.max(total(0), total(1))}.</p>${card()}`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.discgolf .pl small{font-variant-numeric:tabular-nums}.discgolf .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'
    + '.discgolf .gi{position:absolute;left:50%;top:calc(var(--it,0px) + 84px);transform:translate(-50%,-6px);padding:10px 20px 11px;border-radius:14px;background:rgba(16,20,12,.82);box-shadow:inset 0 0 0 1px rgba(240,166,60,.35);text-align:center;opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;white-space:nowrap}'
    + '.discgolf .gi.on{opacity:1;transform:translate(-50%,0)}.discgolf .gi small{display:block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#F0A63C}.discgolf .gi b{display:block;font-size:22px;margin:2px 0 1px}.discgolf .gi i{display:block;font-style:normal;font-size:13px;color:#C9BFA4}'
    + '.discgolf .dk{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 14px);display:flex;gap:6px}.discgolf.up .dk{bottom:calc(var(--ib,0px) + 70px)}.discgolf .dk button{min-height:44px;padding:0 13px 0 9px;border-radius:22px;background:rgba(16,20,12,.8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);display:flex;align-items:center;gap:7px;font-weight:600;font-size:14px}.discgolf .dk button.on{box-shadow:inset 0 0 0 2px #F0A63C}.discgolf .dk.pk{bottom:calc(var(--ib,0px) + 66px)}.discgolf.up .dk.pk{bottom:calc(var(--ib,0px) + 122px)}.discgolf .dk.pk button{padding:0 14px;min-height:40px}.discgolf .hb{bottom:calc(var(--ib,0px) + 66px)}.discgolf.up .hb{bottom:calc(var(--ib,0px) + 124px)}.discgolf .pk:not([hidden])~.hb{bottom:calc(var(--ib,0px) + 116px)}.discgolf.up .pk:not([hidden])~.hb{bottom:calc(var(--ib,0px) + 172px)}.discgolf .dk i{width:18px;height:18px;border-radius:50%;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25)}'
    + '.discgolf .sc{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;margin:4px 0}.discgolf .sc td,.discgolf .sc th{padding:3px 4px;text-align:center;border-bottom:1px solid rgba(255,255,255,.1)}.discgolf .sc th{color:#C9BFA4;font-weight:500}.discgolf .sc td:first-child,.discgolf .sc th:first-child{text-align:left}.discgolf .sc .u{color:#9FD27A}.discgolf .sc .o{color:#F08A5C}'
    + '.discgolf .cd{position:absolute;left:50%;top:50%;translate:-50% -50%;width:min(380px,calc(100% - 24px));padding:12px 14px;border-radius:16px;background:rgba(16,20,12,.9);box-shadow:inset 0 0 0 1px rgba(240,166,60,.3);opacity:0;transition:opacity .3s;pointer-events:none}.discgolf .cd.on{opacity:1}';
  U.root.append(st); const gi = document.createElement('div'); gi.className = 'gi'; U.root.append(gi); let giT = 0, giOn = false;
  const dk = document.createElement('div'); dk.className = 'dk'; dk.hidden = true; dk.innerHTML = DISCS.map((d, i) => `<button type="button" data-d="${i}"><i style="background:rgb(${d.col.slice(0, 3).map(v => Math.round(v * 255)).join(',')})"></i>${d.name}</button>`).join(''); U.root.append(dk);
  const cd = document.createElement('div'); cd.className = 'cd'; U.root.append(cd); let cdT = 0;
  const pk = document.createElement('div'); pk.className = 'dk pk'; pk.hidden = true; pk.innerHTML = '<button type="button" data-p="t">Back to the tee</button><button type="button" data-p="p">A putt</button><button type="button" data-p="n">Next hole</button>'; U.root.insertBefore(pk, U.root.querySelector('.lsn')); pk.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { e.stopPropagation(); goTo(b.dataset.p); } });
  dk.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b || !mine()) return; e.stopPropagation(); S.d = +b.dataset.d; S.dPick = true; dkSet(); snd.tone(.05, 660 + 110 * S.d, .06, { type: 'triangle' }); });
  const dkSet = () => { const show = mine() && !drag; dk.hidden = !show || md() === 'ufo'; pk.hidden = !(show && U.free && rounds() && !U.lesson()); if (show) dk.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === S.d)); };
  function card() {   /* the scorecard: each hole's par and everyone's throws, under or over par in color */
    const row = (n, f) => `<tr><td>${n}</td>${HOLES.map((h, k) => f(h, k)).join('')}</tr>`;
    return `<table class="sc">${row('Hole', (h, k) => `<th>${k + 1}</th>`).replace('<tr><td>Hole</td>', '<tr><th>Hole</th>')}${row('Par', h => `<td>${h.par}</td>`)}${U.who.map((w, i) => row(w.name, (h, k) => { const v = S.cards[i][k]; return `<td${v ? ` class="${v < h.par ? 'u' : v > h.par ? 'o' : ''}"` : ''}>${v || '·'}</td>`; }).replace(/<\/tr>$/, `<td><b>${total(i)}</b></td></tr>`)).join('')}</table>`;
  }
  function showCard(ms) { cd.innerHTML = card(); cd.classList.add('on'); clearTimeout(cdT); cdT = setTimeout(() => cd.classList.remove('on'), ms); }
  function intro(k) { const h = HOLES[k]; gi.innerHTML = `<small>Hole ${k + 1} · par ${h.par} · ${Math.round(teeLen(k))} m</small><b>${h.name}</b><i>${h.hint}</i>`; gi.classList.add('on'); giOn = true; U.hint(''); clearTimeout(giT); giT = setTimeout(() => { gi.classList.remove('on'); giOn = false; bar(); }, 2400); }
  // ---- the pictures: each hole its own three, loaded as the hole comes up (and the next one ahead), let go once it's behind us
  const { G, snd } = U, B = o.base || 'games/', TX = {}, RMS = HOLES.map(h => room(G, h.cam));
  const FARV = HOLES.map(h => mul(lens(h.cam.tx, h.cam.ty, .5, 600), look3(h.cam.eye, h.cam.at, h.cam.up)));
  const NEARX = HOLES.map((h, k) => { const R0 = RMS[k], n = h.near, Q = []; for (const x of [n[0], n[2]]) for (const y of [n[1], n[3]]) for (const z of [0, 2.5]) Q.push(R0.pic(x, y, z)); const c = h.cam, x0 = Math.min(...Q.map(p => p[0])), x1 = Math.max(...Q.map(p => p[0])), y0 = Math.min(...Q.map(p => p[1])), y1 = Math.max(...Q.map(p => p[1])), q = [Math.max(0, .5 + x0 / (2 * c.tx)), Math.max(0, .5 + y0 / (2 * c.ty)), Math.min(1, .5 + x1 / (2 * c.tx)), Math.min(1, .5 + y1 / (2 * c.ty))]; return [q[0], 1 - q[3], q[2] - q[0], q[3] - q[1]]; });
  function tex(k) { if (!TX[k]) TX[k] = { base: G.texture(`${B}discgolf-${k + 1}-base.jpg`), glow: G.texture(`${B}discgolf-${k + 1}-glow.jpg`), near: G.texture(`${B}discgolf-${k + 1}-near.jpg`) }; return TX[k]; }
  function texKeep(k) { tex(k); tex((k + 1) % HOLES.length); for (const j in TX) if (+j !== k && +j !== (k + 1) % HOLES.length) { for (const t of Object.values(TX[j])) G.gl.deleteTexture(t.t); delete TX[j]; } }
  // ---- the live things: the discs, falling leaves, and (drawn only into the depth) the trunks and crowns, so a disc goes behind a tree
  const K0 = [0, 0, 0, 1], I0 = [0, 0, 0, 1];
  const discM = DISCS.map(d => { const c = d.col, dk2 = [c[0] * .6, c[1] * .6, c[2] * .6, .5]; return G.mesh(lathe([[0, -.004, dk2], [.085, -.010, dk2], [.100, -.008, dk2], [.105, 0, c], [.096, .007, c], [.06, .011, c], [0, .013]], 28)); });
  const leafM = { oak: [.10, .16, .03, .7], maple: [.80, .28, .04, .7], pine: [.05, .10, .04, .7], birch: [.62, .52, .10, .7] }, leafMs = {}; for (const k in leafM) leafMs[k] = G.mesh(globe(0, leafM[k], (x, y, z) => .5 + .5 * Math.abs(x)));
  const hide = HOLES.map(h => G.mesh(join(...h.trees.map(t => { const m = join(lathe([[t.tr, 0, K0], [t.tr, t.cz, K0], [0, t.cz + .1]], 8), globe(1, K0)); for (let i = 0; i < m.a.length; i += 3) { if (i >= m.a.length - 42 * 3) { m.a[i] = t.x + m.a[i] * t.cr * .82; m.a[i + 1] = t.y + m.a[i + 1] * t.cr * .82; m.a[i + 2] = t.cz + m.a[i + 2] * t.ch * .82; } else { m.a[i] += t.x; m.a[i + 1] += t.y; } } return m; }))));
  let time = 0, flash = 0, drag = null, view = null, bits = [], drift = [], lastDrop = -9, lastK = -9, chainsT = -9, moment = 0, GK = CHL[1];
  const teeOf = k => HOLES[k].tees[GK.tee], teeLen = k => { const t = teeOf(k), b = HOLES[k].basket; return Math.hypot(b[0] - t[0], b[1] - t[1]); };
  const lie0 = k => { const t = teeOf(k); return { x: t[0], y: t[1], d: 0, done: false, wet: false }; };
  const fresh = () => ({ hole: 0, turn: 0, cards: [Array(6).fill(0), Array(6).fill(0)], n: [0, 0], lie: [lie0(0), lie0(0)], phase: 'aim', t: 0, best: bestGet(), d: 0, dPick: false, fly: null, think: null, gen: null, plan: null, w0: [0, 0], wph: 0, honor: 0, wait: null, aim: null, bank: 0, pw: 0, pts: [0, 0], hits: [[], []], made: 0, thrown: 0, dog: null, cows: [], ufo: null });
  const bestK = () => 'discgolf-best-' + (rounds() ? '' : md() + '-') + U.challenge, chTag = () => U.challenge === 'normal' ? '' : CHN[U.ch()];
  function bestGet() { return +keep.get(bestK()) || 0; }
  function chSet() { GK = U.on() && CHL[U.ch()] || CHL[1]; }
  const wind = () => { const g = GK.gust, f = 1 + g * (.6 * Math.sin(time * .7 + S.wph) + .4 * Math.sin(time * 1.9 + S.wph * 2)), r = g > .5 ? .35 * Math.sin(time * .45 + S.wph) : 0, c = Math.cos(r), s = Math.sin(r); return [(S.w0[0] * c - S.w0[1] * s) * f, (S.w0[0] * s + S.w0[1] * c) * f]; };
  function newWind() { const sp = mix(GK.wind[0], GK.wind[1], R()), a = R() * 6.2832; S.w0 = [Math.cos(a) * sp, Math.sin(a) * sp]; S.wph = R() * 6.2832; }
  function windTxt() { const w = wind(), sp = Math.hypot(...w); if (sp < .4) return 'calm'; const c = HOLES[S.hole].cam, fx = c.at[0] - c.eye[0], fy = c.at[1] - c.eye[1], fl = Math.hypot(fx, fy), up = (w[0] * fx + w[1] * fy) / fl, rt = (w[0] * fy - w[1] * fx) / fl, i = Math.round(Math.atan2(up, rt) / (Math.PI / 4)); return `wind ${['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'][(i + 8) % 8]} ${sp.toFixed(1)}`; }
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open(), L = () => S.lie[S.turn];
  const toB = (i = S.turn) => { const l = S.lie[i], b = HOLES[S.hole].basket; return Math.hypot(b[0] - l.x, b[1] - l.y); };
  function bar() {
    if (!U.on()) { dk.hidden = true; return; } const h = HOLES[S.hole];
    const tag = chTag() ? ' · ' + chTag() : ''; if (U.free && rounds()) U.bar([{ name: 'Practice', big: S.made, small: `Hole ${S.hole + 1} · ${Math.round(toB())} m · ${windTxt()} · in the chains${tag}` }]);
    else if (md() === 'fetch' || md() === 'ufo') U.bar(U.who.map((w, i) => ({ name: w.name, big: S.pts[i], small: U.free ? (md() === 'ufo' ? 'Cows so far' : `${S.made} of ${S.thrown} caught`) : S.phase === 'over' ? UN[md()] : i === S.turn && S.ufo ? `Battery ${Math.max(0, S.ufo.fuel).toFixed(0)} s` : i === S.turn ? `${md() === 'ufo' ? 'Flight' : 'Throw'} ${Math.min(S.n[i] + (S.phase === 'aim' ? 1 : 0), TRIES[md()])} of ${TRIES[md()]}${md() === 'fetch' ? ' · ' + windTxt() : ''}${tag}` : S.n[i] >= TRIES[md()] ? 'Done' : 'Next', on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: md() === 'bump' ? S.pts[i] : total(i) + (S.phase !== 'over' && !S.lie[i].done ? S.n[i] : 0), small: S.phase === 'over' ? (md() === 'bump' ? 'points' : toPar(i)) : md() === 'bump' ? (i === S.turn ? `Hole ${S.hole + 1} · throw ${S.n[i] + (S.phase === 'aim' ? 1 : 0)} · ${Math.round(toB())} m${tag}` : S.lie[i].done ? 'In' : `${Math.round(toB(i))} m`) : i === S.turn ? `Hole ${S.hole + 1} · par ${h.par} · ${Math.round(toB())} m · ${windTxt()}${chTag() ? ' · ' + chTag() : ''}` : S.lie[i].done ? `${toPar(i)} · in` : `${toPar(i)} · ${Math.round(toB(i))} m`, on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    dkSet(); U.hint(giOn || S.phase !== 'aim' || me().cpu || me().far || S.hole > 0 || S.n[S.turn] ? (me().far && S.phase === 'aim' ? `${me().name} is throwing.` : '') : md() === 'fetch' ? (U.touch ? 'Pull back and let go. Land it where the dog can run to.' : 'Throw it where the dog can run to. Far, but not too far.') : md() === 'ufo' ? (U.touch ? 'Pull back and let go, then lead it with your finger.' : 'Throw it, then steer with the arrows or the mouse.') : U.touch ? 'Pull back from your disc and let go to throw: the further, the harder. Bow the pull left or right to bend the flight that way.' : U.hm ? 'Point where it should land, hold, and let go in the gold. A and D or the wheel bend it.' : 'Drag back and let go to throw; bow the drag to bend it.');
  }
  let barT = 0;
  // ---- the round: the player furthest from the basket throws next; a hole ends when everyone is in (or has picked up)
  const state = () => ({ who: U.who.map(w => w.name), hole: S.hole, turn: S.turn, cards: S.cards.map(c => c.slice()), n: S.n.slice(), lie: S.lie.map(l => [+l.x.toFixed(3), +l.y.toFixed(3), l.d, l.done ? 1 : 0]), w0: S.w0.map(v => +v.toFixed(3)), wph: +S.wph.toFixed(3), honor: S.honor, pts: S.pts.slice(), hits: S.hits.map(h => h.slice()), dog: S.dog && [+S.dog.x.toFixed(2), +S.dog.y.toFixed(2)], ch: U.challenge, phase: S.phase === 'over' ? 'over' : 'aim' });
  function load(m) {
    const prev = S.hole; S.hole = clamp(m.hole | 0, 0, 5); S.turn = m.turn ? 1 : 0; S.cards = [0, 1].map(i => HOLES.map((h, k) => clamp(((m.cards || [])[i] || [])[k] | 0, 0, 12))); S.n = (m.n || [0, 0]).map(v => clamp(v | 0, 0, 12));
    S.lie = [0, 1].map(i => { const l = (m.lie || [])[i] || [0, 0, 0, 0]; return { x: clamp(+l[0] || 0, -150, 150), y: clamp(+l[1] || 0, -60, 220), d: clamp(l[2] | 0, 0, 2), done: !!l[3], wet: false }; });
    S.w0 = (m.w0 || [0, 0]).map(v => clamp(+v || 0, -9, 9)); S.wph = +m.wph || 0; S.honor = m.honor ? 1 : 0; S.pts = [0, 1].map(i => clamp(((m.pts || [])[i]) | 0, 0, 9999)); S.hits = [0, 1].map(i => (Array.isArray((m.hits || [])[i]) ? m.hits[i] : []).slice(0, 9).map(v => clamp(v | 0, 0, 9))); if (Array.isArray(m.dog)) { const x = clamp(+m.dog[0] || 0, -90, 90), y = clamp(+m.dog[1] || 0, -40, 160); if (S.dog) Object.assign(S.dog, { gx: x, gy: y, has: -1 }); else S.dog = newDog(x, y); } S.aim = null; S.bank = 0; chSet(); texKeep(S.hole); S.fly = null; S.think = S.gen = null; S.t = 0;
    S.phase = m.phase === 'over' ? 'over' : 'aim'; S.d = pickDisc(toB()); S.dPick = false; bar(); if (S.phase === 'over') { U.say(won(), 3000, true); showCard(4000); } else if (S.hole !== prev) { view = null; showCard(2200); setTimeout(() => U.on() && intro(S.hole), 2300); }
  }
  const send = m => { if (U.net && o.send) o.send(m); }, host = () => !U.net || !U.guest;
  function start() { chSet(); U.root.style.removeProperty('--sy'); S = fresh(); newWind(); texKeep(0); drag = null; view = null; bits = []; S.d = pickDisc(toB()); if (md() === 'fetch') placeDog(); if (md() === 'ufo') { S.hole = HERD[0]; texKeep(S.hole); S.lie = [lie0(S.hole), lie0(S.hole)]; herd(); } if (rounds() || md() === 'bump') intro(0); else U.say(U.modeName(), 1200); bar(); send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) setTimeout(() => U.on() && U.say(U.who[0].name, 1000), 2500); }
  function stop() { GK = CHL[1]; U.root.style.removeProperty('--sy'); S = fresh(); newWind(); drag = null; dk.hidden = pk.hidden = true; gi.classList.remove('on'); cd.classList.remove('on'); giOn = false; clearTimeout(giT); }
  const ready = () => { S.phase = 'aim'; S.t = 0; S.think = S.gen = null; S.aim = null; S.bank = 0; S.d = pickDisc(toB()); S.dPick = false; };
  /** practice: back to the tee, a putt from somewhere near, or on to the next hole */
  function goTo(k) { if (!U.free || !mine()) return; if (k === 'n') { S.hole = (S.hole + 1) % HOLES.length; texKeep(S.hole); newWind(); view = null; } S.n = [0, 0]; S.lie[0] = lie0(S.hole); if (k === 'p') { const b = HOLES[S.hole].basket; for (let i = 0; i < 40; i++) { const a = -Math.PI / 2 + (R() - .5) * 2, r = 5 + R() * 8, x = b[0] + Math.cos(a) * r, y = b[1] + Math.sin(a) * r; if (HOLES[S.hole].water.some(q => COURSE.inW(x, y, q, .5))) continue; S.lie[0].x = x; S.lie[0].y = y; break; } } ready(); if (k === 'n') intro(S.hole); bar(); }
  function nextTurn() {   /* after a throw has landed: who throws next, or the hole is done */
    if (!host()) return; if (md() === 'fetch' || md() === 'ufo') return tryNext(); if (U.free && rounds()) { if (S.lie[0].done) { S.lie[0] = lie0(S.hole); S.n = [0, 0]; } ready(); return bar(); } const two = U.who.length > 1, open = [0, 1].slice(0, U.who.length).filter(i => !S.lie[i].done);
    if (!open.length) return holeDone();
    S.turn = open.length > 1 ? (toB(open[0]) >= toB(open[1]) ? open[0] : open[1]) : open[0]; ready();
    if (U.motion.on) U.motion.center(); bar(); send({ k: 'state', st: state() }); if (two && U.on()) U.say(me().you ? 'Your throw' : me().name, 900);
  }
  function holeDone() {
    const two = U.who.length > 1; for (let i = 0; i < U.who.length; i++) S.cards[i][S.hole] = S.n[i];
    if (two) S.honor = S.n[1] < S.n[0] ? 1 : S.n[0] < S.n[1] ? 0 : S.honor;
    if (S.hole === LAST && !U.free) return over(); S.phase = 'card'; S.t = 0; if (rounds()) showCard(2600); bar();
  }
  function over() {
    const two = U.who.length > 1, r = rounds(), v = r ? total(0) : S.pts[0]; S.phase = 'over'; if (!two && (r ? !S.best || v < S.best : v > S.best)) { S.best = v; keep.set(bestK(), v); } bar(); send({ k: 'state', st: state() }); if (r) showCard(3200); U.say(two ? won() : `${v} ${r ? 'throws' : UN[md()]}`, 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 3000);
  }
  function nextHole() { S.hole = (S.hole + 1) % HOLES.length; chSet(); texKeep(S.hole); S.n = [0, 0]; S.hits = [[], []]; S.lie = [lie0(S.hole), lie0(S.hole)]; S.turn = S.honor; newWind(); ready(); view = null; intro(S.hole); bar(); send({ k: 'state', st: state() }); if (U.who.length > 1) setTimeout(() => U.on() && S.phase === 'aim' && U.say(me().you ? 'Your throw' : me().name, 1000), 2500); }
  /** a throw: p = { a, v, bank, d, w, seed }; worked out at once, then played out as it flies */
  function fire(p, far) {
    if (S.phase !== 'aim') return; if (md() === 'ufo') return launch(p); const l = L(), r = flight(S.hole, l.x, l.y, p.a, p.v, p.bank, p.d, p.w, p.seed, GK, { bumps: bumps() }); if (md() === 'fetch') r.got = chase(r); S.thrown++;
    if (!far && U.on()) send({ k: 'throw', p }); S.fly = { r, t: 0, d: p.d, owner: S.turn, ei: 0, a: p.a }; l.d = p.d; S.phase = 'fly'; S.t = 0; drag = null; S.pw = 0; S.think = S.gen = S.plan = null; dk.hidden = true; U.hint(''); gi.classList.remove('on');
    if (U.on()) S.n[S.turn]++; bar(); snd.wake(); const g = clamp(p.v / 25, .2, 1); snd.noise(.10 * g + .03, 900, .35, { to: 2600, type: 'bandpass', q: .8, atk: .02 }); snd.tone(.05, 180, .12, { to: 120, type: 'triangle' });
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(12);
  }
  // ---- what happens on the way: sounds, leaves knocked off, the chains
  function ev(e) {
    const [, k, g, x, y, z, kind] = e; if (k === 'bump') return bumped(kind, x, y, z);
    if (k === 'leaf') { snd.noise(.10 * g + .03, 2400, .14, { type: 'bandpass', q: .6 }); snd.tone(.05 * g, 340, .06, { to: 220, type: 'triangle' }); for (let j = 0; j < 7; j++) bits.push({ p: [x + gauss() * .6, y + gauss() * .6, z + gauss() * .4], v: [gauss() * .6, gauss() * .6, -.4 - R() * .6], q: [R() - .5, R() - .5, R() - .5, 1], w: [gauss() * 6, gauss() * 6, gauss() * 6], t: 0, life: 3 + R() * 2, kind: kind || 'oak' }); }
    else if (k === 'trunk') { snd.tone(.16 * g + .04, 210, .09, { to: 140, type: 'triangle' }); snd.noise(.12 * g, 700, .07, { type: 'lowpass', to: 200 }); }
    else if (k === 'land') snd.noise(.07 * g + .02, 420, .14, { type: 'lowpass', to: 160 });
    else if (k === 'splash') { snd.noise(.22, 900, .2, { type: 'lowpass', to: 300 }); snd.noise(.08, 3000, .28, { at: .08 }); bits.push({ ring: 1, p: [x, y, -.24], t: 0, life: 1.6 }); }
    else if (k === 'chains' || k === 'tray') { chainsT = time; for (let j = 0; j < (k === 'chains' ? 9 : 3); j++) snd.tone(.06 + .05 * g * R(), 1900 + R() * 2600, .18 + R() * .25, { at: j * .035 + R() * .02, type: 'triangle' }); snd.tone(.10, 380, .2, { at: .16, type: 'triangle', to: 300 }); }
    else if (k === 'spit' || k === 'band' || k === 'clank') { snd.tone(.12, 1250 + R() * 400, .16, { type: 'triangle' }); snd.tone(.07, 2600, .1, { at: .01 }); }
  }
  function landed() {
    const F = S.fly, r = F.r, i = F.owner, l = S.lie[i], h = HOLES[S.hole]; S.fly = null; S.phase = 'show'; S.t = 0; F.r = null; if (md() === 'fetch') return fetched(r, i);
    if (r.holed) {
      l.done = true; l.x = h.basket[0]; l.y = h.basket[1]; if (!U.on()) return; S.made++; if (md() === 'bump') { const v = Math.max(1, 6 - S.n[i]); S.pts[i] += v; flash = .8; U.say(`In the chains, ${v}`, 1500, v > 3); return bar(); } const n = S.n[i], d = n - h.par, name = n === 1 ? 'Ace!' : d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : `${n} throws`;
      flash = d < 0 ? 1 : .5; if (d <= 0) for (let j = 0; j < (d < 0 ? 5 : 3); j++) snd.tone(.09, 587 * Math.pow(2, [0, 4, 7, 12, 16][j] / 12), .3, { at: .3 + j * .08, type: 'triangle' });
      if (time - lastDrop < 1.6) dropMoment(); else U.say(U.free ? 'In the chains' : name, 1500, !U.free && d < 0); if (U.touch && navigator.vibrate && !U.who[i].cpu && !U.who[i].far) navigator.vibrate(d < 0 ? [20, 40, 30] : 18); return;
    }
    if (r.end === 'water') { [l.x, l.y] = r.dry; if (U.on() && GK.ob && rounds()) { S.n[i]++; U.say('In the pond · a stroke added', 1600); } else if (U.on()) U.say('Fished out at the bank', 1300); }
    else { l.x = r.x; l.y = r.y; if (U.on() && r.leaves >= 2) U.say('Into the trees', 900); }
    if (U.on() && !U.free && S.n[i] >= h.par + 4 && !l.done) { l.done = true; S.n[i] = h.par + 4; U.say('Picked up', 1100); } bar();
  }
  function dropMoment() {   /* a putt that drops on the song's drop: the chains ring out, the lamps flare, the tree over the basket lets go of its leaves */
    moment = 1; flash = 1.4; const b = HOLES[S.hole].basket; U.say('Chains on the drop!', 1900, true); for (let j = 0; j < 7; j++) snd.tone(.08, 784 * Math.pow(2, [0, 3, 7, 10, 12, 15, 19][j] / 12), .5, { at: .1 + j * .07, type: 'triangle' });
    const near = HOLES[S.hole].trees.slice().sort((p, q) => Math.hypot(p.x - b[0], p.y - b[1]) - Math.hypot(q.x - b[0], q.y - b[1])).slice(0, 3);
    for (const t of near) for (let j = 0; j < 14; j++) bits.push({ p: [t.x + gauss() * t.cr * .5, t.y + gauss() * t.cr * .5, t.cz + gauss() * t.ch * .3], v: [gauss() * .4, gauss() * .4, -.3 - R() * .5], q: [R() - .5, R() - .5, R() - .5, 1], w: [gauss() * 5, gauss() * 5, gauss() * 5], t: 0, life: 4 + R() * 3, kind: t.kind });
  }
  // ---- the computer (and the course playing itself behind the menu): picks a disc, reads the line and the wind, throws on a beat
  function cpu(m, dt) {
    const auto = !U.on(), E = auto ? LV.auto : LV[me().cpu] || LV.normal, l = L();
    if (S.think == null) { S.think = auto ? 1.4 + R() * 1.2 : 1.0 + R() * .8; S.d = pickDisc(toB()); const w = wind(); S.gen = auto || rounds() ? solver(S.hole, l.x, l.y, S.d, [w[0] * (auto ? .9 : .8), w[1] * (auto ? .9 : .8)], GK) : oddSolver(l, w); S.plan = null; }
    if (S.gen) for (let i = 0; i < 1 && S.gen; i++) { const r = S.gen.next(); if (r.done) { S.gen = null; const p = r.value; S.plan = { a: p.a + gauss() * E.ang * (toB() < 15 ? .4 : 1), v: p.v * (1 + gauss() * E.pow * (toB() < 15 ? .5 : 1)), bank: p.bank + gauss() * E.bank, d: S.d }; } }   /* (its own read of an odd mode may pick another disc) */
    S.think -= dt; if (!S.plan || S.think > 0) return; if (S.think > -.8 && !m.onKick) return;
    const p = S.plan; S.plan = null; S.think = null; const w = wind(); fire({ a: p.a, v: clamp(p.v, 1, DISCS[p.d].v), bank: clamp(p.bank, -.8, .8), d: p.d, w: [+w[0].toFixed(3), +w[1].toFixed(3)], seed: R() * 1e9 | 0 });
  }
  function autoNext() { const l = S.lie[0]; if (l.done) { S.hole = (S.hole + 1) % HOLES.length; texKeep(S.hole); S.lie = [lie0(S.hole), lie0(S.hole)]; newWind(); view = null; } S.phase = 'aim'; S.t = 0; S.think = S.gen = null; }
  function tick(dt, m) {
    if (giOn && U.lesson()) { giOn = false; gi.classList.remove('on'); } time += dt; flash = Math.max(0, flash - dt * 1.2); moment = Math.max(0, moment - dt * .5); if (m.onKick) lastK = time;
    if (m.onDrop) { lastDrop = time; if (time - chainsT < 1.2 && S.phase === 'show' && U.on() && !moment) dropMoment(); }
    for (const b of bits) { b.t += dt; if (b.ring) continue; const w = wind(); b.v[0] += (w[0] * .5 - b.v[0]) * dt * .8; b.v[1] += (w[1] * .5 - b.v[1]) * dt * .8; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; b.p[0] += Math.sin(b.t * 3 + b.w[0]) * dt * .5; if (b.p[2] < .02) { b.p[2] = .02; b.v = [0, 0, 0]; } const wl = Math.hypot(...b.w); if (b.p[2] > .03 && wl) b.q = qMul(qAxis(b.w[0] / wl, b.w[1] / wl, b.w[2] / wl, wl * dt), b.q); }
    bits = bits.filter(b => b.t < b.life); if (bits.length > 90) bits.splice(0, bits.length - 90);
    if ((barT -= dt) <= 0 && U.on() && GK.gust && S.phase === 'aim') { barT = .5; bar(); }
    if (S.dog || S.cows.length) critters(dt); for (const b of bumpT) b[0] += dt; if (S.ufo) return ufoTick(dt, m);
    if (S.fly) { const F = S.fly; F.t += dt; while (F.ei < F.r.ev.length && F.r.ev[F.ei][0] <= F.t) ev(F.r.ev[F.ei++]); if (F.t >= (F.r.got ? F.r.got.t : F.r.t + .1)) landed(); return; }
    if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt;
    if (S.phase === 'aim') { if (!U.on() || me().cpu) cpu(m, dt); }
    else if (S.phase === 'show' && S.t > (md() === 'fetch' && S.dog && S.dog.has ? 2.6 : 1.5)) { if (!U.on()) autoNext(); else if (host()) nextTurn(); else if (S.wait) { const w = S.wait; S.wait = null; load(w); } }
    else if (S.phase === 'card' && S.t > 2.8 && host()) nextHole();
  }
  // ---- the picture: the hole framed on the screen round the thrower and the basket, following the disc in flight
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, RM = RMS[S.hole], c = HOLES[S.hole].cam, t = I.t + (on ? 66 : 4), bt = I.b + (on ? 74 : 4), w = W - I.l - I.r, hh = H - t - bt, h = HOLES[S.hole], b = h.basket, s0 = Math.max(W / (2 * c.tx), H / (2 * c.ty));
    const P = [RM.pic(b[0], b[1], 1.6), RM.pic(b[0], b[1], 0)], F = S.fly, l = S.fly ? S.lie[F.owner] : L(), M = md();
    if (M === 'ufo' && on) { P.length = 0; const u = S.ufo || S.wreck; if (u) { const cx2 = Math.cos(u.a) * 7, cy2 = Math.sin(u.a) * 7; for (const [dx, dy] of [[-15, -11], [15, -11], [-15, 14], [15, 14]]) P.push(RM.pic(u.x + cx2 + dx, u.y + cy2 + dy, 0)); } else { P.push(RM.pic(l.x, l.y, 0)); for (const p of h.path) P.push(RM.pic(p[0], p[1], 0)); } }
    else if (M === 'fetch' && S.dog && on) { P.length = 0; const g = S.dog, dx = g.gx - l.x, dy = g.gy - l.y, dl = Math.hypot(dx, dy) || 1; P.push(RM.pic(l.x, l.y, 0), RM.pic(l.x, l.y, 2)); if (S.phase === 'show') P.push(RM.pic(g.x, g.y, 0), RM.pic(g.x + 7, g.y + 9, 0), RM.pic(g.x - 7, g.y + 5, 0)); else P.push(RM.pic(g.gx - 9, g.gy + 6, 0), RM.pic(g.gx + 9, g.gy + 6, 0), RM.pic(l.x + dx / dl * (dl + 26), l.y + dy / dl * (dl + 26), 0)); if (F) { const j = Math.min(F.r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4; P.push(RM.pic(F.r.path[j], F.r.path[j + 1], F.r.path[j + 2])); } }
    else if (F) { const r = F.r, j = Math.min(r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4; P.push(RM.pic(r.path[j], r.path[j + 1], r.path[j + 2]), RM.pic(l.x, l.y, 0)); }
    else { P.push(RM.pic(l.x, l.y, 0), RM.pic(l.x, l.y, 2)); if (!S.n[0] && !S.n[1] || !on) for (const p of h.path) P.push(RM.pic(p[0], p[1], 0)); }
    let x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])); const pad = .04; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    let s = Math.min(w / (x1 - x0), hh / (y1 - y0)); s = clamp(s, s0, s0 * 3.6);
    const want = { s, cx: I.l + w / 2 - s * (x0 + x1) / 2, cy: t + hh / 2 + s * (y0 + y1) / 2 }; if (!view || view.k !== S.hole) view = { ...want, k: S.hole }; const kk = drag || U.holding() ? 0 : 1 - Math.exp(-(m.dt || .016) * (F ? 1.6 : 2.2));   /* held still while you pull */
    view = { k: S.hole, s: Math.exp(mix(Math.log(view.s), Math.log(want.s), kk)), cx: mix(view.cx, want.cx, kk), cy: mix(view.cy, want.cy, kk) };
    const vs = Math.max(view.s, s0) * (1 + .004 * (m.kick || 0) + .02 * moment); RM.look(vs, clamp(view.cx, W - vs * c.tx, vs * c.tx), clamp(view.cy, H - vs * c.ty, vs * c.ty), 0);
    const A = RM.A, K = new Float32Array([A[0], A[2], 0, 0, A[1], A[3], 0, 0, 0, 0, 1, 0, RM.B[0], RM.B[1], 0, 1]); G.VP = mul(K, FARV[S.hole]); return RM;   /* the room's own lens stops at 60 m; a hole runs past that */
  }
  // ---- drawing
  const PC = [[1, .78, .35], [.45, .85, 1]], DS = 4.4;
  /** the ring on the ground: where the throw should come down */
  const aimT = () => { if (S.aim) return S.aim; const l = L(); if (md() === 'fetch' && S.dog) { const g = S.dog, dx = g.gx - l.x, dy = g.gy - l.y, d = Math.hypot(dx, dy) || 1; return [g.gx + dx / d * 7, g.gy + dy / d * 7]; } return target(S.hole, l.x, l.y, S.d).p; };
  const toAim = () => { const l = L(), c = aimT(); return Math.atan2(c[1] - l.y, c[0] - l.x); };
  let zk = '', zp = null, pv = null, pvK = '';
  /** the throw that gets to the ring from here, worked out again only when something about it changed */
  function plan() { const l = L(), t = aimT(), k = [S.hole, l.x, l.y, t[0].toFixed(2), t[1].toFixed(2), S.d, S.bank.toFixed(2), S.w0[0].toFixed(2), U.challenge].join(); if (k !== zk) { zk = k; zp = md() === 'ufo' ? { a: Math.atan2(t[1] - l.y, t[0] - l.x), p: .94, gold: [.86, 1] } : aimFor(S.hole, l.x, l.y, t, S.d, S.bank, S.w0, GK); } return zp; }
  const arm = p => { const z = plan(), g = z.gold; return GK.help && p >= g[0] && p <= g[1] ? mix(p, z.p, GK.help) : p; };
  function aimNow() { if (drag && drag.a != null) return drag; if (mine() && !drag && !U.touch && (U.hm || U.holding() || S.aim)) { const z = plan(); return { a: z.a, v: armV(S.d, U.holding() ? arm(S.pw) : z.p), bank: S.bank }; } if (mine() && U.motion.on) return { a: toAim() - clamp(U.motion.tilt[0] / 24, -1, 1) * .4, v: null, bank: 0 }; if (S.plan && U.on()) return S.plan; return null; }
  function preview(A) { const l = L(), key = [S.hole, l.x, l.y, A.a.toFixed(4), A.v.toFixed(3), A.bank.toFixed(3), S.d, S.turn].join(); if (key !== pvK) { pvK = key; pv = flight(S.hole, l.x, l.y, A.a, A.v, A.bank, S.d, GK.help ? S.w0 : [0, 0], 7, GK, { bumps: bumps() }); } return pv; }
  function discAt(x, y, z, ph, a, d, sc, al = 1) { const q = qMul(qAxis(Math.cos(a), Math.sin(a), 0, -ph), qAxis(-Math.sin(a), Math.cos(a), 0, 0)); G.draw(discM[d], pose([x, y, z], q, sc), { shine: .9, al }); }
  function shadow(x, y, z, r, al) { const k = z / SUN[2]; G.flat(x - SUN[0] * k, y - SUN[1] * k, .01, r, r * .9, [0, 0, 0], al * clamp(1 - z / 14, .25, 1)); }
  function draw(m) {
    if (!U.layout()) return; const RM = look(m), k = m.kick || 0, h = HOLES[S.hole], b = h.basket, T = tex(S.hole), F = S.fly, g = .30 + .55 * k + .2 * (m.bass || 0) + .6 * flash + .8 * moment;
    G.begin(); G.plate(T.base, RM.A, RM.B, { glowTex: T.glow, glow: g, lamp: .025 * k, nearTex: T.near, near: RM.s > Math.max(G.W / (2 * h.cam.tx), G.H / (2 * h.cam.ty)) * 1.3 ? 1 : 0, X: NEARX[S.hole] });
    G.lights = [[SUN[0], SUN[1], SUN[2], -1, [2.3, 1.55, .9]], [0, 0, 1, -1, [.30, .36, .48]], [b[0], b[1], 1.6, .6, [.5 + 1.2 * k + flash, .35 + .8 * k + .7 * flash, .15 + .3 * k]]]; G.sky = [.20, .22, .30]; G.gnd = [.06, .07, .03];
    const A = S.phase === 'aim' && !F ? aimNow() : null;
    if (md() === 'bump') bumperShadows(); if (S.dog || S.cows.length) critterShadows(); if (A && mine() && !drag && !U.touch) { const c = aimT(), q = 1 + .06 * Math.sin(time * 4); G.flat(c[0], c[1], .02, 1.15 * q, 1.15 * q, [0, 0, 0], .4, 'ring'); G.flat(c[0], c[1], .02, 1.05 * q, 1.05 * q, [1, .82, .35], .95, 'ring'); }
    if (A && md() !== 'ufo' && A.a != null && A.v != null && (mine() || U.on() && me().cpu)) { const r = preview(A), n = r.path.length / 4, upto = Math.max(8, Math.floor(n * GK.line)), cpuA = me().cpu ? .35 : .9;
      for (let i = 6; i < upto; i += 5) { const j = i * 4, q = G.at(r.path[j], r.path[j + 1], r.path[j + 2]), rr = Math.max(2.6, .09 * RM.s / q[3]), al = cpuA * (1 - .55 * i / upto); G.spot(q[0], q[1], rr + 1.2, rr + 1.2, [0, 0, 0], al * .35, 'disc', 0); G.spot(q[0], q[1], rr, rr, [1, .93, .78], al, 'disc', 0); }
      if (GK.line >= 1) { const e = G.at(r.x, r.y, .02); G.spot(e[0], e[1], 9, 6, r.holed ? [1, .85, .3] : [1, .95, .85], .8, 'ring'); const c = r.ev.find(e => e[1] === 'trunk' || e[1] === 'leaf'); if (c) { const q = G.at(c[3], c[4], c[5]); G.spot(q[0], q[1], 11, 11, [0, 0, 0], .4 * cpuA, 'ring', 0); G.spot(q[0], q[1], 9.5, 9.5, [1, .45, .2], cpuA, 'ring', 0); } } }   /* an orange ring where it would clip a tree */
    for (const bt of bits) if (bt.ring) for (let j = 0; j < 3; j++) { const t = bt.t - j * .22; if (t > 0) { const rr = .1 + t * .5; G.flat(bt.p[0], bt.p[1], -.24, rr, rr, [.8, .88, .95], .45 * (1 - t / 1.4) * (1 - j * .25), 'ring', 1); } }
    const odd = md() === 'fetch' || md() === 'ufo'; U.who.forEach((w, i) => { const l = S.lie[i]; if (l.done || F && F.owner === i || odd && (i !== S.turn || S.phase !== 'aim')) return; shadow(l.x, l.y, .02, .14 * DS, .45); });
    if (S.ufo || S.wreck) ufoGlow(); if (F) { const r = F.r, j = Math.min(r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4; shadow(r.path[j], r.path[j + 1], r.path[j + 2], .14 * DS, .5);
      for (let i = 1; i < 22; i++) { const j0 = j - i * 4, j1 = j0 + 4; if (j0 < 0) break; const p0 = G.at(r.path[j0], r.path[j0 + 1], r.path[j0 + 2]), p1 = G.at(r.path[j1], r.path[j1 + 1], r.path[j1 + 2]); G.line(p0[0], p0[1], p1[0], p1[1], 2 * (1 - i / 22), 2 * (1 - (i - 1) / 22), [1, .92, .78], .5 * (1 - i / 22), 'line'); } }
    if (!U.on() || S.phase === 'aim' && mine() && !drag) { const l = L(), p = G.at(l.x, l.y, .02), rr = .45 * RM.s / p[3] * (1 + .08 * Math.sin(time * 3)); if (mine()) G.spot(p[0], p[1], rr, rr * .7, PC[S.turn], .55, 'ring'); }
    G.flush(); G.solid(); G.draw(hide[S.hole], pose([0, 0, 0], I0), { al: 0, deep: true }); if (md() === 'bump') bumpers(); if (S.dog || S.cows.length) critterDraw();
    U.who.forEach((w, i) => { const l = S.lie[i]; if (l.done || F && F.owner === i || odd && (i !== S.turn || S.phase !== 'aim')) return; if (md() === 'ufo') saucer(l.x, l.y, .5, -Math.PI / 2, 0, 1); else discAt(l.x, l.y, .03, 0, 0, S.phase === 'aim' && i === S.turn ? S.d : l.d, DS * .9); });
    if (!U.on() && !F && !S.lie[0].done) discAt(S.lie[0].x, S.lie[0].y, .03, 0, 0, S.lie[0].d, DS * .9);
    if (F) { const r = F.r, j = Math.min(r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4, j2 = Math.max(0, j - 8), a = Math.atan2(r.path[j + 1] - r.path[j2 + 1], r.path[j] - r.path[j2]) || F.a; discAt(r.path[j], r.path[j + 1], r.path[j + 2], r.path[j + 3], a, F.d, DS); }
    else if (S.phase === 'show' && !odd && S.lie.some(l => l.done) && time - chainsT < 2.5) discAt(b[0], b[1], .64, .5, 0, S.lie[S.fly ? 0 : S.turn].d, 1.6);
    for (const bt of bits) if (!bt.ring) { const l = Math.hypot(...bt.q); G.draw(leafMs[bt.kind], pose(bt.p, bt.q.map(x => x / l), .16), { shine: .3, al: clamp((bt.life - bt.t) * 1.5, 0, 1) }); }
    G.flush();
    const ct = time - chainsT; if (ct < 1.6) { const sw = Math.exp(-ct * 2.6) * .07, cs = [.92, .90, .86]; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, ca = Math.cos(a), sa = Math.sin(a), o = sw * Math.sin(ct * 19 + i * 1.7), p0 = G.at(b[0] + .27 * ca, b[1] + .27 * sa, 1.30), p1 = G.at(b[0] + (.21 + o) * ca + o * sa, b[1] + (.21 + o) * sa - o * ca, 1.02), p2 = G.at(b[0] + .07 * ca, b[1] + .07 * sa, .76), wd = Math.max(.5, .007 * RM.s / p1[3]); G.line(p0[0], p0[1], p1[0], p1[1], wd, wd, cs, .7 * Math.min(1, (1.6 - ct) * 2), 'line'); G.line(p1[0], p1[1], p2[0], p2[1], wd, wd, cs, .7 * Math.min(1, (1.6 - ct) * 2), 'line'); } G.flush(); }
  }
  // ---- your hand: pull back from anywhere and let go; the pull's length is the power, its bow the bank
  const cv = U.cv;
  function pull(x, y) {
    const RM = RMS[S.hole], px = Math.hypot(x - drag.x, y - drag.y); if (px < 14) return { a: null };
    const p = RM.hit(x, y, [0, 0, 1], 0), p0 = drag.w0, f = clamp(px / (Math.min(G.W, G.H) * .46), 0, 1), dx = x - drag.x, dy = y - drag.y; let off = 0;
    for (const [qx, qy] of drag.pts) { const t = clamp(((qx - drag.x) * dx + (qy - drag.y) * dy) / (px * px), 0, 1), o = qx - (drag.x + dx * t); if (Math.abs(o) > Math.abs(off)) off = o; }
    return { a: Math.atan2(p0[1] - p[1], p0[0] - p[0]), v: DISCS[S.d].v * (.1 + .9 * Math.pow(f, 1.15)), bank: clamp(-off / Math.max(px, 70) * 1.9, -.7, .7), f };
  }
  const steering = () => S.phase === 'ufo' && S.ufo && U.on() && !me().cpu && !U.open(), lead = e => { const p = RMS[S.hole].hit(...U.spot(e), [0, 0, 1], 0); S.ufo.goal = [p[0], p[1]]; S.ufo.turn = 0; };
  U.hold({ can: mine, get rate() { return U.ch() ? 1.6 : 1.9; }, point: (x, y) => { const p = RMS[S.hole].hit(x, y, [0, 0, 1], 0), l = L(), d = Math.hypot(p[0] - l.x, p[1] - l.y); if (d < 1.5 || d > 140) return; S.aim = [p[0], p[1]]; const b = HOLES[S.hole].basket; if (md() !== 'fetch' && Math.hypot(p[0] - b[0], p[1] - b[1]) < (GK.help ? 2.4 : 1)) S.aim = [b[0], b[1]]; },
    nudge: (x, y) => { const l = L(), c = aimT(), a = Math.atan2(c[1] - l.y, c[0] - l.x) - x * .55, d = clamp(Math.hypot(c[0] - l.x, c[1] - l.y) + y * 16, 2, 90); S.aim = [l.x + Math.cos(a) * d, l.y + Math.sin(a) * d]; },
    zone: () => plan().gold, begin: () => { S.pw = 0; }, lift: p => { S.pw = p; }, go: p => { const z = plan(); throwNow(z.a + gauss() * .003, armV(S.d, arm(p)), S.bank); } });
  const tilt = d => { S.bank = clamp(S.bank + d, -.7, .7); U.say(Math.abs(S.bank) < .05 ? 'Flat' : `Bends ${S.bank > 0 ? 'left' : 'right'}${Math.abs(S.bank) > .45 ? ', a lot' : ''}`, 600); };
  cv.addEventListener('wheel', e => { if (!mine() || md() === 'ufo') return; e.preventDefault(); tilt(e.deltaY < 0 ? .1 : -.1); }, { passive: false });
  const onUp = e => { if (!cv.isConnected) return removeEventListener('keyup', onUp); if (S.ufo && (/^Arrow(Left|Right)$/.test(e.key) || /^[ad]$/i.test(e.key))) S.ufo.turn = 0; }; addEventListener('keyup', onUp);
  cv.addEventListener('pointerdown', e => { if (steering()) { lead(e); return; } if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, pts: [], a: null, w0: RMS[S.hole].hit(x, y, [0, 0, 1], 0) }; dk.hidden = true; U.hint(''); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (steering()) { lead(e); return; } if (!drag || e.pointerId !== drag.id) return; if (!mine()) { drag = null; return; } const [x, y] = U.spot(e); drag.pts.push([x, y]); if (drag.pts.length > 80) drag.pts.splice(0, 2); Object.assign(drag, pull(x, y)); });
  const letGo = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (e.type !== 'pointerup' || !mine() || d.a == null) { dkSet(); return; } throwNow(d.a + gauss() * .004, d.v * (1 + gauss() * .012), d.bank); };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
  function throwNow(a, v, bank) { const w = wind(); S.lastBank = bank; fire({ a, v: clamp(v, 1, DISCS[S.d].v), bank: clamp(bank, -.8, .8), d: S.d, w: [+w[0].toFixed(3), +w[1].toFixed(3)], seed: R() * 1e9 | 0 }); }
  function key(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (steering()) { const d = k === 'ArrowLeft' || k === 'a' ? 1 : k === 'ArrowRight' || k === 'd' ? -1 : 0; if (d) { S.ufo.goal = null; S.ufo.turn = d; } return !!d; }
    if (!mine()) return false;
    if (k === '1' || k === '2' || k === '3') { S.d = +k - 1; S.dPick = true; dkSet(); return true; }
    if (k === 'a' || k === 'd') { tilt(k === 'a' ? .1 : -.1); return true; }
    if (U.free && rounds() && (k === 't' || k === 'p' || k === 'n')) { goTo(k); return true; } return false;
  }
  // ---- the odd modes. Rubber bumpers on the fairway, a dog that catches, a saucer to steer over a herd of cows.
  const seen = (h, x, y) => h.trees.every(q => { const e = h.cam.eye, d = [e[0] - x, e[1] - y, e[2] - 1.5], u = [(x - q.x) / q.cr, (y - q.y) / q.cr, (1.5 - q.cz) / q.ch], v = [d[0] / q.cr, d[1] / q.cr, d[2] / q.ch], b = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], a = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, t = clamp(-b / a, 0, 1); return Math.hypot(u[0] + v[0] * t, u[1] + v[1] * t, u[2] + v[2] * t) > 1.08; });
  const BUMPS = HOLES.map((h, k) => { const P = h.path, L0 = P.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0), at = s => { for (let i = 0; ; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === P.length - 2) { const t = clamp(s / l, 0, 1); return [mix(a[0], b[0], t), mix(a[1], b[1], t), (b[0] - a[0]) / l, (b[1] - a[1]) / l, mix(a[2], b[2], t)]; } s -= l; } }; return [.44, .62, .8].map((f, j) => { const [x, y, ux, uy, w] = at(f * L0), sd = (j + k) % 2 ? 1 : -1, o = w * ([sd * (j === 1 ? .5 : .32), sd * .15, -sd * .3, -sd * .55, 0].find(q => seen(h, x - uy * w * q, y + ux * w * q)) || 0); return { x: x - uy * o, y: y + ux * o, r: 1.2, h: 3.1, wet: h.water.some(q => COURSE.inW(x - uy * o, y + ux * o, q)) }; }); });
  const bumps = () => { if (md() !== 'bump') return null; const got = S.hits[S.turn]; return BUMPS[S.hole].filter((b, j) => !got.includes(j)); }, bumpT = Array.from({ length: 3 }, () => [9]);
  const BM = {}, once = (k, f) => BM[k] || (BM[k] = f()), bumpM = () => once('bump', () => { const A = [.92, .20, .06, .35], W = [.92, .88, .78, .4], D = [.05, .05, .06, .6]; return G.mesh(lathe([[1.02, 0, D], [1.2, .12, D], [1.2, .34, D], [1.1, .44, A], [1.12, .75, A], [1.06, 1.1, W], [1.04, 1.45, W], [.96, 1.8, A], [.9, 2.12, A], [.8, 2.42, W], [.66, 2.68, W], [.44, 2.92, A], [.2, 3.06, A], [0, 3.1]], 36)); });
  const sized = (M, x, y, z) => { for (let i = 0; i < 3; i++) { M[i] *= x; M[4 + i] *= y; M[8 + i] *= z; } return M; }, yaw = a => qAxis(0, 0, 1, a);
  /** a bumper was hit: it squashes, and it has gone flat for whoever hit it */
  function bumped(n, x, y, z) {
    const j = BUMPS[S.hole].findIndex(b => b.x === x && b.y === y), i = S.fly ? S.fly.owner : S.turn; if (j < 0) return; if (!S.hits[i].includes(j)) S.hits[i].push(j); bumpT[j][0] = 0; S.fly.chain = (S.fly.chain || 0) + 1; const v = S.fly.chain; S.pts[i] += v;
    snd.tone(.16, 150, .22, { to: 340, type: 'triangle' }); snd.tone(.10, 520 + 130 * v, .16, { at: .03, type: 'triangle' }); snd.noise(.08, 500, .1, { type: 'lowpass' }); if (U.touch && navigator.vibrate && !me().cpu && !me().far) navigator.vibrate(14); U.say(v > 1 ? `${v} in a row, ${v} points` : 'Off the rubber, 1 point', 1000, v > 1); bar();
  }
  const soft = (x, y, z, rx, ry, al, a) => { const k = z / SUN[2]; G.flat(x - SUN[0] * k, y - SUN[1] * k, .01, rx, ry, [0, 0, 0], al, 'shade', 0, a); }, SA = Math.atan2(-SUN[1], -SUN[0]);
  function bumperShadows() { BUMPS[S.hole].forEach((b, j) => { const f = S.hits[S.turn].includes(j) ? .25 : 1; soft(b.x, b.y, 0, 1.7, 1.7, .5, 0); if (!b.wet) { soft(b.x, b.y, .9 * f, 2.2, 1.25, .42, SA); soft(b.x, b.y, 1.9 * f, 2, .95, .3 * f, SA); } }); }
  function bumpers() { BUMPS[S.hole].forEach((b, j) => { const t = bumpT[j][0], dead = S.hits[S.turn].includes(j), sq = 1 + .34 * Math.sin(t * 26) * Math.exp(-t * 5), z = dead ? mix(sq, .2, ease(clamp((t - .35) / .8, 0, 1))) : sq; G.draw(bumpM(), sized(pose([b.x, b.y, b.wet ? -.2 : 0], yaw(j)), 1 + (1 - z) * .22, 1 + (1 - z) * .22, z), { shine: .8, tint: dead ? [.75, .75, .75] : null }); }); }
  // the dog: a beagle, drawn bigger than life so he reads from up here. He runs for where he can meet the disc, and jumps for it.
  const DG = 3.6, VD = [15, 13, 11.5, 10], ball = (r, p, c) => { const m = globe(2, c, () => r); for (let i = 0; i < m.a.length; i += 3) for (let j = 0; j < 3; j++) m.a[i + j] += p[j]; return m; };
  const newDog = (x, y) => ({ x, y, gx: x, gy: y, a: -Math.PI / 2, v: 0, ph: 0, z: 0, has: -1, wag: 0 });
  const dogM = () => once('dog', () => { const B = [.40, .19, .07, .75], K = [.06, .045, .04, .7], W = [.86, .81, .72, .8], E = [.24, .10, .04, .75], P = [[[-.24, 0, .37], [.18, 0, .39], .125, .15, K], [[.2, 0, .32], [.25, 0, .35], .115, .1, W], [[-.12, 0, .29], [.12, 0, .29], .085, .1, W], [[-.23, .06, .33], [-.24, .07, .25], .09, .06, B], [[-.23, -.06, .33], [-.24, -.07, .25], .09, .06, B], [[.23, 0, .45], [.33, 0, .56], .09, .08, B], [[.36, 0, .63], [.40, 0, .63], .118, .112, B], [[.46, 0, .59], [.55, 0, .575], .064, .052, W], [[.44, 0, .7], [.5, 0, .64], .03, .035, W], [[.32, .095, .69], [.30, .14, .53], .036, .05, E], [[.32, -.095, .69], [.30, -.14, .53], .036, .05, E]];
    return { body: G.mesh(join(clay(P, .02, .022), ball(.026, [.602, 0, .60], [.02, .02, .02, .2]), ball(.02, [.478, .056, .668], [.02, .015, .01, .1]), ball(.02, [.478, -.056, .668], [.02, .015, .01, .1]))), leg: G.mesh(clay([[[0, 0, 0], [.005, 0, -.17], .055, .034, B], [[.005, 0, -.19], [.035, 0, -.285], .032, .036, W]], .016, .018)), tail: G.mesh(clay([[[0, 0, 0], [-.07, 0, .13], .034, .03, B], [[-.07, 0, .15], [-.075, 0, .21], .028, .016, W]], .014, .016)) }; });
  function placeDog() { const h = HOLES[S.hole], t = teeOf(S.hole), a0 = Math.atan2(h.basket[1] - t[1], h.basket[0] - t[0]); let x = 0, y = 0; for (let i = 0; i < 60; i++) { const a = a0 + (R() - .5) * .5, d = 14 + R() * 17; x = t[0] + Math.cos(a) * d; y = t[1] + Math.sin(a) * d; if (h.trees.every(q => Math.hypot(q.x - x, q.y - y) > 3) && seen(h, x, y) && !h.water.some(q => COURSE.inW(x, y, q, 2))) break; } if (S.dog) { S.dog.gx = x; S.dog.gy = y; S.dog.has = -1; } else S.dog = newDog(x, y); }
  /** where he can get to the disc in the air, from the place he waits at: { t, x, y, z } or null */
  function chase(r, vd = VD[U.ch()]) { const g = S.dog, P = r.path; let best = null; for (let i = 36; i * 4 < P.length; i++) { const x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2], t = i / 60; if (z > 3.1 || z < .3 || t > r.t) continue; if (Math.hypot(x - g.gx, y - g.gy) < vd * (t - .3) + 1 && !HOLES[S.hole].water.some(q => COURSE.inW(x, y, q))) best = { t, x, y, z }; } return best; }
  function fetched(r, i) { const c = r.got, l = lie0(S.hole), g = S.dog; if (!U.on()) return; if (c) { const m = Math.round(Math.hypot(c.x - l.x, c.y - l.y)); g.has = S.lie[i].d; S.pts[i] += m; S.made++; U.say(`Caught, ${m} meters`, 1500, m > 40); [0, 1].forEach(k => { snd.tone(.13, 420, .09, { to: 250, type: 'square', at: k * .17 }); snd.noise(.05, 900, .07, { at: k * .17 }); }); if (m > 40) [0, 4, 7].forEach((q, k) => snd.tone(.07, 587 * Math.pow(2, q / 12), .3, { at: .35 + k * .08, type: 'triangle' })); } else { g.drop = [r.x, r.y]; U.say(r.end === 'water' ? 'In the pond' : 'It touched the grass', 1300); } bar(); }
  function tryNext() { const n = U.who.length, T = TRIES[md()]; if (!U.free && S.n.slice(0, n).every(v => v >= T)) return over(); let t = (S.turn + 1) % n; while (!U.free && S.n[t] >= T) t = (t + 1) % n; S.turn = t; S.wreck = null; if (md() === 'fetch') placeDog(); else { S.hole = HERD[Math.min(...S.n.slice(0, n)) % HERD.length]; texKeep(S.hole); view = null; S.lie = [lie0(S.hole), lie0(S.hole)]; if (n > 1 && t === 1 && S.cows0) S.cows = S.cows0.map(c => ({ ...c })); else herd(); } ready(); if (md() === 'fetch') S.d = 0; bar(); send({ k: 'state', st: state() }); if (n > 1) U.say(me().you ? 'Your throw' : me().name, 900); }
  // the herd, and the saucer that takes it. A cow under the beam floats up; they run from it, faster on the harder challenges
  const HERD = [0, 1, 3], CZ = 1.9, PICK = 3, RUN = [0, 2.6, 4.2, 6];
  const cowM = (brown, graze) => once('cow' + brown + graze, () => { const W = brown ? [.40, .18, .08, .8] : [.70, .67, .61, .85], K = [.035, .03, .03, .7], N = [.78, .42, .36, .6], H = [.8, .74, .58, .4], hd = graze ? [[[.55, 0, 1], [.86, 0, .72], .23, .17], [[.9, 0, .6], [1.0, 0, .36], .15, .12], [[1.02, 0, .28], [1.03, 0, .25], .115, .11]] : [[[.55, 0, 1.06], [.86, 0, 1.24], .23, .17], [[.93, 0, 1.28], [1.13, 0, 1.12], .155, .12], [[1.17, 0, 1.08], [1.21, 0, 1.07], .115, .11]], e = graze ? [.86, .72] : [.88, 1.36], P = [[[-.55, 0, .97], [.48, 0, .98], .36, .35, W], [[-.2, 0, .84], [.2, 0, .84], .33, .33, W], [...hd[0], W], [...hd[1], brown ? W : W], [...hd[2], N], [[-.36, 0, .6], [-.28, 0, .6], .14, .13, N], [[-.92, 0, 1.18], [-1.02, 0, .62], .035, .03, W], [[-1.02, 0, .56], [-1.03, 0, .44], .055, .035, K]];
    for (const s of [1, -1]) { P.push([[e[0], s * .14, e[1]], [e[0] - .03, s * .30, e[1] - .02], .06, .04, brown ? W : K], [[e[0], s * .07, e[1] + .06], [e[0] + .02, s * .13, e[1] + .17], .035, .018, H]); for (const x of [-.52, .44]) P.push([[x, s * .19, .8], [x, s * .19, .16], .115, .07, W], [[x + .01, s * .19, .08], [x + .02, s * .19, .06], .078, .082, K]); }
    const m = clay(P, .046, .045, brown ? null : (x, y, z, c) => c[0] > .7 && x < 1.05 && Math.sin(x * 4.3 + 1) * Math.cos(y * 4 + x * 2.2) + .8 * Math.sin(z * 4.4 + x * 1.9 + y * 2) > .42 ? K : c); return G.mesh(m); });
  function herd() { const h = HOLES[S.hole], P = h.path, C = [], t0 = teeOf(S.hole); for (let i = 0; i < 500 && C.length < 9; i++) { const j = R() * (P.length - 1) | 0, f = R(), w = P[j][2] + 2.5, x = mix(P[j][0], P[j + 1][0], f) + (R() - .5) * 2 * w, y = mix(P[j][1], P[j + 1][1], f) + (R() - .5) * 4; if (Math.hypot(x - t0[0], y - t0[1]) < 13 || y > h.basket[1] + 4 || Math.hypot(x - h.basket[0], y - h.basket[1]) < 3 || h.trees.some(q => Math.hypot(q.x - x, q.y - y) < 2.2) || !seen(h, x, y) || C.some(c => Math.hypot(c.x - x, c.y - y) < 4.5) || h.water.some(q => COURSE.inW(x, y, q, 1))) continue; C.push({ x, y, a: R() * 6.283, brown: C.length % 4 === 3 ? 1 : 0, graze: R() < .55 ? 1 : 0, up: 0, ph: R() * 6, spd: 0, turn: 0 }); } S.cows = C; S.cows0 = C.map(c => ({ ...c })); }
  function launch(p) { const l = L(), q = clamp((p.v / DISCS[p.d].v - .1) / .9, 0, 1); S.phase = 'ufo'; S.t = 0; U.root.style.setProperty('--sy', 'calc(var(--it,0px) + 118px)'); drag = null; S.pw = 0; S.think = S.gen = S.plan = null; dk.hidden = pk.hidden = true; U.hint(''); S.n[S.turn]++; S.ufo = { x: l.x, y: l.y, z: .8, a: p.a, v: 13, turn: 0, goal: null, fuel: 7 + 5 * q, full: 7 + 5 * q, got: 0, lean: 0, cd: 0, spin: 0, hum: 0 }; snd.wake(); snd.tone(.12, 180, .7, { to: 720, type: 'triangle' }); snd.noise(.06, 700, .5, { to: 2400 }); if (!me().cpu) U.say(q > .85 ? 'Full battery' : 'Off it goes', 800); bar(); }
  function ufoTick(dt, m) {
    const u = S.ufo, h = HOLES[S.hole]; if (U.open()) return; S.t += dt; u.spin += dt * 3; u.cd -= dt;
    if (u.down) { u.down += dt; u.z = Math.max(.42, u.z - dt * u.down * 9); u.x += Math.cos(u.a) * dt * 5 * Math.max(0, 1 - u.down); u.y += Math.sin(u.a) * dt * 5 * Math.max(0, 1 - u.down); u.lean = .5 * Math.sin(u.down * 9) * Math.exp(-u.down * 2); if (u.z <= .43 && !u.hit) { u.hit = 1; snd.noise(.2, 300, .2, { type: 'lowpass' }); } if (u.down > 1.3) { S.wreck = { x: u.x, y: u.y, a: u.a, spin: u.spin }; S.ufo = null; S.phase = 'show'; S.t = 0; U.root.style.removeProperty('--sy'); U.say(`${u.got} beamed up`, 1400, u.got > 4); bar(); } return; }
    u.fuel -= dt; if ((barT -= dt) <= 0) { barT = .3; bar(); if (u.fuel < 2.6) snd.tone(.04, 880, .06, { type: 'triangle' }); } if (u.fuel <= 0) { u.down = .01; snd.tone(.12, 500, .9, { to: 90, type: 'triangle' }); return; }
    if (me().cpu) { const E = { easy: .5, normal: .2, hard: 0 }[me().cpu] || 0; let b = null, bs = 1e9; for (const c of S.cows) if (!c.up) { const dx = c.x - u.x, dy = c.y - u.y, an = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - u.a), Math.cos(Math.atan2(dy, dx) - u.a))), s = Math.hypot(dx, dy) + an * 7 + (c === u.want ? -5 : 0) - c.brown * 3; if (s < bs) { bs = s; b = c; } } u.want = b; u.goal = b ? [b.x + Math.sin(time * 1.3) * 4 * E, b.y + Math.cos(time * 1.1) * 4 * E] : null; }
    let w = u.turn * 2.5; if (u.goal) { const d = Math.atan2(u.goal[1] - u.y, u.goal[0] - u.x) - u.a; w = clamp(Math.atan2(Math.sin(d), Math.cos(d)) * 5, -2.9, 2.9); if (Math.hypot(u.goal[0] - u.x, u.goal[1] - u.y) < 1.2) w = 0; }
    u.a += w * dt; u.lean = mix(u.lean, -w * .13, 1 - Math.exp(-dt * 6)); let over = false; for (const c of S.cows) if (Math.hypot(c.x - u.x, c.y - u.y) < PICK + .8) over = true;
    const v = u.v * (over ? .62 : 1) * (u.goal && !me().cpu && Math.hypot(u.goal[0] - u.x, u.goal[1] - u.y) < 2.5 ? .45 : 1); u.x += Math.cos(u.a) * v * dt; u.y += Math.sin(u.a) * v * dt; u.z = mix(u.z, 5.6 + .2 * Math.sin(time * 4), 1 - Math.exp(-dt * 2.6));
    if (u.cd <= 0) for (const q of h.trees) { const dx = u.x - q.x, dy = u.y - q.y, d = Math.hypot(dx, dy); if (d < q.cr * .62 + .9 && Math.abs(u.z - q.cz) < q.ch + .4) { const n = Math.atan2(dy, dx); u.a = n + clamp(Math.atan2(Math.sin(u.a - n), Math.cos(u.a - n)), -.9, .9); u.cd = .5; u.fuel -= 1; u.goal = null; ev([0, 'leaf', 1, u.x, u.y, u.z, q.kind]); ev([0, 'trunk', .6, u.x, u.y, u.z]); U.say('Mind the trees', 700); break; } }
    if (Math.abs(u.x - h.basket[0] * .5) > 34 || u.y < -5 || u.y > h.basket[1] + 16) u.a = Math.atan2(h.basket[1] * .5 - u.y, h.basket[0] * .5 - u.x);
    for (const c of S.cows) if (!c.up && Math.hypot(c.x - u.x, c.y - u.y) < PICK && u.z > 3.5) { c.up = .001; snd.tone(.09, 260, .55, { to: 900 }); }
    for (const c of S.cows) if (c.up) { c.up += dt / .75; c.x = mix(c.x, u.x, 1 - Math.exp(-dt * 7)); c.y = mix(c.y, u.y, 1 - Math.exp(-dt * 7)); if (c.up >= 1 && !c.gone) { c.gone = 1; u.got++; S.made++; u.fuel += .5; S.pts[S.turn] += c.brown ? 2 : 1; snd.tone(.13, 150, .42, { to: 118, type: 'sawtooth', atk: .06 }); snd.tone(.09, 660 + 60 * u.got, .14, { type: 'triangle' }); if (c.brown) U.say('A brown one, 2', 700); bar(); } }
    S.cows = S.cows.filter(c => !c.gone); if (!S.cows.length) { herd(); S.cows = S.cows.filter(c => Math.hypot(c.x - u.x, c.y - u.y) > 9); u.fuel += 2; U.say('All of them. Here come more', 1100, true); }
  }
  function critters(dt) {
    const go = (g, x, y, v, stop = .2) => { const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy); if (d < stop) { g.v = 0; return true; } const s = Math.min(d, v * dt); g.x += dx / d * s; g.y += dy / d * s; const da = Math.atan2(dy, dx) - g.a; g.a += Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-dt * 11)); g.v = v; g.ph += v * dt * 1.25; return false; };
    const g = S.dog; if (g) { const F = S.fly, l = lie0(S.hole); g.wag += dt; g.z = Math.max(0, g.z - dt * 7); if (F && F.r && F.t > .3) { const c = F.r.got; if (c) { const left = Math.max(.02, c.t - F.t); if (left > dt) go(g, c.x - Math.cos(g.a) * 1.6, c.y - Math.sin(g.a) * 1.6, Math.hypot(c.x - g.x, c.y - g.y) / left, .1); if (left < .3) g.z = Math.max(0, c.z - 2) * Math.sin((1 - left / .3) * Math.PI / 2); } else if (F.t > .45) go(g, F.r.x, F.r.y, VD[U.ch()], 2.2); }
      else if (S.phase === 'show') { if (g.has >= 0) go(g, l.x, l.y, 8, 6); else if (g.drop && go(g, g.drop[0], g.drop[1], 10, 1.8)) { g.has = S.lie[S.turn].d; g.drop = null; } }
      else { g.drop = null; if (go(g, g.gx, g.gy, 11, .4)) { const da = Math.atan2(l.y - g.y, l.x - g.x) - g.a; g.a += Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-dt * 6)); } } }
    const u = S.ufo && !S.ufo.down ? S.ufo : null; for (const c of S.cows) { if (c.up) { c.a += dt * 3; continue; } const d = u ? Math.hypot(c.x - u.x, c.y - u.y) : 99, v = RUN[U.ch()]; if (d < 9 && v) { go(c, c.x + (c.x - u.x) / d * 4, c.y + (c.y - u.y) / d * 4, v * (c.brown ? 1.35 : 1)); c.graze = 0; const b = HOLES[S.hole]; c.x = clamp(c.x, -30, 30); c.y = clamp(c.y, 4, b.basket[1] + 12); } else { c.v = 0; if ((c.turn -= dt) < 0) { c.turn = 2 + R() * 5; c.graze = R() < .6 ? 1 : 0; } } }
  }
  const dogP = (g, x, y, z) => { const c = Math.cos(g.a), s = Math.sin(g.a); return [g.x + (x * c - y * s) * DG, g.y + (x * s + y * c) * DG, g.z + z * DG]; };
  function critterShadows() {
    const g = S.dog; if (g) { const f = clamp(1 - g.z / 5, .4, 1); soft(g.x, g.y, g.z + .15, 1.7, .75, .5 * f, g.a); soft(g.x, g.y, g.z + 1.3, 1.6, .7, .4 * f, g.a); const h = dogP(g, .42, 0, .6); soft(h[0], h[1], h[2], .6, .5, .34 * f, 0); }
    for (const c of S.cows) { const z = c.up ? ease(c.up) * 4.5 : 0, al = c.up ? .5 * (1 - c.up) : .5; soft(c.x, c.y, z + .1, 2.1, .95, al, c.a); soft(c.x, c.y, z + 1.6, 2, .85, al * .8, c.a); }
    const u = S.ufo; if (u) { soft(u.x, u.y, u.z, 2.2, 2.1, .4, 0); if (!u.down && u.z > 3) { G.flat(u.x, u.y, .03, PICK * 1.02, PICK * 1.02, [.55, 1, .85], .20, 'disc', .7); G.flat(u.x, u.y, .03, PICK * 1.05, PICK * 1.05, [.7, 1, .9], .5, 'ring', .6); } } else if (S.wreck) soft(S.wreck.x, S.wreck.y, .3, 2.2, 2.1, .5, 0);
  }
  function critterDraw() {
    const g = S.dog, hop = .22 * Math.exp(-(time - lastK) * 7); if (g) { const M = dogM(), run = clamp(g.v / 8, 0, 1), b = run * .13 * Math.sin(g.ph * 1.6), air = g.z > .3 ? 1 : 0, qb = qMul(yaw(g.a), qAxis(0, 1, 0, -b - air * .35)), P = [g.x, g.y, g.z + run * .35 * Math.abs(Math.sin(g.ph * .8))], put = p => { const v = Parlor.qRot(qb, p.map(x => x * DG)); return [P[0] + v[0], P[1] + v[1], P[2] + v[2]]; };
      G.draw(M.body, pose(P, qb, DG), { shine: .35 }); [[.17, .075, 0], [.17, -.075, .5], [-.25, .085, 2.8], [-.25, -.085, 3.3]].forEach(([x, y, o]) => G.draw(M.leg, pose(put([x, y, x > 0 ? .30 : .30]), qMul(qb, qAxis(0, 1, 0, air ? (x > 0 ? -1 : 1.1) : run * .85 * Math.sin(g.ph * 1.6 + o))), DG), { shine: .35 })); G.draw(M.tail, pose(put([-.34, 0, .44]), qMul(qb, qAxis(1, 0, 0, .55 * Math.sin(g.wag * (g.has >= 0 ? 22 : 11)))), DG), { shine: .35 });
      if (g.has >= 0) { const m = put([.56, 0, .53]); G.draw(discM[g.has], pose(m, qMul(qb, qAxis(0, 1, 0, .15)), DS * .8), { shine: .9 }); } }
    for (const c of S.cows) { const u = c.up || 0, s = CZ * (1 - .55 * ease(clamp(u * 1.3 - .3, 0, 1))), walk = c.v ? .07 * Math.sin(c.ph * 3) : 0; G.draw(cowM(c.brown, c.graze && !u ? 1 : 0), pose([c.x, c.y, (u ? ease(u) * 4.6 : 0) + (c.v ? Math.abs(Math.sin(c.ph * 3)) * .25 : u ? 0 : hop * (.6 + .4 * Math.sin(c.ph)))], qMul(yaw(c.a), qMul(qAxis(0, 1, 0, walk - u * .5), qAxis(1, 0, 0, u * Math.sin(time * 5) * .6))), s), { shine: .35, emis: u ? [.05, .14, .11] : null }); }
    const u = S.ufo || S.wreck; if (u) saucer(u.x, u.y, u.z || .42, u.a, u.lean || 0, S.ufo ? clamp(u.fuel / u.full, 0, 1) : 0, u.spin);
  }
  const SM = () => once('ufo', () => { const H = [.20, .215, .26, .2], D = [.07, .075, .09, .35], E = [.34, .36, .40, .14]; const al = clay([[[0, 0, .17], [0, 0, .24], .12, .1, [.30, .62, .18, .5]], [[0, 0, .36], [0, 0, .4], .13, .155, [.36, .72, .22, .4]], [[0, .1, .5], [.0, .15, .62], .016, .03, [.36, .72, .22, .4]], [[0, -.1, .5], [0, -.15, .62], .016, .03, [.36, .72, .22, .4]]], .022, .025);
    return { hull: G.mesh(lathe([[0, -.20, D], [.34, -.19, D], [.42, -.14, H], [.86, -.04, H], [.99, .015, E], [1, .035, E], [.98, .055, H], [.7, .125, H], [.5, .19, E], [.47, .205, D], [.44, .205, D], [0, .17]], 48)), dome: G.mesh(lathe([[.45, .2, [.55, .85, .95, .05]], [.43, .38, [.55, .85, .95, .05]], [.34, .54, [.55, .85, .95, .05]], [.19, .65, [.55, .85, .95, .05]], [0, .685]], 32)), pilot: G.mesh(join(al, ball(.05, [.12, .055, .40], [.01, .01, .02, .08]), ball(.05, [.12, -.055, .40], [.01, .01, .02, .08]))), lamp: G.mesh(globe(1, [1, 1, 1, .2], () => .05)), beam: G.mesh(lathe([[.36, 0, [.6, 1, .85, 1]], [1.7, -3.05, [.6, 1, .85, 1]]], 40)) }; });
  function saucer(x, y, z, a, lean, fuel, spin = 0) {
    const M = SM(), q = qMul(qAxis(Math.cos(a), Math.sin(a), 0, lean), yaw(a)), s = 1.8, P = [x, y, z]; G.draw(M.hull, pose(P, q, s), { shine: 1.4 }); G.draw(M.pilot, pose(P, q, s), { shine: .6 });
    for (let i = 0; i < 12; i++) { const t = i / 12 * 6.2832 + spin, on = i < Math.ceil(fuel * 12 - .01), v = Parlor.qRot(q, [Math.cos(t) * .9 * s, Math.sin(t) * .9 * s, .075 * s]), hot = on ? .6 + .5 * Math.exp(-(time - lastK) * 5) : 0; G.draw(M.lamp, pose([x + v[0], y + v[1], z + v[2]], q, s * 1.1), { tint: on ? [1, .75, .3] : [.15, .13, .12], emis: on ? [1.5 * hot, .9 * hot, .25 * hot] : [0, 0, 0] }); }
    if (z > 3 && S.ufo && !S.ufo.down) G.draw(M.beam, pose([x, y, z - .3], yaw(0), z / 5.6 * 1.75), { al: .10 + (S.cows.some(c => c.up) ? .10 : 0), shine: 0, emis: [.35, .7, .55] }); G.draw(M.dome, pose(P, q, s), { al: .34, shine: 2 });
  }
  function ufoGlow() { }
  /** the computer in an odd mode: tries a fan of throws, a few a frame, and keeps the one that pays the most */
  function* oddSolver(l, w) {
    const m = md(), b = HOLES[S.hole].basket, far = ({ easy: 26, normal: 38, hard: 58 })[me().cpu] || 38; if (m === 'ufo') { yield; return { a: toAim(), v: DISCS[0].v * .97, bank: 0, d: 0 }; } let best = null;
    const T = m === 'fetch' ? [[S.dog.gx, S.dog.gy]] : [...bumps().map(q => [q.x, q.y]), b], K = [S.d, ...(S.d ? [] : [1])]; if (m === 'fetch') K.splice(0, 2, 0, 1);
    for (const d of K) for (const t of T) { const a0 = Math.atan2(t[1] - l.y, t[0] - l.x); for (const da of m === 'fetch' ? [-.22, -.12, 0, .12, .22] : [-.04, 0, .04]) for (const p of [.45, .55, .65, .75, .85, .95]) { const v = armV(d, p), r = flight(S.hole, l.x, l.y, a0 + da, v, 0, d, w, 7, GK, { bumps: bumps() }); let s; if (m === 'fetch') { const c = chase(r, VD[U.ch()] * .84); s = c ? Math.hypot(c.x - l.x, c.y - l.y) : 0; if (s > far) s = far - (s - far) * .5; } else { const n = r.hit.length; s = n * (n + 1) / 2 + (r.holed ? 6 - S.n[S.turn] : 0) - Math.hypot(r.x - b[0], r.y - b[1]) / 18; } if (!best || s > best.s) best = { a: a0 + da, v, bank: 0, d, s }; if (p === .65 || p === .95) yield; } }
    return best;
  }
  // ---- the lesson
  const lesson = () => { const when = (c, k) => { if (!c.on && mine()) { goTo(k); c.on = 1; c.m = S.made; c.th = S.thrown; if (k === 'p') { const b = HOLES[S.hole].basket; if (!U.touch) S.aim = [b[0] - 6, b[1] + 1]; } } return c.on; }; return [
    { say: { pc: 'Point at the basket, or move the ring onto it with the arrow keys.', touch: 'Put a finger down and pull back, away from the basket. The dotted line is the flight.' }, done: c => { if (!when(c, 'p')) return false; const b = HOLES[S.hole].basket, t = aimT(); return U.touch ? drag && drag.f > .3 || S.thrown > c.th : Math.hypot(t[0] - b[0], t[1] - b[1]) < 1.6 && c.t > .8; } },
    { say: { pc: 'Hold the mouse button, or Space, and let go while the bar is in the gold.', touch: 'Let go when the line ends at the basket. Get one in the chains.' }, done: c => { c.m = c.m == null ? S.made : c.m; return S.made > c.m; } },
    { say: { pc: 'Now a long one. Point down the fairway and let go in the gold.', touch: 'Now a long one from the tee. Pull far back, and let go.' }, done: c => when(c, 't') && S.thrown > c.th && S.phase === 'show' },
    { say: { pc: 'A disc can bend around a tree. Press A or D a few times, or turn the wheel, and watch the line.', touch: 'A disc can bend around a tree. Bow your pull to one side and watch the line lean.' }, done: c => { if (!U.touch) return mine() && Math.abs(S.bank) > .25; return drag && Math.abs(drag.bank || 0) > .22; } },
    { say: 'Throw one that bends.', done: c => { c.th = c.th == null ? S.thrown : c.th; return S.thrown > c.th && Math.abs(S.lastBank || 0) > .18 && S.phase === 'show'; } },
    { say: { pc: 'Close to the basket, switch to the putter (3). Make this one.', touch: 'Close to the basket, tap Putter. Make this one.' }, done: c => when(c, 'p') && S.made > c.m }]; };
  function press() { return false; }
  /* motion: a backhand swing with the phone: its force the power, the tilt before it the aim, the wrist's roll the bank */
  function swing(s) { if (!mine() || drag) return; const t = s.early || s.tilt; throwNow(toAim() - clamp(t[0] / 24, -1, 1) * .4, DISCS[S.d].v * (.15 + .85 * Math.pow(s.power, 1.2)), clamp(-(s.twist || 0) / 70, -.7, .7)); }
  return U.api({ T: { goTo, plan, bumps, get S() { return S; }, get drag() { return drag; }, RMS, fire, flight, solver, target, throwNow, NEARX, get time() { return time; }, get GK() { return GK; } }, state,
    frame(dt, m) { if (!G.size()) return; m.dt = dt; tick(dt, m); draw(m); }, ready: () => { const t = tex(S.hole); return t.base.ok && t.glow.ok; },
    join(m, i) { U.seat(m, i); S = fresh(); load(m); intro(S.hole); },
    hear(m) {
      if (m.k === 'throw' && m.p && me().far && S.phase === 'aim') { const p = m.p; fire({ a: +p.a || 0, v: clamp(+p.v || 1, 1, 30), bank: clamp(+p.bank || 0, -.8, .8), d: clamp(p.d | 0, 0, 2), w: (p.w || [0, 0]).map(v => clamp(+v || 0, -12, 12)), seed: p.seed | 0 }, true); }
      else if (m.k === 'state' && U.guest && m.st) { if (S.fly || S.phase === 'show') S.wait = m.st; else load(m.st); }
    } });
}
return { create, flight, solver, aimFor, target, COURSE, HOLES, DISCS };
})();
if (typeof window !== 'undefined') window.Discgolf = Discgolf;
if (typeof module !== 'undefined') module.exports = Discgolf;
