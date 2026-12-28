'use strict';
/* roam-street.js: Crown Street, which lies behind the archway of the lane. It has files and a light of its own (share/roam/street.py), shares the lane's surfaces and is fetched once the lane stands,
   so that nobody waits for it. const S = await RoamStreet(L, W, G, base, games, folk)     S.step(dt, view, beat), S.add(view), S.gate(eye) tells what of the lane one still sees from out here
   S.x, S.y: how far one can go; S.cabin(): where one sits in the tram; S.SIGHTS as in roam.js */
window.RoamStreet = async (L, W, G, base, games, folk) => {
const PLACE = { name: 'street', file: 'street.bin', light: 'street-light', fine: true, round: 'street-round.webp', pics: 'street-pics.webp', near: true, box: [[-27, -20.4, -.05], [27, -9.05, 11.5]], walk: { c: 'x', a: -21, s: 9, n: 5, b: -13, t: 13, m: 3 }, out: 'P.y > -20.72 && P.y < -8.3', shop0: 8, lamp: l => l.p[0] < 100 && l.p[1] > -20.5 && l.p[1] < -8.2 && l.w > 1 };
const S = await RoamDraw(G, W, base, { place: PLACE, share: L, small: W.tier < 2 }), F = await RoamFolk(S, W, G, base, 'street-folk.bin'), H = S.head, TRACK = -14.55, HALF = 5.3, rnd = (a, b) => a + (b - a) * Math.random();
/* ---------- one sees from one into the other only through the arch ---------- */
const DOOR = { y: -8.8, x: 3.05, z: 3.35 };
const gate = eye => { const d = eye[1] - DOOR.y; if (Math.abs(d) < .9 && Math.abs(eye[0]) < 3.2) return null; const s = Math.sign(d); return (lo, hi) => { let a = 1e9, b = -1e9, c = 1e9; for (const y of [lo[1], hi[1]]) { const e = Math.max(.02, (eye[1] - y) * s), k = Math.abs(d) / Math.max(e, Math.abs(d)); for (const x of [lo[0], hi[0]]) { const q = eye[0] + (x - eye[0]) * k; a = Math.min(a, q); b = Math.max(b, q); } c = Math.min(c, eye[2] + (Math.min(lo[2], 9) - eye[2]) * k); } return b > -DOOR.x && a < DOOR.x && c < DOOR.z; }; };
/* ---------- the tram: from the picture house to the bridge and back, with a stop where somebody waits for it ---------- */
const STOP = 6.0, ENDS = [-15.2, 14.6], T = { x: -9, v: 0, way: 1, hold: 0, stand: 0, face: 1, M: new Float32Array(16) }, driver = F.who.find(p => p.q.walk && p.q.walk.ride); let t = 0;
const seen = (v, p) => { const d = [p[0] - v.eye[0], p[1] - v.eye[1], p[2] - v.eye[2]], f = [v.at[0] - v.eye[0], v.at[1] - v.eye[1], v.at[2] - v.eye[2]], n = Math.hypot(...d) * Math.hypot(...f); return v.eye[1] < -8 && (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / n > .35; };
function tram(dt, v) { if (T.hold > 0) { T.hold -= dt; if (T.hold <= 0) { if (T.turn && v && seen(v, [T.x + T.face * 4.55, TRACK, 1.8])) T.hold = .4;   /* they change ends for the way back: not while one looks */ else if (T.turn) { T.turn = false; T.face = T.way; T.hold = 2.2; } } T.v = 0; }
  else { const goal = T.stand ? ENDS[T.way > 0 ? 1 : 0] : (STOP - T.x) * T.way > .02 ? STOP : ENDS[T.way > 0 ? 1 : 0], left = (goal - T.x) * T.way, want = Math.min(4.2, Math.sqrt(Math.max(0, 2 * .55 * left)) + .03); T.v += Math.max(-.9 * dt, Math.min(.5 * dt, want - T.v)); T.x += T.way * T.v * dt; if ((goal - T.x) * T.way < .012) { T.x = goal; T.v = 0; if (goal === STOP) { T.stand = 1; T.hold = rnd(15, 22); } else { T.stand = 0; T.way = -T.way; T.turn = true; T.hold = rnd(16, 26); } } }
  const y = TRACK + .004 * Math.sin(t * 9.1) * T.v * .3, z = .004 * Math.sin(t * 13.7) * Math.min(1, T.v), r = .0016 * Math.sin(t * 7.3) * Math.min(1, T.v); T.M.set([1, 0, 0, 0, 0, 1, r, 0, 0, -r, 1, 0, T.x, y, z, 1]);
  if (driver) { const f = T.face, a = -Math.PI / 2 * f, c = Math.cos(a), s = Math.sin(a); driver.M = new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, T.x + f * 4.42, y, .52 + z, 1]); } }
