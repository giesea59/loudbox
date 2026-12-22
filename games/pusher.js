'use strict';
/* The coin pusher, for the Games tab. games/pusher-base.jpg is the rendered cabinet in a retro arcade, -glow.jpg its lights alone, -near.jpg
   the playfield close up and sharp, -refl.jpg only what the front glass reflects (laid over the live coins), -mask.jpg where the colors
   you pick go; the seaside pier's are games/pusher-pier-*.jpg, loaded only once picked. Slide the dropper along its rail at the top and
   let a coin go: it falls onto the shelf, which pushes back and forth in time with the song. Coins pile up and are shoved over the front
   edge into your tray; the slots down the sides at the front lose them. A coin dropped through the ring as it slides past starts a bonus:
   a shower of coins, side guards that rise over the slots, a prize, or a longer push. On a drop in the song the shelf gives a big shove.
   You start with a pot of coins and each drop costs one (two on Pro); every second coin you win goes back in your pot; your score is the coins
   you won plus the prizes. Coins for fun only. Alone until your pot runs dry, or taking turns on the same machine against the computer,
   with two people on this phone, or with a friend at the party on theirs. Needs games/parlor.js. x right, y away, z up; meters, as in
   loudbox-2/games3d/pusher.py. The coins are flat discs that keep to layers: they shove each other sideways, climb onto one another
   when squeezed, rest (tilted) on what is under them and ride along with it, in fixed steps from a seed; the phone whose turn it is
   tells the other how the machine stood when the turn ended. */
