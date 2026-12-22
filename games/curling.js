'use strict';
/* Curling at the club rink, for the Games tab. games/curling-base.jpg is the rendered rink seen from high behind the hack, -glow.jpg its
   lamps alone (they breathe with the music), -near.jpg the far house sharper, -mask.jpg where the ring colors you pick go.
   Pull back and let go to throw: how far back is the weight, the way you pull the line, the button at the side the way it curls. Then
   rub the ice ahead of the stone to sweep it: a swept stone runs farther and straighter. Four ends of four stones each: against the
   computer, two people on this phone, a friend at the party on theirs, or alone (land stones in the house for points). With a mouse or the
   keys you pick the spot, hold, and let go in the gold. The odd games (MODES) put other things on the ice: holes, snow, penguins, gates.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/curling.py. */
const Curling = (() => {
const { clamp, mix, ease, pose, qAxis, qMul, qRot, qTurn, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -10, 24], at: [0, 11, 0], up: [0, 0, 1], tx: .25, ty: .43 }, NEAR = [.37528, .19331, .24943, .10235];
const XS = 2.3, YH1 = 16, YT = 22.4, YB = 24.23, RING = [1.83, 1.22, .61, .15], SR = .145, Y0 = -.6;
const A0 = .55, CK = .2, SWK = .15, E = .88, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const MODES = [['classic', 'Curling', 'Four ends. Closest to the middle counts'], ['holes', 'Ice fishing', 'Six holes in the ice. Slide a stone into one before it’s taken', 'here'], ['snow', 'Snowballs', 'They grow as they roll, and swallow what they hit', 'here'], ['pen', 'Penguins', 'They have moved into the rings. Move them out', 'here'], ['slalom', 'Slalom', 'Steer one stone through the gates and onto the rings', 'here']];
const CARD = { keys: [['← → ↑ ↓', 'Pick the spot'], ['Hold Space', 'Throw. Let go while the bar is in the gold'], ['C', 'Curl the other way'], ['W', 'Stop on the spot, or hit hard and go through it'], ['Hold S', 'Sweep the stone as it slides (Space works too)']],
  mouse: [['Point', 'Pick the spot the stone should reach'], ['Hold and let go', 'Throw when the bar is in the gold'], ['Hold as it slides', 'Sweep']],
  touch: [['Pull back, let go', 'Throw. Farther back is harder, and pulling sideways turns the line', 'pull'], ['Tap the curl button', 'Curl left or right', 'tap'], ['Rub ahead of the stone', 'Sweep it', 'drag']] };
const HOWS = { classic: { goal: 'Slide stones down the ice and leave yours closest to the middle of the rings. Each end, only the team with the closest stone scores: one for every stone nearer than the other team’s best.', tips: ['A swept stone runs farther and curls less. Sweep the ones that look light, leave the heavy ones alone.', 'Stones curl as they slow down, so they can come in behind another one.', 'The one who throws last in an end has the hammer. It’s a big help.'] },
  holes: { goal: 'There are holes in the ice. A stone that comes to one slowly drops in and scores: one to five points, by the flag. Then the hole freezes over.', tips: ['Each hole takes one stone, so the best ones go first.', 'Too fast and it slides right over.', 'Stones that stop on the ice stay there. Knock yours in later, or use them as a wall.', 'A stone you knock in counts for the one who threw that stone.'] },
  snow: { goal: 'You throw snowballs, and they grow as they roll. At the end of each end, all your snow inside the rings is weighed, and that’s your score.', tips: ['Hit a ball of about your size, or smaller, and yours swallows it. It doesn’t matter whose it was.', 'Hit a much bigger one and it swallows you.', 'A hard throw smashes whatever it hits, and itself. That’s how you get rid of a giant.'] },
  pen: { goal: 'Penguins have settled on the rings. Every one you knock off the rings is a point. They walk back, so keep at it.', tips: ['Hard throws do more here. One penguin can take the next one along.', 'Off the back or the side of the ice counts double, and that one doesn’t come back this end.', 'They like the middle. Wait for them to bunch up.'] },
  slalom: { goal: 'One stone, six gates. Steer it as it slides, a point for each gate, then up to five more for where it stops on the rings.', keys: [['Hold Space', 'Throw. In the gold it stops on the rings'], ['← →', 'Steer (A D too)']], mouse: [['Hold and let go', 'Throw when the bar is in the gold'], ['Move left or right', 'Steer toward the pointer']], touch: [['Pull back, let go', 'Throw', 'pull'], ['Slide as it goes', 'Steer toward your finger', 'drag']], tips: ['Look one gate ahead, and start turning early.', 'A pole you touch slows you down, and the gate doesn’t count.'] } };
const RULE = { classic: [4, 4], holes: [3, 4], snow: [3, 3], pen: [3, 4], slalom: [4, 1] };   /* ends, and stones each in an end */
/* the challenge, for everyone on the ice: f the ice's drag (lower runs farther), c how much a stone curls, see (Easy shows where it will
   stop), tire (sweeping wears you out), vary (the ice changes from end to end), swp how much sweeping does */
const CHL = [{ f: 1, c: .5, see: 1, tire: 0, vary: 0, swp: 1.25 }, { f: 1, c: 1, see: 0, tire: 0, vary: 0, swp: 1 }, { f: .86, c: 1.35, see: 0, tire: 0, vary: 0, swp: 1 }, { f: .86, c: 1.35, see: 0, tire: 1, vary: 1, swp: 1 }];
const LV = { easy: { v: .045, x: .32, sw: .55, take: .35 }, normal: { v: .022, x: .16, sw: .85, take: .7 }, hard: { v: .011, x: .075, sw: 1, take: .9 } };   /* the computer: weight and line, give or take; how well it sweeps; how often it knocks you out */
const HAND = [[.72, .07, .05, .3], [.92, .68, .08, .3]];   /* the handles: red, yellow */
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };
const gauss = () => (R() + R() + R() + R() - 2) * .87;
/** the weight, 0…1 on the pull, to the speed the stone leaves the hand: most of the pull is the soft weights a draw wants */
const speed = w => w <= .75 ? mix(3.6, 5.6, w / .75) : mix(5.6, 7.6, (w - .75) / .25), weightOf = v => v <= 5.6 ? clamp((v - 3.6) / 2 * .75, 0, .75) : clamp(.75 + (v - 5.6) / 2 * .25, .75, 1);
/** one step of the ice for what moves on it: drag, the curl (more as it slows), sweeping, knocks. hit(a, b, v) hears the knocks; meet(a, b, v), if there
    is one, may settle a meeting its own way (snowballs). A thing may have its own size r, weight m and drag f. */
