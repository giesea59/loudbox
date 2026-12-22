'use strict';
/* Pinball: machines in a dark arcade. Backbeat lives here; the other machines are in games/pinball-<id>.js (Pinball.add), loaded when
   the game starts, their pictures only when one is picked. games/pinball[-<id>]-base.jpg is the rendered machine and the floor round
   it, -glow.jpg its lights alone (they breathe with the song), -near.jpg the playfield close up and sharp, -lit.jpg the same with every
   insert, bumper cap and plastic lit (laid over the picture, an insert at a time, as they light), -mask.jpg where the colors you pick go.
   The ball, the flippers, the drop targets, the spinner and the plunger are live. Flippers on the left and right of the screen, pull
   the plunger down and let go, swipe up (or shake the phone) to nudge. Three balls each. Alone, against the computer, two people taking
   turns, or a friend on their phone (who plays on the host's machine). Needs games/parlor.js. x right, y up the table, z up off the
   playfield; meters, as in loudbox-2/games3d/pinball*.py, which read the tables from here (node games/pinball.js geo [id] > ….json). */
const Pinball = (() => {
const P = typeof Parlor !== 'undefined' ? Parlor : null, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, R = Math.random, D = Math.PI / 180;
const BR = .0135, STEP = 1 / 600, LANE_X = .2615, LANE_Y = .086, DRAIN = .035, APRON = .075;
function arc(cx, cy, r, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; }
/** the part every machine shares: the cabinet's rail and arch, the shooter lane and its gate, the slingshots, inlanes, outlanes and
    flippers. orbit: which sides have an orbit guide (-1, 1). Walls: k rail, guide (steel), rubber (bands between posts), gate (one way) */
function frame(orbit = [-1, 1]) {
  const W = [], posts = [], m = (p, s) => p.map(([x, y]) => [s * x, y]);
  W.push({ k: 'rail', p: [[-.24, -.06], [-.24, .82], ...arc(.02, .82, .26, 180, 0, 36).slice(1), [.28, -.06]] });
  W.push({ k: 'guide', p: [[.243, -.06], [.243, .79]] });
  W.push({ k: 'gate', p: [[.28, .838], [.243, .80]], one: [-.72, .69] });
  for (const s of [-1, 1]) {
    if (orbit.includes(s)) { W.push({ k: 'guide', p: [[s * .19, .47], [s * .19, .745]] }); posts.push({ x: s * .19, y: .47, r: .006, k: 'post' }, { x: s * .19, y: .745, r: .006, k: 'post' }); }
    W.push({ k: 'guide', p: s < 0 ? [[-.24, .47], [-.184, .40]] : [[.243, .47], [.184, .40]] }); posts.push({ x: s * .184, y: .40, r: .005, k: 'post' });
    W.push({ k: 'guide', p: m([[.198, .31], [.198, .215], [.088, .143]], s) }); posts.push({ x: s * .198, y: .31, r: .007, k: 'rubber' });
    for (const [x, y] of [[.16, .35], [.16, .25], [.10, .21]]) posts.push({ x: s * x, y, r: .008, k: 'rubber' });
    W.push({ k: 'rubber', p: m([[.16, .35], [.16, .25], [.10, .21]], s) });
  }
  const slings = [-1, 1].map(s => ({ s, a: [s * .16, .35], b: [s * .16, .25], c: [s * .10, .21] }));
  const flippers = [{ s: -1, x: -.085, y: .13, len: .068, r0: .012, r1: .0065, rest: -30, up: 28 }, { s: 1, x: .085, y: .13, len: .068, r0: .012, r1: .0065, rest: 210, up: 152 }];
  const side = [{ x: -.219, y: .265, k: 'out' }, { x: -.179, y: .265, k: 'in' }, { x: .179, y: .265, k: 'in' }, { x: .2205, y: .265, k: 'out' }];
  return { BR, W, posts, slings, flippers, side, lane: [LANE_X, LANE_Y], apron: APRON, lines: side.map((l, i) => ({ id: 'side' + i, a: [l.x - .02, l.y], b: [l.x + .02, l.y], d: [0, -1] })) };
}
/** top lanes: guides between them, a rollover line in each */
function topLanes(g, xs, y, letters) {
  const gx = xs.map((x, i) => i ? (x + xs[i - 1]) / 2 : x - (xs[1] - xs[0]) / 2).concat([xs[xs.length - 1] + (xs[1] - xs[0]) / 2]);
  for (const x of gx) { g.W.push({ k: 'guide', p: [[x, .885], [x, .955]] }); g.posts.push({ x, y: .885, r: .0055, k: 'post' }, { x, y: .955, r: .0055, k: 'post' }); }
  g.lanes = xs.map((x, i) => ({ x, y, l: letters[i] })); g.lanes.forEach((l, i) => g.lines.push({ id: 'lane' + i, a: [l.x - .022, y], b: [l.x + .022, y] }));
}
/* ---------- Backbeat: three bumpers, a bank of drop targets, a wire ramp, two orbits, a spinner, four top lanes that spell BEAT ---------- */
const GEO = (() => {
  const g = frame(); topLanes(g, [-.07, -.01, .05, .11], .92, 'BEAT');
  g.W.push({ k: 'guide', p: [[-.145, .585], [-.145, .668], [-.1125, .702], [-.08, .668], [-.08, .585]] }); g.posts.push({ x: -.145, y: .585, r: .006, k: 'post' }, { x: -.08, y: .585, r: .006, k: 'post' });
  g.bumpers = [[-.055, .785], [.095, .785], [.02, .685]].map(([x, y]) => ({ x, y, r: .026 }));
  g.targets = [.52, .565, .61].map(y => ({ a: [-.183, y - .017], b: [-.183, y + .017], y, n: [1, 0] }));
  g.spinner = { a: [.19, .58], b: [.243, .58] };
  /* the wire ramp: in at the mouth (crossing y .60 upward, fast enough), along the path (x, y, height), out into the left inlane */
  g.ramp = { x0: -.145, x1: -.08, y: .60, path: [[-.1125, .60, .006], [-.1125, .70, .035], [-.118, .79, .062], [-.15, .855, .075], [-.20, .865, .075], [-.228, .82, .07], [-.228, .70, .062], [-.226, .55, .052], [-.222, .42, .042], [-.212, .33, .03], [-.182, .29, .012]], out: { x: -.180, y: .285, vx: .12, vy: -.55 } };
  g.ramps = [g.ramp];
  g.lines.push({ id: 'spin', a: [.19, .58], b: [.243, .58], spin: true }, { id: 'orbL', a: [-.24, .60], b: [-.19, .60], d: [0, 1] }, { id: 'orbR', a: [.19, .50], b: [.243, .50], d: [0, 1] }, { id: 'ramp0', a: [-.139, .60], b: [-.086, .60], d: [0, 1], ramp: 0, min: .85 });
  /* the inserts, lit from below as they come on: [id, shape, x, y, size, turn (degrees), color, label] */
  const ins = g.ins = [];
  g.lanes.forEach((l, i) => ins.push(['lane' + i, 'disc', l.x, .9, .0125, 0, [1, .62, .18], l.l]));
  g.targets.forEach((t, i) => ins.push(['tgt' + i, 'disc', -.163, t.y, .0075, 0, [1, .25, .2]]));
  [.522, .548, .574].forEach((y, i) => ins.push(['ramp' + i, 'arrow', -.1125, y, .014, 0, [.25, .85, 1]]));
  ins.push(['orbL', 'arrow', -.158, .44, .013, 28, [.55, 1, .4]], ['orbR', 'arrow', .158, .44, .013, -28, [.55, 1, .4]], ['spin', 'arrow', .2165, .515, .011, 0, [1, .85, .3]]);
  ins.push(['encore', 'star', 0, .475, .028, 0, [1, .3, .75], 'ENCORE']);
  'DROP'.split('').forEach((c, i) => ins.push(['drop' + i, 'tri', -.045 + i * .03, .395, .012, 0, [1, .2, .35], c]));
  ['2X', '3X', '4X', '5X'].forEach((c, i) => ins.push(['mult' + i, 'disc', -.048 + i * .032, .325, .0115, 0, [1, .8, .25], c]));
  ins.push(['again', 'oval', 0, .185, .02, 0, [1, .25, .2], 'AGAIN']);
  g.side.forEach((l, i) => ins.push(['side' + i, 'arrow', l.x, .235, .009, 180, l.k === 'out' ? [1, .3, .2] : [1, .85, .3]]));
  return g;
})();
/* ---------- the machines: a description each, made ready for the physics once ---------- */
const MACH = {}, ORDER = [];
/** a machine: { id, name, blurb, geo, near (the near picture's place, from its render), pic (file prefix), drop (what a drop in the
    song starts), rules(A) (its modes: see Backbeat's below) }. The physics' view of it is worked out here */
function add(def) {
  const g = def.geo, segs = [];
  for (const w of g.W) for (let i = 0; i < w.p.length - 1; i++) { const [ax, ay] = w.p[i], [bx, by] = w.p[i + 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); segs.push({ ax, ay, bx, by, dx: dx / l, dy: dy / l, l, k: w.k, t: w.k === 'rail' ? .002 : w.k === 'rubber' ? .004 : .0025, e: w.k === 'rubber' ? .62 : w.k === 'rail' ? .38 : .42, one: w.one || null, x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: Math.min(ay, by), y1: Math.max(ay, by) }); }
  const sling = g.slings.map(s => { const dx = s.c[0] - s.a[0], dy = s.c[1] - s.a[1], l = Math.hypot(dx, dy); let nx = dy / l, ny = -dx / l; if (nx * -s.s < 0) { nx = -nx; ny = -ny; } return { s: s.s, ax: s.a[0], ay: s.a[1], dx: dx / l, dy: dy / l, l, nx, ny }; });
  const targets = (g.targets || []).map(t => { const dx = t.b[0] - t.a[0], dy = t.b[1] - t.a[1], l = Math.hypot(dx, dy); return Object.assign({}, t, { n: t.n || [1, 0], dx: dx / l, dy: dy / l, l }); });
  const lines = (g.lines || []).map(q => { const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], l = Math.hypot(dx, dy); return Object.assign({}, q, { ux: dx / l, uy: dy / l, l }); });
  const ramps = (g.ramps || []).map(r => { const p = r.path, c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])); return Object.assign({}, r, { len: c }); });
  MACH[def.id] = Object.assign({}, def, { g, segs, sling, targets, lines, ramps, holes: g.holes || [], bumpers: g.bumpers || [], posts: g.posts, flippers: g.flippers, cap: g.captive || null });
  if (!ORDER.includes(def.id)) ORDER.push(def.id); return MACH[def.id];
}
const rampAt = (r, u) => { const p = r.path, L = r.len; let i = 1; while (i < L.length - 1 && L[i] < u) i++; const t = clamp((u - L[i - 1]) / (L[i] - L[i - 1]), 0, 1); return [0, 1, 2].map(k => mix(p[i - 1][k], p[i][k], t)); };
/* ---------- the physics: segments and circles, a ball at a time, in small fixed steps ---------- */
/** pushes the ball out of a capsule round segment (ax, ay)+(dx, dy)*[0, l] of radius r; returns the normal and depth, or null */
function capsule(b, ax, ay, dx, dy, l, r) {
  const px = b.x - ax, py = b.y - ay, t = clamp(px * dx + py * dy, 0, l), cx = ax + dx * t, cy = ay + dy * t, ex = b.x - cx, ey = b.y - cy, d2 = ex * ex + ey * ey, rr = BR + r;
  if (d2 >= rr * rr) return null; const d = Math.sqrt(d2) || 1e-6; return { nx: ex / d, ny: ey / d, pen: rr - d, t };
}
function bounce(b, nx, ny, pen, e, f = .04, vx0 = 0, vy0 = 0) {   /* off a surface moving at (vx0, vy0) */
  b.x += nx * pen; b.y += ny * pen; const rx = b.vx - vx0, ry = b.vy - vy0, vn = rx * nx + ry * ny; if (vn >= 0) return 0;
  const tx = -ny, ty = nx, vt = rx * tx + ry * ty, j = -(1 + e) * vn, k = Math.min(f * j, Math.abs(vt)) * Math.sign(vt); b.vx += nx * j - tx * k; b.vy += ny * j - ty * k; return -vn;
}
/** the moving parts of a table: flipper angles and turning speeds, which drop targets stand */
const parts = M => ({ fl: M.flippers.map(f => ({ a: f.rest * D, w: 0, on: false })), up: M.targets.map(() => true), post: false, mid: false });
/** one small step of one ball on machine M. L: the challenge (g, the pull down the table). ev(kind, i, speed) tells the game what it hit */
function step(b, h, T, L, ev, M) {
  b.vy -= L.g * h; const sp = Math.hypot(b.vx, b.vy); if (sp > 5.2) { b.vx *= 5.2 / sp; b.vy *= 5.2 / sp; } b.vx *= 1 - .015 * h; b.vy *= 1 - .015 * h;
  const ox = b.x, oy = b.y; b.x += b.vx * h; b.y += b.vy * h;
  for (const s of M.segs) {
    if (b.x < s.x0 - .03 || b.x > s.x1 + .03 || b.y < s.y0 - .03 || b.y > s.y1 + .03) continue; const c = capsule(b, s.ax, s.ay, s.dx, s.dy, s.l, s.t); if (!c) continue;
    if (s.one && ((ox - s.ax) * s.one[0] + (oy - s.ay) * s.one[1] < 0 || b.vx * s.one[0] + b.vy * s.one[1] > 0)) continue;
    const v = bounce(b, c.nx, c.ny, c.pen, s.e, s.k === 'rubber' ? .02 : .05); if (v > .25) ev(s.k, 0, v);
  }
  for (let i = 0; i < M.sling.length; i++) { const s = M.sling[i], c = capsule(b, s.ax, s.ay, s.dx, s.dy, s.l, .004); if (!c || c.nx * s.nx + c.ny * s.ny < .5) continue; const v = bounce(b, c.nx, c.ny, c.pen, .5, .02); if (v > .3) { const k = 1.15 + .25 * Math.min(1, v); b.vx += s.nx * k; b.vy += s.ny * k; ev('sling', i, v); } }
  for (let i = 0; i < M.posts.length; i++) { const p = M.posts[i]; if (Math.abs(b.x - p.x) > .05 || Math.abs(b.y - p.y) > .05) continue; const c = capsule(b, p.x, p.y, 1, 0, 0, p.r); if (c) { const v = bounce(b, c.nx, c.ny, c.pen, p.k === 'rubber' ? .6 : .4); if (v > .25) ev(p.k, i, v); } }
  if (T.post) for (const s of [-1, 1]) { const c = capsule(b, s * .222, .345, 1, 0, 0, .005); if (c) { const v = bounce(b, c.nx, c.ny, c.pen, .55); if (v > .25) ev('rubber', 0, v); } }
  if (T.mid) { const c = capsule(b, 0, .0735, 1, 0, 0, .0065); if (c) { const v = bounce(b, c.nx, c.ny, c.pen, .9); if (v > .15) { b.vy = Math.max(b.vy, .75); b.vx += (R() - .5) * .3; ev('rubber', 0, v); } } }
  for (let i = 0; i < M.bumpers.length; i++) { const p = M.bumpers[i]; if (Math.abs(b.x - p.x) > .06 || Math.abs(b.y - p.y) > .06) continue; const c = capsule(b, p.x, p.y, 1, 0, 0, p.r); if (!c) continue; const v = bounce(b, c.nx, c.ny, c.pen, .4); const out = b.vx * c.nx + b.vy * c.ny; if (out < 1.45) { b.vx += c.nx * (1.45 - out); b.vy += c.ny * (1.45 - out); } if (v > .02 && (b.bmp !== i || b.t - (b.bt || 0) > .12)) { b.bmp = i; b.bt = b.t; ev('bumper', i, v); } }
  for (let i = 0; i < M.targets.length; i++) { if (!T.up[i]) continue; const t = M.targets[i], c = capsule(b, t.a[0], t.a[1], t.dx, t.dy, t.l, .003); if (!c) continue; const v = bounce(b, c.nx, c.ny, c.pen, .3); if (v > .15 && c.nx * t.n[0] + c.ny * t.n[1] > .5) ev('target', i, v); }
  for (let i = 0; i < M.flippers.length; i++) {   /* a tapered capsule, turning: the ball takes the speed of the point it touches */
    const f = M.flippers[i], st = T.fl[i], ca = Math.cos(st.a), sa = Math.sin(st.a), px = b.x - f.x, py = b.y - f.y; if (px * px + py * py > (f.len + .04) * (f.len + .04)) continue;
    const t = clamp(px * ca + py * sa, 0, f.len), cx = f.x + ca * t, cy = f.y + sa * t, ex = b.x - cx, ey = b.y - cy, d = Math.hypot(ex, ey) || 1e-6, rr = BR + mix(f.r0, f.r1, t / f.len); if (d >= rr) continue;
    const nx = ex / d, ny = ey / d, qx = cx + nx * (rr - BR) - f.x, qy = cy + ny * (rr - BR) - f.y, v = bounce(b, nx, ny, rr - d, st.w ? .5 : .3, .08, -st.w * qy, st.w * qx); if (v > .3) ev('flip', i, v);
  }
  for (let i = 0; i < M.holes.length; i++) { const q = M.holes[i], dx = b.x - q.x, dy = b.y - q.y; if (dx * dx + dy * dy < q.r * q.r && Math.hypot(b.vx, b.vy) < q.v && !(b.hx > b.t)) { ev('hole', i, 0); break; } }
  b.t += h;
}
/** the flippers turn toward up or rest; fast up, a little slower back */
function flipStep(T, h, dead, M) { M.flippers.forEach((f, i) => { const st = T.fl[i], up = st.on && !dead, to = (up ? f.up : f.rest) * D, d = to - st.a, sp = (up ? 34 : 20) * h; if (Math.abs(d) <= sp) { st.a = to; st.w = 0; } else { st.w = Math.sign(d) * (up ? 34 : 20); st.a += Math.sign(d) * sp; } }); }
const CAM = { eye: [.02, -.4840, 2.4107], at: [.02, .49, 0], up: [0, 0, 1], tx: .6, ty: .27 };
const NEAR = [.37823, .07611, .24354, .88546];   /* set from loudbox-2/games3d/pinball.py's "X for pinball.js"; the same for every machine (one cabinet) */
/* the challenge, for everyone at the machine: the pull down the table (g), seconds of ball save, how touchy the tilt is, the outlane posts,
   a post between the flippers (mid), and how slow the ball runs (slow) */