/* ---------- steam: three pots, three bowls, a lid in the street ---------- */
const fly = [], U0 = 23.14, POTS = [[16.6 - (U0 - 1.35), -24.68, 1.34, .5], [16.6 - (U0 - .70), -24.68, 1.22, .45], [16.6 - (U0 + .02), -24.68, 1.30, .5], [-5.26, -22.82, 1.13, .16], [-6.11, -22.82, 1.13, .16], [-7.82, -22.82, 1.13, .16], [2.4, -13.0, .02, .9]]; let due = 0;
function steam(dt) { due += dt * 9; while (due > 1) { due--; const i = Math.floor(Math.random() * POTS.length), p = POTS[i], k = p[3]; fly.push({ p: [p[0] + rnd(-.2, .2) * k, p[1] + rnd(-.2, .2) * k, p[2]], v: [rnd(-.04, .05) * k, rnd(-.04, .06) * k, rnd(.25, .5) * (.5 + k)], s: .16 * k, s1: rnd(.7, 1.1) * k, t: 0, T: rnd(1.6, 3) * (i > 5 ? 1.8 : 1), a: rnd(0, 6), al: i > 5 ? .05 : .10, c: i > 5 ? [.20, .15, .11] : [.95, .58, .36], cell: Math.floor(rnd(12, 16)) }); } for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt; if (f.t > f.T) { fly.splice(i, 1); continue; } for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; } }
const M = {}, q = { neon: 1, band: [0, 0, 0, 0], tram: T.M };
function step(dt, v, b = {}) { t += dt; tram(dt, v); steam(dt); F.step(dt); q.band[0] = b.beats || 0; q.band[2] = b.playing ? 1 : 0; q.neon = .94 + .05 * Math.sin(t * 50) * (Math.sin(t * .7) > .97 ? 6 : .4); }
function add(v) { const g = v.eye[1] > DOOR.y ? gate(v.eye) : null; S.add(v, M, q, g); F.add(g); if (v.eye[1] < -7) for (const f of fly) { const k = f.t / f.T; W.puff(f.p, f.s + (f.s1 - f.s) * Math.sqrt(k), f.a, f.cell, .35, 0, [...f.c, f.al * Math.min(1, k * 6) * (1 - k) ** 1.4]); } }
/* what one can go to. on: which way the wall lies one looks at ('s': the shops, 'w': the picture house, 't': the tram itself) */
const SIGHTS = [
  { k: 'oven', name: 'Night Oven', kind: 'Bread from 3 AM, and she is ahead of it', on: 's', x0: 3.2, x1: 9.9, z0: .5, z1: 3.1, eye: [6.7, -19.55, 1.60], at: [6.65, -24.2, 1.25], fov: 50 },
  { k: 'books', name: 'Second Chapter', kind: 'One more page, he said at nine', on: 's', x0: -3.0, x1: 2.8, z0: .5, z1: 3.1, eye: [.35, -19.5, 1.55], at: [.75, -23.9, 1.10], fov: 46 },
  { k: 'noodles', name: 'Two Bowls', kind: 'Noodles until the pot is empty', on: 's', x0: -9.6, x1: -3.5, z0: .5, z1: 3.1, eye: [-7.5, -19.55, 1.66], at: [-5.9, -23.2, 1.22], fov: 46 },
  { k: 'fern', name: 'Fern & Daughters', kind: 'A flower for every excuse', on: 's', x0: -16.5, x1: -10.1, z0: .5, z1: 3.1, eye: [-13.2, -19.5, 1.62], at: [-13.3, -23.8, 1.18], fov: 48 },
  { k: 'tailor', name: 'Needle & Co.', kind: 'Your suit is ready when it is ready', on: 's', x0: 10.4, x1: 16.4, z0: .5, z1: 3.1, eye: [13.4, -19.5, 1.60], at: [13.4, -23.4, 1.30], fov: 50 },
  { k: 'orpheum', name: 'The Orpheum', kind: 'Tonight: The Last Tram Home', on: 'w', y0: -19.8, y1: -9.2, z0: 0, z1: 12, eye: [-14.6, -16.9, 1.75], at: [-27, -14.2, 4.6], fov: 58 },
  { k: 'tram', name: 'Line 9 to Harbour', kind: 'Take a seat, it goes there and back', on: 't', z0: .3, z1: 3.2, ride: true, eye: [0, 0, 1.62], at: [2.2, -6, 1.45], fov: 58 },
  { k: 'stop', name: 'The stop', kind: 'It comes every so often', on: 'x', eye: [9.0, -12.9, 1.45], at: [10.7, -9.9, 1.05], fov: 46 }
];
const open = p => p[1] < -9.6, keep = p => {   // beyond the arch: from house to house, round what stands there
  if (p[1] > -9.75 && Math.abs(p[0]) > 2.6) p[1] = -9.75; p[0] = Math.max(-22.6, Math.min(22.4, p[0])); p[1] = Math.max(-19.75, p[1]); if (p[2] > 6.2 && p[1] > -10.4) p[1] = -10.4; p[2] = Math.max(.28, Math.min(9.2, p[2])); if (p[2] > 3.4 && p[2] < 4.4 && p[1] < -19.1) p[1] = -19.1;
  for (const [x0, x1, y0, y1, z] of [[8.2, 13.0, -11.05, -9, 2.8], [-6.85, -5.55, -10.4, -9, 2.85], [-8.15, -7.45, -11.55, -10.85, 1.6]]) if (p[2] < z && p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1) { const d = [p[0] - x0, x1 - p[0], p[1] - y0, z - p[2]], i = d.indexOf(Math.min(...d)); if (i === 0) p[0] = x0; else if (i === 1) p[0] = x1; else if (i === 2) p[1] = y0; else p[2] = z; } return p; };
/* somebody who floats over the rails is let by, not run over */
const aside = p => { if (p[2] < 3.6 && Math.abs(p[1] - TRACK) < 1.62 && Math.abs(p[0] - T.x) < HALF + .9 + T.v * .8) p[1] = TRACK + (p[1] > TRACK ? 1.62 : -1.62); return p; };
for (let i = 0; i < 80; i++) steam(.05); tram(0); folk.open(S);
return { S, F, step, add, gate, keep, open, aside, SIGHTS, T, DOOR, tram: () => T.x, plan: () => [...S.plan(), ...F.plan()], free() { F.free(); S.free(); } };
};
