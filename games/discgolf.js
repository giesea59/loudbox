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
const HOLES = COURSE.H, PAR = HOLES.reduce((a, h) => a + h.par, 0);
// ---- the discs and the challenge. v: the fastest it leaves the hand (m/s); glide: its lift; turn: how far it rolls right while fast;
// fade: how hard it hooks left as it slows; up: the launch angle; grab: how fast it may hit the chains and still stay
const DISCS = [
  { id: 'driver', name: 'Driver', v: 29, glide: 1.0, turn: .55, fade: 1.25, up: .13, grab: 8, col: [.93, .34, .10, .32] },
  { id: 'mid', name: 'Midrange', v: 19.5, glide: 1.05, turn: .25, fade: .8, up: .10, grab: 9.5, col: [.96, .80, .16, .32] },
  { id: 'putter', name: 'Putter', v: 14.5, glide: .95, turn: .05, fade: .55, up: .07, grab: 11.5, col: [.25, .62, .95, .32] }];
/* the challenge, for everyone playing: the wind (m/s, low to high), its gusts, how much of a crown a disc can clip and get through
   (1 = all of it counts), which tee, how much of the throw's line is drawn ahead, and whether the ponds are out of bounds */
const CHL = [{ wind: [0, 0], gust: 0, forgive: .66, tee: 1, line: 1, ob: false }, { wind: [0, 2.4], gust: .15, forgive: .84, tee: 0, line: .5, ob: false },
  { wind: [2, 4.6], gust: .35, forgive: 1, tee: 0, line: .3, ob: false }, { wind: [3, 6.2], gust: .75, forgive: 1, tee: 0, line: .2, ob: true }];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const LV = { easy: { ang: .055, pow: .09, bank: .2 }, normal: { ang: .03, pow: .05, bank: .12 }, hard: { ang: .015, pow: .025, bank: .06 }, auto: { ang: .02, pow: .035, bank: .08 } };
const CL0 = .15, CLA = 1.4, CD0 = .045, CDA = 1.2, RHO = .2, FK = 1.5, TK = .9, Z0 = 1.0, DT = 1 / 120, MAXT = 9, BR = .105;
const SUN = (() => { const s = [-.62, .70, .34], l = Math.hypot(...s); return s.map(v => v / l); })();   /* the low sun, as in the pictures */
const BASK = { ring: .30, top: 1.30, band: 1.40, rim: .72, tray: .52, tr: .345, pole: .024, cap: 1.52 };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
/** a whole throw on hole k, worked out ahead: from (x, y) toward a (radians), speed v, bank (+ hyzer, bends left), disc d, wind [wx, wy],
   seed for the branches it meets; forgive: how much of each crown counts. Returns the path (x, y, z, bank every 1/60 s), what happened
   on the way ([t, kind, strength, x, y, z]) and how it ended: 'rest', 'chains', 'tray', 'water' */