const CHL = [{ g: .82, save: 25, tilt: .6, post: true, mid: true, slow: .86 }, { g: 1.12, save: 14, tilt: .9, post: false }, { g: 1.55, save: 4, tilt: 1.15, post: false }, { g: 1.75, save: 0, tilt: 1.6, post: false }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let BALLS = 3;
const SCALE = [0, 2, 4, 7, 9], note = n => 392 * Math.pow(2, (Math.floor(n / 5) * 12 + SCALE[((n % 5) + 5) % 5]) / 12);   /* G major pentatonic, as the other booths */
const fmt = n => Math.round(n).toLocaleString('en-US');
/* ---------- the rules of a machine: rules(A) gets the game's hands (A) and gives back
     fresh() a player's state for the whole game, ball(rs) set it for a new ball, on(kind, i, ball) what a hit or a crossed line does
     (target, line (by id), ramp (ridden to the end), hole (returns seconds to hold the ball, or 'lock'), captive, multiend),
     flip(i) a flipper pressed (lane change), lv(id, kick) how lit an insert is (or undefined: only when it flashes), tick(dt).
   A: S (the game), rs (this player's state), add(points, bonus), say(text, ms, big), F(insert id) flash, chime([notes]), multi(n, hole),
     save(seconds), serve() a new ball on the plunger, up() the drop targets back up, mult (bonus multiplier), blink(hz), time, beat ---------- */
add({ id: 'backbeat', name: 'Backbeat', blurb: 'Ramps, orbits and a drop that doubles everything', geo: GEO, pic: 'pinball', drop: 'DROP · double points',
  rules: A => {
    function lane(i, b) {
      const r = A.rs; if (r.skill === i && !b.lane) { A.add(10000); A.say('Skill shot', 1300, true); A.chime([7, 9, 12]); }
      b.lane = true; r.skill = -1; if (!r.lanes[i]) { r.lanes[i] = true; A.add(500, 1000); } else A.add(100); A.F('lane' + i, .8); A.chime([8 + i]);
      if (r.lanes.every(x => x)) { A.add(25000 * A.S.mult); A.say('B · E · A · T', 1500, true); A.chime([5, 7, 9, 12]); A.later(1.2, () => { r.lanes = [false, false, false, false]; }); }
    }
    return {
      fresh: () => ({}), ball(r) { Object.assign(r, { lanes: [false, false, false, false], skill: R() * 4 | 0, ramps: 0 }); },
      on(k, i, b) {
        const r = A.rs;
        if (k === 'target') { A.S.T.up[i] = false; A.add(750, 1000); A.F('tgt' + i); A.chime([7 + i]); if (A.S.T.up.every(u => !u)) { A.add(5000); A.mult(A.S.mult + 1); A.chime([9, 11, 12]); A.later(.9, A.up); } }
        else if (k === 'line') { if (i.startsWith('lane')) lane(+i[4], b); else if (i === 'orbL' || i === 'orbR') { A.add(2000, 1000); A.F(i); A.chime([9]); } }
        else if (k === 'ramp') {
          A.F('ramp' + Math.min(2, r.ramps)); if (A.S.multi) { A.add(20000); A.say('Jackpot', 1300, true); A.chime([9, 12, 14, 16]); return; }
          r.ramps++; A.add(2500, 2000); A.chime([5, 7, 9].slice(0, r.ramps));
          if (r.ramps >= 3) { r.ramps = 0; A.say('Encore multiball', 1800, true); A.multi(2); A.F('encore'); } else A.say(`Ramp ${r.ramps} of 3`, 900);
        }
      },
      flip(i) { const l = A.rs.lanes; if (!l.every(x => x) && l.some(x => x)) A.rs.lanes = i ? [l[3], l[0], l[1], l[2]] : [l[1], l[2], l[3], l[0]]; },
      lv(id, k) {
        const r = A.rs, S = A.S, n = +id.replace(/\D/g, ''), bl = A.blink;
        if (id.startsWith('lane')) return r.lanes[n] ? 1 : r.skill === n ? bl(4) : 0;
        if (id.startsWith('tgt')) return S.T.up[n] ? 0 : 1;
        if (id.startsWith('ramp')) return S.multi ? bl(5, n * .33) : n < r.ramps ? 1 : n === r.ramps ? bl(1.5) * .9 : 0;
        if (id === 'encore') return S.multi ? bl(6) : r.ramps >= 2 ? bl(2) : 0;
        if (id.startsWith('drop')) return S.dropT > 0 ? (S.dropT < 3 ? bl(6) : 1) : k * .45 * (A.beat % 4 === n ? 1 : .25);
        if (id.startsWith('mult')) return S.mult >= n + 2 ? 1 : 0;
        if (id === 'again') return S.save > 0 ? (S.save < 2.5 ? bl(5) : 1) : 0;
        if (id === 'orbL' || id === 'orbR') return bl(.8, id === 'orbR' ? .5 : 0) * .55;
      }
    };
  } });

/** clay: soft shapes out of rounded sticks. parts: [[a, b, radius at a, radius at b, color]…]; h: how fine; k: how softly they melt together; paint(x, y, z, c) may change a color */
function clay(parts, h, k = .05, paint) {
  const unit = P.V.norm;
  const lo = [0, 1, 2].map(i => Math.min(...parts.map(p => Math.min(p[0][i] - p[2], p[1][i] - p[3]))) - h * 2 - k), hi = [0, 1, 2].map(i => Math.max(...parts.map(p => Math.max(p[0][i] + p[2], p[1][i] + p[3]))) + h * 2 + k), N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const f = (x, y, z, col) => { let s = 0, cs = 0; const c = [0, 0, 0, 0]; for (const [a, b, ra, rb, cl] of parts) { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1), d = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t) - mix(ra, rb, t); if (col) { const q = Math.exp(-d * 4 / k); cs += q; for (let j = 0; j < 4; j++) c[j] += q * cl[j]; } else s += Math.exp(-d / k); } return col ? c.map(v => v / (cs || 1)) : -k * Math.log(s + 1e-300); };
  const [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz), at = (i, j, l) => i + nx * (j + ny * l); for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, l)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + l * h);
  const id = new Int32Array(F.length).fill(-1), o = { a: [], n: [], c: [], i: [] }, E = []; for (let e = 0; e < 8; e++) for (const b of [1, 2, 4]) if (!(e & b)) E.push([e, e | b]);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = e => F[at(i + (e & 1), j + (e >> 1 & 1), l + (e >> 2))]; let n = 0, x = 0, y = 0, z = 0; for (const [p, q] of E) { const a = v(p), b = v(q); if (a < 0 === b < 0) continue; const t = a / (a - b); n++; x += mix(p & 1, q & 1, t); y += mix(p >> 1 & 1, q >> 1 & 1, t); z += mix(p >> 2, q >> 2, t); } if (!n) continue;
    const P = [lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (l + z / n) * h], e = h * .4, g = unit([f(P[0] + e, P[1], P[2]) - f(P[0] - e, P[1], P[2]), f(P[0], P[1] + e, P[2]) - f(P[0], P[1] - e, P[2]), f(P[0], P[1], P[2] + e) - f(P[0], P[1], P[2] - e)]); id[at(i, j, l)] = o.a.length / 3; o.a.push(...P); o.n.push(...g); const c = f(...P, true); o.c.push(...(paint ? paint(...P, c) || c : c)); }
  const d = [1, nx, nx * ny]; for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const p = at(i, j, l), a = F[p]; for (let x = 0; x < 3; x++) { if (a < 0 === F[p + d[x]] < 0) continue; const u = d[(x + 1) % 3], w = d[(x + 2) % 3], q = [id[p - u - w], id[p - w], id[p], id[p - u]]; if (a < 0) o.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); else o.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return o;
}
const MODES = [['three', 'Three balls', 'The whole machine, for points'], ['bricks', 'Glass wall', 'Only bricks count. Smash the wall, and a harder one goes up'], ['cat', 'Cat on the table', 'He swats what comes near. Every swat in a row pays more, up to ten'], ['half', 'One flipper each', 'You’re the left one, they’re the right. Last to hit the ball scores', 'here']];
const HOW = { goal: 'Keep the ball away from the bottom, and send it up into anything that is lit. You get three balls.',
  keys: [['Hold Space', 'Pull the plunger back. Let go to launch'], ['A or ←', 'Left flipper (Z and the left Shift too)'], ['D or →', 'Right flipper (M and the right Shift too)'], ['W or ↑', 'Bump the table']],
  mouse: [['Hold a button', 'Pull the plunger back. Let go to launch'], ['Left button', 'Left flipper'], ['Right button', 'Right flipper']],
  touch: [['Pull down, right side', 'Pull the plunger back. Let go to launch', 'pull'], ['Tap left or right', 'Flip that side. Keep holding to keep it up', 'tap'], ['Swipe up', 'Bump the table', 'flick']],
  two: { keys: [['Take turns', 'a ball each, the same keys'], ['One flipper each', 'Player 1 has A, player 2 has the right arrow. Either launches']], touch: [['Take turns', 'a ball each'], ['One flipper each', 'Player 1 taps the left side, player 2 the right']] },
  tips: ['One flipper at a time. With both up, the ball falls straight between them.', 'Hold a flipper up and a slow ball comes to rest on it. Then you can aim.', 'While it says Ball save, a lost ball comes straight back.', 'Bump the table twice in a row and it tilts: the flippers go dead.'] };