const Pusher = (() => {
const { clamp, mix, ease, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random, TAU = Math.PI * 2;
const CAM = { eye: [0, -.52, 1.92], at: [0, .18, 1.12], up: [0, 0, 1], tx: 1, ty: 1 }, NEAR = [.31006, .3151, .37987, .29336];
const XW = .26, ZF = 1.0, YW = .42, ZD = 1.05, YR = .36, ZR = 1.40, ZG = 1.25, GW = .028, GY0 = .012, GY1 = .212, YE = 0, YB = .30, GLY = -.045, ZT = 1.5;
const TZ = .80, TY0 = -.22, TY1 = -.08, CR = .02, CT = .0045, RI = .031, RO = .036, STEP = 1 / 90, GZ = 9.8, TURN = 5, ROUNDS = 6, XL = XW - CR - .004;
/* the challenge, for everyone at the machine: how far forward the shelf reaches (yf: less, and the coins sit deeper), how far back from the
   front the side slots are open (gut), how soon a coin tips off the edge (edge, in coin radii past it), the pot you start with, what a
   drop costs, how fast the bonus ring slides (ring) */
const CHL = [{ yf: .12, gut: .05, edge: .3, pot: 25, cost: 1, ring: .8 }, { yf: .14, gut: .12, edge: .1, pot: 20, cost: 1, ring: 1 }, { yf: .16, gut: .17, edge: -.05, pot: 20, cost: 1, ring: 1.25 }, { yf: .18, gut: .2, edge: -.2, pot: 24, cost: 2, ring: 1.5 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const THEMES = [{ id: 'arcade', name: 'Coin Cascade', short: 'Arcade', room: 'a retro arcade', pic: 'pusher' }, { id: 'pier', name: 'Tide Pusher', short: 'Pier', room: 'a seaside pier at dusk', pic: 'pusher-pier' }];
const THI = id => Math.max(0, THEMES.findIndex(t => t.id === id));
const LV = { easy: { err: .05, ring: .1, wait: .9 }, normal: { err: .022, ring: .3, wait: .6 }, hard: { err: .009, ring: .55, wait: .45 } };   /* the computer: how far off it aims, how often it times a coin for the ring, how long it waits between coins */
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SCALE = [0, 2, 4, 7, 9], note = n => 523.25 * Math.pow(2, (Math.floor(n / 5) * 12 + SCALE[((n % 5) + 5) % 5]) / 12);   /* C major pentatonic, so the clinks never clash */
// ---- small mesh tools
const each = (m, f) => { for (let i = 0; i < m.a.length; i += 3) { const p = f([m.a[i], m.a[i + 1], m.a[i + 2]], [m.n[i], m.n[i + 1], m.n[i + 2]]); m.a[i] = p[0][0]; m.a[i + 1] = p[0][1]; m.a[i + 2] = p[0][2]; const l = Math.hypot(...p[1]) || 1; m.n[i] = p[1][0] / l; m.n[i + 1] = p[1][1] / l; m.n[i + 2] = p[1][2] / l; } return m; };
const size = (m, s) => each(m, (p, n) => [[p[0] * s[0], p[1] * s[1], p[2] * s[2]], [n[0] / s[0], n[1] / s[1], n[2] / s[2]]]);
const at = (m, o) => each(m, (p, n) => [[p[0] + o[0], p[1] + o[1], p[2] + o[2]], n]);
const turnM = (m, q) => { const { qRot } = Parlor; return each(m, (p, n) => [qRot(q, p), qRot(q, n)]); };
const blob = (r, col, s = [1, 1, 1], o = [0, 0, 0], sub = 2) => at(size(globe(sub, col), [r * s[0], r * s[1], r * s[2]]), o);
/** a flat-shaded solid of revolution: prof [[radius, height]], seg sides; facets catch the light like a cut stone */
function facet(prof, seg, col) {
  const a = [], n = [], c = [], i = [], P = (k, s) => [prof[k][0] * Math.cos(s / seg * TAU + (prof[k][2] || 0)), prof[k][0] * Math.sin(s / seg * TAU + (prof[k][2] || 0)), prof[k][1]];
  for (let k = 0; k < prof.length - 1; k++) for (let s = 0; s < seg; s++) { const q = [P(k, s), P(k, s + 1), P(k + 1, s + 1), P(k + 1, s)], u = [q[1][0] - q[0][0] + q[2][0] - q[3][0], q[1][1] - q[0][1] + q[2][1] - q[3][1], q[1][2] - q[0][2] + q[2][2] - q[3][2]], v = [q[3][0] - q[0][0] + q[2][0] - q[1][0], q[3][1] - q[0][1] + q[2][1] - q[1][1], q[3][2] - q[0][2] + q[2][2] - q[1][2]], nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...nn) || 1, b = a.length / 3;
    for (const p of q) { a.push(...p); n.push(nn[0] / l, nn[1] / l, nn[2] / l); c.push(...col); } i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { a, n, c, i };
}
/** a star, points up the z axis: outer and inner radius, from z0, h thick; flat on top */
function star(ro, ri, z0, h, col, pts = 5) {
  const a = [], n = [], c = [], i = [], P = k => { const r = k % 2 ? ri : ro, t = k / (pts * 2) * TAU + Math.PI / 2; return [r * Math.cos(t), r * Math.sin(t)]; };
  a.push(0, 0, z0 + h); n.push(0, 0, 1); c.push(...col); for (let k = 0; k < pts * 2; k++) { const p = P(k); a.push(p[0], p[1], z0 + h); n.push(0, 0, 1); c.push(...col); i.push(0, 1 + k, 1 + (k + 1) % (pts * 2)); }
  for (let k = 0; k < pts * 2; k++) { const p = P(k), q = P(k + 1), nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny) || 1, b = a.length / 3; for (const [x, y, z] of [[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z0 + h], [p[0], p[1], z0 + h]]) { a.push(x, y, z); n.push(nx / l, ny / l, 0); c.push(...col); } i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { a, n, c, i };
}
const torus = (Rr, r, col, seg = 36) => lathe(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * TAU - Math.PI / 2; return [Rr + r * Math.cos(t), r * Math.sin(t), col]; }), seg);
/* ---- what is in the machine: coins, and on each machine its own prizes (r: radius, t: height, m: how hard to shove, pts: worth) */
const C = (r, g, b, ro = .3) => [r, g, b, ro], GOLD = C(.78, .52, .14, .22), GOLD2 = C(.55, .34, .08, .3);
const COIN = { r: CR, t: CT, m: 1, pts: 0 };
const coinMesh = () => join(lathe([[0, 0, GOLD2], [CR * .96, 0, GOLD2], [CR, .0007, GOLD], [CR, CT - .0007, GOLD], [CR * .96, CT, GOLD], [CR * .84, CT, GOLD], [CR * .8, CT - .0007, GOLD2], [0, CT - .0007]], 24), star(CR * .52, CR * .22, CT - .0007, .0006, GOLD));
const gem = col => facet([[0, 0], [.012, 0], [.022, .007], [.0215, .009], [.014, .016, Math.PI / 8], [0, .016]], 8, col);
const PRIZES = [
  { th: 'arcade', name: 'A ruby', pts: 10, r: .022, t: .016, make: () => gem(C(.86, .05, .14, .04)) },
  { th: 'arcade', name: 'A sapphire', pts: 10, r: .022, t: .016, make: () => gem(C(.1, .28, .92, .04)) },
  { th: 'arcade', name: 'A gold star', pts: 25, r: .023, t: .011, make: () => join(star(.025, .011, 0, .007, GOLD), star(.019, .0085, .007, .004, C(1, .86, .45, .2))) },
  { th: 'arcade', name: 'The crown', pts: 50, r: .024, t: .024, make() { const G = C(.98, .78, .3, .22); return join(lathe([[.017, 0, G], [.021, 0, G], [.021, .013, G], [.0185, .013, G], [.0185, .002, G], [.017, .002]], 32), ...[0, 1, 2, 3, 4].flatMap(k => { const t = k / 5 * TAU, x = Math.cos(t) * .0195, y = Math.sin(t) * .0195; return [at(lathe([[.0045, 0, G], [0, .011]], 10), [x, y, .012]), blob(.0022, G, [1, 1, 1], [x, y, .0235]), blob(.0028, [C(.86, .05, .14, .04), C(.1, .5, .3, .04), C(.1, .28, .92, .04)][k % 3], [1, 1, 1], [Math.cos(t) * .0212, Math.sin(t) * .0212, .006])]; }), blob(.016, C(.6, .05, .12, .7), [1, 1, .5], [0, 0, .006])); } },
  { th: 'pier', name: 'A scallop shell', pts: 10, r: .022, t: .01, make() { const A = C(.98, .62, .5, .45), B = C(.99, .84, .72, .45); return join(at(size(globe(3, (x, y) => Math.round(Math.atan2(y, x + 1.2) * 9) % 2 ? A : B, (x, y, z) => 1 + .05 * Math.cos(Math.atan2(y, x + 1.2) * 18)), [.021, .021, .008]), [.002, 0, .002]), at(crate(.004, .007, .002, A), [-.019, 0, .002])); } },
  { th: 'pier', name: 'A starfish', pts: 10, r: .023, t: .007, make() { const O = C(.95, .45, .18, .6); return join(star(.025, .009, 0, .006, O), ...[0, 1, 2, 3, 4].flatMap(k => [.008, .015].map(d => blob(.0018, C(.99, .8, .55, .6), [1, 1, .6], [Math.cos(k / 5 * TAU + Math.PI / 2) * d, Math.sin(k / 5 * TAU + Math.PI / 2) * d, .006])))); } },
  { th: 'pier', name: 'A toy sailboat', pts: 25, r: .023, t: .03, make() { const Rd = C(.85, .12, .1, .25), W = C(.96, .95, .9, .4), Wd = C(.55, .32, .15, .5); return join(at(size(globe(2, Rd), [.022, .009, .006]), [0, 0, .005]), crate(.018, .007, .0012, Wd, [0, 0, .009]), crate(.0011, .0011, .011, Wd, [.002, 0, .02]), crate(.0004, .0005, .009, W, [.002, 0, .021]), at(turnM(star(.009, .009, 0, .0006, W, 3), qAxis(1, 0, 0, Math.PI / 2)), [-.004, .0003, .02])); } },
  { th: 'pier', name: 'A pearl in its shell', pts: 50, r: .023, t: .016, make() { const P = C(.96, .72, .74, .4); return join(at(size(globe(3, (x, y, z) => z > 0 ? C(.99, .86, .86, .25) : P), [.021, .021, .007]), [0, 0, .005]), blob(.0075, C(.97, .96, .94, .06), [1, 1, 1], [0, .002, .011], 3)); } }];
const KIND = k => k ? PRIZES[k - 1] : COIN;
const body = (k, x, y, z) => { const K = KIND(k); return { k, x, y, z, r: K.r, t: K.t, m: k ? 3 : 1, air: false, fall: false, vx: 0, vy: 0, vz: 0, on: null, ox: x, oy: y, lx: 0, ly: 0, gone: false, a: R() * 6, yaw: R() * TAU, tx: 0, ty: 0, wob: 0, tip: 0 }; };

/* ---------- the machine, in fixed steps ---------- */
/** where the shelf's front is: back at YB, forward to the challenge's reach, further on a bonus or a shove */
const reach = M => M.L.yf - (M.wide > 0 ? .035 : 0);
const shoveK = M => M.sh < 0 ? 0 : M.sh < .18 ? ease(M.sh / .18) : Math.max(0, 1 - (M.sh - .18) / .6);
const pushY = M => Math.max(.06, YB - (YB - reach(M)) * (.5 - .5 * Math.cos(M.ph * TAU)) - .055 * shoveK(M));
const gateX = M => .2 * Math.sin(M.t * TAU * .3 * M.L.ring);
const gut = (M, b) => M.walls <= 0 && b.y > GY0 && b.y < GY0 + M.L.gut && Math.abs(b.x) > XW - GW - .009;
function sim(B, seed, L, ev) { const M = { b: B, r: rng(seed), L, ev: ev || (() => {}), t: 0, ph: 0, rate: .45, sh: -1, walls: 0, wide: 0, rain: 0, rainT: 0, yp: 0, feat: '', featT: 0 }; M.yp = pushY(M); return M; }
const CS = .05, GXO = -XW, GYO = -.08, NX = 11, NY = 12, CELLS = Array.from({ length: NX * NY }, () => []);
function grid(B) { for (const c of CELLS) c.length = 0; for (let i = 0; i < B.length; i++) { const b = B[i]; b.id = i; b.cx = clamp(Math.floor((b.x - GXO) / CS), 0, NX - 1); b.cy = clamp(Math.floor((b.y - GYO) / CS), 0, NY - 1); CELLS[b.cx + b.cy * NX].push(b); } }
/** every pair of neighbours once: f(a, b) */
function near(B, f) { for (const a of B) for (let y = Math.max(0, a.cy - 1); y <= Math.min(NY - 1, a.cy + 1); y++) for (let x = Math.max(0, a.cx - 1); x <= Math.min(NX - 1, a.cx + 1); x++) for (const b of CELLS[x + y * NX]) if (b.id > a.id) f(a, b); }
/** one step of the machine: the shelf moves, what rests on something rides with it, everything shoves its neighbours, finds what holds it up, and falls */
function step(M) {
  const h = STEP, B = M.b, L = M.L; M.t += h; M.ph = (M.ph + M.rate * h) % 1; if (M.sh >= 0 && (M.sh += h) > .8) M.sh = -1; if (M.walls > 0) M.walls -= h; if (M.wide > 0) M.wide -= h; if (M.featT > 0) M.featT -= h;
  const yp = pushY(M), dyp = yp - M.yp, gx = gateX(M); M.yp = yp;
  if (M.rain > 0 && (M.rainT -= h) <= 0) { M.rain--; M.rainT = .1; if (B.length < 200) { const c = body(0, (M.r() * 2 - 1) * .21, YR + (M.r() - .5) * .04, ZR - .02 - M.r() * .05); c.air = c.fall = true; c.vz = -.1; B.push(c); } }
  for (const b of B) { b.ox = b.x; b.oy = b.y;
    if (b.air) { const z0 = b.z; b.vz -= GZ * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; b.vx *= .995; if (b.drop && z0 > ZG + .002 && b.z <= ZG + .002) { b.drop = false; ring(M, b, gx); } }
    else if (b.on === 'deck') b.y += dyp;
    else if (b.on && b.on !== 'floor') { const j = b.on; if (j.gone) b.on = null; else { b.x += j.lx * .96; b.y += j.ly * .96; } } }
  grid(B);
  for (let it = 0; it < 3; it++) { const last = it === 2;
    near(B, (a, b) => {
      const ov = Math.min(a.z + a.t, b.z + b.t) - Math.max(a.z, b.z); if (ov < .3 * Math.min(a.t, b.t)) return; let dx = a.x - b.x, dy = a.y - b.y; const rr = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= rr * rr) return;
      let d = Math.sqrt(d2); if (d < 1e-6) { dx = 0; dy = a.id < b.id ? 1 : -1; d = 1; } else { dx /= d; dy /= d; } const pen = rr - d, wa = 1 / a.m, wb = 1 / b.m, k = pen / (wa + wb);
      a.x += dx * k * wa; a.y += dy * k * wa; b.x -= dx * k * wb; b.y -= dy * k * wb;
      if (last && pen > .3 * Math.min(a.r, b.r)) {   /* squeezed: the one nearer the shelf climbs onto the other, if that is a small step */
        const up = a.y > b.y ? a : b, dn = up === a ? b : a; if (!up.air && dn.z + dn.t - up.z <= Math.max(1.6 * up.t, .007)) { up.z = dn.z + dn.t; up.on = dn; } }
    });
    for (const b of B) { const lim = XW - b.r; if (b.x < -lim) b.x = -lim; else if (b.x > lim) b.x = lim;
      if (b.z < ZD - .4 * b.t) { if (b.y > yp - b.r) b.y = yp - b.r; } else if (b.y > YW - b.r && b.z < ZT) b.y = YW - b.r; }
  }
  /* what holds each one up: the shelf, the floor (not past the edge, not over an open slot), or the highest of what is under it */
  for (const b of B) {
    let s = -9, on = null; if (b.y >= yp && b.z >= ZD - .5 * b.t) { s = ZD; on = 'deck'; } else if (b.y >= YE + L.edge * b.r && !gut(M, b)) { s = ZF; on = 'floor'; }
    const lim = b.z + .5 * b.t + 1e-4;
    for (let y = Math.max(0, b.cy - 1); y <= Math.min(NY - 1, b.cy + 1); y++) for (let x = Math.max(0, b.cx - 1); x <= Math.min(NX - 1, b.cx + 1); x++) for (const j of CELLS[x + y * NX]) {
      if (j === b) continue; const top = j.z + j.t; if (top > lim || top <= s) continue; const dx = b.x - j.x, dy = b.y - j.y, rr = (b.r + j.r) * .7; if (dx * dx + dy * dy < rr * rr) { s = top; on = j; } }
    if (b.z > s + 4e-4) { if (!b.air) { b.air = true; b.vx = clamp(b.lx / h, -.4, .4); b.vy = clamp(b.ly / h, -.4, .4); b.vz = 0; if (b.y < yp && b.y < YE + .02) b.vy = Math.min(b.vy, -.1); } b.on = null; }
    else { if (b.air) { if (b.vz < -.35) M.ev('land', b, -b.vz); b.air = false; if (b.fall) b.wob = 1; b.fall = false; b.vz = 0; } b.z = s; b.on = on;
      if (on && on !== 'deck' && on !== 'floor') { const dx = b.x - on.x, dy = b.y - on.y, d = Math.hypot(dx, dy), f = d / (b.r + on.r); if (f > .45 && d > 1e-6) { const v = (f - .45) * .1 * h; b.x += dx / d * v; b.y += dy / d * v; } } }
  }
  let gone = false;
  for (const b of B) { b.lx = b.x - b.ox; b.ly = b.y - b.oy; if (b.z < ZF - .035) { b.gone = gone = true; M.ev(b.y < YE + .01 ? 'win' : 'lost', b); } }
  if (gone) M.b = B.filter(b => !b.gone);
}
/** a coin falling past the ring's height: through it starts a bonus, on its rim it bounces aside */
function ring(M, b, gx) {
  const d = Math.abs(b.x - gx); if (d < RI - b.r * .9) { M.ev('ring', b); bonus(M); }
  else if (d < RO + b.r * .9) { b.vx += Math.sign(b.x - gx || 1) * (.35 + .2 * M.r()); b.vz *= .35; M.ev('rim', b); }
}
const FEATS = ['rain', 'rain', 'walls', 'prize', 'wide'];
function bonus(M) {
  const f = FEATS[Math.floor(M.r() * FEATS.length)]; M.feat = f; M.featT = 2.5;
  if (f === 'rain') { M.rain += 7; M.rainT = .35; } else if (f === 'walls') M.walls = 14; else if (f === 'wide') M.wide = 12;
  else { const ks = PRIZES.map((p, i) => i + 1).filter(k => PRIZES[k - 1].th === M.th), k = ks[Math.floor(M.r() * ks.length)] || 1, p = body(k, (M.r() * 2 - 1) * .15, YR, ZR - .03); p.air = true; p.fall = false; M.b.push(p); }
  M.ev('bonus', f);
}
/** a full machine from a seed: coins scattered and piled, a few prizes, then run for a while so that it looks played */
function heap(seed, L, th) {
  const r = rng(seed), B = [], M = sim(B, seed ^ 0x5bd1e995, L); M.th = th; const ks = PRIZES.map((p, i) => i + 1).filter(k => PRIZES[k - 1].th === th);
  const put = (k, y0, y1, z0, top) => { const K = KIND(k); for (let t = 0; t < 30; t++) { const x = mix(-XW + K.r, XW - K.r, r()), y = mix(y0 + K.r, y1 - K.r, r()); let z = z0; for (const o of B) if (Math.hypot(o.x - x, o.y - y) < (o.r + K.r) * .92) z = Math.max(z, o.z + o.t); if (z > top) continue; const b = body(k, x, y, z); b.yaw = r() * TAU; B.push(b); return; } };
  for (let i = 0; i < 4; i++) put(ks[i % ks.length], i < 3 ? .03 : YB, i < 3 ? YB - .02 : YW, i < 3 ? ZF : ZD, i < 3 ? ZF + .006 : ZD + .006);
  for (let i = 0; i < 92; i++) put(0, .02, YB - .01, ZF, ZF + 2.5 * CT);
  for (let i = 0; i < 26; i++) put(0, YB + .005, YW, ZD, ZD + 1.5 * CT);
  for (let i = 0; i < 380; i++) step(M); calm(M); return M.b;
}
/** everything at rest where it is, rounded, so that what one phone sends the other has exactly */
function calm(M) { for (const b of M.b) { b.vx = b.vy = b.vz = 0; b.air = b.fall = false; b.x = Math.round(b.x * 1e4) / 1e4; b.y = Math.round(b.y * 1e4) / 1e4; b.z = Math.round(b.z * 1e5) / 1e5; } }

function create(o) {
  let S = null, M = null, acc = 0, TH = 'arcade', pend = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'pusher', name: 'Coin pusher', challenge: 'Easy pushes right up to the edge, lets coins tip off it readily and barely opens the side slots; Hard sits the coins deeper and opens the slots further back; Pro also costs two coins a drop.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; M.L = S.cl; } bar(); },
    get extra() { return U && U.guest ? '' : `<p>Machine: ${THEMES[THI(TH)].name}, in ${THEMES[THI(TH)].room}.</p><div class="lv th">${THEMES.map(t => `<button type="button" data-do="th:${t.id}"${t.id === TH ? ' class="on"' : ''}>${t.short}</button>`).join('')}</div>`; },
    press(k) { const m = /^th:(\w+)$/.exec(k); if (!m || !THEMES.some(t => t.id === m[1])) return; theme(m[1], true); U.menu(S && S.phase === 'over' ? 'again' : ''); },
    looksTitle: 'Machine colors', looks: [['Cherry', '#A3182A', '#D9A441', '#FF6FB0'], ['Seafoam', '#3E9C8E', '#F1E6CF', '#8FF5E0'], ['Grape', '#55247E', '#E0B84A', '#C98BFF'], ['Sky', '#2C68B0', '#E6E8EE', '#8FD8FF'], ['Sunny', '#E0B83A', '#2A2A2E', '#FFF08A'], ['Midnight', '#1A2140', '#C0C4D0', '#FF7AA8'], ['Coral', '#E0705E', '#F3E6D8', '#FFB38A']],
    motion: 'Tilt the phone to slide the dropper along the rail, and flick it to let a coin go.', swing: () => { if (mine()) drop(S.dx); }, cpu: 'Against the computer, taking turns on the machine:', solo: 'By yourself, until your pot runs dry', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#FFF6E6', pt2: '#E0CDA8', pbg: '20,14,10', pac: '#FFC34D', pon: '#2A1A02' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]}: ${S.won[0]} ${S.won[0] === 1 ? 'coin' : 'coins'} won${S.prz[0] ? ` and ${S.prz[0]} in prizes` : ''}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.pusher .pl small{font-variant-numeric:tabular-nums}.pusher .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.pusher .lv.th button.on{background:var(--pt2);color:#111;font-weight:700}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', TX = {};
  /** a machine's pictures, loaded only when it is first picked */
  const tex = id => TX[id] || (TX[id] = Object.fromEntries(['base', 'glow', 'near', 'mask', 'refl'].map(k => [k, G.texture(B + THEMES[THI(id)].pic + '-' + k + '.jpg')])));
  function theme(id, save) { if (!THEMES.some(t => t.id === id)) id = 'arcade'; if (save) keep.set('pusher-theme', id); if (id === TH && M) return; if (save && U.on() && U.net && S.phase !== 'over') { pend = id; U.say('That machine is next game', 1400); return; } TH = id; pend = null; tex(TH); if (!U.on() || S.phase === 'over' || S.phase === 'free') fill((R() * 1e9) | 0); }
  TH = (v => THEMES.some(t => t.id === v) ? v : 'arcade')(keep.get('pusher-theme'));
  const on = () => U && U.on(), best = k => +keep.get('pusher-best-' + k) || 0;
  const fresh = () => { const cl = CHL[on() ? U.ch() : 1]; return { turn: 0, score: [0, 0], won: [0, 0], prz: [0, 0], pot: [cl.pot, cl.pot], turns: [0, 0], left: 0, phase: 'free', t: 0, cool: 0, dx: 0, hx: null, auto: 1.5, cpu: null, best: best(on() ? U.challenge : 'normal'), cl, ck: on() ? U.challenge : 'normal', tray: [], gain: 0 }; };
  S = fresh();
  const me = () => U.who[S.turn] || {}, local = () => !me().cpu && !me().far, mine = () => U.on() && S.phase === 'play' && local() && !U.open();
  const can = i => S.pot[i] >= S.cl.cost && (U.who.length < 2 || S.turns[i] < ROUNDS);
  let time = 0, flash = 0, shake = 0, chase = 0, clinkT = 0, sinceKick = 9, kickGap = .5, sent = 0, waitT = 0;
  // ---- what the machine does, heard and scored
  const clink = (v, n) => { if (time - clinkT < .035) return; clinkT = time; snd.tone(.012 + .03 * v, note(n == null ? 5 + (R() * 6 | 0) : n), .09, { type: 'triangle' }); snd.tone(.006 + .012 * v, note((n == null ? 5 : n) + 7) * 1.01, .05, { type: 'sine' }); };
  const ev = (k, b, v) => {
    if (k === 'land') clink(clamp(v / 2, .1, 1));
    else if (k === 'rim') { snd.tone(.05, 1480, .25, { type: 'triangle', to: 1320 }); }
    else if (k === 'ring') { flash = 1; [0, 2, 4, 5, 7].forEach((n, j) => snd.tone(.06, note(5 + n), .35, { type: 'triangle', at: j * .06 })); }
    else if (k === 'bonus') { const t = { rain: 'Coin shower!', walls: 'Side guards up!', prize: 'A prize drops in!', wide: 'Long push!' }[b]; if (on()) U.say('Bonus! ' + t, 1600, true); }
    else if (k === 'lost') snd.tone(.035, 196, .3, { type: 'sine', to: 120 });
    else if (k === 'win') { const P = b.k ? PRIZES[b.k - 1] : null; S.tray.push({ k: b.k, x: (R() * 2 - 1) * .19, y: mix(TY0 + .03, TY1 - .03, R()), a: R() * TAU, t: 0 }); if (S.tray.length > 40) S.tray.shift();
      if (time - clinkT > .03) { clinkT = time; snd.tone(.05, note(10 + (R() * 3 | 0)), .18, { type: 'triangle' }); snd.tone(.025, note(14), .12, { type: 'sine', at: .03 }); }
      if (!on() || S.phase === 'over') return; const i = S.turn; if (P) { S.prz[i] += P.pts; U.say(`${P.name}! +${P.pts}`, 1300); } else { S.won[i]++; if (S.won[i] % 2 === 0) S.pot[i]++; } S.score[i] = S.won[i] + S.prz[i]; S.gain++; bar(); }
  };
  const fill = seed => { M = sim(heap(seed, S.cl, TH), seed + 1, S.cl, ev); M.th = TH; acc = 0; };
  const pack = () => ({ b: M.b.map(b => [b.k, +b.x.toFixed(4), +b.y.toFixed(4), +b.z.toFixed(5), +b.yaw.toFixed(2)]), ph: +M.ph.toFixed(4), t: +M.t.toFixed(3), w: +M.walls.toFixed(2), d: +M.wide.toFixed(2) });
  function adopt(c) { if (!c || !Array.isArray(c.b)) return; const B2 = c.b.filter(x => Array.isArray(x) && x.length >= 4 && (x[0] | 0) >= 0 && (x[0] | 0) <= PRIZES.length).slice(0, 220).map(x => { const b = body(x[0] | 0, clamp(+x[1] || 0, -XW, XW), clamp(+x[2] || 0, -.05, YW), clamp(+x[3] || ZF, ZF - .03, ZR)); b.yaw = +x[4] || 0; return b; });
    M = sim(B2, 7, S.cl, ev); M.th = TH; M.ph = clamp(+c.ph || 0, 0, 1); M.t = +c.t || 0; M.walls = clamp(+c.w || 0, 0, 20); M.wide = clamp(+c.d || 0, 0, 20); M.yp = pushY(M); acc = 0; }
  function bar() {
    if (!U.on()) return; const n = U.who.length;
    U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], on: n > 1 && i === S.turn && S.phase !== 'over',
      small: S.phase === 'over' ? `${S.won[i]} coins${S.prz[i] ? ` + ${S.prz[i]} prizes` : ''}` : (`${S.pot[i]} in pot` + (n > 1 ? (i === S.turn && (S.phase === 'play' || S.phase === 'ready') ? ` · ${S.left} to drop` : !can(i) ? ' · out' : '') : S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '')) })));
    U.hint(S.phase !== 'play' || S.drops ? '' : me().far ? `${me().name} is dropping.` : me().cpu ? '' : U.touch ? 'Slide along the top to move the dropper, let go to drop a coin. Through the ring as it slides past: a bonus.' : 'Drag to move the dropper and let go, or ← → and Space. Through the ring as it slides past: a bonus.');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), won: S.won.slice(), prz: S.prz.slice(), pot: S.pot.slice(), turns: S.turns.slice(), left: S.left, phase: S.phase === 'over' ? 'over' : 'ready', th: TH, cab: pack(), ch: U.challenge });
  function load(m) {
    const nn = a => (Array.isArray(a) ? a : [0, 0]).map(v => clamp(v | 0, 0, 99999)); S.turn = m.turn ? 1 : 0; S.score = nn(m.score); S.won = nn(m.won); S.prz = nn(m.prz); S.pot = nn(m.pot); S.turns = nn(m.turns); S.left = clamp(m.left | 0, 0, TURN);
    S.ck = U.challenge; S.cl = CHL[U.ch()]; if (typeof m.th === 'string' && m.th !== TH && THEMES.some(t => t.id === m.th)) { TH = m.th; tex(TH); } if (m.cab) adopt(m.cab); else M.L = S.cl;
    S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; S.cpu = null; S.drops = 0; S.tray = []; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your turn' : me().name, 1000);
  }
  function start() { if (pend) { TH = pend; pend = null; tex(TH); } S = fresh(); fill((R() * 1e9) | 0); S.turns[0] = 1; S.left = U.who.length > 1 ? Math.min(TURN, Math.floor(S.pot[0] / S.cl.cost)) : 1e9; S.phase = 'ready'; S.drops = 0; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); fill((R() * 1e9) | 0); }
  // ---- a turn: drop coins, then the machine keeps pushing a while; whatever reaches the tray meanwhile is the dropper's
  function drop(x, from) {
    if (!from && (!mine() || S.cool > 0 || S.pot[S.turn] < S.cl.cost)) return; if (U.on() && !(S.phase === 'play' || (from && S.phase === 'ready'))) return;
    x = clamp(x, -XL, XL); S.dx = x; const c = body(0, x, YR, ZR - .012); c.air = c.fall = c.drop = true; c.vz = -.15; M.b.push(c); S.cool = .3;
    if (U.on()) { S.phase = 'play'; S.pot[S.turn] = Math.max(0, S.pot[S.turn] - S.cl.cost); S.left--; S.drops = (S.drops || 0) + 1; if (S.left <= 0 || S.pot[S.turn] < S.cl.cost) { S.phase = 'tail'; S.t = 0; } bar(); }
    snd.wake(); snd.noise(.05, 2600, .04, { type: 'highpass' }); snd.tone(.03, 880, .06, { type: 'triangle', to: 620 }); if (U.touch && navigator.vibrate && U.on() && local()) navigator.vibrate(10);
    if (from !== true && from !== 'cpu' && U.net && o.send && U.on()) o.send({ k: 'drop', x: +x.toFixed(4) });
  }
  const busy = () => M.rain > 0 || M.b.some(b => b.air);
  function endTurn() {
    if (U.who.length < 2) { if (S.pot[0] >= S.cl.cost) { S.phase = 'play'; S.t = 0; bar(); U.say(`${S.pot[0]} coins back in your pot`, 1300); } else over(); return; }
    if (!me().far) { if (U.net && o.send) o.send({ k: 'rest', cab: pack(), tot: [S.won[S.turn], S.prz[S.turn], S.pot[S.turn]] }); show(); } else { S.phase = 'wait'; S.t = 0; }
  }
  function show() { S.phase = 'show'; S.t = 0; bar(); U.say(S.gain ? `${me().you && U.net ? 'You' : me().name}: ${S.gain} in the tray` : 'Nothing this turn', 1300); }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length; if (![0, 1].slice(0, n).some(can)) return over();
    let t = S.turn; for (let k = 0; k < n; k++) { t = (t + 1) % n; if (can(t)) break; } S.turn = t; S.turns[t]++; S.left = Math.min(TURN, Math.floor(S.pot[t] / S.cl.cost)); S.phase = 'ready'; S.t = 0; S.cpu = null; S.gain = 0; S.drops = 0; S.tray = []; bar();
    U.say(me().you && U.net ? 'Your turn' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('pusher-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    U.say(U.who.length > 1 ? won(S.score) : `${S.score[0]}`, 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1700 : 900);
  }
  // ---- the computer: times a coin through the ring, or drops where the pile at the edge is thickest
  function pick(L) {
    if (R() < L.ring) return { ring: true }; const bins = [0, 0, 0, 0, 0]; for (const b of M.b) if (!b.air && b.y < .08 && b.z < ZD) bins[clamp(Math.floor((b.x + .2) / .08), 0, 4)] += 1 + (b.z - ZF) * 200;
    const j = bins.indexOf(Math.max(...bins)); return { x: clamp(-.16 + j * .08 + (R() + R() - 1) * L.err * 2, -.17, .17) };
  }
  function cpuTick(dt, lv, slow) {
    const L = LV[lv] || LV.normal; if (!S.cpu) S.cpu = { t: L.wait + R() * .4 + (slow ? 1 + R() * 1.5 : 0), aim: pick(L), err: (R() + R() - 1) * L.err };
    const p = S.cpu, tc = Math.sqrt(2 * (ZR - .012 - ZG) / GZ) * .85, tx = p.aim.ring ? clamp(gateX({ t: M.t + tc, L: M.L }) + p.err, -XL, XL) : p.aim.x; S.dx = mix(S.dx, tx, 1 - Math.exp(-dt * 12)); p.t -= dt;
    if (p.t > 0 || (Math.abs(S.dx - tx) > .004 && p.t > -2)) return; S.cpu = null; drop(S.dx, 'cpu');
  }
  // ---- the song: the shelf's stroke follows the beat (a push to a bar), the lights chase on the kick, a drop gives a big shove
  function music(m, dt) {
    sinceKick += dt; if (m.onKick) { if (sinceKick > .25 && sinceKick < 1.3) kickGap = mix(kickGap, sinceKick, .25); sinceKick = 0; chase++; }
    let bpm = m.map && m.map.bpm > 40 ? m.map.bpm : 60 / kickGap, r = bpm / 60 / 4; while (r < .3) r *= 2; while (r > .75) r /= 2; M.rate = mix(M.rate, r, Math.min(1, dt * .8));
    if (m.onKick && !(U.open() && U.on())) { const q = M.ph * 4, e = Math.round(q) - q; M.ph = (M.ph + e / 4 * .2 + 1) % 1; }
    if (m.onDrop) { M.sh = 0; shake = 1; flash = Math.max(flash, .7); snd.noise(.16, 160, .55, { type: 'lowpass', to: 70 }); if (on() && S.phase !== 'over') U.say('Big shove!', 1000); }
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.3); shake = Math.max(0, shake - dt * 2.2); music(m, dt); for (const c of S.tray) c.t += dt;
    if (U.open() && U.on()) return; S.t += dt; S.cool -= dt;
    if (S.phase === 'free') { cpuTick(dt, 'normal', true); if (M.b.length < 45) fill((R() * 1e9) | 0); }
    else if (S.phase === 'ready') { if (S.t > 1) { S.phase = 'play'; S.t = 0; S.cpu = null; bar(); } }
    else if (S.phase === 'play') {
      if (me().cpu) cpuTick(dt, me().cpu); else if (me().far) { if (S.fx != null) S.dx = mix(S.dx, S.fx, 1 - Math.exp(-dt * 14)); }
      else if (mine()) { if (U.motion && U.motion.on && !drag) S.dx = clamp(U.motion.tilt[0] / 20, -1, 1) * XL; else if (keys) S.dx = clamp(S.dx + keys * .32 * dt, -XL, XL); else if (S.hx != null) S.dx = mix(S.dx, S.hx, 1 - Math.exp(-dt * 20));
        if (U.net && o.send && time - sent > .12) { sent = time; o.send({ k: 'aim', x: +S.dx.toFixed(3) }); } }
    }
    else if (S.phase === 'tail') { if ((S.t > 2.6 && !busy()) || S.t > 12) endTurn(); }
    else if (S.phase === 'wait') { if (S.t > 9) show(); }
    else if (S.phase === 'show') { if (S.t > 1.4 && U.on()) next(); }
    acc = Math.min(acc + dt, .1); let n = 0; while (acc >= STEP && n < 9) { step(M); acc -= STEP; n++; }
  }
  // ---- the live things, made of the painter's shapes
  const box = (x, y, z, sx, sy, sz) => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
  const DK = C(.05, .05, .06, .35), CHR = C(.86, .86, .9, .1), LAC = C(.1, .09, .1, .2);
  const coinM = G.mesh(coinMesh()), PM = [], pm = k => PM[k] || (PM[k] = G.mesh(PRIZES[k - 1].make()));
  const cubeM = G.mesh(crate(1, 1, 1, LAC)), chromeM = G.mesh(crate(1, 1, 1, CHR)), ledM = G.mesh(crate(1, 1, 1, C(.9, .9, .9, .3)));
  const deckM = G.mesh(join(...Array.from({ length: 24 }, (_, i) => crate(XW, .0125, .001, i % 2 ? C(.3, .29, .32, .3) : C(.2, .19, .22, .4), [0, .0125 + i * .025, -.001]))));
  const ringM = G.mesh(torus(.0335, .0028, CHR)), bulbM = G.mesh(globe(1, C(1, .95, .85, .2))), armM = G.mesh(crate(.0025, .5, .0025, CHR, [0, .5, 0]));
  const carM = G.mesh(join(crate(.028, .018, .016, DK, [0, 0, .014]), crate(.03, .02, .003, CHR, [0, 0, .031]), crate(.022, .004, .003, C(.02, .02, .02, .6), [0, -.0185, .006])));
  const occM = G.mesh(join(crate(XW + .01, .06, (ZT - ZD - .008) / 2, DK, [0, YW + .06, (ZD + .008 + ZT) / 2]), crate(XW - GW, .4, .03, DK, [0, .4, ZF - .03]), ...[-1, 1].flatMap(s => [crate(GW / 2, (.8 - GY1) / 2, .03, DK, [s * (XW - GW / 2), (GY1 + .8) / 2, ZF - .03]), crate(GW / 2, GY0 / 2, .03, DK, [s * (XW - GW / 2), GY0 / 2, ZF - .03])]),
    crate(.37, .023, .05, DK, [0, -.07, ZF - .048]), crate(.25, .006, .035, DK, [0, TY0, TZ + .01])));
  const LIGHTS = { arcade: [[0, .16, 2.1, .3, [2.4, 2.3, 2.2]], [0, -1.6, 3.0, 2, [6.5, 5.8, 5.0]], [-2.2, 1, 2.6, 1, [2.6, .9, 1.9]], [2.2, 1, 2.6, 1, [.9, 2.0, 2.8]], [0, -1.0, 1.3, 1, [1.1, 1.0, .95]]],
    pier: [[0, .16, 2.1, .3, [2.4, 2.3, 2.2]], [0, -1.6, 3.0, 2, [6.5, 5.8, 5.0]], [-2.4, 1.2, 2.6, 1, [2.8, 1.6, .9]], [2.4, 1.2, 2.6, 1, [1.0, 2.0, 2.8]], [0, -1.0, 1.3, 1, [1.1, 1.0, .95]]] };
  /* the lights the glow picture holds, chasing round the machine on the kick, and the glass's own reflections laid over the coins: both added
     onto the picture by a small program of the game's own, with the room's corners where the painter's plate puts them */
  const gl = G.gl, OV = (() => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; uniform vec4 A, B; out vec2 U; void main(){ U = vec2(p.x*.5 + .5, .5 - p.y*.5); gl_Position = vec4(A.x*p.x + A.y*p.y + B.x, A.z*p.x + A.w*p.y + B.y, 0., 1.); }'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; in vec2 U; out vec4 o; uniform sampler2D T; uniform float mode, ph, k, gain; uniform vec2 Cc; void main(){ vec3 c = texture(T, U).rgb; if (mode < .5){ vec2 d = U - Cc; float a = atan(d.y, d.x), w = pow(.5 + .5*cos(a*9. - ph), 3.); float L = max(c.r, max(c.g, c.b)), b = smoothstep(.35, .8, L); c *= mix(.75 + .25*k, .3 + 1.4*w*(.6 + .4*k), b); } o = vec4(c*gain, 1.); }']]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('Pusher: ' + gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const u = {}; for (const n of ['A', 'B', 'T', 'mode', 'ph', 'k', 'gain', 'Cc']) u[n] = gl.getUniformLocation(p, n); const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { p, u, v }; })();
  const cc = (() => { const q = RM.pic(0, .2, 1.3); return [.5 + q[0] / (2 * CAM.tx), .5 - q[1] / (2 * CAM.ty)]; })();
  function over_(t, mode, gain, k) {
    if (!t.ok) return; gl.useProgram(OV.p); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(OV.u.T, 0);
    gl.uniform4fv(OV.u.A, RM.A); gl.uniform4f(OV.u.B, RM.B[0], RM.B[1], 0, 0); gl.uniform1f(OV.u.mode, mode); gl.uniform1f(OV.u.ph, chase * 1.1 + time * .6); gl.uniform1f(OV.u.k, k); gl.uniform1f(OV.u.gain, gain); gl.uniform2f(OV.u.Cc, cc[0], cc[1]); gl.bindVertexArray(OV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null); gl.depthMask(true);
  }
  function look(m) {
    const I = U.ins, up = U.on(), W = G.W, H = G.H, t = I.t + (up ? 66 : 4), b = I.b + (up ? 8 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    if (U.up) { const pl = RM.pic(-.31, 0, 1.1), pr = RM.pic(.31, 0, 1.1), pt = RM.pic(0, YW, ZT + .2), pb = RM.pic(0, TY0, TZ - .03); s = Math.min(w / (pr[0] - pl[0]), h / (pt[1] - pb[1])); s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)); cy = (t + H - b) / 2 + s * (pt[1] + pb[1]) / 2; }
    else { const pt = RM.pic(0, YW, ZR + .05), pb = RM.pic(0, TY0 + .05, TZ); s = Math.max(h / (pt[1] - pb[1]), W / (2 * CAM.tx), H / (2 * CAM.ty)); cy = (t + H - b) / 2 + s * (pt[1] + pb[1]) / 2; }
    s *= 1 + .003 * (m.kick || 0); const j = 3 * shake * shake; cy = clamp(cy + Math.cos(time * 57) * j, H - s * CAM.ty, s * CAM.ty); const cx = clamp(I.l + w / 2 + Math.sin(time * 71) * j, W - s * CAM.tx, s * CAM.tx); RM.look(s, cx, cy, 0);
  }
  let uM = null, uP = null, lastT = 0;
  /** a body's turn: tumbling as it falls from the dropper, tipping over the edge or into a slot, leaning on what holds it up */
  function turnOf(b, dt) {
    const yawQ = qAxis(0, 0, 1, b.yaw);
    if (b.fall) { b.a += dt * 15; return qMul(qAxis(1, 0, 0, b.a), yawQ); }
    if (b.air && b.z < ZF + .01) { b.tip = Math.min(1.5, b.tip + dt * 9); return qMul(b.y < YE + .02 ? qAxis(1, 0, 0, b.tip) : qAxis(0, 1, 0, Math.sign(b.x) * b.tip), yawQ); }
    let tx = 0, ty = 0; const j = b.on; if (j && j !== 'deck' && j !== 'floor') { const dx = b.x - j.x, dy = b.y - j.y, d = Math.hypot(dx, dy) || 1, th = .14 * clamp(d / (b.r + j.r) * 1.7, 0, 1) * (b.k ? .5 : 1); tx = dx / d * th; ty = dy / d * th; }
    const k = Math.min(1, dt * 10); b.tx += (tx - b.tx) * k; b.ty += (ty - b.ty) * k; if (b.wob > 0) b.wob = Math.max(0, b.wob - dt * 3);
    const th = Math.hypot(b.tx, b.ty), w = b.wob * .16 * Math.sin(time * 34); let q = yawQ; if (th > 1e-4) q = qMul(qAxis(-b.ty / th, b.tx / th, 0, th), q); return w ? qMul(qAxis(1, 0, 0, w), q) : q;
  }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, dt = clamp(time - lastT, 0, .05); lastT = time; const X = tex(TH), up = U.on();
    G.begin(); G.plate(X.base, RM.A, RM.B, { maskTex: X.mask, team: U.looks(), nearTex: X.near, near: 1, X: NEAR });
    over_(X.glow, 0, (.5 + .2 * (m.bass || 0)) + 1.1 * flash, k);
    G.lights = LIGHTS[TH] || LIGHTS.arcade; G.sky = [.16, .15, .2]; G.gnd = [.07, .06, .07];
    G.solid(); gl.colorMask(false, false, false, false); G.draw(occM, box(0, 0, 0, 1, 1, 1)); gl.colorMask(true, true, true, true);   /* what the picture has in front: the back wall, the floor round the slots, the sill, the tray's lip */
    const yp = M.yp, neon = (U.looks() || [0, 0, [1, .8, .4]])[2];
    G.draw(cubeM, box(0, yp + .3, (ZF + ZD) / 2 - .0005, XW, .3, (ZD - ZF) / 2 - .0005), { shine: .8 }); G.draw(deckM, box(0, yp, ZD, 1, 1, 1), { shine: .9 });
    G.draw(chromeM, box(0, yp + .003, ZD - .003, XW, .003, .003), { shine: 1.3 }); G.draw(ledM, box(0, yp - .0006, ZF + .018, XW - .012, .0008, .0035), { tint: [.2, .2, .2], emis: neon.map(v => v * (.25 + .9 * k) * (M.sh >= 0 ? 2 : 1)) });
    const gutL = M.walls > 0 ? 0 : S.cl.gut; for (const s of [-1, 1]) { const y0 = GY0 + gutL, l = GY1 - y0 + .004; if (l > .002) G.draw(cubeM, box(s * (XW - GW / 2), y0 + l / 2 - .002, ZF + .0007, GW / 2 + .002, l / 2, .0008), { shine: .7, tint: [3, 3, 3.2] });
      const fh = M.walls > 0 ? .026 * ease(clamp(Math.min(14 - M.walls, M.walls) / .4, 0, 1)) : 0; if (fh > .001) G.draw(chromeM, box(s * (XW - GW - .0015), (GY0 + GY1) / 2, ZF + fh / 2, .0015, (GY1 - GY0) / 2, fh / 2), { shine: 1.2, emis: neon.map(v => v * .15) }); }
    for (const b of M.b) if (!b.air) G.flat(b.x + .002, b.y + .004, b.z + .0004, b.r * 1.25, b.r * 1.25, [0, 0, 0], .42);
    G.flush(); G.solid(); if (!uM) { const p = gl.getParameter(gl.CURRENT_PROGRAM); uP = p; uM = gl.getUniformLocation(p, 'M'); }
    let first = true; const fade = b => b.z < ZF - .012 ? clamp(1 - (ZF - .012 - b.z) / .02, 0, 1) : 1;
    for (const b of M.b) { if (b.k) continue; const P = pose([b.x, b.y, b.z - Math.hypot(b.tx, b.ty) * b.r * .5], turnOf(b, dt)), f = fade(b); if (f < 1) { G.draw(coinM, P, { shine: 1.4, al: f }); first = true; continue; } if (first) { G.draw(coinM, P, { shine: 1.4 }); first = false; } else { gl.uniformMatrix4fv(uM, false, P); gl.drawElements(gl.TRIANGLES, coinM.n, gl.UNSIGNED_SHORT, 0); } }
    for (const b of M.b) if (b.k) G.draw(pm(b.k), pose([b.x, b.y, b.z], turnOf(b, dt)), { shine: 1.5, al: fade(b) < 1 ? fade(b) : undefined });
    S.tray.forEach((c, i) => { const e = ease(clamp(c.t / .3, 0, 1)), z = TZ - .012 + Math.floor(i / 22) * CT, P = pose([mix(c.x * .3, c.x, e), mix(TY1 - .01, c.y, e), mix(TZ + .05, z, e)], qMul(qAxis(1, 0, 0, (1 - e) * 1.2), qAxis(0, 0, 1, c.a))); if (c.k) G.draw(pm(c.k), P, { shine: 1.5 }); else G.draw(coinM, P, { shine: 1.4 }); });
    const gx = gateX(M), hot = M.featT > 0 || flash > .3; G.draw(ringM, box(gx, YR, ZG, 1, 1, 1), { shine: 1.4, emis: hot ? [.3, .22, .05] : [0, 0, 0] }); G.draw(armM, box(gx, YR + .0335, ZG, 1, YW - YR - .037, 1), { shine: 1.2 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + time * 2.2, lit = hot ? 1 : ((i + chase) % 4 === 0 ? .4 + .8 * k : .12); G.draw(bulbM, pose([gx + Math.cos(a) * .0335, YR + Math.sin(a) * .0335, ZG + .0035], [0, 0, 0, 1], .0032), { tint: [1, .9, .7], emis: [1.2 * lit, .9 * lit, .45 * lit] }); }
    const ready = mine() && S.cool <= 0; G.draw(carM, box(S.dx, YR, ZR, 1, 1, 1), { shine: 1.1 });
    if ((ready || me().cpu || me().far || !up) && S.cool <= .05) G.draw(coinM, pose([S.dx, YR, ZR - .012 - CR * .4], qMul(qAxis(1, 0, 0, Math.PI / 2), qAxis(0, 0, 1, Math.PI / 2))), { shine: 1.4 });
    if (ready || !up) { let top = ZD; for (const b of M.b) if (!b.air && Math.hypot(b.x - S.dx, b.y - YR) < b.r + .01) top = Math.max(top, b.z + b.t); const p = G.at(S.dx, YR, top + .001), e = G.at(S.dx + CR, YR, top + .001), rx = Math.abs(e[0] - p[0]), d = G.at(S.dx, YR - .03, top)[2]; G.spot(p[0], p[1], rx, rx * .62, [0, 0, 0], up ? .55 : .3, 'shade', 0, d); G.flush(true); }
    G.flush(); over_(X.refl, 1, .85, 0);
  }
  // ---- your hand: slide along the top (anywhere on the screen) to move the dropper, let go to drop; or the arrow keys and Space
  const cv = U.cv, railX = (x, y) => clamp(RM.hit(x, y, [0, 1, 0], YR)[0], -XL, XL); let drag = null, keys = 0;
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = e.pointerId; S.hx = railX(x, y); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (drag !== e.pointerId || !mine()) return; const [x, y] = U.spot(e), n = railX(x, y); if (S.hx != null && Math.floor(n / .04) !== Math.floor(S.hx / .04)) snd.tone(.01, 2600, .02, { type: 'triangle' }); S.hx = n; });
  cv.addEventListener('pointerup', e => { if (drag !== e.pointerId) return; drag = null; if (!mine()) return; const [x, y] = U.spot(e); S.dx = railX(x, y); S.hx = null; drop(S.dx); });
  cv.addEventListener('pointercancel', e => { if (drag === e.pointerId) drag = null; });
  const KX = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }, held = new Set(), keyAim = () => { keys = 0; for (const k of held) keys += KX[k]; };
  function key(e) { if (!mine()) return false; if (KX[e.key]) { held.add(e.key); keyAim(); S.hx = null; return true; } if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') { if (!e.repeat || S.cool <= 0) drop(S.dx); return true; } return false; }
  const onUp = e => { if (!U.root.isConnected) { removeEventListener('keyup', onUp, true); return; } if (held.delete(e.key)) keyAim(); }; addEventListener('keyup', onUp, true);
  fill((R() * 1e9) | 0);
  return U.api({ T: { get S() { return S; }, get M() { return M; }, drop, step: n => { for (let i = 0; i < n; i++) step(M); }, bonus: () => bonus(M), end: () => over() }, state,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => tex(TH).base.ok && tex(TH).glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); },
    hear(m) {
      if (m.k === 'aim' && me().far) S.fx = clamp(+m.x || 0, -XL, XL);
      else if (m.k === 'drop' && me().far && (S.phase === 'play' || S.phase === 'ready')) drop(+m.x || 0, true);
      else if (m.k === 'rest' && me().far && ['play', 'tail', 'wait', 'ready'].includes(S.phase)) { adopt(m.cab); const t = Array.isArray(m.tot) ? m.tot : [], i = S.turn; S.won[i] = clamp(t[0] | 0, 0, 99999); S.prz[i] = clamp(t[1] | 0, 0, 99999); S.pot[i] = clamp(t[2] | 0, 0, 99999); S.score[i] = S.won[i] + S.prz[i]; show(); }
      else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create, PRIZES, CHL };
})();
if (typeof module !== 'undefined') module.exports = Pusher;
