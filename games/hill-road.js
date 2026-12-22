'use strict';
/* Bass Hills, the road and how things move on it. A road is a height every half meter (h), the ground as it is drawn (vis: deeper
   under a bridge), and what stands on it. The song lays it out: every kick is a bump, a hard kick after a pause a kicker, a drop a
   big jump; each world turns those into its own things (logs, rocks, speed humps, gaps between roofs, craters). Meters, y up. */
const HillRoad = (() => {
const { clamp, mix, rng, sm } = HillKit;
const OFF = 30, DX = .5, VS = 15;
/* the challenge: a race's length, the hills, the bumps, how long a tank lasts (s), cans every so far, the steepest slope, how many
   drops become cliffs, the wind, extra weight, the least room between two bumps */
const CHL = [{ len: 600, hill: .6, bump: .72, fuel: 46, cans: 150, steep: .45, cliff: 0, wind: 0, heavy: 1, gap: 13 },
  { len: 800, hill: .8, bump: 1, fuel: 34, cans: 185, steep: .62, cliff: 0, wind: 0, heavy: 1, gap: 9 },
  { len: 1000, hill: .95, bump: 1.18, fuel: 29, cans: 215, steep: .7, cliff: .5, wind: 0, heavy: 1, gap: 7 },
  { len: 1200, hill: 1.05, bump: 1.3, fuel: 24, cans: 225, steep: .72, cliff: 1, wind: 1, heavy: 1.12, gap: 6 }];

/* the bumps (0), kickers (1) and drops (2) of a song from its beat map, from the moment t0 on; after the map, or without one, a
   pattern at the song's tempo: phrases of eight beats, now and then a quiet one, a kicker at the end of some, a drop every 64 */
function eventsOf(map, t0, L, R, bpm, end) {
  const ev = []; let last = -99, lastK = -99, lastD = -99, x = 0;
  const put = (x, k) => { if (k === 2) { if (x - lastD < 70 || x < 60) k = 1; else { ev.push([x, 2]); lastD = last = x; return; } } if (x - last < L.gap || x - lastD < 26) return; if (k === 1 && (x - lastK < 34 || x < 50)) k = 0; ev.push([x, k]); last = x; if (k === 1) lastK = x; };
  if (map && map.notes && map.notes.length) {
    const D = (map.drops || []).map(Number), N = map.notes; let di = 0;
    for (let j = 0; j < N.length; j++) {
      const t = +N[j]; if (t < t0 + 2.6) continue; x = (t - t0) * VS; if (x > end) break;
      while (di < D.length && D[di] <= t + .1) { const dx = (D[di++] - t0) * VS; if (dx > 40 && dx < end) put(dx, 2); }
      put(x, map.njump && map.njump[j] ? 1 : 0);
    }
  }
  const P = 60 / clamp(bpm || 120, 70, 180), bs = P * VS; let k = 0; x = Math.max(x, 40);
  while (x < end) { const ph = k >> 3, b = k & 7; if (ph % 5 !== 3 || R() > .5) { if (k % 64 === 63) put(x, 2); else if (b === 7 && R() < .55) put(x, 1); else put(x, 0); } k++; x += bs; }
  return ev.sort((a, b) => a[0] - b[0]);
}

/* ---------- a road: o = { seed, ev, ci (challenge), w (world), len, drive } ---------- */
function build(o) {
  const L = CHL[o.ci], W = o.w, R = rng(o.seed), len = o.len, n = Math.ceil((len + 320 + OFF) / DX), h = new Float32Array(n), dens = new Float32Array(n), ph = [R() * 6.3, R() * 6.3, R() * 6.3, R() * 6.3];
  const hill = L.hill * W.hill, steep = Math.max(.3, L.steep * W.steep), X = i => i * DX - OFF, I = x => clamp(Math.round((x + OFF) / DX), 0, n - 1);
  for (const [x] of o.ev) { const i = I(x); for (let j = Math.max(0, i - 30); j < Math.min(n, i + 30); j++) dens[j]++; }
  for (let i = 0; i < n; i++) { const x = X(i), ramp = sm((x - 26) / 90), roll = 1 + .45 * (1 - Math.min(1, dens[i] / 3)); h[i] = ramp * hill * (o.drive ? 1 + .4 * Math.min(1, Math.max(0, x - 300) / 2700) : 1) * (9 * Math.sin(x / 27 + ph[0]) + 2.3 * roll * Math.sin(x / 9.5 + ph[1]) + .62 * roll * Math.sin(x / 3.9 + ph[2]) + (W.id === 'peaks' ? 6 * Math.sin(x / 61 + ph[3]) : 0)) + x * .012 * hill; }
  if (W.id === 'canyon') for (let i = 0; i < n; i++) { const q = 3.4, t = h[i] / q, f = Math.floor(t); h[i] = mix(h[i], q * (f + sm(sm(t - f))), .7); }   /* mesas: flat tops and steep sides */
  const clampS = () => { for (let i = 1; i < n; i++) h[i] = clamp(h[i], h[i - 1] - steep * DX, h[i - 1] + steep * DX); for (let i = n - 2; i >= 0; i--) h[i] = clamp(h[i], h[i + 1] - steep * DX, h[i + 1] + steep * DX); };
  clampS(); for (let p = 0; p < 6; p++) { let a = h[0]; for (let i = 1; i < n - 1; i++) { const b = h[i]; h[i] = .25 * a + .5 * b + .25 * h[i + 1]; a = b; } }   /* round off the corners */
  const add = (a, b, f) => { for (let i = Math.max(0, Math.floor((a + OFF) / DX)); i <= Math.min(n - 1, Math.ceil((b + OFF) / DX)); i++) h[i] += f(X(i)); };
  const ease = (x, k) => { const i = clamp(I(x), 1, n - 2); return clamp(k - Math.abs(h[i + 1] - h[i - 1]) / (2 * DX) / steep, .15, 1); };   /* bumps shrink on the steep climbs */
  const T = { h, vis: null, ceil: null, n, len, ev: o.ev, seed: o.seed, ci: o.ci, w: W.id, drive: !!o.drive, coins: [], cans: [], checks: [], deco: [], obs: [], ramps: [], gaps: [], bridges: [], pools: [], rocks: [], jumps: [] };
  let drops = 0;
  for (const [x0, k] of o.ev) {
    if (k === 0) {
      const hb = .3 * L.bump * (.75 + .5 * R()) * ease(x0, 1.05);
      if (W.crater) add(x0 - 3, x0 + 3, x => { const d = x - x0; return hb * (1.2 * Math.exp(-Math.pow((d - 1.7) / .7, 2)) + 1.2 * Math.exp(-Math.pow((d + 1.7) / .7, 2)) - 1.9 * Math.exp(-Math.pow(d / 1.2, 2))); });
      else if (W.gaps) { add(x0 - .9, x0 + .9, x => .2 * .5 * (1 + Math.cos(Math.PI * (x - x0) / .9))); T.obs.push({ x: x0, k: 'hump', r: .2 }); }
      else { const w = 3.4; add(x0 - w / 2, x0 + w / 2, x => hb * .5 * (1 + Math.cos(2 * Math.PI * (x - x0) / w))); const r = R(); if (W.id === 'country' ? r < .55 : W.id === 'canyon' || W.id === 'cave' ? r < .4 : W.id === 'peaks' ? r < .15 : false) T.obs.push({ x: x0, k: W.id === 'country' && r < .3 ? 'log' : 'rock', r: Math.max(.22, hb * 1.1) }); }
    } else if (k === 1) {
      const hk = (W.gaps ? .9 : .95 * L.bump) * ease(x0 - 2, 1.3); add(x0 - 5, x0 + 1.8, x => x < x0 ? hk * Math.pow(clamp((x - x0 + 5) / 5, 0, 1), 2) : W.gaps ? 0 : hk * (1 - sm((x - x0) / 1.8))); T.jumps.push(x0); T.ramps.push([x0 - 5, x0]);
      if (W.gaps) { const gw = 4.2 + 1.4 * R() + o.ci * .4; gap(x0, gw); }
    } else {
      T.jumps.push(x0); const cliff = W.gaps ? 0 : (L.cliff >= 1 || (L.cliff > 0 || W.cliffs) && drops % 2 === 1); drops++;
      if (W.gaps) { add(x0 - 9, x0 + .01, x => x < x0 ? 1.6 * Math.pow(clamp((x - x0 + 9) / 9, 0, 1), 1.6) : 0); T.ramps.push([x0 - 9, x0]); gap(x0, 8 + 2 * R() + o.ci * .6); }
      else if (cliff) { const C = 6 + 2 * R(); add(x0 - 9, x0 + .01, x => 2.2 * Math.pow(clamp((x - x0 + 9) / 9, 0, 1), 2) * (x < x0 ? 1 : 0)); add(x0, len + 320, x => -C * sm((x - x0) / 1.1)); }
      else if (W.id === 'peaks') { add(x0 - 8, x0 + .01, x => x < x0 ? 2.4 * Math.pow(clamp((x - x0 + 8) / 8, 0, 1), 1.8) : 0); add(x0, len + 320, x => -6 * sm((x - x0 - 3) / 26) + (x < x0 + 4 ? 2.4 * (1 - sm((x - x0) / 4)) : 0)); }   /* a ski jump and its long landing slope */
      else if (W.crater) add(x0 - 10, x0 + 22, x => { const d = x - x0; return d < 0 ? 2.6 * Math.pow(clamp((d + 10) / 10, 0, 1), 1.7) : d < 4 ? 2.6 * (1 - sm(d / 4)) - 3.4 * sm(d / 4) : d < 16 ? -3.4 + .4 * Math.sin((d - 4) / 12 * Math.PI) : -3.4 * (1 - sm((d - 16) / 6)); });
      else add(x0 - 10, x0 + 14, x => x < x0 ? 3.2 * Math.pow(clamp((x - x0 + 10) / 10, 0, 1), 1.6) : 3.2 * .5 * (1 + Math.cos(Math.PI * clamp((x - x0) / 14, 0, 1))));
    }
  }
  function gap(x0, gw) { const g0 = x0 + .25, g1 = x0 + gw; add(g0, g1, x => -16 * sm((x - g0) / .5) * sm((g1 - x) / .5)); T.gaps.push([g0, g1]); }
  const busy = (x, a, b) => T.jumps.some(j => x > j - a && x < j + b) || T.gaps.some(g => x > g[0] - a && x < g[1] + b);
  /* bridges over creeks, in the quiet stretches; ponds (ice up in the snow) in the valleys */
  const vis = T.vis = Float32Array.from(h);
  if (W.id === 'country' || W.id === 'canyon') for (let x = 90 + R() * 60; x < len + 200; x += 140 + R() * 120) {
    const bl = 11 + R() * 5; if (busy(x, 14, bl + 16) || o.ev.some(e => e[1] > 0 && e[0] > x - 12 && e[0] < x + bl + 12)) continue; const ya = h[I(x)], yb = h[I(x + bl)]; if (Math.abs(ya - yb) > 1.8) continue; T.obs = T.obs.filter(b => b.x < x - 2 || b.x > x + bl + 2);
    for (let i = I(x); i <= I(x + bl); i++) { const u = (X(i) - x) / bl; h[i] = mix(ya, yb, u) - .25 * Math.sin(Math.PI * u); vis[i] = h[i] - 3.6 * sm(Math.min(u, 1 - u) * 6); }
    T.bridges.push([x, x + bl]); T.pools.push({ x0: x + 1.4, x1: x + bl - 1.4, y: Math.min(ya, yb) - 2.9, deco: 1 });
  }
  if (W.id === 'country' || W.id === 'peaks') for (let i = 30; i < n - 30; i += 6) {
    let lo = true; for (let j = i - 24; j <= i + 24; j++) if (h[j] < h[i]) { lo = false; break; } if (!lo) continue; const x = X(i); if (x < 40 || busy(x, 20, 20) || T.bridges.some(b => x > b[0] - 15 && x < b[1] + 15)) continue;
    const lvl = h[i] + .5; let a = i, b = i; while (a > 0 && h[a] < lvl) a--; while (b < n - 1 && h[b] < lvl) b++; if ((b - a) * DX < 4 || (b - a) * DX > 26 || R() < .35) continue;
    T.pools.push({ x0: X(a), x1: X(b), y: lvl, ice: W.id === 'peaks' }); i = b + 40;
  }
  /* the cave's ceiling: well above the highest ground near by, higher still over the jumps, with rock hanging down here and there */
  if (W.ceil) { const c = T.ceil = new Float32Array(n); for (let i = 0; i < n; i++) { let m = -1e9; for (let j = Math.max(0, i - 24); j <= Math.min(n - 1, i + 24); j += 2) m = Math.max(m, h[j]); const x = X(i), jz = T.jumps.reduce((s, j) => Math.max(s, sm((x - j + 16) / 6) * sm((j + 36 - x) / 8)), 0); c[i] = m + 4.9 + 1.0 * Math.sin(x / 13 + ph[1]) + .45 * Math.sin(x / 5.1 + ph[2]) + 5.5 * jz; }
    for (const [x0, k] of o.ev) if (k === 0 && R() < .45 && !busy(x0, 18, 38)) { const xs = x0 + 4; for (let i = I(xs - 1.6); i <= I(xs + 1.6); i++) c[i] -= 1.3 * .5 * (1 + Math.cos(Math.PI * (X(i) - xs) / 1.6)); }
    for (let p = 0; p < 3; p++) for (let i = 1; i < n - 1; i++) c[i] = Math.max(h[i] + 3.9, .25 * c[i - 1] + .5 * c[i] + .25 * c[i + 1]); }
  /* coins (5 a coin in a row, 10 over a jump, 25 for the gem at the top), fuel cans, checkpoints, rolling rocks, and the things beside the road */
  const H = x => hAt(T, x);
  for (const x0 of T.jumps) { const g = T.gaps.find(g => g[0] > x0 - 1 && g[0] < x0 + 1), far = g ? g[1] - x0 + 4 : 17; for (let j = 0; j < 7; j++) { const u = j / 6, x = x0 + 2 + u * far; if (x < len - 5 || T.drive) T.coins.push({ x, y: mix(H(x0) + 1.6, H(x0 + far) + 1.1, u) + 2.4 * Math.sin(Math.PI * u) + (W.crater ? 2 * Math.sin(Math.PI * u) : 0), v: j === 3 && R() < .35 ? 25 : 5 }); } }
  for (let x = 70 + R() * 30; x < len - 30; x += 38 + R() * 40) { if (busy(x, 26, 26)) continue; for (let j = 0; j < 5; j++) T.coins.push({ x: x + j * 1.4, y: H(x + j * 1.4) + 1.0, v: 2 }); }
  const cs = T.drive ? 200 + 20 * o.ci : L.cans; for (let x = 110; x < len - 40; x += (cs + (T.drive ? x * .2 : 0)) * (.85 + .3 * R())) { let cx = x; while (busy(cx, 12, 22)) cx += 6; T.cans.push({ x: cx, y: H(cx) + .62 }); }
  if (T.drive) for (let x = 1000; x < len; x += 1000) { let cx = x; while (busy(cx, 10, 20)) cx += 5; T.checks.push(cx); }
  if (W.id !== 'city') for (let i = I(140); i < n - 40; i += 60) { const x = X(i), s = (h[i + 8] - h[i]) / (8 * DX); if (s > -.18 || busy(x, 20, 30) || R() < .3) continue; T.rocks.push({ x, y: h[i] + .6, r: W.id === 'canyon' ? .45 : .55 + R() * .2, vx: 0, vy: 0, a: 0, on: false }); i += Math.round((180 + R() * 220) / DX); }
  for (let x = 2 - OFF; x < len + 300; x += .9 + R() * 1.4) T.deco.push({ x, k: R() < .07 ? 2 : R() < .14 ? 1 : R() < .05 ? 3 : 0, s: .7 + R() * .6, v: R() });
  T.coins.sort((a, b) => a.x - b.x); T.obs.sort((a, b) => a.x - b.x); return T;
}
const hAt = (T, x) => { const f = clamp((x + OFF) / DX, 0, T.n - 1.001), i = f | 0, u = f - i; return T.h[i] + (T.h[i + 1] - T.h[i]) * u; };
const vAt = (T, x) => { const f = clamp((x + OFF) / DX, 0, T.n - 1.001), i = f | 0, u = f - i; return T.vis[i] + (T.vis[i + 1] - T.vis[i]) * u; };
const cAt = (T, x) => { if (!T.ceil) return 1e9; const f = clamp((x + OFF) / DX, 0, T.n - 1.001), i = f | 0, u = f - i; return T.ceil[i] + (T.ceil[i + 1] - T.ceil[i]) * u; };
const slopeAt = (T, x) => (hAt(T, x + .6) - hAt(T, x - .6)) / 1.2;
const poolAt = (T, x) => { for (const p of T.pools) if (!p.deco && x > p.x0 && x < p.x1) return p; return null; };
function ground(T, q, r) {   // the nearest point of the road to a point, and how deep (r - distance) it is in it
  let best = null, bd = 1e9; const i0 = Math.max(0, Math.floor((q[0] - r + OFF) / DX) - 1), i1 = Math.min(T.n - 2, Math.floor((q[0] + r + OFF) / DX) + 1);
  for (let i = i0; i <= i1; i++) { const ax = i * DX - OFF, ay = T.h[i], dy = T.h[i + 1] - ay, u = clamp(((q[0] - ax) * DX + (q[1] - ay) * dy) / (DX * DX + dy * dy), 0, 1), px = ax + DX * u, py = ay + dy * u, d = Math.hypot(q[0] - px, q[1] - py) * (q[1] < py ? -1 : 1); if (d < bd) { bd = d; best = [px, py]; } }
  if (!best) return null; let nx = q[0] - best[0], ny = q[1] - best[1]; const l = Math.hypot(nx, ny); if (l < 1e-5 || bd < 0) { const s = slopeAt(T, q[0]), k = Math.hypot(1, s); nx = -s / k; ny = 1 / k; } else { nx /= l; ny /= l; }
  return { pen: r - bd, n: [nx, ny] };
}

/* ---------- a vehicle on the road ---------- */
const local = (c, lx, ly) => { const C = Math.cos(c.a), S = Math.sin(c.a); return [c.p[0] + lx * C - ly * S, c.p[1] + lx * S + ly * C]; };
function car(kind, V, ci, x, T) {
  const lowest = Math.min(V.mounts[0][1], V.mounts[1][1]) - V.L0 - V.rw, y = hAt(T, x) - lowest + .2, c = { kind, V, ci, p: [x, y], v: [0, 0], a: Math.atan(slopeAt(T, x)), w: 0, gas: 0, brk: 0, lean: 0, fuel: 1, best: x, crash: 0, fin: 0, out: 0, still: 0, coins: 0, got: new Set(), cans: new Set(), wh: [], air: 0, onG: 2, hb: [0, 0, 0, 0], think: { t: 0, err: 0 }, st: { rot: 0, airT: 0, wheel: 0, flipB: 0, flipF: 0, flips: 0, air: 0, wheelie: 0, close: 0, gaps: 0, dry: 0, coins: 0, stunt: 0, lastCan: x } };
  for (const m of V.mounts) c.wh.push({ q: local(c, m[0], m[1] - V.L0), u: [0, 0], s: 0, ang: 0, on: false, cmp: 0 });
  return c;
}
/* one small step: the springs between body and wheels, the ground under the wheels, the engine and brakes, the body on the ground
   and (in the cave) on the ceiling, and the driver's head. E: { g, grip, roll, wind, fx, lift: how fast the road itself rises at x } */
function step(c, T, h, E) {
  const V = c.V, M = V.m * (E.heavy || 1), ca = Math.cos(c.a), sa = Math.sin(c.a), d = [sa, -ca], pr = [ca, sa], alive = !c.crash && !c.fin && !c.out, mw = V.mw, rw = V.rw, IW = .5 * mw * rw * rw, KP = 1600 * mw / .12, CP = 40 * mw / .12, ext = V.travel * .8;
  c.v[1] -= E.g * h; c.v[0] += (E.wind || 0) / M * h;
  for (let j = 0; j < 2; j++) {
    const W = c.wh[j], m = V.mounts[j], mx = c.p[0] + m[0] * ca - m[1] * sa, my = c.p[1] + m[0] * sa + m[1] * ca, rx = mx - c.p[0], ry = my - c.p[1];
    const ex = W.q[0] - (mx + d[0] * V.L0), ey = W.q[1] - (my + d[1] * V.L0), ed = ex * d[0] + ey * d[1], ep = ex * pr[0] + ey * pr[1];
    const vmx = c.v[0] - c.w * ry, vmy = c.v[1] + c.w * rx, rvx = W.u[0] - vmx, rvy = W.u[1] - vmy, rvd = rvx * d[0] + rvy * d[1], rvp = rvx * pr[0] + rvy * pr[1];
    let fd = -(V.ks * ed + V.cd * rvd); if (ed < -V.travel) fd -= 900 * M * (ed + V.travel) + 30 * M * rvd; if (ed > ext) fd -= 900 * M * (ed - ext); W.cmp = -ed;
    const fp = -(KP * ep + CP * rvp), Fx = fd * d[0] + fp * pr[0], Fy = fd * d[1] + fp * pr[1];
    W.u[0] += Fx / mw * h; W.u[1] += (Fy / mw - E.g) * h; c.v[0] -= Fx / M * h; c.v[1] -= Fy / M * h; c.w += (rx * -Fy - ry * -Fx) / (V.I * M) * h;
    const sp = W.s * rw, T0 = V.F * (j ? 1 - V.share : V.share) * rw / Math.sqrt(E.heavy || 1);
    if (alive && c.fuel > 0 && c.gas > 0 && sp < V.vmax) W.s += c.gas * T0 * (1 - Math.pow(Math.max(0, sp) / V.vmax, 2)) / IW * h;
    if (alive && c.brk > 0) { if (W.s > .4) W.s = Math.max(0, W.s - c.brk * V.F * .4 * rw / IW * h); else if (c.fuel > 0 && W.s > -7 / rw && T0 > 0) W.s -= c.brk * T0 * .55 / IW * h; }
    W.s *= 1 - .25 * h;
  }
  c.p[0] += c.v[0] * h; c.p[1] += c.v[1] * h; c.a += c.w * h;
  let onG = 0;
  for (let j = 0; j < 2; j++) {
    const W = c.wh[j]; W.q[0] += W.u[0] * h; W.q[1] += W.u[1] * h; W.on = false;
    const pool = T.pools.length ? poolAt(T, W.q[0]) : null; if (pool && !pool.ice && W.q[1] < pool.y + rw * .3) { const k = 1 - 1.6 * h; W.u[0] *= k; c.v[0] *= 1 - .5 * h; if (E.fx && Math.random() < h * 40 * Math.min(1, Math.abs(W.u[0]) / 6)) E.fx('splash', W, pool.y); }
    const g = ground(T, W.q, rw); if (!g || g.pen <= 0) continue;
    const n = g.n, t = [n[1], -n[0]]; W.q[0] += n[0] * g.pen; W.q[1] += n[1] * g.pen; W.on = true; onG++;
    const vn = W.u[0] * n[0] + W.u[1] * n[1] - (E.lift ? E.lift(W.q[0]) * n[1] : 0); let jn = 0;   /* a wave in the road pushes the wheel up as it passes */
    if (vn < 0) { jn = -vn * mw * 1.05; W.u[0] -= n[0] * vn * 1.05; W.u[1] -= n[1] * vn * 1.05; if (vn < -5 && E.fx) E.fx('land', W, -vn); }
    const ice = pool && pool.ice, mu = V.grip * (V.ice ? Math.max(E.grip, .95) : E.grip) * (ice ? (V.ice ? .85 : .4) : 1);
    const slip = W.u[0] * t[0] + W.u[1] * t[1] - W.s * rw, k = 1 / mw + rw * rw / IW; let jt = -slip / k; const lim = mu * (jn + E.g * mw * h * .3); jt = clamp(jt, -lim, lim);
    W.u[0] += jt / mw * t[0]; W.u[1] += jt / mw * t[1]; W.s -= rw * jt / IW;
    if (E.roll) { c.v[0] *= 1 - E.roll * h; W.s *= 1 - E.roll * 2 * h; }
    if (E.fx && Math.abs(slip) > 2.5 && Math.random() < h * 30) E.fx('dust', W, Math.abs(slip));
  }
  /* in the air the gas tips the nose up and the brake tips it down; on the ground the gas lifts the nose a little */
  if (alive) { if (!onG) { c.w += ((c.gas - c.brk) + c.lean) * V.air * h; if (V.thrust && c.gas > 0 && c.fuel > 0) { c.v[1] += E.g * .5 * c.gas * h; c.v[0] += Math.cos(c.a) * 1.2 * c.gas * h; c.fuel -= .004 * h; } } else c.w += c.gas * (c.fuel > 0 ? V.lift : 0) * h; }
  c.w *= 1 - (onG ? .6 : .25) * h; c.air = onG ? 0 : c.air + h; c.onG = onG;
  for (const P of V.hull) {   // the body slides on the road, and stays under the ceiling
    const q = local(c, P[0], P[1]), g = ground(T, q, 0);
    if (g && g.pen > 0) { c.p[0] += g.n[0] * g.pen; c.p[1] += g.n[1] * g.pen; const rx = q[0] - c.p[0], ry = q[1] - c.p[1], vx = c.v[0] - c.w * ry, vy = c.v[1] + c.w * rx, vn = vx * g.n[0] + vy * g.n[1]; if (vn < 0) { c.v[0] -= g.n[0] * vn * .8; c.v[1] -= g.n[1] * vn * .8; c.w *= .85; c.v[0] *= 1 - 2 * h; } }
    if (T.ceil) { const cy = cAt(T, q[0]); if (q[1] > cy) { c.p[1] -= q[1] - cy; if (c.v[1] > 0) c.v[1] *= -.2; c.w *= .9; } }
  }
  if (alive) { const H = V.head, q = local(c, H[0], H[1]), g = ground(T, q, H[2] * .85); if (g && g.pen > 0 || T.ceil && q[1] + H[2] * .8 > cAt(T, q[0])) { c.crash = 1e-6; if (E.fx) E.fx('bonk', { q }, 1); } }
}
/* rocks (and in the snow, snowballs) that wait on a slope until you come near, then roll down at you */
function rocks(T, dt, cars, E) {
  for (const b of T.rocks) {
    if (!b.on) { if (cars.some(c => b.x - c.p[0] < 38 && b.x - c.p[0] > 8)) b.on = true; else continue; } if (b.x < Math.min(...cars.map(c => c.p[0])) - 60) continue;
    const n = 4, h = dt / n; for (let s = 0; s < n; s++) {
      b.vy -= E.g * h; b.x += b.vx * h; b.y += b.vy * h; const g = ground(T, [b.x, b.y], b.r);
      if (g && g.pen > 0) { b.x += g.n[0] * g.pen; b.y += g.n[1] * g.pen; const vn = b.vx * g.n[0] + b.vy * g.n[1]; if (vn < 0) { b.vx -= g.n[0] * vn * 1.2; b.vy -= g.n[1] * vn * 1.2; if (vn < -4 && E.fx) E.fx('thud', b, -vn); } b.vx *= 1 - .12 * h; }
      b.a -= b.vx / b.r * h;
      for (const c of cars) { if (c.crash || Math.abs(c.p[0] - b.x) > 4) continue; for (const q of [c.wh[0].q, c.wh[1].q, c.p]) { const dx = q[0] - b.x, dy = q[1] - b.y, l = Math.hypot(dx, dy), r = b.r + (q === c.p ? .5 : c.V.rw); if (l > r || l < 1e-4) continue; const nx = dx / l, ny = dy / l, rv = (c.v[0] - b.vx) * nx + (c.v[1] - b.vy) * ny; if (rv < 0) { const j = -1.3 * rv / (1 / c.V.m + 1 / .6); c.v[0] += nx * j / c.V.m; c.v[1] += ny * j / c.V.m; b.vx -= nx * j / .6; b.vy -= ny * j / .6; if (E.fx) E.fx('thud', b, -rv); } b.x -= nx * (r - l) * .5; b.y -= ny * (r - l) * .5; } }
    }
  }
}
return { OFF, DX, VS, CHL, eventsOf, build, hAt, vAt, cAt, slopeAt, poolAt, ground, local, car, step, rocks };
})();
if (typeof module !== 'undefined') module.exports = HillRoad;