function create(o) {
  const { qAxis, qRot, pose, lathe, globe, crate, join, table, room } = P;
  let S = null, M = null, RU = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const row = () => `<p>Machine: <b>${M.name}</b>. ${M.blurb}.</p><div class="lv ch">${ORDER.map(id => `<button type="button" data-do="pm:${id}"${id === M.id ? ' class="on"' : ''}>${MACH[id].name}</button>`).join('')}</div>`;
  const U = table(o, { id: 'pinball', short: q => { BALLS = q ? 2 : 3; }, get name() { return M ? M.name + ' pinball' : 'Pinball'; }, side: true, modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => { if (md() !== 'three') { U.run = 'three'; start(); } return lesson(); }, challenge: 'Easy is slower, with a long ball save and extra posts at the bottom; Hard is steeper, with a short save; Pro is steepest, with no ball save and a touchy tilt.', onChallenge: () => { if (S && S.phase !== 'play') { S.cl = CHL[U.ch()]; S.ck = U.challenge; S.best = best(S.ck); } bar(); },
    looksTitle: 'Table colors', looks: [['Midnight', '#14204E', '#3A0E2E', '#FFC45A'], ['Ultraviolet', '#2A1250', '#101018', '#FF7AD9'], ['Cherry', '#5A0E1C', '#1A1A22', '#FFD08A'], ['Ocean', '#0E3A4A', '#2A1A10', '#8AF0FF'], ['Forest', '#123A26', '#3A2410', '#FFE07A'], ['Steel', '#2A2E36', '#0E0E12', '#9AD0FF']],
    motion: 'Shake the phone to nudge the table. Not too hard, or it tilts.', swing: s => nudge(s.side || 0, .6 + s.power * .6),
    cpu: 'Against the computer, three balls each:', solo: 'By yourself, three balls for your best score', two: 'Two players, taking turns here', friend: true,
    get extra() { return M && !(U && U.guest) && ORDER.length > 1 ? row() : ''; }, press: (k, b) => { if (!k.startsWith('pm:') || !MACH[k.slice(3)] || (S && S.phase === 'play')) return; machine(k.slice(3), true); if (b) { b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); const p = b.parentNode.previousElementSibling; if (p) p.innerHTML = `Machine: <b>${M.name}</b>. ${M.blurb}.`; const h = U.root.querySelector('h2'); if (h && /pinball$/.test(h.textContent)) h.textContent = M.name + ' pinball'; } },
    colors: { pt1: '#FFF3E2', pt2: '#C9B9D8', pbg: '16,12,30', pac: '#FFC45A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; if (md() === 'bricks' || md() === 'cat') return U.who.length < 2 ? `<p>${fmt(t[0])} ${md() === 'cat' ? 'points from the cat' : 'bricks'}${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best is ${fmt(S.best)}`}.</p>` : `<p>${won(t)}, ${fmt(Math.max(...t))} to ${fmt(Math.min(...t))}.</p>`; return U.who.length < 2 ? `<p>${fmt(t[0])} points on ${M.name}${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best there is ${fmt(S.best)}`}.</p>` : `<p>${won(t)}, ${fmt(Math.max(...t))} to ${fmt(Math.min(...t))}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.pinball .pl strong{font-size:22px}.pinball .pl small{font-variant-numeric:tabular-nums}.pinball:not(.side) .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.pinball .bsv{position:absolute;left:0;top:0;padding:5px 13px 8px;border-radius:14px;background:rgba(var(--pbg),.82);box-shadow:inset 0 0 0 1px rgba(255,196,90,.5);font-size:14px;font-weight:650;white-space:nowrap;pointer-events:none;color:#FFD88A;font-variant-numeric:tabular-nums}.pinball .bsv i{position:absolute;left:12px;bottom:4px;height:2.5px;border-radius:2px;width:calc((100% - 24px)*var(--s,1));background:#FFC45A}.pinball .bsv.low{color:#FF9A7A}'; U.root.append(st);
  const bsv = document.createElement('div'); bsv.className = 'bsv'; bsv.hidden = true; bsv.innerHTML = '<span></span><i></i>'; U.root.insertBefore(bsv, U.root.querySelector('.say'));
  const { G, snd } = U, H90 = Math.PI / 2, RM = room(G, CAM), B = o.base || 'games/', PICS = {};
  /** a machine's pictures, fetched the first time it is picked */
  const pics = m => PICS[m.id] || (PICS[m.id] = Object.fromEntries(['base', 'glow', 'mask', 'near', 'lit'].map(n => [n, G.texture(B + m.pic + '-' + n + '.jpg')])));
  /* the other machines' code, fetched now (small); a machine the host plays is waited for */
  const WAIT = {};
  function fetchM(id, then) {
    if (MACH[id]) { if (then) then(); return; } if (then) (WAIT[id] = WAIT[id] || []).push(then); if (typeof document === 'undefined' || document.querySelector(`script[data-pinball="${id}"]`)) return;
    const s = document.createElement('script'); s.dataset.pinball = id; s.src = B + 'pinball-' + id + '.js'; s.onload = () => { if (!MACH[id]) return; if (S && S.phase === 'free' && keep.get('pinball-machine') === id) machine(id); (WAIT[id] || []).splice(0).forEach(f => f()); }; document.head.append(s);
  }
  const on = () => U && U.on(), bestKey = k => on() && U.run !== 'three' ? `pinball-best-${U.run}-${k}` : M.id === 'backbeat' ? 'pinball-best-' + k : `pinball-best-${M.id}-${k}`, best = k => +keep.get(bestKey(k)) || 0;
  const rules2 = () => [0, 1].map(() => { const r = RU.fresh(); RU.ball(r); return r; });   /* a friend's table is drawn before its first ball */
  const fresh = () => ({ phase: 'free', turn: 0, ball: [0, 0], score: [0, 0], balls: [], T: parts(M), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), rs: rules2(),
    mult: 1, multi: false, dropT: 0, save: 0, launched: false, tilt: 0, tilted: false, bonus: 0, after: 0, pull: 0, pulling: false, spin: { a: 0, w: 0 }, fl: {}, far: null, wait: null, cap: null, timers: [], br: null, cat: null, own: 0, run: 0, walls: 0 });
  const me = () => U.who[S.turn] || {}, two = () => U.who.length > 1, local = i => !(U.who[i] || {}).cpu && !(U.who[i] || {}).far, here = i => !(U.who[i] || {}).far, mine = () => on() && S.phase === 'play' && !U.open() && local(S.turn), live = () => S.balls.filter(b => b.st !== 'lane');
  const local2 = () => two() && !U.who[1].cpu;   /* in One flipper each: is the right one a person's? */
  const cpuTurn = () => !on() || (me().cpu && S.phase === 'play'), farTurn = () => on() && !!me().far && S.phase === 'play';
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '';
    U.bar(U.who.map((w, i) => ({ name: w.name, big: fmt(S.score[i]), small: md() === 'cat' && i === S.turn && S.run && S.phase !== 'over' ? `${S.run} in a row${U.free ? '' : ` · ball ${Math.min(BALLS, S.ball[i] + 1)} of ${BALLS}`}` : U.free ? (md() === 'bricks' ? 'bricks smashed' : md() === 'cat' ? `${S.run} swats in a row` : `Practice · ball ${S.ball[0] + 1}`) : half() ? (S.phase === 'over' ? 'Done' : `${i ? 'Right' : 'Left'} flipper · ball ${Math.min(BALLS, S.ball[0] + 1)} of ${BALLS}`) : S.phase === 'over' ? 'Done' : (S.ball[i] >= BALLS ? 'Done' : `Ball ${Math.min(BALLS, S.ball[i] + (i === S.turn ? 1 : 0)) || 1} of ${BALLS}`) + (i === S.turn && S.mult > 1 ? ` · ${S.mult}X` : '') + (i === 0 ? tag : ''), on: two() && i === (half() ? S.own : S.turn) && S.phase !== 'over' })));
    const h = me().far ? `${me().name} is playing.` : me().cpu ? '' : U.touch ? 'Pull down on the right and let go to launch. Tap the left and right of the screen to flip; swipe up to nudge.' : 'Hold Space, or a mouse button, and let go to launch. A and D flip.';
    U.hint(S.phase === 'play' && S.balls.some(b => b.st === 'lane') && !live().length && S.ball[S.turn] === 0 ? h : '');
  }
  /** points, doubled while the song's drop is on; and the end-of-ball bonus they build */
  function add(p, bonus = 0) { if (S.tilted || !points()) return; const k = S.dropT > 0 ? 2 : 1; if (on()) S.score[half() ? (two() ? S.own : 0) : S.turn] += p * k; S.bonus += bonus; }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, ball: S.ball.slice(), score: S.score.slice(), over: S.phase === 'over', mc: M.id, ch: U.challenge, md: U.run });
  function load(m) {
    if (m.mc && m.mc !== M.id) { if (!MACH[m.mc]) return fetchM(String(m.mc).replace(/[^a-z]/g, ''), () => load(m)); machine(m.mc); }
    S.turn = m.turn ? 1 : 0; S.ball = m.ball.map(v => clamp(v | 0, 0, BALLS)); S.score = m.score.map(v => clamp(+v || 0, 0, 1e9)); S.ck = U.challenge; S.cl = CHL[U.ch()]; S.phase = m.over ? 'over' : 'play'; S.far = null; if (!m.over && here(S.turn)) newBall(); else S.balls = []; bar(); if (m.over) U.say(won(S.score), 3000, true);
  }
  const laneBall = auto => Object.assign({ x: LANE_X, y: LANE_Y, vx: 0, vy: 0, t: 0, st: 'lane', z: 0 }, auto == null ? {} : { auto });
  /** a ball on the plunger; the table set for a new ball */
  function newBall() {
    S.balls = [laneBall()]; S.T = parts(M); S.T.post = S.cl.post; S.T.mid = !!S.cl.mid && on(); S.mult = 1; S.multi = false; S.timers = []; RU.ball(S.rs[S.turn]);
    S.cap = M.cap ? { x: M.cap.x, y: M.cap.y, vx: 0, vy: 0, t: 0, st: 'cap' } : null;
    S.save = 0; S.launched = false; S.tilt = 0; S.tilted = false; S.bonus = 0; S.pull = 0; S.pulling = false; S.after = 0; S.cpuT = .9 + R() * .8; S.fl = {}; S.run = 0; S.own = 0; if (md() === 'bricks') { if (!S.br || !S.br.some(b => b.on) || two()) { if (two()) S.walls = S.ball[S.turn]; wall(S.walls); } } else S.br = null; S.cat = md() === 'cat' ? S.cat || newCat() : null; bar();
  }
  function launch(b, pw) {
    b.st = 'play'; b.vx = 0; b.vy = 2.1 + 2.3 * clamp(pw, 0, 1); b.y = LANE_Y + .002; b.t = 0; S.pull = 0; S.pulling = false;
    if (!S.launched) { S.launched = true; S.save = S.cl.save; } snd.wake(); snd.noise(.10 + .08 * pw, 700, .18, { type: 'bandpass', q: 1.2, to: 1800 }); snd.tone(.03, 180, .12, { type: 'triangle', to: 90 }); U.hint(''); send();
  }
  /** a ball went down the middle or an outlane */
  function drained(b) {
    N(b.x < -.2 || b.x > .2 ? 'outlane' : 'drain');
    S.balls = S.balls.filter(x => x !== b); if (S.balls.length) { if (S.multi && live().length <= 1 && !S.balls.some(x => x.st === 'lane' || x.st === 'held')) { S.multi = false; U.say('Multiball over', 1200); RU.on('multiend', 0, b); } return; }
    if (S.save > 0 && !S.tilted) { U.say('Ball saved', 1300, true); snd.tone(.06, note(7), .3, { type: 'triangle' }); S.balls = [laneBall(.7)]; S.save = Math.max(S.save, 2.5); return; }
    if (S.multi) { S.multi = false; RU.on('multiend', 0, b); }
    snd.tone(.08, note(2), .5, { type: 'sine', to: note(-3) }); snd.noise(.06, 240, .3, { type: 'lowpass', to: 80 });
    if (!on()) { S.after = 1.2; return; }
    const bonus = S.tilted ? 0 : S.bonus * S.mult; if (bonus && points()) { S.score[half() ? (two() ? S.own : 0) : S.turn] += bonus; U.say(S.mult > 1 ? `Bonus ${fmt(S.bonus)} × ${S.mult}` : `Bonus ${fmt(bonus)}`, 1800); } else if (S.tilted) U.say('Tilt', 1400, true);
    S.ball[S.turn]++; if (half()) S.ball[1] = S.ball[0]; S.after = U.free ? 1 : 1.9; S.phase = 'between'; bar(); if (U.net && o.send) o.send({ k: 'ball', i: S.turn, score: S.score[S.turn], ball: S.ball[S.turn] });
  }
  /** after a ball: the other player, the next ball, or the end */
  function next() {
    if (!on()) { S.ball = [0, 0]; newBall(); return; }
    if (U.guest) { S.phase = 'wait'; if (S.wait) { const w = S.wait; S.wait = null; load(w); } return; }
    const n = half() ? 1 : U.who.length; if (!U.free && S.ball.slice(0, n).every(v => v >= BALLS)) return end();
    let t = S.turn; if (n > 1) t = S.ball[0] > S.ball[1] ? 1 : 0; const sw = t !== S.turn; S.turn = t; S.phase = 'play'; S.far = null;
    if (here(t)) newBall(); else S.balls = []; if (U.net && o.send) o.send({ k: 'state', st: state() }); bar();
    U.say(sw && n > 1 ? (me().you && U.net ? 'Your turn' : `${me().name}, ball ${S.ball[t] + 1}`) : U.free ? 'Another ball' : `Ball ${S.ball[t] + 1}`, 1100);
  }
  function end() {
    S.phase = 'over'; S.balls = []; if (!two() && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bestKey(S.ck), S.best); } bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() });
    U.say(two() ? won(S.score) : fmt(S.score[0]), 2600, true); setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1800);
  }
  function start() { S = fresh(); S.phase = 'play'; S.ball = [0, 0]; S.turn = 0; newBall(); if (U.net && o.send && !U.guest) o.send({ k: 'state', st: state() }); U.say(two() && !U.net && !half() ? U.who[0].name : md() !== 'three' ? U.modeName() : `${M.name} · ball 1`, 1000); bar(); }
  function stop() { S = fresh(); newBall(); }
  /** the machine at the cabinet: its table, its rules, its pictures (fetched now if not yet), its live parts */
  function machine(id, save) {
    M = MACH[id] || MACH.backbeat; RU = M.rules(A); pics(M); if (save) keep.set('pinball-machine', M.id); build();
    const ph = S ? S.phase : 'free', keepS = S && (ph === 'play' || ph === 'between' || ph === 'wait'); if (!keepS) { S = fresh(); newBall(); } else { S.T = parts(M); S.rs = rules2(); S.balls = []; S.cap = null; }
    for (const k in flash) delete flash[k]; bar();
  }
  /* ---------- what the ball does: points, lights, sounds ---------- */
  const flash = {}, F = (id, v = 1) => { flash[id] = Math.max(flash[id] || 0, v); };
  let gi = 0, shake = 0, time = 0, sinceKick = 9, beat = 0, lastSend = 0, kick = 0;
  const stat = {}, N = k => { stat[k] = (stat[k] || 0) + 1; }, blink = (hz, ph = 0) => Math.sin((time * hz + ph) * Math.PI * 2) > 0 ? 1 : 0;
  const chime = (q, v = .05, gap = .07) => q.forEach((n, j) => snd.tone(v, note(n), .3, { at: j * gap, type: 'triangle' }));
  /** the game's hands, for a machine's rules */
  const A = {
    get S() { return S; }, get rs() { return S.rs[S.turn] || S.rs[0]; }, get time() { return time; }, get beat() { return beat; }, blink, add, F, chime, say: (t, ms, big) => { if (!farTurn()) U.say(t, ms, big); },
    mult: n => { S.mult = clamp(n, 1, 5); if (n > 1) U.say(`Bonus ${S.mult}X`, 1300, true); bar(); }, up: () => { if (S.T) S.T.up = S.T.up.map(() => true); }, later: (s, f) => S.timers.push([time + s, f]),
    save: s => { S.save = Math.max(S.save, s); }, serve: () => S.balls.push(laneBall(cpuTurn() || !on() ? .6 : null)), gi: v => { gi = Math.max(gi, v); }, shake: v => { shake = Math.max(shake, v); },
    /** n more balls: off the plunger, or out of hole h one after another; a ball save to start */
    multi(n, h) { S.multi = true; gi = 1; shake = .6; S.save = Math.max(S.save, 10); for (let k = 0; k < n; k++) { if (h == null) S.balls.push(laneBall(.5 + k * 1.1)); else { const q = M.holes[h]; S.balls.push({ x: q.x, y: q.y, vx: 0, vy: 0, t: 0, z: 0, st: 'held', hole: h, ht: time + .6 + k * .9 }); } } }
  };
  function ev(b, k, i, v) {
    N(k); const g = clamp(v / 2, 0, 1);
    if (k === 'bumper') { add(100, 50); F('bmp' + i); gi = Math.max(gi, .5); snd.tone(.05 + .05 * g, note(5 + i * 2), .22, { type: 'triangle' }); snd.noise(.07, 160, .08, { type: 'lowpass', to: 70 }); RU.on(k, i, b); }
    else if (k === 'sling') { add(10, 10); F('sl' + i); snd.noise(.08, 420, .07, { type: 'lowpass', to: 120 }); snd.tone(.03, note(3 + i), .12, { type: 'sine' }); RU.on(k, i, b); }
    else if (k === 'target') RU.on(k, i, b);
    else if (k === 'hole') hole(b, i);
    else if (k === 'flip') { if (S.T.fl[i].w && b.vy > .5) N('sent'); if (half() && S.own !== i) { S.own = i; bar(); } if (v > .6) snd.noise(.03 * g, 900, .03, { type: 'highpass' }); }
    else if (v > .5 && time - (b.knock || 0) > .05) { b.knock = time; snd.noise(.025 * g, k === 'rubber' ? 520 : 1300, .03, { type: k === 'rubber' ? 'lowpass' : 'bandpass', q: 2 }); }
  }
  /* ---------- the odd modes: a wall of glass bricks to smash, a cat on the table, and one flipper each ---------- */
  const md = () => U && U.on() ? U.run : 'three', half = () => md() === 'half', points = () => md() === 'three' || md() === 'half';
  /** is a spot of the table free (r meters round it)? */
  const clear = (x, y, r) => M.segs.every(s => { const t = clamp((x - s.ax) * s.dx + (y - s.ay) * s.dy, 0, s.l); return Math.hypot(x - s.ax - s.dx * t, y - s.ay - s.dy * t) > r; }) && M.posts.every(p => Math.hypot(p.x - x, p.y - y) > r + p.r) && M.bumpers.every(p => Math.hypot(p.x - x, p.y - y) > r + p.r) && M.holes.every(p => Math.hypot(p.x - x, p.y - y) > r + p.r + .01) && M.targets.every(t => Math.hypot((t.a[0] + t.b[0]) / 2 - x, (t.a[1] + t.b[1]) / 2 - y) > r + .02) && M.ramps.every(q => q.x0 == null || x < q.x0 - r || x > q.x1 + r || y < q.y - .06 || y > q.y + .1);
  const BW = .0185, BH = .0072, BCOL = [[1, .16, .30], [1, .48, .10], [.98, .82, .14], [.20, .82, .42], [.16, .56, 1], [.62, .30, 1]];
  function wall(n) { const B = []; for (let j = 0; j < 6; j++) for (let i = -4; i <= 4; i++) { const x = i * .041 + (j % 2 ? .0205 : 0) + .002, y = .375 + j * .036; if (Math.abs(x) > .15 || !clear(x, y, .031) || n % 3 === 1 && (i + j) % 3 === 0 || n % 3 === 2 && Math.abs(i) < 1 && j < 4) continue; B.push({ x, y, on: true, hp: n && (i * 7 + j * 3 + n) % 4 === 0 ? 2 : 1, c: j % 6, t: 0, hit: 9 }); } S.br = B; }
  /** a ball against the bricks: off the nearest side, and the brick is gone */
  function bricks(b) { for (const q of S.br) { if (!q.on || Math.abs(b.x - q.x) > BW + BR || Math.abs(b.y - q.y) > BH + BR) continue; const cx = clamp(b.x, q.x - BW, q.x + BW), cy = clamp(b.y, q.y - BH, q.y + BH), ex = b.x - cx, ey = b.y - cy, d = Math.hypot(ex, ey); if (d >= BR) continue; const v = bounce(b, d > 1e-6 ? ex / d : 0, d > 1e-6 ? ey / d : 1, BR - d, .72, .03); if (v < .08) continue; q.hit = 0; if (--q.hp > 0) { snd.noise(.09, 2600, .06, { type: 'highpass' }); snd.tone(.05, 900, .08, { type: 'triangle' }); continue; } q.on = false; smash(q); break; } }
  function smash(q) {
    if (!farTurn()) S.score[S.turn] += 1; for (let k = 0; k < 9; k++) shards.push({ x: q.x + (R() - .5) * BW * 1.8, y: q.y + (R() - .5) * BH * 1.8, z: .006 + R() * .008, vx: (R() - .5) * .7, vy: (R() - .5) * .7, vz: .25 + R() * .5, q: [R() - .5, R() - .5, R() - .5, 1], w: (R() - .5) * 30, c: q.c, t: 0, s: .5 + R() * .8 }); if (shards.length > 120) shards.splice(0, shards.length - 120);
    snd.noise(.13, 3200, .12, { type: 'highpass' }); [0, 1].forEach(k => snd.tone(.05, 1500 + 700 * R(), .16, { at: k * .03, type: 'triangle' })); gi = Math.max(gi, .4); shake = Math.max(shake, .22);
    const left = S.br.filter(b => b.on).length; if (left === 5) A.say('Five bricks left', 1000); if (left) return; if (farTurn()) return; S.walls++; S.score[S.turn] += 10; U.say('The wall is down, 10 more', 1700, true); chime([5, 7, 9, 12, 14]); S.save = Math.max(S.save, 8); S.timers.push([time + 1.2, () => wall(S.walls)]);
  }
  let shards = [];
  /* the cat: turns to the ball, creeps to another spot now and then, and swats whatever comes near */
  const CATS = [[-.03, .50], [.06, .44], [-.06, .42], [.03, .57], [.085, .53], [0, .36]], newCat = () => { const s = CATS.find(c => clear(c[0], c[1], .05)) || CATS[0]; return { x: s[0], y: s[1], gx: s[0], gy: s[1], a: -H90, h: 0, paw: 9, side: 1, px: 0, py: 0, cd: 0, mv: 5, ph: 0, v: 0, ear: 0, tl: 0, sq: 9 }; };
  function catStep(dt) {
    const c = S.cat; if (!c) return; c.paw += dt; c.cd -= dt; c.tl += dt * (1.4 + (c.cd > 0 ? 3 : 0)); c.sq += dt; c.ear = Math.max(0, c.ear - dt * 4); let b = null, bd = 9; for (const q of live()) if (q.st === 'play') { const d = Math.hypot(q.x - c.x, q.y - c.y); if (d < bd) { bd = d; b = q; } }
    if ((c.mv -= dt) < 0 && bd > .09) { const L = CATS.filter(s => clear(s[0], s[1], .05) && Math.hypot(s[0] - c.x, s[1] - c.y) > .05); c.mv = 5 + R() * 5; if (L.length) [c.gx, c.gy] = L[R() * L.length | 0]; }
    const dx = c.gx - c.x, dy = c.gy - c.y, d = Math.hypot(dx, dy); c.v = 0; if (d > .004) { const s = Math.min(d, .11 * dt); c.x += dx / d * s; c.y += dy / d * s; c.v = 1; c.ph += dt * 9; }
    const to = c.v ? Math.atan2(dy, dx) : b ? Math.atan2(b.y - c.y, b.x - c.x) : -H90, da = Math.atan2(Math.sin(to - c.a), Math.cos(to - c.a)); c.a += clamp(da, -1, 1) * (1 - Math.exp(-dt * (c.v ? 5 : Math.abs(da) > .7 ? 4 : .8))); const h = b ? Math.atan2(b.y - c.y, b.x - c.x) - c.a : 0; c.h += (clamp(Math.atan2(Math.sin(h), Math.cos(h)), -.95, .95) - c.h) * (1 - Math.exp(-dt * 9));
  }
  function catHit(b) {
    const c = S.cat, dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy); if (d > .085) return; const an = Math.atan2(dy, dx), rel = Math.atan2(Math.sin(an - c.a), Math.cos(an - c.a));
    if (c.cd <= 0 && d > .03 && Math.abs(rel) < 1.9) {
      const out = an + (R() - .5) * .9, v = 1.35 + R() * .8; c.cd = .5; c.paw = 0; c.side = rel > 0 ? 1 : -1; c.px = b.x; c.py = b.y; c.ear = 1; b.vx = Math.cos(out) * v; b.vy = Math.sin(out) * v + .25; N('swat'); S.run++; if (!farTurn()) S.score[S.turn] += Math.min(10, S.run); snd.tone(.07, 720, .16, { to: 980, type: 'triangle' }); snd.noise(.08, 480, .08, { type: 'lowpass' });
      if (S.run % 8 === 0 && live().length < 2) { snd.tone(.09, 640, .4, { to: 420, type: 'sawtooth', atk: .06 }); A.serve(); A.say('He wants another ball', 1500, true); } else if (S.run % 3 === 0) A.say(`${S.run} in a row`, 800); bar(); return;
    }
    if (d < .034 + BR) { const n = d || 1e-6; bounce(b, dx / n, dy / n, .034 + BR - d, .25, .05); c.sq = 0; }
  }
  const clayM = {}, once = (k, f) => clayM[k] || (clayM[k] = f());
  const brickM = c => once('b' + c, () => {
    const k = BCOL[c], T = { a: [], n: [], c: [], i: [] }, q = (p, n, col) => { const b = T.a.length / 3; p.forEach(v => { T.a.push(...v); T.n.push(...n); T.c.push(...col); }); T.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }, e = .0028, z = .0135, x = BW, y = BH, f = z - e, X = x - e, Y = y - e, t = [...k.map(v => v * .8), .1], s = [...k.map(v => v * .5), .15], w = [...k.map(v => Math.min(1, v * .8 + .2)), .06];
    q([[-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]], [0, 0, 1], t); q([[-x, -y, f], [x, -y, f], [X, -Y, z], [-X, -Y, z]], [0, -.7, .7], w); q([[x, y, f], [-x, y, f], [-X, Y, z], [X, Y, z]], [0, .7, .7], w); q([[x, -y, f], [x, y, f], [X, Y, z], [X, -Y, z]], [.7, 0, .7], w); q([[-x, y, f], [-x, -y, f], [-X, -Y, z], [-X, Y, z]], [-.7, 0, .7], w);
    q([[-x, -y, 0], [x, -y, 0], [x, -y, f], [-x, -y, f]], [0, -1, 0], s); q([[x, y, 0], [-x, y, 0], [-x, y, f], [x, y, f]], [0, 1, 0], s); q([[x, -y, 0], [x, y, 0], [x, y, f], [x, -y, f]], [1, 0, 0], s); q([[-x, y, 0], [-x, -y, 0], [-x, -y, f], [-x, y, f]], [-1, 0, 0], s); return G.mesh(T);
  });
  const shardM = c => once('s' + c, () => G.mesh(crate(.0032, .0022, .0014, [...BCOL[c].map(v => v * .8), .06])));
  const catM = () => once('cat', () => {
    const O = [.80, .36, .10, .8], O2 = [.42, .15, .035, .8], W = [.86, .80, .70, .8], K = [.02, .02, .02, .1], NN = [.80, .36, .34, .5], E = [.42, .80, .22, .08], stripe = (x, y, z, c) => c[0] > .6 && c[2] < .3 && z > .012 && Math.sin(x * 330 + Math.abs(y) * 60) > .35 ? O2 : c, dot = (r, p, c) => { const m = globe(2, c, () => r); for (let i = 0; i < m.a.length; i += 3) for (let j = 0; j < 3; j++) m.a[i + j] += p[j]; return m; };
    return { body: G.mesh(clay([[[-.042, 0, .021], [.018, 0, .022], .0225, .0185, O], [[-.044, .012, .016], [-.034, .02, .012], .016, .012, O], [[-.044, -.012, .016], [-.034, -.02, .012], .016, .012, O], [[.02, 0, .014], [.028, 0, .016], .013, .012, W], [[-.026, .026, .006], [-.012, .029, .005], .0075, .0065, W], [[-.026, -.026, .006], [-.012, -.029, .005], .0075, .0065, W]], .0034, .0042, stripe)),
      head: G.mesh(join(clay([[[0, 0, 0], [.004, 0, .001], .0185, .018, O], [[.014, 0, -.004], [.018, 0, -.005], .0085, .0075, W], [[-.002, .011, .012], [-.004, .0165, .0245], .0075, .0022, O], [[-.002, -.011, .012], [-.004, -.0165, .0245], .0075, .0022, O]], .0026, .0028, (x, y, z, c) => c[0] > .6 && c[2] < .3 && x < .004 && z > .008 && Math.sin(Math.abs(y) * 700 + 1.2) > .3 && z < .019 ? O2 : c), dot(.0031, [.0255, 0, -.0015], NN), dot(.0048, [.0145, .0085, .0068], E), dot(.0048, [.0145, -.0085, .0068], E), dot(.0027, [.0178, .0091, .0078], K), dot(.0027, [.0178, -.0091, .0078], K))),
      paw: G.mesh(clay([[[0, 0, 0], [.024, 0, 0], .0085, .0072, O], [[.03, 0, -.001], [.036, 0, -.001], .0082, .0088, W]], .003, .0032, (x, y, z, c) => c[0] > .6 && c[2] < .3 && Math.sin(x * 420) > .4 ? O2 : c)), tail: G.mesh(clay([[[0, 0, 0], [.0135, 0, 0], .0062, .006, O]], .0028, .003, (x, y, z, c) => Math.sin(x * 460) > .2 ? O2 : c)) };
  });
  function oddShadows() {
    if (S.br) for (const q of S.br) if (q.on) G.flat(q.x + .004, q.y - .006, .0006, BW * 1.18, BH * 1.7, [0, 0, 0], .62, 'shade'); const c = S.cat; if (c) { const e = (x, y, r, s, a) => { const ca = Math.cos(c.a), sa = Math.sin(c.a); G.flat(c.x + x * ca - y * sa + .005, c.y + x * sa + y * ca - .008, .0006, r, s, [0, 0, 0], a, 'shade', 0, c.a); }; e(-.012, 0, .058, .034, .7); e(.03, 0, .026, .026, .6); }
    if (half()) for (const b of live()) if (b.st === 'play') G.flat(b.x, b.y, .0007, BR * 1.9, BR * 1.9, S.own ? [.35, .75, 1] : [1, .55, .2], .5, 'ring', .4);
  }
  function oddDraw() {
    if (!S.br && !S.cat && !shards.length) return; const was = [G.lights, G.sky, G.gnd]; G.lights = [[-.75, 1.05, .8, .25, [1.35, 1.22, 1.08]], [.7, -.1, .6, .2, [.16, .22, .42]]]; G.sky = [.15, .14, .18]; G.gnd = [.02, .02, .05]; G.solid(); oddThings(); [G.lights, G.sky, G.gnd] = was; G.solid();
  }
  function oddThings() {
    if (S.br) for (const q of S.br) { if (!q.on) continue; q.hit += .016; const w = Math.sin(q.hit * 60) * Math.exp(-q.hit * 14) * .16, up = clamp((q.t += .03) - q.c * .12, 0, 1); G.draw(brickM(q.c), pose([q.x, q.y, (1 - up) * .05], qAxis(0, 0, 1, w), .4 + .6 * up), { shine: 1.1, emis: BCOL[q.c].map(v => v * (.04 + .20 * kick)), tint: q.hp > 1 ? [.42, .42, .48] : null, deep: true }); }
    for (const s of shards) { const l = Math.hypot(...s.q); G.draw(shardM(s.c), pose([s.x, s.y, s.z], s.q.map(v => v / l), s.s), { shine: 1.6, al: clamp((1.3 - s.t) * 2, 0, 1) }); }
    const c = S.cat; if (!c) return; const Q = catM(), br = 1 + .025 * Math.sin(time * 2.6), sq = c.sq < .5 ? Math.sin(c.sq * 30) * Math.exp(-c.sq * 9) * .1 : 0, K = 1.28, ca = Math.cos(c.a), sa = Math.sin(c.a), put = (x, y, z) => [c.x + (x * ca - y * sa) * K, c.y + (x * sa + y * ca) * K, z * K], yw = a => qAxis(0, 0, 1, a), wob = c.v ? .06 * Math.sin(c.ph) : 0;
    G.draw(Q.body, pose([c.x, c.y, 0], yw(c.a + wob), K * (br + sq)), { shine: .4 }); let tx = -.06, ty = 0, ta = Math.PI; for (let i = 0; i < 8; i++) { ta += (.16 + .30 * Math.sin(c.tl * 1.6 - i * .55)) * .62; G.draw(Q.tail, pose(put(tx, ty, .010 + i * .0008), yw(c.a + ta), K * (1.05 - i * .035)), { shine: .4 }); tx += Math.cos(ta) * .0115; ty += Math.sin(ta) * .0115; }
    G.draw(Q.head, pose(put(.034, 0, .031 + .002 * kick), P.qMul(yw(c.a + c.h), qAxis(1, 0, 0, c.ear * .12 * Math.sin(time * 40))), K), { shine: .5 });
    for (const s of [-1, 1]) { const t = c.paw, on = s === c.side && t < .32, r = on ? Math.sin(clamp(t / .32, 0, 1) * Math.PI) : 0, w = put(.022, s * .014, .009), an = on ? mix(c.a, c.a + Math.atan2(Math.sin(Math.atan2(c.py - w[1], c.px - w[0]) - c.a), Math.cos(Math.atan2(c.py - w[1], c.px - w[0]) - c.a)), Math.min(1, r * 1.6)) : c.a + s * .05 + (c.v ? .25 * Math.sin(c.ph + (s > 0 ? 0 : 3)) : 0); w[2] += r * .012; w[0] += Math.cos(an) * r * .026; w[1] += Math.sin(an) * r * .026; G.draw(Q.paw, pose(w, yw(an), K), { shine: .4 }); }
  }
  function oddTick(dt) { for (const s of shards) { s.t += dt; s.vz -= 3.2 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const l = Math.hypot(...s.q); s.q = P.qMul(qAxis(.6, .5, .62, s.w * dt), s.q.map(v => v / l)); if (s.z < .002) { s.z = .002; s.vz *= -.35; s.vx *= .7; s.vy *= .7; s.w *= .5; } } shards = shards.filter(s => s.t < 1.3); if (!farTurn()) catStep(dt); }
  // ---- the lesson
  const caught = () => live().some(b => b.st === 'play' && Math.hypot(b.vx, b.vy) < .22 && M.flippers.some((f, i) => S.T.fl[i].on && Math.hypot(b.x - f.x, b.y - f.y) < f.len + .04)), since = (c, v) => { c.v = c.v == null ? v : c.v; return v - c.v; };
  const lesson = () => [
    { say: { pc: 'Hold Space to pull the plunger back, then let go.', touch: 'Pull down on the right side of the screen, then let go.' }, done: () => S.launched && live().length > 0 },
    { say: { pc: 'Press A for the left flipper and D for the right one. Try both.', touch: 'Tap the left of the screen for the left flipper, the right for the right one. Try both.' }, done: c => { S.T.fl.forEach((f, i) => { if (f.on) c[i] = 1; }); return c[0] && c[1] && c.t > 1; } },
    { say: 'Wait until the ball is on the flipper, then flip. Send it back up four times. If you lose it, launch another.', done: c => since(c, stat.sent || 0) >= 4 },
    { say: 'Now catch it. Hold the flipper up while the ball rolls down to it, and it comes to rest.', done: c => { c.h = caught() ? (c.h || 0) + 1 : 0; return c.h > 14; } },
    { say: 'From there you can aim. Let go, let it roll, and flip. Early sends it across, late sends it up your own side. Score 5,000.', done: c => since(c, S.score[0]) >= 5000 },
    { say: { pc: 'Press W to bump the table. One bump can save a ball. Too many and it tilts.', touch: 'Swipe up to bump the table. One bump can save a ball. Too many and it tilts.' }, done: c => since(c, stat.nudge || 0) > 0 }];
  /** a ball dropped into a hole: the machine says how long it stays, or keeps it (a lock) */
  function hole(b, i) {
    const r = RU.on('hole', i, b); snd.noise(.07, 300, .2, { type: 'lowpass', to: 90 }); snd.tone(.04, note(0), .3, { type: 'sine', to: note(-5) }); shake = Math.max(shake, .25);
    if (r === 'lock') { b.st = 'gone'; S.balls = S.balls.filter(x => x !== b); if (!S.balls.length) A.serve(); return; }
    b.st = 'held'; b.hole = i; b.ht = time + (+r || 1); b.vx = b.vy = 0; b.x = M.holes[i].x; b.y = M.holes[i].y;
  }
  /** where a ball crossed something it does not bounce off: lanes, rollovers, spinners, ramp mouths, orbits */
  function cross(b, ox, oy) {
    for (const q of M.lines) {
      const s0 = (ox - q.a[0]) * q.uy - (oy - q.a[1]) * q.ux, s1 = (b.x - q.a[0]) * q.uy - (b.y - q.a[1]) * q.ux; if (s0 === s1 || s0 * s1 > 0) continue;
      const t = (b.x - q.a[0]) * q.ux + (b.y - q.a[1]) * q.uy; if (t < 0 || t > q.l) continue; const vd = q.d ? b.vx * q.d[0] + b.vy * q.d[1] : 1; if (vd <= 0) continue;
      if (q.spin) { S.spin.w += clamp(Math.abs(b.vx * q.uy - b.vy * q.ux) * 46, 0, 160) * (s1 > 0 ? 1 : -1); F(q.id); }
      else if (q.ramp != null) { if (vd > q.min) { b.st = 'ramp'; b.rp = q.ramp; b.u = 0; b.rs = clamp(Math.hypot(b.vx, b.vy) * .85, 1.1, 2.4); snd.tone(.04, note(4), .5, { type: 'triangle', to: note(9) }); return; } }
      else if (q.id.startsWith('side')) { F(q.id); if (M.g.side[+q.id[4]].k === 'out') { add(2500, 500); snd.tone(.05, note(1), .4, { type: 'sine', to: note(-2) }); } else { add(1000, 200); snd.tone(.04, note(6), .15, { type: 'triangle' }); } RU.on('line', q.id, b); }
      else RU.on('line', q.id, b);
    }
  }
  /** a nudge: the balls jump a little; too many and the table tilts */
  function nudge(side, k = 1) {
    if (!mine() || S.tilted) return; N('nudge'); S.tilt += .34 * S.cl.tilt * k; shake = Math.max(shake, .5); for (const b of live()) if (b.st === 'play') { b.vy += .2 * k; b.vx += (side || (R() - .5)) * .14 * k; } snd.noise(.06, 200, .12, { type: 'lowpass', to: 90 });
    if (S.tilt > 1) { S.tilted = true; U.say('Tilt', 1600, true); snd.tone(.08, 110, .9, { type: 'sawtooth' }); for (const f of S.T.fl) f.on = false; } else if (S.tilt > .62) U.say('Danger', 900);
  }
  /* ---------- the computer: flips when a ball comes down onto a flipper, now and then a little late; plunges after a moment ---------- */
  const LV = { easy: { miss: .22, late: .05 }, normal: { miss: .07, late: .025 }, hard: { miss: .02, late: .01 } };
  function think(dt) {
    const L = LV[on() ? (me().cpu || half() && (U.who[1] || {}).cpu || 'normal') : 'normal'];
    for (const b of S.balls) if (b.st === 'lane') { if (b.auto != null) { if ((b.auto -= dt) <= 0) launch(b, .55 + R() * .4); } else if (cpuTurn() && (S.cpuT -= dt) <= 0) launch(b, .45 + R() * .5); }
    const mate = on() && half() && !local2(); if (!cpuTurn() && !mate || S.tilted) return;
    M.flippers.forEach((f, i) => {
      if (mate && !i) return;
      const st = S.T.fl[i], c = S.fl[i] || (S.fl[i] = { hold: 0, wait: 0 }); c.hold -= dt; c.wait -= dt; if (st.on && c.hold <= 0) st.on = false; if (st.on || c.wait > 0) return;
      const ca = Math.cos(f.rest * D), sa = Math.sin(f.rest * D), nx = f.s < 0 ? -sa : sa, ny = f.s < 0 ? ca : -ca;
      for (const b of live()) {
        if (b.st !== 'play') continue; const px = b.x - f.x, py = b.y - f.y, t = (px * ca + py * sa) / f.len, gap = px * nx + py * ny - BR - .009, vn = b.vx * nx + b.vy * ny;
        if (t < .08 || t > 1.1 || gap < -.012 || gap > .14) { if (b.cs === i) b.cs = null; continue; }
        if (b.cs !== i) { b.cs = i; b.cm = R() < L.miss; b.lead = .035 + (R() - .5) * 2 * L.late; b.cr = .25 + R() * .6; } if (b.cm) continue;
        const sp = Math.hypot(b.vx, b.vy); if (sp < .25 && gap < .006) { if ((b.cr -= dt) > 0) continue; } else if (vn > -.05 || gap / -vn > b.lead + dt * .5) continue;
        if (t < .2 && sp > .25) continue; st.on = true; c.hold = .18 + R() * .12; c.wait = .12; b.cs = null; break;
      }
    });
  }
  /* ---------- the song: the lights breathe with the kick; a drop starts the machine's double-scoring mode ---------- */
  function music(m, dt) {
    kick = m.kick || 0; sinceKick += dt; if (m.onKick && sinceKick > .25) { sinceKick = 0; beat++; }
    if (m.onDrop && S.phase !== 'over') { S.dropT = 12; gi = 1; shake = Math.max(shake, .4); if (on() && S.phase === 'play' && !farTurn()) U.say(M.drop, 1500, true); chime([4, 7, 9, 12], .04, .05); if (RU.drop) RU.drop(); }
  }
  function send() { if (!U.net || !o.send || !here(S.turn) || S.phase !== 'play') return; lastSend = time; o.send({ k: 'pos', b: S.balls.map(b => [+b.x.toFixed(4), +b.y.toFixed(4), +(b.st === 'held' ? -.02 : b.z || 0).toFixed(3)]), c: S.cap ? [+S.cap.x.toFixed(4), +S.cap.y.toFixed(4)] : null, f: S.T.fl.map(f => f.on ? 1 : 0), t: S.T.up.map(u => u ? 1 : 0), q: S.br ? S.br.map(b => b.on ? 1 : 0).join('') : 0, w: S.walls, h: S.cat ? [S.cat.x, S.cat.y, S.cat.a, S.cat.h, S.cat.paw, S.cat.px, S.cat.py].map(v => +v.toFixed(3)).concat(S.cat.side) : null, s: S.score[S.turn], d: S.dropT > 0 ? 1 : 0, l: Object.keys(flash).filter(k => flash[k] > .9) }); }
  let acc = 0;
  function collide(p, q) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d > 0 && d < BR * 2) { const nx = dx / d, ny = dy / d, o2 = (BR * 2 - d) / 2; p.x -= nx * o2; p.y -= ny * o2; q.x += nx * o2; q.y += ny * o2; const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; if (rv < 0) { const j = -rv * .95; p.vx -= nx * j; p.vy -= ny * j; q.vx += nx * j; q.vy += ny * j; } } }
  const nop = () => {};
  function tick(dt, m) {
    time += dt; gi = Math.max(0, gi - dt * 1.6); shake = Math.max(0, shake - dt * 2); for (const k in flash) flash[k] = Math.max(0, flash[k] - dt * 2.4); music(m, dt);
    S.dropT = Math.max(0, S.dropT - dt); S.tilt = Math.max(0, S.tilt - dt * .22); if (S.launched && live().length) S.save = Math.max(0, S.save - dt);
    if (S.after > 0 && (S.after -= dt) <= 0) next();
    if (U.open() && on()) return;
    if (farTurn()) { oddTick(dt); if (S.far) { S.T.fl.forEach((f, i) => f.on = !!S.far.f[i]); flipStep(S.T, dt, false, M); } return; }
    if (S.phase !== 'play' && on()) { flipStep(S.T, dt, true, M); return; }
    for (let i = S.timers.length - 1; i >= 0; i--) if (S.timers[i][0] <= time) { const f = S.timers[i][1]; S.timers.splice(i, 1); f(); }
    if (RU.tick) RU.tick(dt);
    think(dt); oddTick(dt); if (S.pulling) S.pull = Math.min(1, S.pull + dt * 1.25);
    for (const b of S.balls) if (b.st === 'held' && time >= b.ht) { const q = M.holes[b.hole]; Object.assign(b, { st: 'play', x: q.x, y: q.y, vx: q.out.vx * (.9 + R() * .2), vy: q.out.vy * (.9 + R() * .2), hx: b.t + .4 }); snd.noise(.08, 500, .1, { type: 'bandpass', q: 1.5 }); shake = Math.max(shake, .3); }
    acc = Math.min(acc + dt * (S.cl.slow || 1), .05);
    while (acc >= STEP) {
      acc -= STEP; flipStep(S.T, STEP, S.tilted, M);
      for (const b of S.balls) {
        if (b.st === 'lane' || b.st === 'held' || b.st === 'gone') continue;
        if (b.st === 'ramp') { const r = M.ramps[b.rp]; b.u += b.rs * STEP; const p = rampAt(r, b.u); b.x = p[0]; b.y = p[1]; b.z = p[2]; if (b.u >= r.len[r.len.length - 1]) { N('ramp'); Object.assign(b, { st: 'play', x: r.out.x, y: r.out.y, vx: r.out.vx, vy: r.out.vy, z: 0 }); RU.on('ramp', b.rp, b); } continue; }
        const ox = b.x, oy = b.y; step(b, STEP, S.T, S.cl, (k, i, v) => ev(b, k, i, v), M); if (b.st !== 'play') continue; if (S.br) bricks(b); if (S.cat) catHit(b); cross(b, ox, oy);
        if (b.vx * b.vx + b.vy * b.vy < .006 && b.y > .3) { if ((b.still = (b.still || 0) + STEP) > 1.2) { b.still = 0; b.vx = (R() - .5) * .8; b.vy = -.5; N('search'); } } else b.still = 0;   /* a ball resting somewhere off the flippers: the machine's ball search frees it */
        if (b.x > .243 && b.y < LANE_Y + .001 && b.vy <= 0) { b.y = LANE_Y; b.vy = 0; b.vx = 0; b.st = 'lane'; if (!on() || S.balls.length > 1 || me().cpu) b.auto = .4; }
        if (b.y < DRAIN && b.x < .243 && b.st === 'play') { b.st = 'gone'; drained(b); }
      }
      const L2 = S.balls.filter(b => b.st === 'play'); for (let a = 0; a < L2.length; a++) { for (let c = a + 1; c < L2.length; c++) collide(L2[a], L2[c]); if (S.cap) collide(L2[a], S.cap); }
      if (S.cap) { const c = S.cap; step(c, STEP, S.T, S.cl, nop, M); if (c.y > M.cap.top && !c.hit) { c.hit = true; N('captive'); RU.on('captive', 0, c); snd.tone(.06, note(5), .25, { type: 'triangle' }); snd.noise(.06, 900, .05, { type: 'bandpass', q: 2 }); } else if (c.y < M.cap.top - .02) c.hit = false; }
    }
    const sp = S.spin; if (Math.abs(sp.w) > .1) { const a0 = sp.a; sp.a += sp.w * dt; sp.w *= Math.exp(-dt * 1.3); if (Math.floor(sp.a / Math.PI) !== Math.floor(a0 / Math.PI)) { add(100, 20); if (RU.on) RU.on('spin', 0, null); snd.tone(.018, 2600 + R() * 300, .02, { type: 'triangle' }); } } else sp.w = 0;
    if (on() && time - lastSend > 1 / 15) send();
    if (on() && S.score[S.turn] !== S.shown && time - (S.shownT || 0) > .12) { S.shown = S.score[S.turn]; S.shownT = time; bar(); }
    if (!on() && !S.balls.length && S.after <= 0) S.after = .8;
  }
  /* ---------- the picture ---------- */
  function slab(pts, z0, z1, col) {   /* a flat shape with walls: its top and sides, shaded flat */
    const a = [], n = [], c = [], i = [], cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, b0 = 0; a.push(cx, cy, z1); n.push(0, 0, 1); c.push(...col);
    pts.forEach(p => { a.push(p[0], p[1], z1); n.push(0, 0, 1); c.push(...col); }); for (let k = 0; k < pts.length; k++) i.push(b0, 1 + k, 1 + (k + 1) % pts.length);
    for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, s = a.length / 3; for (const [x, y, z] of [[p[0], p[1], z0], [q[0], q[1], z0], [p[0], p[1], z1], [q[0], q[1], z1]]) { a.push(x, y, z); n.push(nx, ny, .25); c.push(...col); } i.push(s, s + 1, s + 2, s + 2, s + 1, s + 3); }
    return { a, n, c, i };
  }
  const F0 = GEO.flippers[0], bat = (f, sh) => { const r0 = f.r0 - sh, r1 = f.r1 - sh, ph = Math.asin((f.r0 - f.r1) / f.len), e = H90 + ph, o = []; for (let k = 0; k <= 12; k++) { const t = -e + 2 * e * k / 12; o.push([f.len + r1 * Math.cos(t), r1 * Math.sin(t)]); } for (let k = 0; k <= 14; k++) { const t = e + (Math.PI - 2 * ph) * k / 14; o.push([r0 * Math.cos(t), r0 * Math.sin(t)]); } return o; };
  /* the ball is a mirror. Seen from the one place the camera stands, what it mirrors hardly changes, so it is painted in once: the dark room and the lamp above, the backbox glowing at the far end, the rails round it, the lacquered field below */
  function chrome(x, y, z) {
    const e = [0, -.361, .932], nv = x * e[0] + y * e[1] + z * e[2], r = [2 * nv * x - e[0], 2 * nv * y - e[1], 2 * nv * z - e[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], pw = (d, k) => Math.pow(Math.max(0, d), k), c = [0, 0, 0], ad = (k, w) => { for (let j = 0; j < 3; j++) c[j] += k[j] * w; };
    if (r[2] >= 0) { const t = Math.min(1, r[2] * 1.6); ad([.40, .33, .36], 1 - t); ad([.10, .09, .12], t); ad([1.0, .5, .95], Math.max(0, r[1]) * Math.exp(-Math.pow((r[2] - .3) / .2, 2)) * .9); ad([.9, .6, .25], pw(-r[1], 2) * Math.exp(-Math.pow(r[2] / .12, 2)) * .5);
      ad([2.6, 2.4, 2.2], pw(dot(r, [0, .75, .66]), 90)); ad([1.2, 1.15, 1.1], pw(dot(r, [0, -.24, .97]), 18)); ad([1.4, .5, .4], pw(dot(r, [-.42, .82, .39]), 200)); ad([.5, .7, 1.5], pw(dot(r, [.42, .82, .39]), 200)); }
    else { const t = Math.min(1, -r[2] * 2.2), a = Math.atan2(r[1], r[0]); ad([.30, .24, .28], 1 - t); ad([.04, .06, .15], t); ad([.28, .14, .45], t * pw(Math.sin(a * 9), 4) * .5); ad([.5, .12, .3], t * pw(Math.cos(a * 3 + 1), 6) * .35); }
    return [c[0] * 1.15, c[1] * 1.15, c[2] * 1.18, .05];
  }
  const batM = G.mesh(join(slab(bat(F0, .0022), .004, .021, [.94, .92, .88, .25]), slab(bat(F0, 0), .006, .017, [.72, .05, .08, .55]), lathe([[.0045, .021, [.85, .85, .88, .08]], [.0045, .024, [.85, .85, .88, .08]], [0, .025]], 16)));
  const ballM = G.mesh(globe(4, chrome)), tgtM = G.mesh(crate(.003, .016, .012, [1, .42, .12, .35])), spinM = G.mesh(join(crate(.0245, .0012, .0095, [.86, .82, .70, .2]), crate(.02, .0014, .0025, [.9, .3, .2, .3], [0, 0, -.004])));
  const plungeM = G.mesh(lathe([[.0035, 0, [.85, .85, .88, .1]], [.0035, .046, [.08, .08, .08, .6]], [.0085, .047, [.08, .08, .08, .6]], [.0085, .054, [.08, .08, .08, .6]], [0, .055]], 20)), postM = G.mesh(join(lathe([[.0042, 0, [.85, .85, .88, .1]], [.0042, .028, [.85, .85, .88, .1]], [0, .03]], 16), lathe([[.0045, .008, [.9, .88, .84, .6]], [.0078, .009, [.9, .88, .84, .6]], [.0078, .015, [.9, .88, .84, .6]], [.0045, .016]], 20)));
  const ZQ = [0, 0, 0, 1], Y2Z = qAxis(1, 0, 0, -H90);
  const pL = RM.pic(-.25, -.02, 0), pR = RM.pic(.29, -.02, 0), pT = RM.pic(.02, 1.09, 0), pB = RM.pic(.02, -.075, .012), pF = RM.pic(.02, -.145, .075), pK = RM.pic(.02, 1.15, .07);
  const pLo = RM.pic(.02, -.055, 0); let fol = null, lookT = 0;
  function look() {
    const I = U.ins, W = G.W, Hh = G.H, w = W - I.l - I.r; let s, cy;
    if (!U.side && Hh > W) { s = w / (pR[0] - pL[0]) * .985; const t = I.t + (on() ? 64 : 6), b = I.b + 6, span = (pT[1] - pB[1]) * s; cy = span <= Hh - t - b ? (t + Hh - b) / 2 + s * (pT[1] + pB[1]) / 2 : Hh - b + s * pB[1]; }
    else { s = (Hh - I.t - I.b - 6) / (pK[1] - pF[1]); const full = s; cy = (I.t + Hh - I.b) / 2 + s * (pK[1] + pF[1]) / 2;
      if (on()) {   /* bigger than the window is high: the view stays on the ball, and is down at the flippers before it is */
        s = Math.max(s, Math.min(s * 1.62, (w - (U.side ? 2 * clamp(W * .1, 78, 124) + 24 : 12)) / (pR[0] - pL[0]))); const far = farTurn() && farB.length ? farB.map(p => ({ x: p[0], y: p[1], vy: 0 })) : null, T = far || live().filter(b => b.st === 'play' || b.st === 'ramp'), dt = clamp(time - lookT, 0, .05); lookT = time;
        const y = T.length ? Math.min(...T.map(b => b.y + clamp(b.vy || 0, -1.4, .6) * .16)) : S.phase === 'play' ? .1 : .5, v = (t => t * t * (3 - 2 * t))(clamp((y - .27) / .42, 0, 1)), lo = Hh - I.b - 4 + s * pLo[1], hi = I.t + (U.side ? 8 : 62) + s * pT[1], want = s <= full * 1.03 ? cy : mix(lo, hi, v); fol = fol == null || Math.abs(fol - want) > Hh ? want : mix(fol, want, 1 - Math.exp(-dt * (want < fol ? 6.5 : 3.6))); cy = fol;
      } else fol = null; }
    s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)); const k = shake * shake, jx = k * 5 * Math.sin(time * 47), jy = k * 3 * Math.sin(time * 61 + 1);
    RM.look(s, clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx) + jx, clamp(cy, Hh - s * CAM.ty, s * CAM.ty) + jy, 0);
  }
  /* the parts the lit picture lights: inserts, bumper caps, the slingshot plastics; each a box in the world. And where the live parts stand */
  let ELS = [], TG = [], SPN = null;
  function build() {
    ELS = [];
    for (const [id, sh, x, y, s] of M.g.ins) { const hx = sh === 'oval' ? 2.3 * s : s * 1.45, hy = sh === 'oval' ? 1.2 * s : s * 1.45; ELS.push({ id, b: [x - hx, y - hy, x + hx, y + hy, 0, .0015] }); }
    M.bumpers.forEach((p, i) => ELS.push({ id: 'bmp' + i, b: [p.x - p.r - .009, p.y - p.r - .009, p.x + p.r + .009, p.y + p.r + .009, 0, .056] }));
    M.g.slings.forEach((s, i) => { const T = [s.a, s.b, s.c], cx = (T[0][0] + T[1][0] + T[2][0]) / 3, cy = (T[0][1] + T[1][1] + T[2][1]) / 3, X = T.map(p => cx + (p[0] - cx) * 1.42), Y = T.map(p => cy + (p[1] - cy) * 1.42); ELS.push({ id: 'sl' + i, b: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), 0, .038] }); });
    TG = M.targets.map(t => pose([(t.a[0] + t.b[0]) / 2 - t.n[0] * .0032, (t.a[1] + t.b[1]) / 2 - t.n[1] * .0032, .012], qAxis(0, 0, 1, Math.atan2(t.dy, t.dx) - H90)));
    SPN = M.g.spinner ? [(M.g.spinner.a[0] + M.g.spinner.b[0]) / 2, M.g.spinner.a[1]] : null;
  }
  function lv(id, k) {
    const f = flash[id] || 0;
    if (!on() || S.phase === 'free') { const ord = ELS.findIndex(e => e.id === id); return Math.max(f, ((time * 6 + ord * .37) % 4) < 1 ? .9 : 0); }
    if (farTurn()) return id.startsWith('bmp') ? Math.max(f, k * .3) : f;
    const r = RU.lv ? RU.lv(id, k) : undefined; return Math.max(f, r == null ? (id.startsWith('bmp') ? k * .3 : 0) : r);
  }
  function scissor(b) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const x of [b[0], b[2]]) for (const y of [b[1], b[3]]) for (const z of [b[4], b[5]]) { const p = G.at(x, y, z); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const gl = G.gl, kx = gl.drawingBufferWidth / G.W, ky = gl.drawingBufferHeight / G.H, X0 = Math.floor(x0 * kx), Y0 = Math.floor((G.H - y1) * ky); gl.scissor(X0, Y0, Math.ceil(x1 * kx) - X0, Math.ceil((G.H - y0) * ky) - Y0);
  }
  let farB = [];
  let bsK = '';
  /** how long a lost ball still comes back, shown where it would be lost */
  function saver() { const s = on() && S.phase === 'play' && S.launched && !S.tilted && !farTurn() ? S.save : 0, show = s > 0; if (bsv.hidden === show) bsv.hidden = !show; if (!show) { S.sv0 = 0; return; } S.sv0 = Math.max(S.sv0 || 0, s); const p = G.at(0, .047, 0), k = 'Ball save ' + Math.ceil(s); if (k !== bsK) { bsK = k; bsv.firstChild.textContent = k; bsv.classList.toggle('low', s < 4); } bsv.style.transform = `translate(${Math.round(p[0])}px,${Math.round(Math.min(p[1], G.H - U.ins.b - 22))}px) translate(-50%,-50%)`; bsv.style.setProperty('--s', (s / S.sv0).toFixed(3)); }
  function draw(m) {
    if (!U.layout()) return; look(); saver(); const k = kick, g = .62 + .28 * k + .12 * (m.bass || 0) + .45 * gi + (S.dropT > 0 ? .12 * blink(2) : 0), X = pics(M);
    G.begin(); const O = { maskTex: X.mask, team: U.looks(), glowTex: X.glow, glow: g, lamp: .03 * k, nearTex: X.near, near: 1, X: M.near || NEAR }; G.plate(X.base, RM.A, RM.B, O);
    if (X.lit.ok) { const gl = G.gl; gl.enable(gl.SCISSOR_TEST); for (const e of ELS) { const a = lv(e.id, k); if (a < .03) continue; scissor(e.b); G.plate(X.base, RM.A, RM.B, Object.assign({}, O, { nearTex: X.lit, near: a })); } gl.disable(gl.SCISSOR_TEST); }
    const far = farTurn() && S.far, balls = far ? farB : S.balls.map(b => [b.x, b.y, b.st === 'held' ? -.02 : b.z || 0]), cap = far ? (S.far.c || (M.cap && [M.cap.x, M.cap.y])) : S.cap && [S.cap.x, S.cap.y];
    if (far) { const want = S.far.b; if (farB.length !== want.length) farB = want.map(p => p.slice()); else farB.forEach((p, i) => { for (let j = 0; j < 3; j++) p[j] = mix(p[j], want[i][j], .35); }); }
    for (const [x, y, z] of cap ? balls.concat([[cap[0], cap[1], 0]]) : balls) { if (y < APRON - .002 && x < .243 || z < 0) continue; G.flat(x + .003 + z * .25, y - .004 - z * .3, .0006, BR * 1.2, BR * 1.15, [0, 0, 0], .55 - z * 2, 'shade'); }
    oddShadows(); if (S.T.mid) G.flat(.003, .0695, .0006, .012, .011, [0, 0, 0], .55, 'shade'); G.flush(); G.solid();
    G.lights = [[.02, .45, 1.9, 1.5, [3.6, 3.3, 3.0]], [-1.6, .3, 1.6, 2, [1.1, 1.2, 1.5]], [-.5, 1.6, .9, .3, [1.5, 1.4, 1.3]], [0, .17, .09, .01, [.06 * (1 + gi + k), .045, .03]], [.02, .86, .1, .01, [.06, .045, .03]]]; G.sky = [.62, .55, .6]; G.gnd = [.05, .05, .12];
    M.flippers.forEach((f, i) => G.draw(batM, pose([f.x, f.y, 0], qAxis(0, 0, 1, S.T.fl[i].a)), { shine: .9 }));
    TG.forEach((p, i) => { if (S.T.up[i]) G.draw(tgtM, p, { shine: .8 }); });
    if (SPN) { const sp = S.spin, sa = qAxis(1, 0, 0, sp.a), sc = qRot(sa, [0, 0, -.0105]); G.draw(spinM, pose([SPN[0] + sc[0], SPN[1] + sc[1], .03 + sc[2]], sa), { shine: 1 }); }
    G.draw(plungeM, pose([LANE_X, LANE_Y - BR - .055 - S.pull * .03, .0095], Y2Z), { shine: 1.1 });
    if (S.T.mid) G.draw(postM, pose([0, .0735, 0], ZQ), { shine: 1 }); oddDraw(); if (S.T.post) for (const s of [-1, 1]) G.draw(postM, pose([s * .222, .345, 0], ZQ), { shine: 1 });
    G.flush(); G.lights = []; G.sky = G.gnd = [1, 1, 1]; G.solid(); const bt = 1 + .12 * k + .3 * gi;
    for (const [x, y, z] of balls) { if (y < APRON - .002 && x < .243) continue; const sunk = z < 0; if (on() && half()) { const c = S.own ? [.62, .92, 1.45] : [1.5, .95, .55]; G.draw(ballM, pose([x, y, BR + (sunk ? -.011 : z)], ZQ, BR), { shine: 0, tint: c.map(v => v * bt) }); continue; } G.draw(ballM, pose([x, y, BR + (sunk ? -.011 : z)], ZQ, BR), { shine: 0, tint: sunk ? [.45, .45, .5] : [bt, bt, bt] }); }
    if (cap) G.draw(ballM, pose([cap[0], cap[1], BR], ZQ, BR), { shine: 0, tint: [bt, bt, bt] });
    G.flush();
  }
  /* ---------- your hands: the left and right of the screen flip; pull down on the right to plunge; a quick swipe up nudges ---------- */
  const cv = U.cv, ptr = new Map(), waiting = () => S.balls.find(b => b.st === 'lane' && b.auto == null);
  function flip(i, d) {
    const st = S.T.fl[i]; if (d && !st.on && !S.tilted) { snd.noise(.05, 1100, .035, { type: 'bandpass', q: 1.5 }); snd.tone(.025, 140, .05, { type: 'triangle', to: 70 }); if (RU.flip) RU.flip(i); }
    st.on = d && !S.tilted; if (U.touch && d && navigator.vibrate) navigator.vibrate(6);
  }
  /** a flipper key, button or finger. In One flipper each, against the computer or with it, both hands work the left one */
  const held = [false, false], press = (i, d) => { if (half() && !local2()) { held[i] = d; flip(0, held[0] || held[1]); } else flip(i, d); }, let_ = () => { const b = waiting(); if (b && mine()) launch(b, Math.max(.15, S.pull)); S.pulling = false; };
  /* the mouse: its left button is the left flipper, its right button the right one; with a ball on the plunger, holding either pulls it */
  const mb = {}; cv.addEventListener('mousedown', e => { if (e.button === 1 || !mine() || e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; e.preventDefault(); if (U.touch) { U.touch = false; bar(); } snd.wake(); if (waiting() && !live().length) { S.pulling = true; S.pull = 0; mb.pull = 1; return; } const i = e.button ? 1 : 0; mb[i] = 1; press(i, true); });
  const mup = e => { if (!cv.isConnected) return removeEventListener('mouseup', mup); if (mb.pull) { mb.pull = 0; let_(); } const i = e.button ? 1 : 0; if (mb[i]) { mb[i] = 0; press(i, false); } }; addEventListener('mouseup', mup); cv.addEventListener('contextmenu', e => { if (on()) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    if (e.button || !mine() || e.pointerType === 'mouse') return; const [x, y] = U.spot(e), was = U.touch; U.touch = true; if (was !== U.touch) bar(); snd.wake();
    const b = waiting(), p = { x0: x, y0: y, t0: performance.now(), kind: b && !live().length && x > G.W / 2 ? 'plunge' : x < G.W / 2 ? 0 : 1 }; ptr.set(e.pointerId, p);
    if (p.kind === 'plunge') { S.pulling = false; S.pull = 0; } else press(p.kind, true); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault();
  });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p || !mine()) return; const [x, y] = U.spot(e); if (p.kind === 'plunge') S.pull = clamp((y - p.y0) / (G.H * .2), 0, 1); else if (!p.nudged && p.y0 - y > 55 && performance.now() - p.t0 < 320) { p.nudged = true; nudge(clamp((x - p.x0) / 80, -1, 1)); } });
  const lift = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.kind === 'plunge') { const b = waiting(); if (b && mine()) launch(b, S.pull < .04 ? .72 : S.pull); else S.pull = 0; } else if (![...ptr.values()].some(q => q.kind === p.kind)) press(p.kind, false); };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  const KL = ['a', 'z', 'arrowleft', 'shift'], KR = ['d', 'm', '/', 'arrowright'], KP = [' ', 'enter', 'arrowdown', 's'], KN = ['arrowup', 'w', 'n'];
  function key(e) {
    const k = e.key.toLowerCase(); if (!mine()) return false;
    if (KL.includes(k) && (k !== 'shift' || e.code === 'ShiftLeft')) { press(0, true); return true; } if (KR.includes(k) || k === 'shift') { press(1, true); return true; }
    if (KP.includes(k)) { if (!e.repeat && waiting()) { S.pulling = true; S.pull = 0; } return true; } if (KN.includes(k)) { if (!e.repeat) nudge(0); return true; } return false;
  }
  const onUp = e => { if (!U.root.isConnected) return removeEventListener('keyup', onUp, true); const k = e.key.toLowerCase(); if (KL.includes(k) && (k !== 'shift' || e.code === 'ShiftLeft')) press(0, false); else if (KR.includes(k) || k === 'shift') press(1, false); else if (KP.includes(k) && S.pulling) let_(); };
  addEventListener('keyup', onUp, true);
  /* the machine you played last, once its code is here; the others fetched in the background */
  const pick = keep.get('pinball-machine'); machine(MACH[pick] ? pick : 'backbeat'); ['horizon', 'cove'].forEach(id => fetchM(id));
  return U.api({ T: { get S() { return S; }, get M() { return M; }, stat, machine: id => machine(id, true), launch: p => { const b = waiting(); if (b) launch(b, p); }, flip, nudge, A }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(); tick(dt, m); draw(m); }, ready: () => { const X = pics(M); return X.base.ok && X.glow.ok && X.near.ok; },
    join(st, i) { U.seat(st, i); S = fresh(); load(st); },
    hear(m) {
      if (m.k === 'pos' && farTurn() && Array.isArray(m.b)) { S.far = { b: m.b.slice(0, 5).map(p => [0, 1, 2].map(j => clamp(+p[j] || 0, -1, 2))), c: Array.isArray(m.c) ? [clamp(+m.c[0] || 0, -1, 1), clamp(+m.c[1] || 0, -1, 2)] : null, f: [m.f && m.f[0] ? 1 : 0, m.f && m.f[1] ? 1 : 0] }; if (Array.isArray(m.t)) S.T.up = S.T.up.map((u, i) => !!m.t[i]); S.score[S.turn] = clamp(+m.s || 0, 0, 1e9); if (m.d) S.dropT = Math.max(S.dropT, .3); if (typeof m.q === 'string') { if (!S.br || (m.w | 0) !== S.walls) { S.walls = clamp(m.w | 0, 0, 99); wall(S.walls); } S.br.forEach((b, i) => { if (b.on && m.q[i] === '0') { b.on = false; smash(b); } else b.on = m.q[i] === '1'; }); } if (Array.isArray(m.h)) { S.cat = S.cat || newCat(); const h = m.h.map(v => clamp(+v || 0, -9, 99)), c = S.cat; Object.assign(c, { x: mix(c.x, h[0], .5), y: mix(c.y, h[1], .5), a: h[2], h: h[3], paw: h[4], px: h[5], py: h[6], side: h[7] < 0 ? -1 : 1, tl: time }); } if (Array.isArray(m.l)) m.l.slice(0, 16).forEach(id => { if (typeof id === 'string' && /^[a-zA-Z]+\d?$/.test(id)) F(id); }); bar(); }
      else if (m.k === 'ball' && U.who[m.i] && U.who[m.i].far) { S.score[m.i] = clamp(+m.score || 0, 0, 1e9); S.ball[m.i] = clamp(m.ball | 0, 0, BALLS); S.far = null; farB = []; S.phase = 'between'; S.after = 1.9; bar(); }
      else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'between') S.wait = m.st; else { U.seat(m.st, 1); load(m.st); } }
    } });
}
return { create, add, frame, topLanes, arc, GEO, MACH, step, parts, flipStep, BR, D, R, clamp };
})();
if (typeof module !== 'undefined') { module.exports = Pinball; if (require.main === module && process.argv[2] === 'geo') { const id = process.argv[3]; if (id && id !== 'backbeat') require('./pinball-' + id + '.js'); console.log(JSON.stringify(id && id !== 'backbeat' ? Pinball.MACH[id].geo : Pinball.GEO)); } }