function step(st, dt, ice, hit, meet) {
  for (const s of st) {
    if (!s.mv) continue; const v = Math.hypot(s.vx, s.vy), sw = s.sw || 0; if (v < .003) { s.mv = false; s.vx = s.vy = 0; continue; }
    const ux = s.vx / v, uy = s.vy / v, nv = v - A0 * ice.f * (s.f || 1) * (1 - SWK * sw) * dt; if (nv <= 0) { s.mv = false; s.vx = s.vy = 0; continue; }
    const ac = s.s * CK * ice.c * (1 - .55 * sw) / (v + .3), wx = ux + uy * ac * dt / nv, wy = uy - ux * ac * dt / nv, wl = Math.hypot(wx, wy);
    s.vx = wx / wl * nv; s.vy = wy / wl * nv; s.x += s.vx * dt; s.y += s.vy * dt; s.a += (s.s || .15) * (.8 + .3 * v) * dt;
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = st[i], b = st[j]; if (a.out || b.out || a.sunk || b.sunk || !a.mv && !b.mv) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rr = (a.r || SR) + (b.r || SR); if (d >= rr || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (meet && meet(a, b, vr)) continue; const ma = 1 / (a.m || 1), mb = 1 / (b.m || 1), o = (rr - d) / (ma + mb); a.x -= nx * o * ma; a.y -= ny * o * ma; b.x += nx * o * mb; b.y += ny * o * mb; if (vr <= 0) continue;
    const j2 = (1 + E) / (ma + mb) * vr; a.vx -= j2 * nx * ma; a.vy -= j2 * ny * ma; b.vx += j2 * nx * mb; b.vy += j2 * ny * mb; a.mv = b.mv = true; a.hit = b.hit = true; a.s *= .4; b.s = 0; if (hit) hit(a, b, vr);
  }
  for (const s of st) if (!s.out && !s.sunk && (Math.abs(s.x) > XS - SR || s.y > YB + SR)) { s.out = 1; s.mv = Math.abs(s.x) <= XS - SR; if (!s.mv) { s.vx = s.vy = 0; } }
}
/* Things that aren't stones on ice. A hole takes a stone that spends half a second over it; a slalom stone heads where it's told */
const wet = (s, H, dt) => { for (const h of H) if (Math.hypot(s.x - h.x, s.y - h.y) < h.r) { s.dip = (s.dip || 0) + dt; return s.dip > .5 || !s.mv ? h : null; } s.dip = 0; return null; };
const turnTo = (s, want, dt) => { const v = Math.hypot(s.vx, s.vy); let h = Math.atan2(s.vx, s.vy); h += clamp(clamp(want, -.72, .72) - h, -2.7 * dt, 2.7 * dt); s.vx = v * Math.sin(h); s.vy = v * Math.cos(h); if (Math.abs(s.x) > XS - SR - .03) { s.x = Math.sign(s.x) * (XS - SR - .03); if (s.vx * s.x > 0) { s.vx *= -.4; return true; } } return false; };
/** the way to the next gate, for a stone that steers itself; miss: how far off the middle of each gate it goes */
const toGate = (s, gates, miss) => { const i = gates.findIndex(g => g.y > s.y + .1), g = gates[i]; return g ? Math.atan2(g.x + (miss ? miss[i] : 0) - s.x, Math.max(.5, (g.y - s.y) * .62)) : Math.atan2(-s.x, 1.6); };
/** a stone alone from the hand: where it stops, and where it is as it crosses y = at (for aiming at a stone). o: f its drag, holes, gates to steer through, dt */
function alone(v, xt, s, ice, at, o = {}) {
  const l = Math.hypot(xt, YT - Y0), st = [{ x: 0, y: Y0, vx: v * xt / l, vy: v * (YT - Y0) / l, s, a: 0, mv: true, f: o.f }], dt = o.dt || 1 / 60, path = []; let cross = null, n = 0, sunk = null;
  while (st[0].mv && n++ < 2400) { const p = st[0]; if (o.gates) turnTo(p, toGate(p, o.gates), dt); step(st, dt, ice); if (o.holes && (sunk = wet(p, o.holes, dt))) break; if (at != null && cross == null && p.y >= at) cross = p.x; if (n % 6 === 0) path.push([p.x, p.y]); if (p.out) break; }
  return { x: st[0].x, y: st[0].y, cross, path, sunk, out: !!st[0].out };
}
const ringPts = d => d < RING[3] + SR ? 5 : d < RING[2] + SR ? 3 : d < RING[1] + SR ? 2 : d < RING[0] + SR ? 1 : 0;

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'curling', short: q => { RULE.classic[0] = q ? 2 : 4; }, name: 'Curling', challenge: 'Easy curls gently and shows where the stone will stop; Hard is keener ice that curls more; Pro changes the ice every end, and sweeping wears you out.', modes: MODES, practice: 'Practice, no limit', lesson: () => LSN(), get how() { const g = U && (U.on() ? S.gm : U.mod); return { ...CARD, ...(HOWS[g] || HOWS.classic) }; }, onChallenge: () => { if (S && (S.phase === 'free' || S.phase === 'over')) { S.cl = CHL[U.ch()]; S.ice = iceFor(S.cl, 0); } bar(); },
    looksTitle: 'Ring colors', looks: [['Classic', '#1F4FA8', '#B81F24', '#FF6A3D'], ['Evergreen', '#1E6B3A', '#C9A14A', '#FFB070'], ['Crimson', '#9E1B22', '#22345E', '#FF5A5A'], ['Gold rush', '#B8861E', '#1E3A6E', '#FFD27A'], ['Teal', '#1F7A7A', '#E07A2A', '#7AF0FF'], ['Plum', '#5B2A5E', '#D9A441', '#FF9BD0'], ['Slate', '#3A4250', '#C8442A', '#9FD0FF']],
    cpu: 'Against the computer:', solo: 'On your own, for points', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#F2F6FA', pt2: '#B8C6D6', pbg: '12,18,28', pac: '#E8B04A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} ${S.gm === 'snow' ? 'kg of snow' : 'points'} from ${S.E * S.P} stones${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = `.curling .pl small{font-variant-numeric:tabular-nums}.curling.up.ms .ht{bottom:calc(var(--ib,0px) + 176px)}.curling.up .ht{bottom:calc(var(--ib,0px) + 84px);max-width:calc(100% - 40px)}.curling:not(.up) .ht{max-width:calc(100% - 350px)}.curling.low .ht{left:calc(var(--il,0px) + 12px);bottom:calc(var(--ib,0px) + 8px);translate:none;max-width:calc(100% - 200px)}
.curling .cw{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 70px);padding:7px 16px;border-radius:20px;background:rgba(var(--pbg),.86);color:var(--pt1);font-size:15px;font-weight:650;pointer-events:none;white-space:nowrap}.curling:not(.up) .cw{bottom:calc(var(--ib,0px) + 106px)}
.curling .cu{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 12px);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border-radius:24px;border:0;background:rgba(var(--pbg),.86);color:var(--pt1);font:inherit;font-size:15px;font-weight:650}
.curling .wt{right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 64px)}.curling .cu:focus-visible{outline:2px solid var(--pac)}
.curling .cu svg{width:24px;height:24px}.curling .cu[data-s="-1"] svg:first-child{scale:-1 1}`; U.root.append(st);
  const cw = document.createElement('div'), cu = document.createElement('button'); cw.className = 'cw'; cw.hidden = true; cu.className = 'cu'; cu.type = 'button'; cu.hidden = true; cu.setAttribute('aria-label', 'Which way the stone curls');
  const wt = document.createElement('button'); wt.className = 'cu wt'; wt.type = 'button'; wt.hidden = true; wt.setAttribute('aria-label', 'Stop on the spot, or hit hard and go through it');
  U.root.append(cw, cu, wt);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'curling-base.jpg'), glow = G.texture(B + 'curling-glow.jpg'), mask = G.texture(B + 'curling-mask.jpg'), near = G.texture(B + 'curling-near.jpg');
  // ---- the stones and the brooms, made of the painter's shapes
  const GR = [.30, .30, .32, .3], BAND = [.5, .5, .5, .6], CUP = [.17, .17, .19, .25];
  const stoneM = G.mesh(lathe([[0, 0, GR], [.07, 0, GR], [.115, .006, GR], [.135, .02, GR], [.143, .042, BAND], [.145, .057, BAND], [.143, .072, GR], [.135, .094, GR], [.115, .108, CUP], [.07, .114, CUP], [0, .114]], 44));
  const handM = HAND.map(c => G.mesh(join(crate(.021, .072, .015, c, [0, .02, .136]), crate(.017, .02, .026, c, [0, -.046, .124]), crate(.012, .012, .02, [.7, .7, .72, .15], [0, 0, .118]), lathe([[0, .114, [.7, .7, .72, .15]], [.03, .114, [.7, .7, .72, .15]], [.03, .118], [0, .118]], 16))));
  const PADC = [.10, .10, .12, .85];
  const broomM = c => G.mesh(join(crate(.15, .045, .018, PADC, [0, 0, .018]), crate(.13, .032, .022, c, [0, 0, .056]), move(turnX(lathe([[.013, 0, [.08, .08, .09, .3]], [.013, 1.25, [.08, .08, .09, .3]], [.016, 1.26, c], [.016, 1.4, c], [0, 1.41]], 12), .62), [0, 0, .07])));
  const broomMs = HAND.map(c => broomM([c[0] * .9, c[1] * .9, c[2] * .9, .4]));
  let warp = 1, tview = null, time = 0, flash = 0, T = .6, lastK = -9, drag = null, specks = [], marks = [], cam = null, rumble = 0, brushT = 0, sendT = 0, hint0 = true;
  const hand = { on: false, x: 0, y: 0, px: 0, py: 0, path: 0, raw: 0, keys: 0, m: false, dir: 0, st: '' };
  function iceFor(cl, end) { if (!cl.vary) return { f: cl.f, c: cl.c, word: '' }; const r = Math.abs(Math.sin(end * 12.9898 + (S ? S.seed : 1) * 78.233)) * 43758.5 % 1, r2 = Math.abs(Math.sin(end * 39.346 + (S ? S.seed : 1) * 11.135)) * 24634.6 % 1, f = cl.f * mix(.86, 1.16, r), c = cl.c * mix(.8, 1.35, r2); return { f, c, word: f < cl.f * .95 ? (c > cl.c * 1.1 ? 'keen and swingy' : 'keen') : f > cl.f * 1.06 ? 'frosty and slow' : c > cl.c * 1.12 ? 'swingy' : 'steady' }; }
  const fresh = () => { const cl = CHL[on() ? U.ch() : 1], gm = on() && RULE[U.run] ? U.run : 'classic', s = { gm, E: RULE[gm][0], P: RULE[gm][1], spots: [{ x: 0, y: YT }, { x: 0, y: YT }], hard: [gm === 'pen', gm === 'pen'], fr: { n: 0, ok: 0, run: 0, top: 0 }, lt: null, gain: 0, clean: 0, swept: 0, moved: false, holes: [], pens: [], gates: [], trail: [], drops: [], fish: [], phase: 'free', t: 0, end: 0, hammer: 1, thrown: [0, 0], score: [0, 0], ends: [], stones: [], cur: null, turn: 0, aim: { w: 0, xt: 0, s: 1 }, spin: [1, -1], stam: 1, cl, ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal', gm), seed: Math.floor(R() * 1e6), auto: 1, wait: 0, plan: null, msg: '' }; S = s; s.ice = iceFor(cl, 0); return s; }, on = () => U && U.on();
  const bkey = (k, g) => g === 'classic' ? 'curling-best-' + k : `curling-${g}-best-${k}`, best = (k, g) => +keep.get(bkey(k, g)) || 0; fresh();
  const solo = () => U.who.length < 2, me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  const canSweep = () => U.on() && S.phase === 'run' && S.cur && !S.cur.out && S.cur.mv && !U.open() && !(U.who[S.cur.team] || {}).cpu && !(U.who[S.cur.team] || {}).far;
  const first = () => 1 - S.hammer, nextUp = () => { if (solo()) return 0; const k = S.thrown[0] + S.thrown[1]; return k % 2 === 0 ? first() : S.hammer; }, endDone = () => !U.free && S.thrown.every((n, i) => i && solo() || n >= S.P);
  // ---- where to? The mouse and the arrow keys pick a spot on the ice; this works out the line, the weight, and how much of the bar is good
  const PC = .66, TOL = [.72, .6, .5, .42], RUN = [5.5, 6.5, 8, 9], FAST = 6.5, SNOW = 1.12; let SOL = { k: '' };
  const drag1 = () => S.gm === 'snow' ? SNOW : 1, hm = () => !U.touch && U.hm;
  function line(x, y, sp, hit, xt0) {   /* the throw that stops at x, y, or (hit) goes through it hard */
    const o = { f: drag1(), dt: 1 / 30, gates: S.gm === 'slalom' ? S.gates : null }, k = (YT - Y0) / (y - Y0); let v = hit ? FAST : Math.sqrt(2 * A0 * o.f * S.ice.f * (y - Y0)), xt = xt0 == null ? x * k - sp * .7 : xt0; if (o.gates) xt = 0;
    for (let i = 0; i < 8; i++) { const a = alone(v, xt, sp, S.ice, hit ? y : null, o); if (hit) { if (a.cross == null) break; xt += (x - a.cross) * k; if (Math.abs(x - a.cross) < .004) break; } else { v = clamp(v * Math.sqrt(clamp((y - Y0) / Math.max(.5, a.y - Y0), .5, 2)), 3, 8); if (o.gates) continue; xt += x - a.x; if (Math.abs(x - a.x) + Math.abs(y - a.y) < .01) break; } }
    return { v, xt: clamp(xt, -2.6, 2.6) };
  }
  function solve() {   /* a spot at the side may only be there for a stone that curls the other way: then that's how it's thrown */
    const q = solve1(); if (q.z || S.gm === 'slalom') return q; const s = S.aim.s; S.aim.s = -s; const o = solve1(); if (o.z) { S.spin[S.turn] = -s; bar(); return o; } S.aim.s = s; return solve1();
  }
  function solve1() {
    const A = S.aim, q = S.spots[S.turn], hit = S.hard[S.turn], k = [q.x.toFixed(3), q.y.toFixed(3), A.s, hit, S.gm, S.ice.f, S.ice.c, S.end, S.thrown[0], S.thrown[1], CHL.indexOf(S.cl)].join(); if (k === SOL.k) return SOL;
    const c = CHL.indexOf(S.cl), L = line(q.x, q.y, A.s, hit), a2 = 2 * A0 * drag1() * S.ice.f, v = hit ? p => FAST + (p - PC) * 2.8 : p => Math.sqrt(Math.max(9, L.v * L.v + a2 * (p - PC) * RUN[c])), o = { f: drag1(), dt: 1 / 30, holes: S.gm === 'holes' ? open1() : null, gates: S.gm === 'slalom' ? S.gates : null };
    const h = o.holes && !hit && o.holes.find(h => Math.hypot(h.x - q.x, h.y - q.y) < h.r), good = p => { const a = alone(v(p), L.xt, A.s, S.ice, hit ? q.y : null, o); return hit ? a.cross != null && Math.abs(a.cross - q.x) < [.13, .1, .075, .06][c] : h ? a.sunk === h : !a.sunk && Math.hypot(a.x - q.x, a.y - q.y) < (o.gates ? 1.1 : TOL[c]); };
    let z = null; if (good(PC)) { let a = PC, b = PC; while (a > .08 && good(a - .015)) a -= .015; while (b < .985 && good(b + .015)) b += .015; z = [a, b]; } return SOL = { k, v, xt: L.xt, z };
  }
  const spotTo = (x, y) => { const q = S.spots[S.turn]; q.x = clamp(x, -1.95, 1.95); q.y = clamp(y, YH1 + .4, YB - .1); };
  // ---- the odd games: what's on the ice, what it does, what it's worth
  const kg = s => Math.round(4.19 * s.r ** 3 * 400), inRings = s => Math.hypot(s.x, s.y - YT) < RING[0] + (s.r || SR);
  const open1 = () => S.holes.filter(h => !h.full);   /* a hole takes one stone, then it freezes over */
  const penguin = (x, y, al = 1) => ({ x, y, tx: x, ty: y, vx: 0, vy: 0, s: 0, a: 0, h: 0, mv: false, r: .17, m: .42, f: 2.7, st: 'walk', t: R() * 4, w: R() * 9, al, sc: 0, hop: 0 });
  function deal() {   /* an end's worth of holes, penguins or gates */
    const c = CHL.indexOf(S.cl), away = (a, x, y, d) => a.every(h => Math.hypot(h.x - x, h.y - y) > d(h)); S.trail = []; S.fish = []; S.drops = S.drops || [];
    if (S.gm === 'holes') { S.holes = []; for (const [pts, r] of [[5, .24], [3, .30], [3, .30], [2, .37], [2, .37], [1, .46]]) for (let i = 0; i < 300; i++) { const x = (R() - .5) * 3.3, y = 17.6 + R() * 5.8; if (away(S.holes, x, y, h => h.r + r + .34)) { S.holes.push({ x, y, r, pts, w: R() * 6, rip: 9 }); break; } } }
    if (S.gm === 'pen') { S.pens = []; for (let i = 0; i < 300 && S.pens.length < 9; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 1.55, x = Math.cos(a) * d, y = YT + Math.sin(a) * d; if (away(S.pens, x, y, () => .44)) S.pens.push(penguin(x, y)); } }
    if (S.gm === 'slalom') { const w = [1.16, 1, .86, .76][c]; let side = R() < .5 ? -1 : 1; S.gates = [4.4, 7.2, 9.9, 12.6, 15.3, 18].map((y, i) => { side = R() < .16 ? side : -side; return { x: side * mix(c > 1 ? .5 : .3, c > 1 ? 1.2 : 1, R()), y, w, c: i % 2, got: 0, b: [0, 0], bv: [0, 0] }; }); }
  }
  const point = (n, at) => { S.gain += n; S.score[S.cur.team] += n; bar(); if (at) puff(at.x, at.y, n); };
  const puff = (x, y, n) => { for (let i = 0; i < 6 + 3 * n; i++) specks.push({ x, y, vx: (R() - .5) * 2.4, vy: (R() - .5) * 2.4, t: 0, r: .007 + R() * .012 }); };
  const splash = (x, y, k) => { for (let i = 0; i < 16 * k; i++) { const a = R() * 6.283, v = (.3 + R()) * k; S.drops.push({ x, y, z: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.4 + R() * 2.2 * k, r: .012 + R() * .018, t: 0 }); } snd.noise(.16 * k, 900, .34, { type: 'lowpass', to: 260, atk: .01 }); snd.tone(.09 * k, 210, .28, { to: 80 }); };
  function meet(a, b, vr) {   /* two snowballs: the one that's moving eats anything up to a bit bigger than itself, else it's eaten. A hard one smashes both */
    if (S.gm !== 'snow') return false; if (vr > 2.5) { for (const q of [a, b]) { q.out = 1; q.gone = true; q.mv = false; for (let i = 0; i < 46; i++) { const t = R() * 6.283, v = R() * 2.6; S.drops.push({ x: q.x + (R() - .5) * q.r, y: q.y + (R() - .5) * q.r, z: R() * q.r * 1.8, vx: Math.cos(t) * v + a.vx * .3, vy: Math.sin(t) * v + a.vy * .3 + b.vy * .3, vz: 1 + R() * 3, r: .02 + R() * .07 * (q.r / .38), t: 0, w: 1 }); } puff(q.x, q.y, 9); } snd.noise(.3, 700, .4, { type: 'lowpass', to: 130, atk: .005 }); if (U.on()) U.say('Smashed', 1300, true); return true; } const A = Math.hypot(a.vx, a.vy) >= Math.hypot(b.vx, b.vy) ? a : b, B = A === a ? b : a, w = A.r >= B.r * .87 ? A : B, l = w === A ? B : A, m = w.r ** 3, n = l.r ** 3; w.vx = (w.vx * m + l.vx * n) / (m + n); w.vy = (w.vy * m + l.vy * n) / (m + n); w.r1 = Math.cbrt(m + n); w.mv = w.hit = true; w.sq = 1; l.out = 1; l.gone = true; l.mv = false;
    if (S.cur === l) S.cur = w; puff((a.x + b.x) / 2, (a.y + b.y) / 2, 6); snd.noise(.16, 420, .22, { type: 'lowpass', to: 160 }); if (U.on()) U.say(w.team === l.team ? 'One big one' : `${U.who[w.team].you ? 'You' : U.who[w.team].name} swallowed it`, 1200); return true;
  }
  const smashed = () => S.gm === 'snow' && S.cur && S.cur.gone;
  function oddStep(dt) {   /* inside the steps of the ice, while a stone is on its way */
    const g = S.gm, s = S.cur; if (g === 'holes') for (const q of S.stones) { if (q.sunk || q.out) continue; const h = wet(q, open1(), dt); if (!h) continue; q.sunk = h; h.full = .001; q.st = 0; q.mv = false; h.rip = 0; splash(h.x, h.y, 1); S.fish.push({ h, t: -.7 - R() * .4, a: R() * 6.283 }); const was = S.cur; S.cur = q; point(h.pts, null); S.cur = was; if (U.on()) U.say(`In. ${h.pts} ${h.pts === 1 ? 'point' : 'points'}`, 1500, h.pts > 2); }
    if (g === 'snow') for (const q of S.stones) { if (!q.mv || q.out) continue; const v = Math.hypot(q.vx, q.vy); q.r1 = (q.r1 || q.r) + v * dt * .0104 * (1 - .62 * (q.sw || 0)); q.r = mix(q.r, q.r1, 1 - Math.exp(-dt * 9)); q.m = (q.r / .3) ** 3; if (v > .01) q.q = qTurn(q.q, [-q.vy / q.r, q.vx / q.r, 0], dt); }
    if (g === 'slalom' && s && s.mv) { if (turnTo(s, wanted(s), dt)) knock(s, s, 1.2); for (const [i, G2] of S.gates.entries()) { if (!G2.got) for (const e of [-1, 1]) { const px = G2.x + e * G2.w / 2; if (Math.hypot(s.x - px, s.y - G2.y) < SR + .025) { G2.got = -1; G2.bv[e > 0 ? 1 : 0] = 9 * Math.sign(px - s.x || 1); s.vx *= .84; s.vy *= .84; snd.tone(.12, 420, .1, { type: 'triangle', to: 260 }); if (U.on()) U.say('Hit the pole', 900); } } if (!G2.got && s.y > G2.y) { const ok = Math.abs(s.x - G2.x) < G2.w / 2; G2.got = ok ? 1 : -1; if (ok) { point(1); S.clean++; snd.tone(.07, 520 + 70 * S.clean, .2, { type: 'triangle' }); snd.tone(.04, 1040 + 140 * S.clean, .2, { type: 'triangle', at: .04 }); } else if (U.on()) U.say('Missed the gate', 900); } } }
  }
  /* which way the slalom stone should head: where the pointer or finger is, or the arrow keys, or the computer's own idea */
  function wanted(s) { if (!U.on() || (U.who[s.team] || {}).cpu) return toGate(s, S.gates, S.plan && S.plan.miss); if (hand.dir || hand.st === 'k') return hand.dir * .6; if (hand.st !== 'p') return 0; const p = RM.hit(hand.x, hand.y, [0, 0, 1], 0); return Math.atan2(p[0] - s.x, 1.5); }
  function penTick(dt, m) {   /* they mill about in the rings, hop on the beat, slide on their bellies when you hit them, get up and walk back */
    const go = [.16, .26, .36, .44][CHL.indexOf(S.cl)]; for (const p of S.pens) {
      p.t += dt; p.hop = Math.max(0, p.hop - dt * 4.2); if (m.onKick && p.st === 'walk' && R() < .7) p.hop = 1; p.al = p.out ? Math.max(0, p.al - dt * 1.5) : Math.min(1, p.al + dt * 2);
      if (p.hit && p.st !== 'slide') { p.st = 'slide'; p.t = 0; p.sc = Math.hypot(p.x, p.y - YT) < RING[0] ? 0 : 1; p.rot = (R() - .5) * 7; snd.tone(.07, 620 + 260 * R(), .13, { type: 'sawtooth', to: 380 }); } p.hit = false;
      if (p.st === 'slide') {
        if (p.mv) { p.t = 0; const v = Math.hypot(p.vx, p.vy); p.h += p.rot * clamp(v, 0, 1) * dt; } else if (p.t > .7) { p.st = 'up'; p.t = 0; }
        if (S.cur && U.on()) { if (!p.sc && Math.hypot(p.x, p.y - YT) > RING[0]) { p.sc = 1; point(1); } if (p.out && p.sc < 2) { p.sc = 2; point(1); U.say('Off the ice', 900); } }
      } else if (p.st === 'up') { if (p.t > .55) { p.st = 'walk'; p.t = 0; const a = R() * 6.283, d = R() * 1.1; p.tx = Math.cos(a) * d; p.ty = YT + Math.sin(a) * d; } }
      else if (!p.out) {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), back = Math.hypot(p.x, p.y - YT) > RING[0] - .2 ? 2.2 : 1; let want = Math.atan2(-p.x, -(p.y - 8)); if (d > .06) { const v = go * back; p.x += dx / d * v * dt; p.y += dy / d * v * dt; p.w += v * dt * 26; want = Math.atan2(dx, dy); } else if (p.t > 2.5) { p.t = R() * 2 - 1; const a = R() * 6.283, r = Math.sqrt(R()) * 1.5; p.tx = Math.cos(a) * r; p.ty = YT + Math.sin(a) * r; }
        p.h += Math.atan2(Math.sin(want - p.h), Math.cos(want - p.h)) * (1 - Math.exp(-dt * 5)); for (const q of S.pens) if (q !== p && !q.out && q.st !== 'slide') { const x = p.x - q.x, y = p.y - q.y, l = Math.hypot(x, y); if (l < .38 && l > .001) { p.x += x / l * dt * .3; p.y += y / l * dt * .3; } }
      }
    }
    S.pens = S.pens.filter(p => !p.out || p.al > 0); if (S.phase === 'ready' && S.pens.length < (U.free ? 7 : 3)) { const p = penguin((R() - .5) * 1.6, YB + .05, 0); p.tx = (R() - .5) * 1.6; p.ty = YT + (R() - .5) * 1.6; S.pens.push(p); }
  }
  function oddTick(dt, m) {
    if (S.gm === 'classic') return; if (S.gm === 'pen') penTick(dt, m); for (const q of S.stones) { if (q.sunk) { q.st += dt; if (q.st > 1.5) { q.out = 1; q.gone = true; } } if (q.sq) q.sq = Math.max(0, q.sq - dt * 2.4); if (q.r1 && !q.mv) q.r = mix(q.r, q.r1, 1 - Math.exp(-dt * 9)); }
    for (const h of S.holes) { h.rip += dt; if (h.full) h.full = Math.min(1, h.full + dt * (h.full < .02 ? .008 : .7)); } for (const f of S.fish) { const was = f.t; f.t += dt; if (was < 0 && f.t >= 0) splash(f.h.x, f.h.y, .45); if (was < .95 && f.t >= .95) { splash(f.h.x, f.h.y, .5); f.h.rip = 0; } } S.fish = S.fish.filter(f => f.t < 1);
    for (const d of S.drops) { d.t += dt; d.vz -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; } S.drops = S.drops.filter(d => d.z > -.02);
    for (const g of S.gates) for (const i of [0, 1]) { g.bv[i] += (-120 * g.b[i] - 5 * g.bv[i]) * dt; g.b[i] += g.bv[i] * dt; }
    if (S.gm === 'snow') { const s = S.cur; if (s && s.mv && !s.out) { const l = S.trail[S.trail.length - 1]; if (!l || l.id !== s || Math.hypot(l.x - s.x, l.y - s.y) > .22) { S.trail.push({ x: s.x, y: s.y, r: s.r, id: s, t: time }); if (S.trail.length > 420) S.trail.shift(); if (R() < .6) specks.push({ x: s.x + (R() - .5) * s.r, y: s.y - .1, vx: (R() - .5) * .9, vy: -R() * .6, t: 0, r: .007 + R() * .012 }); } } }
  }
  function judge() {   /* the stone has stopped: what it was worth, and for practice how you're doing */
    const s = S.cur, g = S.gm; if (!s || !U.on()) return; let ok = S.gain > 0; const house = !s.out && !s.sunk && inRings(s), d = Math.hypot(s.x, s.y - YT);
    if (g === 'pen') U.say(S.gain ? `${S.gain} ${S.gain === 1 ? 'point' : 'points'}` : 'They hardly noticed', 1400, S.gain > 3); else if (g === 'slalom') { const n = ringPts(d); if (n) { S.gain += n; S.score[s.team] += n; } ok = S.clean === S.gates.length; U.say(`${ok ? 'Every gate' : `${S.clean} of ${S.gates.length} gates`}${n ? `, and ${n} for the rings` : ', but not on the rings'}`, 1700, ok); } else if (g === 'snow') { ok = house && !s.gone; if (ok) U.say(`${kg(s)} kg on the rings`, 1200); if (U.free && ok) S.score[0] += kg(s); } else if (g === 'classic') { ok = house; if (U.free && ok) { const n = ringPts(d); S.score[0] += n; U.say(`${n} ${n === 1 ? 'point' : 'points'}`, 1100); } }
    const f = S.fr; f.n++; f.ok += ok ? 1 : 0; f.run = ok ? f.run + 1 : 0; f.top = Math.max(f.top, f.run); S.lt = { sw: S.swept, x: s.x, y: s.y, team: s.team, house, d }; bar();
  }
  const RUNS = { classic: 'in the rings', holes: 'in the holes', snow: 'in the rings', pen: 'moved some', slalom: 'clean runs' };
  function cpuOdd(L) {   /* the computer's idea for each odd game: where to, how hard */
    const g = S.gm, opp = S.stones.filter(s => !s.out && !s.sunk && s.team !== S.turn), sp = R() < .5 ? -1 : 1, clear = (x, y) => !S.stones.some(s => !s.out && !s.sunk && s.y < y && s.y > y - 6 && Math.abs(s.x - x) < .3); let x = (R() - .5) * .5, y = YT + (R() - .5) * .5, hit = false, sk = L.sw, ty = null;
    if (g === 'holes') { const h = open1().map(h => ({ h, v: h.pts * clamp((h.r - .1) / (L.x * 1.6), .1, 1) * (clear(h.x, h.y) ? 1 : .45) * (.7 + .6 * R()) })).sort((a, b) => b.v - a.v)[0].h; x = h.x; y = h.y + h.r * .5; ty = h.y; }
    else if (g === 'snow') { const e = opp.filter(s => inRings(s) && s.r < .42).sort((a, b) => b.r - a.r)[0], mine1 = S.stones.filter(s => !s.out && s.team === S.turn && inRings(s))[0]; const big = opp.filter(s => inRings(s) && s.r > .44).sort((a, b) => b.r - a.r)[0]; if (big && R() < L.take) { x = big.x; y = big.y; hit = true; } else if (e && R() < L.take) { x = e.x; y = e.y + .5; } else if (mine1 && R() < .4) { x = mine1.x; y = mine1.y + .4; } y = clamp(y, YH1 + 1, YB - .2); sk = L.sw * .7; ty = y - .25; }
    else if (g === 'pen') { const a = S.pens.filter(p => !p.out && Math.hypot(p.x, p.y - YT) < RING[0]).map(p => ({ p, n: S.pens.filter(q => q !== p && !q.out && Math.abs(q.x - p.x) < .42 && q.y > p.y - .1).length + R() * .8 })).sort((q, r) => r.n - q.n)[0]; hit = true; if (a) { x = a.p.x; y = a.p.y; } else y = YT; ty = 99; }
    else if (g === 'slalom') { x = 0; y = YT; ty = 99; }
    const q = line(clamp(x, -1.9, 1.9), clamp(y, YH1 + .5, YB - .1), sp, hit); return { v: q.v, xt: q.xt, s: sp, ty: ty == null ? y : ty, tx: x, sk, miss: S.gates.map(() => gauss() * L.x * 1.9) };
  }

  function bar() {
    if (!U.on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] + (S.ice.word ? `, ice ${S.ice.word}` : '') : '';
    const nm = S.gm === 'slalom' ? 'Run' : 'End', f = S.fr; if (U.free) U.bar([{ name: U.who[0].name, big: S.score[0], small: `${f.ok} of ${f.n} ${RUNS[S.gm]}${f.top > 1 ? ` · best run ${f.top}` : ''}` + tag, on: false }]);
    else if (solo()) U.bar([{ name: U.who[0].name, big: S.score[0], small: S.phase === 'over' ? 'Done' : `${nm} ${Math.min(S.end + 1, S.E)} of ${S.E}${S.P > 1 ? ` · stone ${Math.min(S.P, S.thrown[0] + 1)} of ${S.P}` : ''}` + (S.best ? ` · best ${S.best}` : '') + tag, on: false }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.gm === 'classic' && S.ends.length ? `${S.ends.filter(e => e[0] === i).length} ends won` : '') : `${i === S.turn ? `${nm} ${S.end + 1}${S.end + 1 > S.E ? ' (extra)' : ` of ${S.E}`}` : ''}${S.P > 1 ? `${i === S.turn ? ' · ' : ''}${S.P - S.thrown[i]} left` : ''}${S.hammer === i && S.gm === 'classic' ? ' · hammer' : ''}` + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    const slide = S.gm === 'slalom'; U.root.classList.toggle('ms', hm()); U.hint(S.phase === 'aim' && mine() && hint0 && !U.lesson() ? (hm() ? (slide ? 'Hold the button, or Space, and let go in the gold. Then steer with the mouse or ← →.' : S.gm === 'pen' ? 'Point at a penguin, hold, and let go in the gold. W changes how hard.' : 'Point at a spot, hold, and let go in the gold. Hold again as it slides to sweep.') : slide ? 'Pull back and let go. Then slide your finger to steer.' : S.gm === 'pen' ? 'Pull back a long way and let go. Hard is good here.' : 'Pull back and let go to throw. Farther back is harder. Then rub the ice ahead of the stone to sweep.') : S.phase === 'aim' && me().far ? `${me().name} is throwing.` : '');
    wt.hidden = !(S.phase === 'aim' && mine() && hm() && !slide); wt.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${S.hard[S.turn] ? '<path d="M12 21V4M6.5 9.5 12 4l5.5 5.5"/>' : '<circle cx="12" cy="9" r="5"/><path d="M12 21v-7"/>'}</svg>${S.hard[S.turn] ? 'Hits hard' : 'Stops there'}`;
    cu.hidden = !(S.phase === 'aim' && mine()) || slide; cu.dataset.s = S.aim.s; cu.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 20c0-8 3-13 10-14"/><path d="M13 3.5 17.3 6l-2.6 4"/></svg>Curls ${S.aim.s > 0 ? 'right' : 'left'}`;
  }
  // ---- the match: ends, turns, the score
  const pack = () => S.stones.filter(s => !s.gone).map(s => [Math.round(s.x * 1000) / 1000, Math.round(s.y * 1000) / 1000, s.team, s.out ? 1 : 0]);
  const unpack = a => (Array.isArray(a) ? a : []).slice(0, 2 * S.P).map(r => ({ x: clamp(+r[0] || 0, -3, 3), y: clamp(+r[1] || 0, -1, 27), team: r[2] ? 1 : 0, out: r[3] ? 1 : 0, vx: 0, vy: 0, s: 0, a: R() * 6, mv: false, sw: 0, al: r[3] ? 0 : 1 })).filter(s => !s.out);
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), thrown: S.thrown.slice(), end: S.end, hammer: S.hammer, ends: S.ends.slice(-12), stones: pack(), ice: [S.ice.f, S.ice.c, S.ice.word], seed: S.seed, msg: S.msg, ch: U.challenge, phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 99)); S.thrown = (m.thrown || [0, 0]).map(v => clamp(v | 0, 0, S.P)); S.end = clamp(m.end | 0, 0, 20); S.hammer = m.hammer ? 1 : 0; S.ends = Array.isArray(m.ends) ? m.ends.slice(-12) : [];
    S.stones = unpack(m.stones); S.cur = null; S.seed = m.seed | 0; S.cl = CHL[U.ch()]; S.ck = U.challenge; const ic = Array.isArray(m.ice) ? m.ice : []; S.ice = { f: clamp(+ic[0] || S.cl.f, .5, 1.5), c: clamp(+ic[1] || S.cl.c, .2, 2), word: String(ic[2] || '').replace(/[<>&]/g, '').slice(0, 24) };
    S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; bar(); const msg = String(m.msg || '').replace(/[<>&]/g, '').slice(0, 60);
    if (S.phase === 'over') U.say(won(S.score), 3000, true); else if (msg) U.say(msg, 1900, true); else U.say(me().you ? 'Your stone' : me().name, 1000);
  }
  function newEnd() { S.stones = []; S.thrown = [0, 0]; S.cur = null; S.ice = iceFor(S.cl, S.end); S.turn = nextUp(); S.was = S.score.slice(); marks = []; deal(); }
  function start() { fresh(); newEnd(); S.phase = 'ready'; S.t = 0; specks = []; drag = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? `${U.who[nextUp()].name} first` : 'Ready', 1100); }
  function stop() { fresh(); drag = null; cw.hidden = cu.hidden = wt.hidden = true; }
  function aimStart() { S.phase = 'aim'; S.t = 0; S.aim = { w: 0, xt: 0, s: S.spin[S.turn] }; S.plan = null; S.stam = 1; hand.on = false; hand.st = ''; hand.dir = 0; bar(); if (me().cpu) plan(); }
  /* a throw: weight, the line (where it points at the tee line) and the curl; everyone sees the same throw */
  function letGo(t) {
    if (S.phase !== 'aim') return; const r = { v: clamp(+t.v || 0, 3, 8), xt: clamp(+t.xt || 0, -2.6, 2.6), s: t.s < 0 ? -1 : 1 }; if (U.net && o.send && !me().far) o.send({ k: 'throw', r }); go(r);
  }
  function go(r) {
    const l = Math.hypot(r.xt, YT - Y0), s = { x: 0, y: Y0, vx: r.v * r.xt / l, vy: r.v * (YT - Y0) / l, s: r.s, a: R() * 6, mv: true, team: S.turn, sw: 0, al: 1, hit: false, mine: true }; if (S.gm === 'snow') Object.assign(s, { r: .16, m: .15, f: SNOW, q: [0, 0, 0, 1] }); if (S.gm === 'slalom') s.s = 0; S.gain = S.clean = S.swept = 0; for (const g of S.gates) g.got = 0;
    S.stones.push(s); S.cur = s; S.farSw = 0; S.cpuT = 0; S.spin[S.turn] = r.s; S.phase = 'run'; S.t = 0; S.wait = 0; S.gotRest = false; S.thrown[S.turn]++; drag = null; cw.hidden = cu.hidden = wt.hidden = true; hint0 = false; U.hint(''); bar(); snd.wake();
    snd.noise(.10, 300, .35, { type: 'lowpass', to: 140, atk: .05 });
  }
  function rest() {   /* everything has stopped */
    S.phase = 'settle'; S.t = 0; for (const s of S.stones) if (s === S.cur && !s.hit && !s.sunk && s.y < YH1 && !s.out) { s.out = 1; if (U.on() && S.gm !== 'slalom') U.say('Hogged: it didn’t reach the far line', 1500); }
    judge(); if (S.gm === 'pen' || S.gm === 'slalom') for (const s of S.stones) if (S.gm === 'pen' || s === S.cur) { s.out = 1; s.al = 2.6; }
    if (U.on() && U.net && S.cur && !(U.who[S.cur.team] || {}).far && U.guest && o.send) o.send({ k: 'rest', st: pack() });
  }
  function next() {
    if (U.net && U.guest) return; if (endDone()) return endScore(); if (U.free) { const on2 = S.stones.filter(s => !s.out && !s.sunk && s.team === 0); if (on2.length > 5) { on2[0].out = 1; on2[0].mv = false; } if (S.gm === 'slalom') deal(); } if (S.gm === 'holes' && !open1().length) { S.stones = []; deal(); U.say('New holes', 1100); } S.turn = nextUp(); S.phase = 'ready'; S.t = 0; S.msg = ''; bar(); if (!solo() && !U.net) U.say(me().name, 800); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function endScore() {
    const ins = S.stones.filter(s => !s.out).map(s => ({ s, d: Math.hypot(s.x, s.y - YT) })).filter(q => q.d < RING[0] + SR).sort((a, b) => a.d - b.d); let msg;
    const o1 = S.score.map((n, i) => n - S.was[i]); if (S.gm === 'snow') { for (const s of S.stones) if (!s.out && inRings(s)) { o1[s.team] += kg(s); S.score[s.team] += kg(s); } }
    if (S.gm !== 'classic') { const u = S.gm === 'snow' ? ' kg' : ''; S.ends.push([o1[0] === o1[1] ? -1 : o1[0] > o1[1] ? 0 : 1, Math.max(...o1)]); S.hammer = 1 - S.hammer; msg = solo() ? `${o1[0]}${u || (o1[0] === 1 ? ' point' : ' points')} this time` : `${U.who[0].name} ${o1[0]}${u}, ${U.who[1].name} ${o1[1]}${u}`; }
    else if (solo()) { const p = ins.reduce((n, q) => n + ringPts(q.d), 0); S.score[0] += p; S.ends.push([0, p]); msg = p ? `End ${S.end + 1}: ${p} ${p === 1 ? 'point' : 'points'}` : `End ${S.end + 1}: nothing in the house`; }
    else if (!ins.length) { S.ends.push([-1, 0]); msg = 'A blank end'; }
    else { const t = ins[0].s.team; let n = 0; for (const q of ins) { if (q.s.team !== t) break; n++; } S.score[t] += n; S.ends.push([t, n]); S.hammer = 1 - t; msg = `${U.who[t].you ? 'You score' : U.who[t].name + ' scores'} ${n}`; }
    S.phase = 'endshow'; S.t = 0; S.msg = msg; bar(); U.say(msg, 2000, true); snd.tone(.06, 660, .5, { type: 'triangle' }); snd.tone(.05, 990, .6, { type: 'triangle', at: .12 });
  }
  function endNext() {
    if (U.net && U.guest) return; S.end++; const tie = !solo() && S.gm === 'classic' && S.score[0] === S.score[1];
    if (S.end >= S.E && !(tie && S.end < S.E + 3)) return over(); newEnd(); S.phase = 'ready'; S.t = 0; if (S.end >= S.E) S.msg = 'An extra end'; bar(); if (S.end >= S.E) U.say('An extra end', 1500, true); if (U.net && o.send) o.send({ k: 'state', st: state() }); S.msg = '';
  }
  function over() {
    S.phase = 'over'; if (solo() && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bkey(S.ck, S.gm), S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (!solo()) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, solo() ? 600 : 1800);
  }
  // ---- the computer: a draw to the button, or knock out the stone that is sitting
  function plan(free) {
    const L = LV[free ? 'normal' : U.level] || LV.normal, ice = S.ice, opp = S.stones.filter(s => !s.out && s.team !== S.turn).map(s => ({ s, d: Math.hypot(s.x, s.y - YT) })).sort((a, b) => a.d - b.d);
    const own = S.stones.filter(s => !s.out && s.team === S.turn).map(s => Math.hypot(s.x, s.y - YT)).sort((a, b) => a - b), sitting = opp.length && opp[0].d < RING[0] && (!own.length || opp[0].d < own[0]);
    let p; if (S.gm !== 'classic') p = cpuOdd(L); else if (sitting && R() < L.take) {   /* a takeout: hit it full, with some weight */
      const tg = opp[0].s, v = 6.4 + R() * .5, sp = tg.x > 0 ? -1 : 1; let xt = tg.x * (YT - Y0) / (tg.y - Y0);
      for (let i = 0; i < 6; i++) { const a = alone(v, xt, sp, ice, tg.y); if (a.cross == null) break; xt += (tg.x - a.cross) * (YT - Y0) / (tg.y - Y0); }
      p = { v, xt, s: sp, ty: 99, tx: tg.x };
    } else {   /* a draw: to the button, or beside a stone that's there */
      const tx = opp.length && opp[0].d < .5 ? clamp(opp[0].s.x + (R() < .5 ? -1 : 1) * .45, -1, 1) : (R() - .5) * .3, ty = YT + (R() - .5) * .3, sp = tx > .1 ? 1 : tx < -.1 ? -1 : (R() < .5 ? 1 : -1);
      let v = Math.sqrt(2 * A0 * ice.f * (ty - Y0)), xt = tx - sp * .8;
      for (let i = 0; i < 8; i++) { const a = alone(v, xt, sp, ice); v *= Math.sqrt(Math.max(.3, (ty - Y0) / Math.max(.5, a.y - Y0))); xt += tx - a.x; }
      v *= .985; p = { v, xt, s: sp, ty, tx };   /* thrown a touch light: the sweepers bring it in */
    }
    p.v *= 1 + gauss() * L.v; p.xt += gauss() * L.x; p.sk = L.sw; p.t = .9 + R() * .8; S.plan = p; S.aim = { w: weightOf(p.v), xt: p.xt, s: p.s };
  }
  function cpuSweep(dt) {   /* the computer sweeps when its stone looks light, or is falling off the line */
    const p = S.plan, s = S.cur; if (!p || !s || !s.mv || s.out || p.ty > 90) return 0; S.cpuT = (S.cpuT || 0) - dt; if (S.cpuT > 0) return S.cpuSw || 0; S.cpuT = .25;
    const c = [{ x: s.x, y: s.y, vx: s.vx, vy: s.vy, s: s.s, f: s.f, a: 0, mv: true }]; let n = 0; while (c[0].mv && n++ < 1200 && !c[0].out) step(c, 1 / 30, S.ice);
    const short = p.ty - c[0].y, wide = Math.abs(c[0].x - p.tx) > .35 && Math.sign(c[0].x - p.tx) === Math.sign(s.s); S.cpuSw = clamp((short > .1 ? .35 + short * .6 : 0) + (wide ? .5 : 0), 0, 1) * p.sk; return S.cpuSw;
  }
  function onKick() { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; }
  // ---- sweeping: how hard the hand is rubbing the ice ahead of the stone
  function sweeping(dt) {
    const s = S.cur; if (!s) return 0; let want = 0;
    if (S.phase === 'run' && s.mv && !s.out) {
      const who = U.who[s.team] || {};
      if (!U.on()) want = S.plan ? cpuSweepFree(dt) : 0; else if (who.cpu) want = cpuSweep(dt); else if (who.far) want = S.farSw || 0;
      else { hand.raw = mix(hand.raw, clamp(hand.path / Math.max(dt, .001) / 1500, 0, 1.2), 1 - Math.exp(-dt * 10)); hand.path = 0; want = S.gm === 'slalom' ? 0 : hand.keys ? .85 : hand.on ? clamp(hand.m ? Math.max(.85, hand.raw) : hand.raw, 0, 1) : 0; }
    }
    if (S.cl.tire && U.on() && !(U.who[s.team] || {}).cpu) { S.stam = clamp(S.stam - want * dt * .2 + (want < .1 ? dt * .05 : 0), 0, 1); want *= .35 + .65 * S.stam; }
    if (want > .3) S.swept += dt; s.sw = mix(s.sw || 0, want * (S.cl.swp || 1), 1 - Math.exp(-dt * (want > (s.sw || 0) ? 12 : 4)));
    if (U.on() && U.net && o.send && !(U.who[s.team] || {}).far && !(U.who[s.team] || {}).cpu) { sendT -= dt; const v = Math.round(s.sw * 20) / 20; if (sendT <= 0 && (v !== S.swSent || sendT < -.6)) { sendT = .12; S.swSent = v; o.send({ k: 'sw', v }); } }
    return s.sw;
  }
  function cpuSweepFree(dt) { return cpuSweep(dt); }
  /* where the broom is: under your finger on the ice, kept just ahead of the stone; the computer's scrubs on its own */
  function broomAt(s) {
    if (hand.on && canSweep()) { const p = RM.hit(hand.x, hand.y, [0, 0, 1], 0); return [clamp(p[0], s.x - .5, s.x + .5), clamp(p[1], s.y + .3, s.y + 1.6)]; }
    return [s.x + Math.sin(time * 16) * .14 * s.sw, s.y + .55 + Math.sin(time * 3.1) * .1];
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); if (m.onKick) onKick(); if (m.onDrop) flash = 1;
    for (const p of specks) { p.t += dt; const d = Math.exp(-dt * 5); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; } specks = specks.filter(p => p.t < 2.5); marks = marks.filter(k => time - k.t < 9);
    for (const s of S.stones) if (s.out) { s.al = Math.max(0, (s.al == null ? 1 : s.al) - dt * 1.6); if (s.al <= 0) s.gone = true; }
    S.stones = S.stones.filter(s => !s.gone || s === S.cur);
    oddTick(dt, m); if (U.open() && U.on()) return; S.t += dt; if (S.phase === 'aim' && mine() && !drag && hm()) S.aim.xt = solve().xt;
    if (S.phase === 'ready' && S.t > 1.1) aimStart();
    else if (S.phase === 'aim') { const auto = me().cpu || !U.on(); if (auto && S.plan && S.t > S.plan.t + .8) letGo(S.plan); else if (auto && S.plan) { const k = clamp((S.t - .3) / S.plan.t, 0, 1); S.aim.w = S.plan ? weightOf(S.plan.v) * ease(k) : 0; } }
    else if (S.phase === 'run') {
      const sw = sweeping(dt), s = S.cur, n = 4; for (let i = 0; i < n; i++) { step(S.gm === 'pen' ? S.stones.concat(S.pens) : S.stones, dt / n, S.ice, knock, S.gm === 'snow' ? meet : null); if (S.gm !== 'classic') oddStep(dt / n); } if (S.gm === 'snow') S.stones = S.stones.filter(q => !q.gone);
      if (sw > .15 && s && s.mv) { brushT -= dt; if (brushT <= 0) { brushT = .09; snd.noise(.025 + .05 * sw, 2600 + 900 * R(), .07, { type: 'bandpass', q: 1.2 }); const b = broomAt(s); marks.push({ x: b[0], y: b[1], t: time, a: sw }); for (let i = 0; i < 2 + sw * 3; i++) specks.push({ x: b[0] + (R() - .5) * .3, y: b[1] + (R() - .5) * .08, vx: (R() - .5) * 1.6, vy: (R() - .3) * .6, t: 0, r: .006 + R() * .01 }); } }
      const mv = S.stones.some(q => q.mv && !q.gone) || S.pens.some(p => p.mv && !p.out && p.st === 'slide'); rumble -= dt; if (rumble <= 0 && s && s.mv) { rumble = .16; const v = Math.hypot(s.vx, s.vy); snd.noise(.012 + .02 * v / 6, 110, .2, { type: 'lowpass', to: 70 }); }
      if (!mv) { S.wait += dt; if (S.wait > .35) rest(); } else S.wait = 0;
      if (S.t > 40) { for (const q of S.stones.concat(S.pens)) q.mv = false; rest(); }
    }
    else if (S.phase === 'settle') { const far = U.on() && S.cur && (U.who[S.cur.team] || {}).far && !U.guest && !S.gotRest; if (S.t > 1.3 && !(far && S.t < 5)) { if (U.on()) next(); else freeNext(); } }
    else if (S.phase === 'endshow' && S.t > 2.8) { if (U.on()) endNext(); else freeNext(); }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { S.phase = 'aim'; S.t = 0; plan(true); } }
  }
  function freeNext() {   /* behind the menu, the rink plays itself */
    if (S.stones.length >= 8 || S.thrown[0] + S.thrown[1] >= 8) { S.stones = []; S.thrown = [0, 0]; marks = []; }
    S.turn = (S.thrown[0] + S.thrown[1]) % 2; S.phase = 'free'; S.auto = .8;
  }
  function knock(a, b, v) { if (b.st || a.st) { const k = clamp(v / 4, .1, 1); snd.noise(.10 * k, 500, .12, { type: 'lowpass', to: 200 }); snd.tone(.08 * k, 180, .1, { to: 110 }); return; } const k = clamp(v / 4, .1, 1); snd.tone(.06 + .18 * k, 1500 + 500 * R(), .06, { type: 'triangle', atk: .001 }); snd.noise(.05 + .12 * k, 3600, .05, { type: 'highpass' }); snd.tone(.05 * k, 240, .12, { to: 160 }); if (k > .4) flash = Math.max(flash, .25 * k); for (let i = 0; i < 6 * k; i++) specks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (R() - .5) * 2.5, vy: (R() - .5) * 2.5, t: 0, r: .005 + R() * .008 }); }
  // ---- the view: the whole sheet while you aim (upright), down the ice with the stone, over the house when it stops
  const pic = (y, z = 0) => RM.pic(0, y, z);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 70 : 6), bot = I.b + (on ? 14 : 6), h = H - top - bot, up = H > W * 1.05, sMin = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty)) * 1.002;
    const sNear = up ? W * 1.04 / .19 : Math.max(sMin, h / .26), sHouse = up ? W * .94 / .094 : Math.max(sMin, h / .1), s0 = S.cur || S.stones[S.stones.length - 1];
    let s, fy, wy; const ph = S.phase, far = ph === 'aim' && !up && mine() && hm() && !U.holding() && S.gm !== 'slalom', gates = S.gm === 'slalom';
    if ((ph === 'aim' || ph === 'ready' || ph === 'free') && up) { const a = pic(Y0 - .9), b = pic(YB + 2.3, .5); s = Math.max(sMin, h / (b[1] - a[1])); fy = top + h / 2; wy = (a[1] + b[1]) / 2; }
    else if (far) { const a = pic(15.2), b = pic(YB + .5, .3); s = Math.max(sMin, h / (b[1] - a[1])); fy = top + h * .5 + (U.lesson() ? 46 : 0); wy = (a[1] + b[1]) / 2; }
    else if (gates && ph === 'settle' && s0 && s0.y < YT - 3) { s = Math.max(sMin, sNear * .8); wy = pic(s0.y)[1]; fy = top + h * .5; }
    else if (ph === 'aim' || ph === 'ready' || ph === 'free') { s = gates && !up ? Math.max(sMin, sNear * .8) : sNear; fy = top + h * .84; wy = pic(Y0)[1]; }
    else if (ph === 'run' && s0 && s0.mv) { const k = ease(clamp((s0.y - 2) / (YT - 4), 0, 1)); s = mix(gates && !up ? Math.max(sMin, sNear * .8) : sNear, sHouse, k); const p = pic(Math.min(s0.y, YT + .4)); wy = p[1]; fy = top + h * mix(gates ? .74 : .66, .5, k); }
    else { s = sHouse; wy = pic(YT + .25)[1]; fy = top + h / 2; }
    if (tview) { s = tview.s * (up ? W : H); wy = pic(tview.y, tview.z || 0)[1]; fy = top + h * (tview.f || .5); }
    const want = { s, cx: W / 2, cy: fy + s * wy }; if (!cam) cam = want;
    const r = 1 - Math.exp(-(dt || .016) * (ph === 'run' ? 6 : 3.2)); cam = { s: mix(cam.s, want.s, r), cx: mix(cam.cx, want.cx, r), cy: mix(cam.cy, want.cy, r) };
    if (ph === 'run' && s0 && s0.mv) { cam.cy = mix(cam.cy, fy + cam.s * pic(Math.min(s0.y, YT + .4))[1], 1 - Math.exp(-(dt || .016) * 14)); } G.far = far;
    const sc = Math.max(sMin, cam.s), cx = clamp(cam.cx, W - sc * CAM.tx, sc * CAM.tx), cy = clamp(cam.cy, H - sc * CAM.ty, sc * CAM.ty); RM.look(sc * (1 + .003 * (m.kick || 0)), cx, cy, 0);
  }
  // ---- the odd games' things: holes with water in them, flags with their number, a fish, penguins, snowballs, gates
  const scaled = (m, s, o = [0, 0, 0]) => { for (let i = 0; i < m.a.length; i += 3) { const n = []; for (let k = 0; k < 3; k++) { m.a[i + k] = m.a[i + k] * s[k] + o[k]; n[k] = m.n[i + k] / s[k]; } const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) m.n[i + k] = n[k] / l; } return m; }, once = f => { let v = null; return () => v || (v = f()); };
  const WET = [.012, .05, .075, .06], WALL = [.42, .62, .74, .35], SLUSH = [.60, .66, .72, .85], wells = {}, wellOf = r => wells[r] || (wells[r] = { m: G.mesh(join(lathe([[r * .985, -.2, [.05, .16, .22, .3]], [r * .99, -.1, [.2, .4, .5, .3]], [r, -.05, WALL], [r, .004]], 44), lathe([[r, .004, SLUSH], [r + .022, .026, SLUSH], [r + .06, .022, SLUSH], [r + .12, .002]], 44))), w: G.mesh(lathe([[0, 0, WET], [r * .5, 0, WET], [r, 0]], 40)) });
  /* the ice round a hole, as far as the next hole: drawn into the depth only, so that what goes down the hole is hidden by the ice in front of it */
  const lidOf = (h, all) => { const a = [], ix = [], N = 90; for (let i = 0; i <= N; i++) { const t = i / N * 6.28319, c = Math.cos(t), s = Math.sin(t); let far = h.r + 1.5; for (const o of all) if (o !== h) { const x = o.x - h.x, y = o.y - h.y, b = x * c + y * s, d = b * b - x * x - y * y + (o.r + .03) ** 2; if (b > 0 && d > 0) far = Math.min(far, b - Math.sqrt(d)); } a.push(c * h.r, s * h.r, 0, c * far, s * far, 0); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } return G.mesh({ a, n: a.map((v, i) => i % 3 === 2 ? 1 : 0), c: Array(a.length / 3 * 4).fill(1), i: ix }); };
  const flagM = once(() => { const c = [.86, .27, .05, .7], p = [.32, .2, .1, .5]; const a = [], n = [], cc = [], ix = []; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 1; j++) { const u = i / 10; a.push(.014 + u * .36, Math.sin(u * 5.2) * .035 * u, .40 + j * .26); const s = Math.cos(u * 5.2) * .18, l = Math.hypot(1, s); n.push(-s / l, 1 / l, 0); cc.push(...c); if (i < 10 && !j) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } return G.mesh(join(lathe([[.012, 0, p], [.011, .69, p], [0, .7]], 10), { a, n, c: cc, i: ix })); });
  const nums = {}, numT = n => { if (!nums[n]) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 96; x.font = '800 84px "Segoe UI",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(n, 48, 53); nums[n] = G.texture(c.toDataURL(), null, true); } return nums[n]; };
  const fishM = once(() => { const back = [.06, .2, .26, .2], belly = [.8, .84, .84, .15], fin = [.75, .28, .1, .4]; const body = scaled(globe(3, (x, y, z) => { const k = clamp(z * 1.6 + .45, 0, 1); return back.map((v, i) => mix(belly[i], v, k)); }), [.05, .165, .062]); const tail = join(scaled(globe(1, fin), [.012, .06, .035], [0, -.2, .03]), scaled(globe(1, fin), [.012, .06, .035], [0, -.2, -.03]), scaled(globe(1, fin), [.01, .06, .03], [0, .0, .062]), scaled(globe(1, [.02, .02, .02, .1]), [.053, .011, .011], [0, .11, .018])); return G.mesh(join(body, tail)); });
  /* a penguin looks along +y; the wings are their own mesh, so that they can flap */
  const penM = once(() => {
    const K = [.022, .026, .034, .42], W2 = [.86, .87, .85, .6], Y2 = [.95, .55, .08, .5], O2 = [.86, .32, .05, .45], sm = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
    const body = scaled(globe(4, (x, y, z) => { const k = sm(.30, .42, y - Math.abs(x) * .28 - Math.max(0, z - .5) * .5), t = sm(.55, .9, z) * k * .5; return K.map((v, i) => mix(mix(v, W2[i], k), Y2[i], t)); }, (x, y, z) => 1 + .05 * y * (z < 0 ? 1 : 0)), [.155, .145, .255], [0, 0, .27]);
    const head = scaled(globe(3, (x, y, z) => { const k = sm(.55, .72, Math.abs(x)) * sm(-.5, -.1, -z + .2) * sm(-.45, -.2, y + .2); return K.map((v, i) => mix(v, Y2[i], k)); }), [.085, .092, .088], [0, .012, .56]);
    const beak = turnX(lathe([[.024, 0, K], [.02, .03, [.5, .2, .05, .4]], [.011, .07, O2], [0, .1]], 14), -Math.PI / 2); for (let i = 0; i < beak.a.length; i += 3) { beak.a[i + 1] += .085; beak.a[i + 2] = beak.a[i + 2] * .8 + .548; }
    const eye = s => join(scaled(globe(2, [.9, .9, .9, .3]), [.013, .012, .014], [s * .05, .078, .588]), scaled(globe(1, [.01, .01, .01, .1]), [.008, .008, .009], [s * .054, .087, .589])), foot = s => scaled(globe(2, O2), [.05, .075, .02], [s * .065, .055, .014]), tail = scaled(globe(1, K), [.05, .06, .02], [0, -.14, .05]); return G.mesh(join(body, head, beak, eye(-1), eye(1), foot(-1), foot(1), tail));
  }), wingM = once(() => G.mesh(scaled(globe(3, (x, y, z) => x < -.2 ? [.7, .72, .72, .6] : [.022, .026, .034, .45]), [.022, .062, .145], [.0, 0, -.13])));
  const snowM = once(() => G.mesh(globe(4, (x, y, z, p) => { const k = clamp(1 - (Math.hypot(...p) - .93) * 3, .0, 1); return [mix(.70, .50, k * .5), mix(.73, .57, k * .5), mix(.78, .68, k * .5), .95]; }, (x, y, z) => 1 + .03 * Math.sin(x * 5 + 1.3) * Math.sin(y * 4.2) + .022 * Math.sin(z * 6.1 + y * 3) + .012 * Math.sin(x * 15 + z * 11) * Math.sin(y * 13 + 2) + .009 * Math.sin(x * 27 - y * 21) * Math.sin(z * 25))));
  const markMs = HAND.map(c => once(() => { const a = [], n = [], cc = [], ix = [], p = [.3, .2, .11, .5]; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 1; j++) { const u = i / 8, h = .1 * (1 - u * .8); a.push(.01 + u * .26, Math.sin(u * 4.6) * .025 * u, .33 + (j ? h : -h)); const s = Math.cos(u * 4.6) * .12, l = Math.hypot(1, s); n.push(-s / l, 1 / l, 0); cc.push(c[0], c[1], c[2], .7); if (i < 8 && !j) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } return G.mesh(join(lathe([[.01, -.12, p], [.009, .44, p], [0, .45]], 10), { a, n, c: cc, i: ix })); }));
  const driftM = once(() => { const a = [], n = [], c = [], ix = [], N = 420, M = 9, h = (y, u, s) => Math.max(0, .13 * Math.max(0, 1 - u) ** 1.3 * (.62 + .3 * Math.sin(y * 2.9 + s) + .16 * Math.sin(y * 7.3 + u * 3 + s) + .1 * Math.sin(y * 17 - u * 9) + .06 * Math.sin(y * 31 + u * 23))); for (const s of [-1, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const y = -2 + i / N * 27.7, u = j / M, w = .27 + .09 * Math.sin(y * 1.3 + s) + .05 * Math.sin(y * 3.7 + s * 2) + .022 * Math.sin(y * 9.1) + .012 * Math.sin(y * 21 + s), z = h(y, u, s); a.push(s * (XS - .02 - u * w), y, z - .002); const zu = (h(y, u + .05, s) - z) / (.05 * w), zy = (h(y + .05, u, s) - z) / .05, l = Math.hypot(zu, zy, 1); n.push(s * zu / l, -zy / l, 1 / l); { const k = mix(1, .84, u); c.push(.50 * k, .545 * k, .60 * k, .97); } if (i < N && j < M) { const b = (s > 0 ? (N + 1) * (M + 1) : 0) + i * (M + 1) + j; ix.push(b, b + 1, b + M + 1, b + M + 1, b + 1, b + M + 2); } } return G.mesh({ a, n, c, i: ix }); });
  const poleM = once(() => { const p = [.85, .87, .9, .3], k = [.1, .1, .12, .4]; return G.mesh(join(lathe([[.05, 0, k], [.05, .012, k], [.02, .03, k], [.014, .035]], 16), lathe([[.013, .03, p], [.012, .95, p], [0, .965]], 12))); });
  const bannerMs = [[.72, .05, .06, .7], [.05, .18, .62, .7], [.95, .62, .06, .6]].map(c => once(() => { const a = [], n = [], cc = [], ix = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 1; j++) { const u = i / 8, h = .19 * (1 - u * .72); a.push(.012 + u * .34, Math.sin(u * 4.6) * .03 * u, .80 + (j ? h : -h) * .6); const s = Math.cos(u * 4.6) * .13, l = Math.hypot(1, s); n.push(-s / l, 1 / l, 0); cc.push(...c); if (i < 8 && !j) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } return G.mesh({ a, n, c: cc, i: ix }); }));
  // ---- the picture
  const veilM = once(() => { const c = [.86, .9, .95, .97]; return G.mesh({ a: [-XS, -4, 0, XS, -4, 0, -XS, 25.7, 0, XS, 25.7, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], c: [...c, ...c, ...c, ...c], i: [0, 1, 2, 2, 1, 3] }); });
  /* something see-through made of several shapes: its nearest side only, not what's inside it */
  const thin = (m, M, o) => { const gl = G.gl; gl.colorMask(false, false, false, false); G.draw(m, M, {}); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); G.draw(m, M, o); gl.depthFunc(gl.LESS); };
  const mirror = M => { for (const i of [2, 6, 10, 14]) M[i] = -M[i]; return M; };
  /** what lies on the ice under everything: the snow and the tracks through it, soft shadows */
  function oddFlat() {
    const g = S.gm; if (g === 'snow') { G.lights = [[.1, -.2, .97, -1, [.5, .52, .56]]]; G.sky = [.5, .53, .58]; G.gnd = [.4, .42, .46]; G.solid(); G.draw(veilM(), pose([0, 0, 0], [0, 0, 0, 1]), { shine: 0, al: .5 }); for (let i = 1; i < S.trail.length; i++) { const p = S.trail[i], q = S.trail[i - 1]; if (p.id !== q.id) continue; const a = Math.atan2(p.y - q.y, p.x - q.x), l = Math.hypot(p.x - q.x, p.y - q.y); G.flat((p.x + q.x) / 2, (p.y + q.y) / 2, 0, l * .535, p.r * .8, [.45, .57, .66], .38, 'line', 0, a); for (const e of [-1, 1]) G.flat((p.x + q.x) / 2 - Math.sin(a) * p.r * .8 * e, (p.y + q.y) / 2 + Math.cos(a) * p.r * .8 * e, 0, l * .545, p.r * .16, [.95, .97, 1], .42, 'line', 0, a); } }
    if (g === 'pen') for (const p of S.pens) { const d = p.st === 'slide' ? 1 : 0; G.flat(p.x + .04, p.y + .03, .0005, .24, .24 + .06 * d, [0, .01, .03], .5 * p.al, 'shade', 0, -p.h); G.flat(p.x + .22, p.y + .13, .0005, .3, .13, [0, .01, .03], .2 * p.al * (1 - d), 'shade', 0, .5); }
    if (g === 'slalom') for (const G2 of S.gates) for (const e of [-1, 1]) { const x = G2.x + e * G2.w / 2; G.flat(x + .01, G2.y + .01, .0005, .09, .09, [0, .01, .03], .5, 'shade'); G.flat(x + .3, G2.y + .17, .0005, .4, .035, [0, .01, .03], .28, 'shade', 0, .52); }
    if (g === 'holes') for (const h of S.holes) if (!(h.full > .6)) G.flat(h.x + h.r + .3, h.y + h.r * .55 + .1, .0005, .32, .035, [0, .01, .03], .3, 'shade', 0, .52);
  }
  /** the wells: a sheet of ice that isn't drawn but hides what is under it, then the water, whatever is going in, the rim, the flag */
  function wellsDraw(px) {
    const gl = G.gl; gl.colorMask(false, false, false, false); for (const h of S.holes) G.draw(h.lid || (h.lid = lidOf(h, S.holes)), pose([h.x, h.y, 0], [0, 0, 0, 1])); gl.colorMask(true, true, true, true);
    for (const h of S.holes) { const w = wellOf(h.r), M = pose([h.x, h.y, 0], qAxis(0, 0, 1, h.w)); const lap = Math.exp(-h.rip * 1.6) * Math.sin(h.rip * 9), q = qMul(qAxis(1, 0, 0, .02 * Math.sin(time * 1.1 + h.w) + lap * .05), qAxis(0, 1, 0, .018 * Math.sin(time * .83 + h.w * 2) + lap * .04)); const fr = clamp((h.full || 0) * 1.4 - .4, 0, 1); G.draw(w.w, pose([h.x, h.y, -.085 + lap * .015 * (1 - fr) + .05 * fr], fr ? [0, 0, 0, 1] : q), { shine: .75, tint: fr ? [mix(1, 26, fr), mix(1, 9, fr), mix(1, 6.6, fr)] : [1, 1, 1], rock: .22 * fr, seed: h.w }); G.draw(w.m, M, { rock: .28, seed: h.w * 5, shine: .5 }); }
    for (const f of S.fish) { if (f.t < 0) continue; const u = f.t / .95, z = -.14 + 3.6 * u * (1 - u), vz = 3.6 * (1 - 2 * u), d = (u - .5) * f.h.r * 1.1, q = qMul(qAxis(0, 0, 1, f.a), qMul(qAxis(1, 0, 0, Math.atan2(vz, 1)), qAxis(0, 0, 1, Math.sin(time * 34) * .16))); G.draw(fishM(), pose([f.h.x - Math.sin(f.a) * d, f.h.y + Math.cos(f.a) * d, z], q, 1.25), { shine: 1.4 }); }
    const k = clamp(20 / (px * .36), 1, 2.3), T = []; for (const h of S.holes) { const dn = ease(clamp((h.full || 0) * 1.5, 0, 1)); if (dn > .98) continue; const x = h.x + h.r * .8 + .1, y = h.y + h.r * .55, a = .12 * Math.sin(time * 1.7 + h.w), q = qAxis(0, 0, 1, a); G.draw(flagM(), pose([x, y, 0], q, k * (1 - dn)), { shine: .5 }); T.push([x, y, a, h.pts, 1 - dn]); }
    for (const [x, y, a, n, e] of T) { const c = Math.cos(a), s = Math.sin(a), K = k * e, at = (u, z) => [x + (u * c + .06 * s) * K, y + (u * s - .06 * c) * K, z * K]; G.sprite(numT(n), [0, 0, 1, 1], [at(.09, .65), at(.33, .65), at(.09, .41), at(.33, .41)]); } G.solid();
  }
  const penPose = p => { const f = p.st === 'slide' ? clamp(p.t > 0 ? 1 : 1, 0, 1) : p.st === 'up' ? 1 - ease(clamp(p.t / .5, 0, 1)) : 0; p.lie = mix(p.lie || 0, f, .3); const w = Math.sin(p.w) * .12 * (1 - p.lie), hop = Math.sin(clamp(p.hop, 0, 1) * Math.PI) * .11 * (1 - p.lie), q = qMul(qAxis(0, 0, 1, -p.h), qMul(qAxis(1, 0, 0, -p.lie * 1.5), qAxis(0, 1, 0, w))); return { at: [p.x, p.y, .15 * p.lie + hop], q, hop }; };
  function pensDraw(px) {   /* a bit bigger when they're far away, or they'd be specks on a phone */
    const K = 1.18 * clamp(40 / px, 1, 1.5); for (const p of S.pens) { const o = penPose(p), M = pose(o.at, o.q, K); thin(penM(), mirror(pose(o.at, o.q, K)), { shine: .3, al: .13 * p.al }); (p.al < 1 ? thin : G.draw)(penM(), M, { shine: .7, al: p.al, deep: 1 }); const flap = .16 + .9 * p.lie + .8 * o.hop / .11 + (p.st === 'slide' && p.mv ? .35 * Math.sin(time * 30 + p.w) : 0); for (const e of [-1, 1]) { const s = qRot(o.q, [e * .14 * K, 0, .43 * K]); G.draw(wingM(), pose([o.at[0] + s[0], o.at[1] + s[1], o.at[2] + s[2]], qMul(o.q, qMul(qAxis(0, 1, 0, -e * flap), qAxis(0, 0, 1, e > 0 ? 0 : Math.PI))), K), { shine: .7, al: p.al, deep: 1 }); } }
  }
  function gatesDraw() {
    for (const G2 of S.gates) for (const e of [-1, 1]) { const b = G2.b[e > 0 ? 1 : 0], x = G2.x + e * G2.w / 2, q = qAxis(0, 1, 0, b), M = pose([x, G2.y, 0], q), t = G2.got < 0 ? [.45, .47, .5] : [1, 1, 1]; G.draw(poleM(), mirror(pose([x, G2.y, 0], q)), { al: .13, shine: .3 }); G.draw(poleM(), M, { shine: .8 }); G.draw(bannerMs[G2.got > 0 ? 2 : G2.c](), pose([x, G2.y, 0], qMul(q, qAxis(0, 0, 1, (e > 0 ? 0 : Math.PI) + .16 * Math.sin(time * 2.3 + G2.y + e)))), { shine: .5, tint: t }); }
  }
  function drops() { for (const d of S.drops) { const q = G.at(d.x, d.y, Math.max(0, d.z)), e = G.at(d.x + d.r, d.y, Math.max(0, d.z)); G.spot(q[0], q[1], Math.max(1.1, e[0] - q[0]), Math.max(1.1, e[0] - q[0]), d.w ? [.93, .95, .98] : [.78, .9, .96], .9, 'disc', 0); } if (S.drops.length) G.flush(); }
  /** the spot you pick for the stone; arrows past it when it's to be hit hard */
  function mark(q0, th) { const pu = 1 + .06 * Math.sin(time * 4), r = SR * 1.5 * th * pu; G.flat(q0.x, q0.y, .0006, r * 1.35, r * 1.35, [.02, .06, .16], .28, 'shade'); G.flat(q0.x, q0.y, .0006, r, r, [1, 1, 1], .95, 'disc', 0); G.flat(q0.x, q0.y, .0006, r * .84, r * .84, [.05, .16, .42], .95, 'disc', 0); G.flat(q0.x, q0.y, .0006, r * .34, r * .34, [1, 1, 1], .95, 'disc', 0); if (S.hard[S.turn]) for (let i = 0; i < 3; i++) for (const e of [-1, 1]) G.flat(q0.x + e * .085 * th, q0.y + (.42 + i * .2) * th, .0006, .13 * th, .034 * th, [.05, .16, .42], .95 - .25 * i, 'line', 0, -e * .72); }
  const lin = c => c.map(v => Math.pow(v, 1 / 2.2));
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, team = U.looks();
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team, glowTex: glow, glow: .1 + .22 * k + .08 * (m.bass || 0) + .4 * flash, lamp: .02 * k + .06 * flash, nearTex: near, near: 1, X: NEAR });
    if (S.gm !== 'classic') oddFlat();
    // on the ice: the swept streaks, the shadows, the line you aim (and on Easy, where it will stop), the skip's broom
    for (const q of marks) { const a = clamp(1 - (time - q.t) / 9, 0, 1) * .22 * q.a; G.flat(q.x, q.y, .0004, .16, .045, [.03, .05, .09], a, 'shade'); }
    for (const p of specks) G.flat(p.x, p.y, .001, p.r, p.r, [.93, .96, 1], .85 * clamp(1 - p.t / 2.5, 0, 1), 'disc', 0);
    const aiming = S.phase === 'aim', A = S.aim, l = Math.hypot(A.xt, YT - Y0);
    const spot = aiming && mine() && !drag && hm() && S.gm !== 'slalom', q0 = S.spots[S.turn]; if (spot) {   /* where the line points, up to the skip's broom, and the spot itself */
      const ux = A.xt / l, uy = (YT - Y0) / l, an = Math.atan2(uy, ux), q = SOL.k ? SOL : solve(), th = G.far || !(G.H > G.W * 1.05) ? 1 : 1.9; for (let d = .6; d < l - .3; d += .7) G.flat(ux * d, Y0 + uy * d, .0005, .16, .026 * th, [.08, .14, .32], .62, 'disc', 0, an);
      if (S.cl.see) { const a = S.hard[S.turn] ? alone(q.v(PC), q.xt, A.s, S.ice, null, { dt: 1 / 30, f: drag1() }) : alone(q.v(PC), q.xt, A.s, S.ice, null, { dt: 1 / 30, f: drag1() }); for (const p of a.path) if (p[1] > Y0 + 3 && (!S.hard[S.turn] || p[1] < q0.y)) G.flat(p[0], p[1], .0005, .03 * th, .03 * th, [.12, .4, .85], .7, 'disc', 0); }
      if (S.gm !== 'holes') mark(q0, th); }
    if (aiming && (drag || mine() && !spot && S.gm !== 'slalom')) {
      const ux = A.xt / l, uy = (YT - Y0) / l, len = A.w > .02 ? 4 + 18 * clamp(A.w / .55, 0, 1) : 2.5;
      const an = Math.atan2(uy, ux); for (let d = .6; d < len; d += .7) G.flat(ux * d, Y0 + uy * d, .0005, .16, .028, [.08, .14, .32], .75 * (1 - d / (len + 3)), 'disc', 0, an);
      if (S.cl.see && A.w > .05) { const a = alone(speed(A.w), A.xt, A.s, S.ice); for (const p of a.path) if (p[1] > Y0 + 3) G.flat(p[0], p[1], .0005, .026, .026, [.12, .4, .85], .6, 'disc', 0); if (!a.out) G.flat(a.x, a.y, .0006, SR * 1.1, SR * 1.1, [.12, .4, .85], .9, 'ring', 0); }
    }
    const waiting = (S.phase === 'aim' || S.phase === 'ready' || S.phase === 'free') && (U.on() ? U.free || S.thrown[S.turn] < S.P : true), all = waiting ? S.stones.concat([{ x: 0, y: Y0 - .25 * (1 - clamp(S.aim.w * 3, 0, 1)) + (drag || U.holding() ? -.3 * S.aim.w : 0), team: S.turn, a: Math.PI / 2 + Math.atan2(S.aim.xt, YT - Y0) * 4, al: 1, wait: 1 }]) : S.stones;
    for (const s of all) if (!s.sunk) { const r = s.r || (S.gm === 'snow' && s.wait ? .16 : SR); G.flat(s.x + r * .14, s.y + r * .1, .0005, r * 1.4, r * 1.4, [0, 0, 0], .42 * Math.min(1, s.al == null ? 1 : s.al), 'shade'); }
    G.flush();
    G.lights = [[.25, -.45, .86, -1, [1.35, 1.25, 1.12]], [-.5, .6, .62, -1, [.3, .33, .42]], [0, YT - .6, 5.5, 1, [6 * (.3 + .5 * k), 5 * (.3 + .5 * k), 4 * (.3 + .5 * k)]], [0, YW() + 1, 2.5, 4, [8, 4.5, 2.2]], [0, 4, 6, 6, [3, 2.8, 2.6]]]; G.sky = [.2, .18, .16]; G.gnd = [.36, .39, .44];
    G.solid(); const e0 = G.at(0, YT, 0), px = G.at(1, YT, 0)[0] - e0[0]; if (S.gm === 'holes') wellsDraw(px);
    if (S.gm === 'snow') { G.draw(driftM(), pose([0, 0, 0], [0, 0, 0, 1]), { shine: .1 }); for (const s of all) { const r = s.r || .16, w = s.sq ? Math.sin(s.sq * 9) * s.sq * .1 : 0, q = s.q || [0, 0, 0, 1]; G.draw(snowM(), pose([s.x, s.y, r * (.95 + w)], q, r * (1 + w * .5)), { shine: .2, al: Math.min(1, s.al == null ? 1 : s.al), deep: 1 }); s.fl = s.mv ? 0 : Math.min(1, (s.fl || 0) + dt * 3); const up = s.fl * (1 + .35 * Math.sin(s.fl * Math.PI)); if (up > .02 && !s.out) G.draw(markMs[s.team](), pose([s.x, s.y, r * (1.86 + w)], qAxis(0, 0, 1, .2 + .16 * Math.sin(time * 1.9 + s.x)), up), { shine: .5 }); } }
    if (S.gm === 'pen') pensDraw(px); if (S.gm === 'slalom') gatesDraw();
    if (S.gm !== 'snow') for (const s of all) {   /* the stone, its reflection in the ice, and its handle turning as it goes */
      const al = Math.min(1, s.al == null ? 1 : s.al), q = qAxis(0, 0, 1, s.a), M = s.sunk ? sinkPose(s) : pose([s.x, s.y, 0], q), Mr = pose([s.x, s.y, 0], q); for (const i of [8, 9, 10]) Mr[i] = -Mr[i]; if (!s.sunk) {
      G.draw(stoneM, Mr, { rock: .5, seed: (s.team * 7 + 1.3), shine: .4, al: .1 * al }); G.draw(handM[s.team], Mr, { shine: .4, al: .09 * al }); }
      G.draw(stoneM, M, { rock: .5, seed: (s.team * 7 + 1.3), shine: .9, al }); G.draw(handM[s.team], M, { shine: 1, al });
    }
    if (S.phase === 'run' && S.cur && S.cur.mv && S.gm !== 'slalom' && (S.cur.sw > .05 || hand.on && canSweep())) { const b = broomAt(S.cur), wob = Math.sin(time * 22) * .06 * (S.cur.sw || 0); G.draw(broomMs[S.cur.team], pose([b[0] + wob, b[1], 0], qAxis(0, 0, 1, Math.sin(time * 9) * .12)), { shine: .4 }); }
    if (aiming && S.gm !== 'slalom' && S.gm !== 'pen') { const t = S.turn; G.draw(broomMs[1 - t] || broomMs[0], pose([A.xt, YT, 0], qAxis(0, 0, 1, Math.PI + .25)), { shine: .4 }); }
    G.flush(); if (spot && S.gm === 'holes') { mark(q0, G.far || !(G.H > G.W * 1.05) ? 1 : 1.9); G.flush(); } if (S.drops.length) drops();
    if (U.on() && (!(G.H > G.W * 1.05) || S.phase === 'aim' && (S.gm === 'pen' || S.gm === 'holes')) && !G.far && S.gm !== 'slalom' && S.phase !== 'endshow' && S.phase !== 'settle' && !(S.phase === 'run' && S.cur && S.cur.y > YH1 - 2)) houseMap(team);
    if (S.cl.tire && S.phase === 'run' && canSweep() && S.gm !== 'slalom') { const x = G.W - U.ins.r - 26, y0 = G.H - U.ins.b - 40, hgt = 90; G.line(x, y0, x, y0 - hgt, 4, 4, [.2, .25, .32], .7, 'line', 0); G.line(x, y0, x, y0 - hgt * S.stam, 4, 4, S.stam > .3 ? [.55, .85, 1] : [1, .45, .3], .95, 'line', 0); G.flush(); }
  }
  const YW = () => 27.5, sinkPose = s => { const t = s.st, z = -.5 * t * t - .06 * Math.min(1, t * 6); return pose([mix(s.x, s.sunk.x, Math.min(1, t * 2)), mix(s.y, s.sunk.y, Math.min(1, t * 2)), z], qMul(qAxis(1, .4, 0, -Math.min(.9, t * 1.6)), qAxis(0, 0, 1, s.a))); };
  /* sideways the house is off the top of the screen while you aim: a little drawing of it, with the stones in it */
  function houseMap(team) {
    const r0 = 46, x = G.W - U.ins.r - r0 - 14, y = U.ins.t + 80 + r0, sc = r0 / RING[0], c = team ? [lin(team[0]), [.9, .92, .95], lin(team[1]), [.9, .92, .95]] : [[.15, .3, .7], [.9, .92, .95], [.7, .1, .1], [.9, .92, .95]];
    G.spot(x, y, r0 + 5, r0 + 5, [.05, .07, .1], .7, 'disc', 0); RING.forEach((r, i) => G.spot(x, y, r * sc, r * sc, c[i], .95, 'disc', 0));
    for (const s of S.stones) { if (s.out || s.y < YT - 3) continue; const sx = x + s.x * sc, sy = y - (s.y - YT) * sc; if (Math.hypot(sx - x, sy - y) > r0 + 10) continue; G.spot(sx, sy, SR * sc * 1.3, SR * sc * 1.3, [.25, .25, .27], 1, 'disc', 0); G.spot(sx, sy, SR * sc * .7, SR * sc * .7, HAND[s.team].slice(0, 3), 1, 'disc', 0); }
    for (const h of S.holes) if (h.y > YT - 2) G.spot(x + h.x * sc, y - (h.y - YT) * sc, h.r * sc, h.r * sc, [.03, .1, .16], 1, 'disc', 0); for (const p of S.pens) if (!p.out && Math.hypot(p.x, p.y - YT) < 2.2) { G.spot(x + p.x * sc, y - (p.y - YT) * sc, 4.6, 4.6, [.03, .03, .05], 1, 'disc', 0); G.spot(x + p.x * sc, y - (p.y - YT) * sc + 1, 2.4, 2.4, [.95, .95, .9], 1, 'disc', 0); }
    if (mine() && hm()) { const q = S.spots[S.turn]; if (q.y > YT - 2.4) { G.spot(x + q.x * sc, y - (q.y - YT) * sc, 6, 6, [1, 1, 1], 1, 'disc', 0); G.spot(x + q.x * sc, y - (q.y - YT) * sc, 4.4, 4.4, [.05, .16, .42], 1, 'disc', 0); } } G.flush();
  }
  /* the lesson: always the ordinary game, on ice with nobody else's stones till the last step */
  const LSN = () => { if (S.gm !== 'classic') { U.run = 'classic'; start(); } const PC2 = hm; return [
    { say: { pc: 'Point at the middle of the rings, or use the arrow keys. That’s where the stone should stop.', touch: 'The rings are at the far end. Press anywhere on the ice and pull back: the farther, the harder the throw.' }, done: () => PC2() ? S.phase === 'aim' && Math.hypot(S.spots[0].x, S.spots[0].y - YT) < .45 && S.moved : S.phase === 'aim' && S.aim.w > .2 },
    { say: { pc: 'Hold the mouse button, or Space, and let go while the bar is in the gold. It has to stop on the rings.', touch: 'Pull back till it says Draw weight, then let go. It has to stop on the rings.' }, done: c => { if (c.n == null) c.n = S.fr.n; return S.fr.n > c.n && S.lt && S.lt.house && S.phase !== 'run' || S.fr.n > c.n + 2; } },
    { say: { pc: 'Stones curl as they slow down. Press C, or the button, to curl it the other way. See how the line moves: that’s where you send it so it curls onto the spot.', touch: 'Stones curl as they slow down. Tap the button to curl it the other way, and pull a bit sideways to make up for it.' }, done: c => { if (c.s == null) c.s = S.aim.s; return S.phase === 'aim' && S.aim.s !== c.s; } },
    { say: { pc: 'Throw again, and hold the button, S or Space while the stone slides. That’s sweeping: it runs farther and curls less.', touch: 'Throw again, then rub the ice just ahead of the stone. That’s sweeping: it runs farther and curls less.' }, done: () => S.phase === 'run' && S.swept > 1.3 },
    { say: { pc: 'Now a light one on purpose: let go just before the gold, then sweep it onto the rings.', touch: 'Now throw one a little light, and sweep it onto the rings.' }, done: c => { if (c.n == null) c.n = S.fr.n; const l = S.lt; return S.fr.n > c.n && l && l.house && l.sw > .8 || S.fr.n > c.n + 3; } },
    { say: { pc: 'There’s a yellow stone in the way. Press W to hit hard, point at it, and throw it off the rings.', touch: 'There’s a yellow stone in the way. Pull back almost all the way and knock it off the rings.' }, done: () => { if (S.phase !== 'run' && S.phase !== 'settle' && !S.stones.some(s => s.team === 1 && !s.out)) { if (S.tgt) { S.tgt = false; return true; } for (const s of S.stones) { s.out = 1; s.mv = false; } S.stones.push({ x: .1, y: YT + .1, team: 1, out: 0, vx: 0, vy: 0, s: 0, a: 1, mv: false, sw: 0, al: 1 }); S.tgt = true; } return false; } }
  ]; };
  // ---- your hand: pull back and let go; then rub the ice
  U.hold({ rate: 1.3, can: mine, at: () => U.up ? [G.W / 2, G.H - U.ins.b - 142] : null, get label() { return S.gm === 'slalom' ? 'Hold to throw' : 'Point, then hold'; }, zone: () => solve().z,
    point(X, Y) { if (U.holding() || S.gm === 'slalom') return; const p = RM.hit(X, Y, [0, 0, 1], 0); if (p) { S.moved = true; spotTo(p[0], p[1]); } }, nudge(x, y) { if (U.holding()) return; S.moved = true; const q = S.spots[S.turn]; spotTo(q.x + x * 1.8, q.y + y * 2.8); },
    lift(p) { S.aim.w = p * .6; cw.hidden = true; }, go(p) { const q = solve(); letGo({ v: q.v(p), xt: q.xt, s: S.aim.s }); } });
  const cv = U.cv, PULL = () => Math.min(G.H * .36, 300);
  function aimFrom(x, y) { const dx = x - drag.x, dy = y - drag.y, pull = Math.max(0, dy); S.aim.w = clamp(pull / PULL(), 0, 1); S.aim.xt = clamp(-dx / Math.max(pull, 70) * 3.2, -2.5, 2.5); weightWord(); }
  function weightWord() { const v = speed(S.aim.w), d = v * v / (2 * A0 * S.cl.f) + Y0; cw.hidden = !(mine() && S.aim.w > .02); cw.textContent = S.aim.w < .03 ? '' : d < YH1 ? 'Too light: it won’t reach the far line' : d < YT - RING[0] - SR ? 'Guard weight' : d < YB + SR ? 'Draw weight' : v < 6 ? 'Firm: through the house' : 'Takeout weight'; }
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e);
    if (mine()) { drag = { id: e.pointerId, x, y }; S.aim.w = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); return; }
    if (canSweep()) { hand.on = true; hand.st = 'p'; hand.m = e.pointerType === 'mouse'; hand.id = e.pointerId; hand.x = hand.px = x; hand.y = hand.py = y; hand.path = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); }
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = U.spot(e); if (drag && e.pointerId === drag.id) { aimFrom(x, y); return; }
    if (S.gm === 'slalom' && S.phase === 'run' && e.pointerType === 'mouse' && canSweep()) { if (Math.hypot(x - hand.x, y - hand.y) > 2 || hand.st === 'p') hand.st = 'p'; hand.x = x; hand.y = y; return; }
    if (hand.on && e.pointerId === hand.id) { const p = RM.hit(x, y, [0, 0, 1], 0), s = S.cur, ahead = s && p[1] > s.y - .4 && p[1] < s.y + 4 && Math.abs(p[0] - s.x) < 1.2; if (ahead) hand.path += Math.hypot(x - hand.px, y - hand.py); hand.px = hand.x = x; hand.py = hand.y = y; }
  });
  const up = e => {
    if (drag && e.pointerId === drag.id) { const [x, y] = U.spot(e); aimFrom(x, y); drag = null; if (e.type === 'pointerup' && mine() && S.aim.w > .04) letGo({ v: speed(S.aim.w), xt: S.aim.xt, s: S.aim.s }); else { S.aim.w = 0; cw.hidden = true; } return; }
    if (hand.on && e.pointerId === hand.id) { hand.on = false; if (S.gm === 'slalom' && !hand.m) hand.st = ''; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cu.addEventListener('click', e => { e.stopPropagation(); if (!mine()) return; S.aim.s = -S.aim.s; S.spin[S.turn] = S.aim.s; snd.tone(.04, 520, .05, { type: 'triangle' }); bar(); if (hm()) { const s = S.aim.s; solve(); if (S.aim.s !== s) U.say(`It only gets there curling ${S.aim.s > 0 ? 'right' : 'left'}`, 1400); } });
  wt.addEventListener('click', e => { e.stopPropagation(); if (!mine()) return; S.hard[S.turn] = !S.hard[S.turn]; snd.tone(.04, S.hard[S.turn] ? 380 : 460, .05, { type: 'triangle' }); bar(); });
  const SIDE = { ArrowLeft: -1, ArrowRight: 1, a: -1, A: -1, d: 1, D: 1 }, held = new Set(), sides = () => { hand.dir = 0; for (const k of held) hand.dir = SIDE[k]; };
  function key(e) {   /* the arrows and Space of the aim belong to U.hold */
    const k = e.key; if (mine()) { if (k === 'c' || k === 'C') { cu.click(); return true; } if (k === 'w' || k === 'W') { if (hm()) wt.click(); return true; } return false; }
    if (canSweep()) { if (S.gm === 'slalom') { if (SIDE[k]) { held.add(k); hand.st = 'k'; sides(); return true; } } else if (k === 's' || k === 'S' || k === ' ' || k === 'Enter') { hand.keys = 1; return true; } }
    return false;
  }
  const keyUp = e => { if (SIDE[e.key]) { held.delete(e.key); sides(); } else if (e.key === 's' || e.key === 'S' || e.key === ' ' || e.key === 'Enter') hand.keys = 0; }, blur = () => { held.clear(); sides(); hand.keys = 0; }; addEventListener('keyup', keyUp, true); addEventListener('blur', blur);
  function hear(m) {
      if (m.k === 'throw' && m.r && me().far && S.phase === 'aim') { const r = m.r; go({ v: clamp(+r.v || 0, 3, 8), xt: clamp(+r.xt || 0, -2.6, 2.6), s: r.s < 0 ? -1 : 1 }); }
      else if (m.k === 'throw' && m.r && me().far && S.phase === 'ready') { aimStart(); hear(m); }
      else if (m.k === 'sw' && S.cur && (U.who[S.cur.team] || {}).far) S.farSw = clamp(+m.v || 0, 0, 1.3);
      else if (m.k === 'rest' && !U.guest && S.cur && (U.who[S.cur.team] || {}).far && (S.phase === 'run' || S.phase === 'settle')) { S.stones = unpack(m.st); S.cur = null; S.gotRest = true; if (S.phase === 'run') { S.phase = 'settle'; S.t = 0; } }
      else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
  }
  const A = U.api({ T: { get S() { return S; }, solve, line, cpuOdd, fresh, letGo, alone, speed, step, hear, get hand() { return hand; }, get cam() { return cam; }, set warp(v) { warp = clamp(v | 0, 1, 40); }, set view(v) { tview = v; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); for (let i = 0; i < warp; i++) tick(dt, i ? {} : m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); fresh(); load(m); }, hear }); A.destroy = () => { removeEventListener('keyup', keyUp, true); removeEventListener('blur', blur); U.gone(); }; return A;
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Curling;