function flight(k, x, y, a, v, bank, d, w, seed, forgive = 1) {
  const D = DISCS[d], h = HOLES[k], T = h.trees, bx = h.basket[0], by = h.basket[1], rnd = rng(seed | 0), path = [], ev = [], LOFT = .3, up = D.up + (v < 14 ? LOFT * (1 - v / 14) : 0);
  const p = [x, y, Z0], u = [Math.cos(a) * Math.cos(up) * v, Math.sin(a) * Math.cos(up) * v, Math.sin(up) * v]; let ph = bank, t = 0, end = '', skid = false, lastDry = [x, y], leaves = 0, chainT = -1;
  const near = T.filter(q => { const ex = Math.cos(a), ey = Math.sin(a), dx = q.x - x, dy = q.y - y, al = dx * ex + dy * ey; return al > -q.cr - 6 && al < v * 4.2 + q.cr && Math.abs(dx * ey - dy * ex) < q.cr + 6 + v * 1.3; });
  for (let i = 0; t < MAXT; i++, t += DT) {
    if (i % 2 === 0) path.push(p[0], p[1], p[2], ph);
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
      if (p[2] < q.cz && dd < q.tr + BR) { const nx = dx / dd, ny = dy / dd, vr = u[0] * nx + u[1] * ny; if (vr < 0) { u[0] -= 1.4 * vr * nx; u[1] -= 1.4 * vr * ny; u[0] *= .45; u[1] *= .45; u[2] *= .5; p[0] = q.x + nx * (q.tr + BR); p[1] = q.y + ny * (q.tr + BR); ev.push([t, 'trunk', clamp(-vr / 15, .1, 1), p[0], p[1], p[2]]); } continue; }
      const cr = q.cr * forgive, chh = q.ch * forgive, qq = (dx / cr) ** 2 + (dy / cr) ** 2 + ((p[2] - q.cz) / chh) ** 2;
      if (qq < 1) { const sp = Math.hypot(...u), deep = 1 - Math.sqrt(qq); if (rnd() < sp * DT * (.22 + 1.3 * deep)) { const keep = .18 + rnd() * .4, tw = (rnd() - .5) * 2.4, c = Math.cos(tw), sn = Math.sin(tw); [u[0], u[1]] = [(u[0] * c - u[1] * sn) * keep, (u[0] * sn + u[1] * c) * keep]; u[2] = u[2] * keep - rnd() * 2; ph += (rnd() - .5) * 1.2; ev.push([t, 'leaf', clamp(sp / 20, .15, 1), p[0], p[1], p[2], q.kind]); leaves++; } }
    }
    // the basket: into the chains slow enough or square enough and it stays; the band and the pole knock it down; from above, the tray
    const ex = p[0] - bx, ey = p[1] - by, er = Math.hypot(ex, ey);
    if (er < BASK.ring && p[2] > BASK.rim && p[2] < BASK.top) { const sp = Math.hypot(u[0], u[1]), off = Math.abs(ex * u[1] - ey * u[0]) / (sp || 1); if (sp < D.grab * (1 - off / BASK.ring * .5)) { end = 'chains'; ev.push([t, 'chains', clamp(sp / 12, .3, 1), bx, by, p[2]]); chainT = t; break; } const nx = ex / (er || 1), ny = ey / (er || 1); u[0] = -u[0] * .2 + nx * 1.2; u[1] = -u[1] * .2 + ny * 1.2; u[2] = -1; p[0] = bx + nx * (BASK.ring + .02); p[1] = by + ny * (BASK.ring + .02); ev.push([t, 'spit', clamp(sp / 15, .3, 1), p[0], p[1], p[2]]); }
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
  path.push(p[0], p[1], p[2], ph); return { path, ev, end, x: p[0], y: p[1], z: p[2], dry: lastDry, t, leaves, chainT, holed: end === 'chains' || end === 'tray' };
}
const pickDisc = dist => dist > 44 ? 0 : dist > 15 ? 1 : 2, REACH = [74, 56, 24];
/** where to throw to from (x, y): the basket if this disc gets there, else the furthest point along the fairway it can reach */
function target(k, x, y, d) {
  const h = HOLES[k], b = h.basket, D = Math.hypot(b[0] - x, b[1] - y); if (D < REACH[d]) return { p: b, cup: true };
  const P = h.path; let best = null; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j <= 20; j++) { const t = j / 20, px = mix(P[i][0], P[i + 1][0], t), py = mix(P[i][1], P[i + 1][1], t), r = Math.hypot(px - x, py - y), left = Math.hypot(b[0] - px, b[1] - py); if (r < REACH[d] * .92 && r > 8 && (!best || left < best.left)) best = { p: [px, py], left }; }
  return best ? { p: best.p, cup: false } : { p: b, cup: true };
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

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const total = i => S.cards[i].reduce((a, v) => a + (v || 0), 0), played = i => S.cards[i].filter(v => v).length, toPar = i => { if (!played(i)) return 'E'; const d = total(i) - S.cards[i].reduce((a, v, k) => a + (v ? HOLES[k].par : 0), 0); return d ? (d > 0 ? '+' : '') + d : 'E'; };
  const won = () => { const a = total(0), b = total(1); return a === b ? 'A tie' : U.who[a < b ? 0 : 1].you ? 'You won' : `${U.who[a < b ? 0 : 1].name} won`; };
  const U = table(o, { id: 'discgolf', challenge: 'Easy plays from the short tees with no wind, and the trees let more through; Hard brings wind and every branch counts; Pro adds gusts, and the ponds are out of bounds (a throw in costs a stroke).', onChallenge: () => { if (!U.on() || S.phase === 'over') chSet(); bar(); },
    motion: 'Hold the phone like a disc and swing it across you, backhand: the harder, the further; tilt to aim, roll your wrist to bank it.', swing: s => swing(s), name: 'Disc Golf', cpu: 'Against the computer, six holes, fewest throws wins:', solo: 'By yourself, six holes in as few throws as you can', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F6EEDD', pt2: '#C9BFA4', pbg: '16,20,12', pac: '#F0A63C', pon: '#1A1004' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, press,
    extra: '', note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const t = total(0); return `<p>${t} throws, ${toPar(0) === 'E' ? 'level par' : toPar(0) + ' on par ' + PAR}${t <= S.best && t ? ', your best yet' : S.best ? `. Your best is ${S.best}` : ''}.</p>${card()}`; } return `<p>${won()}, ${Math.min(total(0), total(1))} to ${Math.max(total(0), total(1))}.</p>${card()}`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.discgolf .pl small{font-variant-numeric:tabular-nums}.discgolf .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'
    + '.discgolf .gi{position:absolute;left:50%;top:calc(var(--it,0px) + 84px);transform:translate(-50%,-6px);padding:10px 20px 11px;border-radius:14px;background:rgba(16,20,12,.82);box-shadow:inset 0 0 0 1px rgba(240,166,60,.35);text-align:center;opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;white-space:nowrap}'
    + '.discgolf .gi.on{opacity:1;transform:translate(-50%,0)}.discgolf .gi small{display:block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#F0A63C}.discgolf .gi b{display:block;font-size:22px;margin:2px 0 1px}.discgolf .gi i{display:block;font-style:normal;font-size:13px;color:#C9BFA4}'
    + '.discgolf .dk{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 14px);display:flex;gap:6px}.discgolf.up .dk{bottom:calc(var(--ib,0px) + 70px)}.discgolf .dk button{min-height:44px;padding:0 13px 0 9px;border-radius:22px;background:rgba(16,20,12,.8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);display:flex;align-items:center;gap:7px;font-weight:600;font-size:14px}.discgolf .dk button.on{box-shadow:inset 0 0 0 2px #F0A63C}.discgolf .dk i{width:18px;height:18px;border-radius:50%;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25)}'
    + '.discgolf .sc{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;margin:4px 0}.discgolf .sc td,.discgolf .sc th{padding:3px 4px;text-align:center;border-bottom:1px solid rgba(255,255,255,.1)}.discgolf .sc th{color:#C9BFA4;font-weight:500}.discgolf .sc td:first-child,.discgolf .sc th:first-child{text-align:left}.discgolf .sc .u{color:#9FD27A}.discgolf .sc .o{color:#F08A5C}'
    + '.discgolf .cd{position:absolute;left:50%;top:50%;translate:-50% -50%;width:min(380px,calc(100% - 24px));padding:12px 14px;border-radius:16px;background:rgba(16,20,12,.9);box-shadow:inset 0 0 0 1px rgba(240,166,60,.3);opacity:0;transition:opacity .3s;pointer-events:none}.discgolf .cd.on{opacity:1}';
  U.root.append(st); const gi = document.createElement('div'); gi.className = 'gi'; U.root.append(gi); let giT = 0, giOn = false;
  const dk = document.createElement('div'); dk.className = 'dk'; dk.hidden = true; dk.innerHTML = DISCS.map((d, i) => `<button type="button" data-d="${i}"><i style="background:rgb(${d.col.slice(0, 3).map(v => Math.round(v * 255)).join(',')})"></i>${d.name}</button>`).join(''); U.root.append(dk);
  const cd = document.createElement('div'); cd.className = 'cd'; U.root.append(cd); let cdT = 0;
  dk.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b || !mine()) return; e.stopPropagation(); S.d = +b.dataset.d; S.dPick = true; dkSet(); snd.tone(.05, 660 + 110 * S.d, .06, { type: 'triangle' }); });
  const dkSet = () => { const show = mine() && !drag; dk.hidden = !show; if (show) dk.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === S.d)); };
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
  let time = 0, flash = 0, drag = null, kb = null, view = null, bits = [], drift = [], lastDrop = -9, lastK = -9, chainsT = -9, moment = 0, GK = CHL[1];
  const teeOf = k => HOLES[k].tees[GK.tee], teeLen = k => { const t = teeOf(k), b = HOLES[k].basket; return Math.hypot(b[0] - t[0], b[1] - t[1]); };
  const lie0 = k => { const t = teeOf(k); return { x: t[0], y: t[1], d: 0, done: false, wet: false }; };
  const fresh = () => ({ hole: 0, turn: 0, cards: [Array(6).fill(0), Array(6).fill(0)], n: [0, 0], lie: [lie0(0), lie0(0)], phase: 'aim', t: 0, best: bestGet(), d: 0, dPick: false, fly: null, think: null, gen: null, plan: null, w0: [0, 0], wph: 0, honor: 0, wait: null });
  const bestK = () => 'discgolf-best-' + U.challenge, chTag = () => U.challenge === 'normal' ? '' : CHN[U.ch()];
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
    U.bar(U.who.map((w, i) => ({ name: w.name, big: total(i) + (S.phase !== 'over' && !S.lie[i].done ? S.n[i] : 0), small: S.phase === 'over' ? toPar(i) : i === S.turn ? `Hole ${S.hole + 1} · par ${h.par} · ${Math.round(toB())} m · ${windTxt()}${chTag() ? ' · ' + chTag() : ''}` : S.lie[i].done ? `${toPar(i)} · in` : `${toPar(i)} · ${Math.round(toB(i))} m`, on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    dkSet(); U.hint(giOn || S.phase !== 'aim' || me().cpu || me().far || S.hole > 0 || S.n[S.turn] ? (me().far && S.phase === 'aim' ? `${me().name} is throwing.` : '') : U.touch ? 'Pull back from your disc and let go to throw: the further, the harder. Bow the pull left or right to bend the flight that way.' : 'Drag back and let go to throw; bow the drag to bend it. Arrows aim, up and down set the power, A and D bank it, 1 2 3 pick a disc, Space throws.');
  }
  let barT = 0;
  // ---- the round: the player furthest from the basket throws next; a hole ends when everyone is in (or has picked up)
  const state = () => ({ who: U.who.map(w => w.name), hole: S.hole, turn: S.turn, cards: S.cards.map(c => c.slice()), n: S.n.slice(), lie: S.lie.map(l => [+l.x.toFixed(3), +l.y.toFixed(3), l.d, l.done ? 1 : 0]), w0: S.w0.map(v => +v.toFixed(3)), wph: +S.wph.toFixed(3), honor: S.honor, ch: U.challenge, phase: S.phase === 'over' ? 'over' : 'aim' });
  function load(m) {
    const prev = S.hole; S.hole = clamp(m.hole | 0, 0, 5); S.turn = m.turn ? 1 : 0; S.cards = [0, 1].map(i => HOLES.map((h, k) => clamp(((m.cards || [])[i] || [])[k] | 0, 0, 12))); S.n = (m.n || [0, 0]).map(v => clamp(v | 0, 0, 12));
    S.lie = [0, 1].map(i => { const l = (m.lie || [])[i] || [0, 0, 0, 0]; return { x: clamp(+l[0] || 0, -150, 150), y: clamp(+l[1] || 0, -60, 220), d: clamp(l[2] | 0, 0, 2), done: !!l[3], wet: false }; });
    S.w0 = (m.w0 || [0, 0]).map(v => clamp(+v || 0, -9, 9)); S.wph = +m.wph || 0; S.honor = m.honor ? 1 : 0; chSet(); texKeep(S.hole); S.fly = null; S.think = S.gen = null; S.t = 0;
    S.phase = m.phase === 'over' ? 'over' : 'aim'; S.d = pickDisc(toB()); S.dPick = false; bar(); if (S.phase === 'over') { U.say(won(), 3000, true); showCard(4000); } else if (S.hole !== prev) { view = null; showCard(2200); setTimeout(() => U.on() && intro(S.hole), 2300); }
  }
  const send = m => { if (U.net && o.send) o.send(m); }, host = () => !U.net || !U.guest;
  function start() { chSet(); S = fresh(); newWind(); texKeep(0); drag = kb = null; view = null; bits = []; S.d = pickDisc(toB()); intro(0); bar(); send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) setTimeout(() => U.on() && U.say(U.who[0].name, 1000), 2500); }
  function stop() { GK = CHL[1]; S = fresh(); newWind(); drag = kb = null; dk.hidden = true; gi.classList.remove('on'); cd.classList.remove('on'); giOn = false; clearTimeout(giT); }
  function nextTurn() {   /* after a throw has landed: who throws next, or the hole is done */
    if (!host()) return; const two = U.who.length > 1, open = [0, 1].slice(0, U.who.length).filter(i => !S.lie[i].done);
    if (!open.length) return holeDone();
    S.turn = open.length > 1 ? (toB(open[0]) >= toB(open[1]) ? open[0] : open[1]) : open[0]; S.phase = 'aim'; S.t = 0; S.think = S.gen = null; S.d = pickDisc(toB()); S.dPick = false;
    if (U.motion.on) U.motion.center(); bar(); send({ k: 'state', st: state() }); if (two && U.on()) U.say(me().you ? 'Your throw' : me().name, 900);
  }
  function holeDone() {
    const two = U.who.length > 1; for (let i = 0; i < U.who.length; i++) S.cards[i][S.hole] = S.n[i];
    if (two) S.honor = S.n[1] < S.n[0] ? 1 : S.n[0] < S.n[1] ? 0 : S.honor;
    if (S.hole === HOLES.length - 1) { S.phase = 'over'; if (!two && (!S.best || total(0) < S.best)) { S.best = total(0); keep.set(bestK(), S.best); } bar(); send({ k: 'state', st: state() }); showCard(3200); U.say(two ? won() : `${total(0)} throws`, 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 3000); return; }
    S.phase = 'card'; S.t = 0; showCard(2600); bar();
  }
  function nextHole() { S.hole++; chSet(); texKeep(S.hole); S.n = [0, 0]; S.lie = [lie0(S.hole), lie0(S.hole)]; S.turn = S.honor; newWind(); S.phase = 'aim'; S.t = 0; S.think = S.gen = null; S.d = pickDisc(toB()); S.dPick = false; view = null; intro(S.hole); bar(); send({ k: 'state', st: state() }); if (U.who.length > 1) setTimeout(() => U.on() && S.phase === 'aim' && U.say(me().you ? 'Your throw' : me().name, 1000), 2500); }
  /** a throw: p = { a, v, bank, d, w, seed }; worked out at once, then played out as it flies */
  function fire(p, far) {
    if (S.phase !== 'aim') return; const l = L(), r = flight(S.hole, l.x, l.y, p.a, p.v, p.bank, p.d, p.w, p.seed, GK.forgive);
    if (!far && U.on()) send({ k: 'throw', p }); S.fly = { r, t: 0, d: p.d, owner: S.turn, ei: 0, a: p.a }; l.d = p.d; S.phase = 'fly'; S.t = 0; drag = kb = null; S.think = S.gen = S.plan = null; dk.hidden = true; U.hint(''); gi.classList.remove('on');
    if (U.on()) S.n[S.turn]++; bar(); snd.wake(); const g = clamp(p.v / 25, .2, 1); snd.noise(.10 * g + .03, 900, .35, { to: 2600, type: 'bandpass', q: .8, atk: .02 }); snd.tone(.05, 180, .12, { to: 120, type: 'triangle' });
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(12);
  }
  // ---- what happens on the way: sounds, leaves knocked off, the chains
  function ev(e) {
    const [, k, g, x, y, z, kind] = e;
    if (k === 'leaf') { snd.noise(.10 * g + .03, 2400, .14, { type: 'bandpass', q: .6 }); snd.tone(.05 * g, 340, .06, { to: 220, type: 'triangle' }); for (let j = 0; j < 7; j++) bits.push({ p: [x + gauss() * .6, y + gauss() * .6, z + gauss() * .4], v: [gauss() * .6, gauss() * .6, -.4 - R() * .6], q: [R() - .5, R() - .5, R() - .5, 1], w: [gauss() * 6, gauss() * 6, gauss() * 6], t: 0, life: 3 + R() * 2, kind: kind || 'oak' }); }
    else if (k === 'trunk') { snd.tone(.16 * g + .04, 210, .09, { to: 140, type: 'triangle' }); snd.noise(.12 * g, 700, .07, { type: 'lowpass', to: 200 }); }
    else if (k === 'land') snd.noise(.07 * g + .02, 420, .14, { type: 'lowpass', to: 160 });
    else if (k === 'splash') { snd.noise(.22, 900, .2, { type: 'lowpass', to: 300 }); snd.noise(.08, 3000, .28, { at: .08 }); bits.push({ ring: 1, p: [x, y, -.24], t: 0, life: 1.6 }); }
    else if (k === 'chains' || k === 'tray') { chainsT = time; for (let j = 0; j < (k === 'chains' ? 9 : 3); j++) snd.tone(.06 + .05 * g * R(), 1900 + R() * 2600, .18 + R() * .25, { at: j * .035 + R() * .02, type: 'triangle' }); snd.tone(.10, 380, .2, { at: .16, type: 'triangle', to: 300 }); }
    else if (k === 'spit' || k === 'band' || k === 'clank') { snd.tone(.12, 1250 + R() * 400, .16, { type: 'triangle' }); snd.tone(.07, 2600, .1, { at: .01 }); }
  }
  function landed() {
    const F = S.fly, r = F.r, i = F.owner, l = S.lie[i], h = HOLES[S.hole]; S.fly = null; S.phase = 'show'; S.t = 0; F.r = null;
    if (r.holed) {
      l.done = true; l.x = h.basket[0]; l.y = h.basket[1]; if (!U.on()) return; const n = S.n[i], d = n - h.par, name = n === 1 ? 'Ace!' : d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : `${n} throws`;
      flash = d < 0 ? 1 : .5; if (d <= 0) for (let j = 0; j < (d < 0 ? 5 : 3); j++) snd.tone(.09, 587 * Math.pow(2, [0, 4, 7, 12, 16][j] / 12), .3, { at: .3 + j * .08, type: 'triangle' });
      if (time - lastDrop < 1.6) dropMoment(); else U.say(name, 1500, d < 0); if (U.touch && navigator.vibrate && !U.who[i].cpu && !U.who[i].far) navigator.vibrate(d < 0 ? [20, 40, 30] : 18); return;
    }
    if (r.end === 'water') { [l.x, l.y] = r.dry; if (U.on() && GK.ob) { S.n[i]++; U.say('In the pond · a stroke added', 1600); } else if (U.on()) U.say('Fished out at the bank', 1300); }
    else { l.x = r.x; l.y = r.y; if (U.on() && r.leaves >= 2) U.say('Into the trees', 900); }
    if (U.on() && S.n[i] >= h.par + 4 && !l.done) { l.done = true; S.n[i] = h.par + 4; U.say('Picked up', 1100); } bar();
  }
  function dropMoment() {   /* a putt that drops on the song's drop: the chains ring out, the lamps flare, the tree over the basket lets go of its leaves */
    moment = 1; flash = 1.4; const b = HOLES[S.hole].basket; U.say('Chains on the drop!', 1900, true); for (let j = 0; j < 7; j++) snd.tone(.08, 784 * Math.pow(2, [0, 3, 7, 10, 12, 15, 19][j] / 12), .5, { at: .1 + j * .07, type: 'triangle' });
    const near = HOLES[S.hole].trees.slice().sort((p, q) => Math.hypot(p.x - b[0], p.y - b[1]) - Math.hypot(q.x - b[0], q.y - b[1])).slice(0, 3);
    for (const t of near) for (let j = 0; j < 14; j++) bits.push({ p: [t.x + gauss() * t.cr * .5, t.y + gauss() * t.cr * .5, t.cz + gauss() * t.ch * .3], v: [gauss() * .4, gauss() * .4, -.3 - R() * .5], q: [R() - .5, R() - .5, R() - .5, 1], w: [gauss() * 5, gauss() * 5, gauss() * 5], t: 0, life: 4 + R() * 3, kind: t.kind });
  }
  // ---- the computer (and the course playing itself behind the menu): picks a disc, reads the line and the wind, throws on a beat
  function cpu(m, dt) {
    const auto = !U.on(), E = auto ? LV.auto : LV[me().cpu] || LV.normal, l = L();
    if (S.think == null) { S.think = auto ? 1.4 + R() * 1.2 : 1.0 + R() * .8; S.d = pickDisc(toB()); const w = wind(); S.gen = solver(S.hole, l.x, l.y, S.d, [w[0] * (auto ? .9 : .8), w[1] * (auto ? .9 : .8)], GK.forgive); S.plan = null; }
    if (S.gen) for (let i = 0; i < 1 && S.gen; i++) { const r = S.gen.next(); if (r.done) { S.gen = null; const p = r.value; S.plan = { a: p.a + gauss() * E.ang * (toB() < 15 ? .4 : 1), v: p.v * (1 + gauss() * E.pow * (toB() < 15 ? .5 : 1)), bank: p.bank + gauss() * E.bank, d: S.d }; } }
    S.think -= dt; if (!S.plan || S.think > 0) return; if (S.think > -.8 && !m.onKick) return;
    const p = S.plan; S.plan = null; S.think = null; const w = wind(); fire({ a: p.a, v: clamp(p.v, 1, DISCS[p.d].v), bank: clamp(p.bank, -.8, .8), d: p.d, w: [+w[0].toFixed(3), +w[1].toFixed(3)], seed: R() * 1e9 | 0 });
  }
  function autoNext() { const l = S.lie[0]; if (l.done) { S.hole = (S.hole + 1) % HOLES.length; texKeep(S.hole); S.lie = [lie0(S.hole), lie0(S.hole)]; newWind(); view = null; } S.phase = 'aim'; S.t = 0; S.think = S.gen = null; }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); moment = Math.max(0, moment - dt * .5); if (m.onKick) lastK = time;
    if (m.onDrop) { lastDrop = time; if (time - chainsT < 1.2 && S.phase === 'show' && U.on() && !moment) dropMoment(); }
    for (const b of bits) { b.t += dt; if (b.ring) continue; const w = wind(); b.v[0] += (w[0] * .5 - b.v[0]) * dt * .8; b.v[1] += (w[1] * .5 - b.v[1]) * dt * .8; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; b.p[0] += Math.sin(b.t * 3 + b.w[0]) * dt * .5; if (b.p[2] < .02) { b.p[2] = .02; b.v = [0, 0, 0]; } const wl = Math.hypot(...b.w); if (b.p[2] > .03 && wl) b.q = qMul(qAxis(b.w[0] / wl, b.w[1] / wl, b.w[2] / wl, wl * dt), b.q); }
    bits = bits.filter(b => b.t < b.life); if (bits.length > 90) bits.splice(0, bits.length - 90);
    if ((barT -= dt) <= 0 && U.on() && GK.gust && S.phase === 'aim') { barT = .5; bar(); }
    if (S.fly) { const F = S.fly; F.t += dt; while (F.ei < F.r.ev.length && F.r.ev[F.ei][0] <= F.t) ev(F.r.ev[F.ei++]); if (F.t >= F.r.t + .1) landed(); return; }
    if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt;
    if (S.phase === 'aim') { if (!U.on() || me().cpu) cpu(m, dt); }
    else if (S.phase === 'show' && S.t > 1.5) { if (!U.on()) autoNext(); else if (host()) nextTurn(); else if (S.wait) { const w = S.wait; S.wait = null; load(w); } }
    else if (S.phase === 'card' && S.t > 2.8 && host()) nextHole();
  }
  // ---- the picture: the hole framed on the screen round the thrower and the basket, following the disc in flight
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, RM = RMS[S.hole], c = HOLES[S.hole].cam, t = I.t + (on ? 66 : 4), bt = I.b + (on ? 74 : 4), w = W - I.l - I.r, hh = H - t - bt, h = HOLES[S.hole], b = h.basket, s0 = Math.max(W / (2 * c.tx), H / (2 * c.ty));
    const P = [RM.pic(b[0], b[1], 1.6), RM.pic(b[0], b[1], 0)], F = S.fly, l = S.fly ? S.lie[F.owner] : L();
    if (F) { const r = F.r, j = Math.min(r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4; P.push(RM.pic(r.path[j], r.path[j + 1], r.path[j + 2]), RM.pic(l.x, l.y, 0)); }
    else { P.push(RM.pic(l.x, l.y, 0), RM.pic(l.x, l.y, 2)); if (!S.n[0] && !S.n[1] || !on) for (const p of h.path) P.push(RM.pic(p[0], p[1], 0)); }
    let x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])); const pad = .04; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    let s = Math.min(w / (x1 - x0), hh / (y1 - y0)); s = clamp(s, s0, s0 * 3.6);
    const want = { s, cx: I.l + w / 2 - s * (x0 + x1) / 2, cy: t + hh / 2 + s * (y0 + y1) / 2 }; if (!view || view.k !== S.hole) view = { ...want, k: S.hole }; const kk = drag ? 0 : 1 - Math.exp(-(m.dt || .016) * (F ? 1.6 : 2.2));   /* held still while you pull */
    view = { k: S.hole, s: Math.exp(mix(Math.log(view.s), Math.log(want.s), kk)), cx: mix(view.cx, want.cx, kk), cy: mix(view.cy, want.cy, kk) };
    const vs = Math.max(view.s, s0) * (1 + .004 * (m.kick || 0) + .02 * moment); RM.look(vs, clamp(view.cx, W - vs * c.tx, vs * c.tx), clamp(view.cy, H - vs * c.ty, vs * c.ty), 0);
    const A = RM.A, K = new Float32Array([A[0], A[2], 0, 0, A[1], A[3], 0, 0, 0, 0, 1, 0, RM.B[0], RM.B[1], 0, 1]); G.VP = mul(K, FARV[S.hole]); return RM;   /* the room's own lens stops at 60 m; a hole runs past that */
  }
  // ---- drawing
  const PC = [[1, .78, .35], [.45, .85, 1]], DS = 4.4;
  function aimNow() { if (drag && drag.a != null) return drag; if (kb) return kb; if (mine() && U.motion.on) return { a: toAim() - clamp(U.motion.tilt[0] / 24, -1, 1) * .4, v: null, bank: 0 }; if (S.plan && U.on()) return S.plan; return null; }
  const toAim = () => { const l = L(), c = target(S.hole, l.x, l.y, S.d).p; return Math.atan2(c[1] - l.y, c[0] - l.x); };
  let pv = null, pvK = '';
  function preview(A) { const l = L(), key = [S.hole, l.x, l.y, A.a.toFixed(4), A.v.toFixed(3), A.bank.toFixed(3), S.d].join(); if (key !== pvK) { pvK = key; pv = flight(S.hole, l.x, l.y, A.a, A.v, A.bank, S.d, [0, 0], 7, GK.forgive); } return pv; }
  function discAt(x, y, z, ph, a, d, sc, al = 1) { const q = qMul(qAxis(Math.cos(a), Math.sin(a), 0, -ph), qAxis(-Math.sin(a), Math.cos(a), 0, 0)); G.draw(discM[d], pose([x, y, z], q, sc), { shine: .9, al }); }
  function shadow(x, y, z, r, al) { const k = z / SUN[2]; G.flat(x - SUN[0] * k, y - SUN[1] * k, .01, r, r * .9, [0, 0, 0], al * clamp(1 - z / 14, .25, 1)); }
  function draw(m) {
    if (!U.layout()) return; const RM = look(m), k = m.kick || 0, h = HOLES[S.hole], b = h.basket, T = tex(S.hole), F = S.fly, g = .30 + .55 * k + .2 * (m.bass || 0) + .6 * flash + .8 * moment;
    G.begin(); G.plate(T.base, RM.A, RM.B, { glowTex: T.glow, glow: g, lamp: .025 * k, nearTex: T.near, near: RM.s > Math.max(G.W / (2 * h.cam.tx), G.H / (2 * h.cam.ty)) * 1.3 ? 1 : 0, X: NEARX[S.hole] });
    G.lights = [[SUN[0], SUN[1], SUN[2], -1, [2.3, 1.55, .9]], [0, 0, 1, -1, [.30, .36, .48]], [b[0], b[1], 1.6, .6, [.5 + 1.2 * k + flash, .35 + .8 * k + .7 * flash, .15 + .3 * k]]]; G.sky = [.20, .22, .30]; G.gnd = [.06, .07, .03];
    const A = S.phase === 'aim' && !F ? aimNow() : null;
    if (A && A.a != null && A.v != null && (mine() || U.on() && me().cpu)) { const r = preview(A), n = r.path.length / 4, upto = Math.max(8, Math.floor(n * GK.line)), cpuA = me().cpu ? .35 : .9;
      for (let i = 6; i < upto; i += 5) { const j = i * 4, q = G.at(r.path[j], r.path[j + 1], r.path[j + 2]), rr = Math.max(2.6, .09 * RM.s / q[3]), al = cpuA * (1 - .55 * i / upto); G.spot(q[0], q[1], rr + 1.2, rr + 1.2, [0, 0, 0], al * .35, 'disc', 0); G.spot(q[0], q[1], rr, rr, [1, .93, .78], al, 'disc', 0); }
      if (GK.line >= 1) { const e = G.at(r.x, r.y, .02); G.spot(e[0], e[1], 9, 6, r.holed ? [1, .85, .3] : [1, .95, .85], .8, 'ring'); } }
    for (const bt of bits) if (bt.ring) for (let j = 0; j < 3; j++) { const t = bt.t - j * .22; if (t > 0) { const rr = .1 + t * .5; G.flat(bt.p[0], bt.p[1], -.24, rr, rr, [.8, .88, .95], .45 * (1 - t / 1.4) * (1 - j * .25), 'ring', 1); } }
    U.who.forEach((w, i) => { const l = S.lie[i]; if (l.done || F && F.owner === i) return; shadow(l.x, l.y, .02, .14 * DS, .45); });
    if (F) { const r = F.r, j = Math.min(r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4; shadow(r.path[j], r.path[j + 1], r.path[j + 2], .14 * DS, .5);
      for (let i = 1; i < 22; i++) { const j0 = j - i * 4, j1 = j0 + 4; if (j0 < 0) break; const p0 = G.at(r.path[j0], r.path[j0 + 1], r.path[j0 + 2]), p1 = G.at(r.path[j1], r.path[j1 + 1], r.path[j1 + 2]); G.line(p0[0], p0[1], p1[0], p1[1], 2 * (1 - i / 22), 2 * (1 - (i - 1) / 22), [1, .92, .78], .5 * (1 - i / 22), 'line'); } }
    if (!U.on() || S.phase === 'aim' && mine() && !drag && !kb) { const l = L(), p = G.at(l.x, l.y, .02), rr = .45 * RM.s / p[3] * (1 + .08 * Math.sin(time * 3)); if (mine()) G.spot(p[0], p[1], rr, rr * .7, PC[S.turn], .55, 'ring'); }
    G.flush(); G.solid(); G.draw(hide[S.hole], pose([0, 0, 0], I0), { al: 0, deep: true });
    U.who.forEach((w, i) => { const l = S.lie[i]; if (l.done || F && F.owner === i) return; discAt(l.x, l.y, .03, 0, 0, l.d, DS * .9); });
    if (!U.on() && !F && !S.lie[0].done) discAt(S.lie[0].x, S.lie[0].y, .03, 0, 0, S.lie[0].d, DS * .9);
    if (F) { const r = F.r, j = Math.min(r.path.length / 4 - 1, Math.floor(F.t * 60)) * 4, j2 = Math.max(0, j - 8), a = Math.atan2(r.path[j + 1] - r.path[j2 + 1], r.path[j] - r.path[j2]) || F.a; discAt(r.path[j], r.path[j + 1], r.path[j + 2], r.path[j + 3], a, F.d, DS); }
    else if (S.phase === 'show' && S.lie.some(l => l.done) && time - chainsT < 2.5) discAt(b[0], b[1], .64, .5, 0, S.lie[S.fly ? 0 : S.turn].d, 1.6);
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
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, pts: [], a: null, w0: RMS[S.hole].hit(x, y, [0, 0, 1], 0) }; kb = null; dk.hidden = true; U.hint(''); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; if (!mine()) { drag = null; return; } const [x, y] = U.spot(e); drag.pts.push([x, y]); if (drag.pts.length > 80) drag.pts.splice(0, 2); Object.assign(drag, pull(x, y)); });
  const letGo = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (e.type !== 'pointerup' || !mine() || d.a == null) { dkSet(); return; } throwNow(d.a + gauss() * .004, d.v * (1 + gauss() * .012), d.bank); };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
  function throwNow(a, v, bank) { const w = wind(); fire({ a, v: clamp(v, 1, DISCS[S.d].v), bank: clamp(bank, -.8, .8), d: S.d, w: [+w[0].toFixed(3), +w[1].toFixed(3)], seed: R() * 1e9 | 0 }); }
  function key(e) {
    if (!mine()) return false; const k = e.key; if (!kb) kb = { a: toAim(), v: DISCS[S.d].v * .6, bank: 0 };
    if (k === '1' || k === '2' || k === '3') { S.d = +k - 1; S.dPick = true; kb.v = Math.min(kb.v, DISCS[S.d].v); dkSet(); return true; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { kb.a += (k === 'ArrowLeft' ? 1 : -1) * (e.shiftKey ? .003 : .015); return true; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { kb.v = clamp(kb.v * (1 + (k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? .01 : .04)), 1, DISCS[S.d].v); U.say(`${Math.round(kb.v / DISCS[S.d].v * 100)}% power`, 600); return true; }
    if (k === 'a' || k === 'd') { kb.bank = clamp(kb.bank + (k === 'a' ? .1 : -.1), -.7, .7); U.say(kb.bank > .05 ? 'Hyzer' : kb.bank < -.05 ? 'Anhyzer' : 'Flat', 600); return true; }
    if (k === 'Enter' || k === ' ') { if (!e.repeat) throwNow(kb.a, kb.v, kb.bank); return true; } return false;
  }
  function press() { return false; }
  /* motion: a backhand swing with the phone: its force the power, the tilt before it the aim, the wrist's roll the bank */
  function swing(s) { if (!mine() || drag) return; const t = s.early || s.tilt; throwNow(toAim() - clamp(t[0] / 24, -1, 1) * .4, DISCS[S.d].v * (.15 + .85 * Math.pow(s.power, 1.2)), clamp(-(s.twist || 0) / 70, -.7, .7)); }
  return U.api({ T: { get S() { return S; }, get drag() { return drag; }, RMS, fire, flight, solver, target, throwNow, NEARX, get time() { return time; }, get GK() { return GK; } }, state,
    frame(dt, m) { if (!G.size()) return; m.dt = dt; tick(dt, m); draw(m); }, ready: () => { const t = tex(S.hole); return t.base.ok && t.glow.ok; },
    join(m, i) { U.seat(m, i); S = fresh(); load(m); intro(S.hole); },
    hear(m) {
      if (m.k === 'throw' && m.p && me().far && S.phase === 'aim') { const p = m.p; fire({ a: +p.a || 0, v: clamp(+p.v || 1, 1, 30), bank: clamp(+p.bank || 0, -.8, .8), d: clamp(p.d | 0, 0, 2), w: (p.w || [0, 0]).map(v => clamp(+v || 0, -12, 12)), seed: p.seed | 0 }, true); }
      else if (m.k === 'state' && U.guest && m.st) { if (S.fly || S.phase === 'show') S.wait = m.st; else load(m.st); }
    } });
}
return { create, flight, solver, target, COURSE, HOLES, DISCS };
})();
if (typeof window !== 'undefined') window.Discgolf = Discgolf;
if (typeof module !== 'undefined') module.exports = Discgolf;
