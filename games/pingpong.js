'use strict';
/* Ping pong for the "Night Owls" set: a table tennis club in a basement, late at night. games/pingpong-base.jpg is the rendered room,
   pingpong-glow.jpg its sign and lamps alone; the ball and both paddles are live. Against the computer to eleven (by two clear, the
   serve changing every two points), or alone against a ball machine. When nobody plays, two computers rally by themselves.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/pingpong.py. */
const Pingpong = (() => {
const { clamp, mix, V, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const TOP = .76, L = 2.74, W2 = .7625, NY = L / 2, NH = .1525, PX = W2 + .1525, BR = .02, GR = 9.81, KD = .11, KM = .0042, E = .88, MU = .25;
const CAM = { eye: [0, -1.3, 2.25], at: [0, 1.5, .5], up: [0, 0, 1], tx: 1.0, ty: 1.0 };
const PY = [-.22, L + .22], BALLS = 30, SHOW = 2.0;   // where each player stands; the ball is drawn a little larger than it is, to be seen
const LV = { easy: { run: 2.2, react: .22, err: .12, pow: [.12, .45], miss: .3, reach: .22, smash: .1, chop: .14, side: .06, spin: .6 }, normal: { run: 2.9, react: .15, err: .07, pow: [.28, .72], miss: .18, reach: .25, smash: .5, chop: .2, side: .16, spin: .85 },
  hard: { run: 3.8, react: .08, err: .035, pow: [.45, .95], miss: .1, reach: .29, smash: .85, chop: .24, side: .26, spin: 1.1 }, auto: { run: 3.2, react: .12, err: .06, pow: [.3, .8], miss: .16, reach: .3, smash: .55, chop: .22, side: .2, spin: .9 } };   // smash: how often a high ball gets put away; chop, side: how often a stroke is one
const CHL = [{ pace: .86, spin: .72, reach: 1.2 }, { pace: 1, spin: 1, reach: 1 }, { pace: 1.12, spin: 1.25, reach: 1 }, { pace: 1.2, spin: 1.45, reach: .78 }];   /* the challenge, for both players: easy, normal, hard, pro */
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
/* ---- the ball in the air: gravity, the air holding it back, and spin bending it (w in radians a second) */
function fly(b, h) {
  const v = b.v, s = Math.hypot(v[0], v[1], v[2]), c = V.cross(b.w, v);
  for (let i = 0; i < 3; i++) v[i] += (-KD * s * v[i] + KM * c[i]) * h;
  v[2] -= GR * h; for (let i = 0; i < 3; i++) b.p[i] += v[i] * h;
  const d = Math.exp(-h * .3); for (let i = 0; i < 3; i++) b.w[i] *= d;
}
/** off the table: it comes up a little slower, and the spin grips: topspin kicks it on, backspin holds it back */
function bounce(b) {
  const v = b.v, w = b.w, vz = Math.max(0, -v[2]); v[2] = vz * E;
  const cx = v[0] - BR * w[1], cy = v[1] + BR * w[0], sl = Math.hypot(cx, cy); if (sl < 1e-4) return;
  const J = Math.min(.4 * sl, MU * (1 + E) * vz), jx = -J * cx / sl, jy = -J * cy / sl; v[0] += jx; v[1] += jy; w[0] += 1.5 * jy / BR; w[1] -= 1.5 * jx / BR;
  if (w[2]) { v[0] -= Math.sign(v[1]) * w[2] * .0015 * Math.min(vz, 3); w[2] *= .7; }   // sidespin: its axis is never quite upright, so it kicks off the table the way it curved
}
/** one small step of a ball; what it met on the way: 'table', 'net', 'tape', 'floor' or '' */
function step(b, h) {
  const y0 = b.p[1], z0 = b.p[2]; fly(b, h); const p = b.p, v = b.v;
  if ((y0 - NY) * (p[1] - NY) < 0 && Math.abs(p[0]) < PX) {
    const t = (NY - y0) / (p[1] - y0), z = z0 + (p[2] - z0) * t;
    if (z < TOP + NH - BR * .3 && z > TOP - BR) { p[1] = NY - Math.sign(v[1]) * BR * 1.1; v[1] *= -.12; v[0] *= .5; v[2] *= .35; return 'net'; }
    if (z < TOP + NH + BR && z > TOP) { v[1] *= .55; v[2] = Math.abs(v[2]) * .45 + .45; return 'tape'; }
  }
  if (p[2] - BR <= TOP && z0 - BR > TOP - .002 && v[2] < 0 && Math.abs(p[0]) <= W2 + BR * .4 && p[1] >= -BR * .4 && p[1] <= L + BR * .4) { p[2] = TOP + BR; bounce(b); return 'table'; }
  if (p[2] <= BR) { p[2] = BR; if (v[2] < 0) { v[2] *= -.55; v[0] *= .8; v[1] *= .8; for (let i = 0; i < 3; i++) b.w[i] *= .5; } return Math.abs(v[2]) > .25 ? 'floor' : ''; }
  if (Math.abs(p[0]) > 2.4) { p[0] = Math.sign(p[0]) * 2.4; v[0] *= -.3; } if (p[1] < -1.6 || p[1] > 4.4) { p[1] = clamp(p[1], -1.6, 4.4); v[1] *= -.3; }
  return '';
}
/** where a ball hit by side (0 near, 1 far) first comes down: u is how far along the table it got, from the hitter's own end */
function land(p0, v0, w0, side, n = 1) {
  const b = { p: p0.slice(), v: v0.slice(), w: w0.slice() }, h = 1 / 240; let k = 0;
  for (let i = 0; i < 900; i++) { const e = step(b, h); const u = side ? L - b.p[1] : b.p[1];
    if (e === 'net') return { u: NY - .03, x: b.p[0], net: true };
    if (e === 'table' && ++k >= n) return { u, x: b.p[0], b };
    if (e === 'floor' || b.p[2] < TOP - .05 && (b.p[1] < -.05 || b.p[1] > L + .05 || Math.abs(b.p[0]) > W2 + .05)) return { u: u < NY ? Math.min(u, NY - .04) : Math.max(u, L + .05), x: b.p[0], out: true }; }
  return { u: 99, x: b.p[0], out: true };
}
/** the throw that takes the ball from p, with spin w and a speed along the table, down on the point (tx, along tu) */
function solve(p, w, hs, tu, tx, side, n = 1) {
  let ax = tx, best = null;
  for (let it = 0; it < 3; it++) {
    const ty = side ? L - tu : tu, dx = ax - p[0], dy = ty - p[1], dl = Math.hypot(dx, dy) || 1, vx = dx / dl * hs, vy = dy / dl * hs; let lo = -8, hi = 8;
    for (let k = 0; k < 20; k++) { const vz = (lo + hi) / 2, q = land(p, [vx, vy, vz], w, side, n); if (q.u < tu) lo = vz; else hi = vz; }
    const v = [vx, vy, (lo + hi) / 2], r = land(p, v, w, side, n); best = { v, r }; if (r.net || r.out) break; ax += (tx - r.x) * .9;
  }
  return best;
}
const spinFor = (p, tx, ty, top, sw) => { const dx = tx - p[0], dy = ty - p[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * top, dx / l * top, sw]; };
/** how much topspin (above 0) or backspin (below) a ball carries along the way it travels */
const topOf = b => { const l = Math.hypot(b.v[0], b.v[1]) || 1; return (b.w[1] * b.v[0] - b.w[0] * b.v[1]) / l; };
/** the strokes, each with its name and the color of the streak it leaves */
const SHOT = { drive: ['Topspin', [1, .4, .1]], smash: ['Smash', [1, .84, .42]], chop: ['Chop', [.3, .58, 1]], side: ['Sidespin', [.5, .92, .36]], block: ['Block', [.9, .86, .8]], lob: ['Pop-up', [.9, .86, .8]], serve: ['', [1, .55, .2]] };
const css = c => `rgb(${c.map(x => Math.round(x * 255)).join(',')})`;

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  let me = null; const U = table(o, { id: 'pingpong', name: 'Ping pong', cpu: 'Against the computer, to eleven:', solo: 'By yourself, against the ball machine', friend: false, side: true,
    motion: 'Lean the phone to move your paddle and swing it through the ball: a plain swing is topspin, a hard one on a high ball smashes, tip the screen back to chop, roll your wrist for sidespin.', swing: s => swing(s), challenge: 'harder sends every ball faster and with heavier spin, and on Pro the ball has to meet the paddle squarely. Easy slows it all down and forgives a stretch.',
    get extra() { return `<p class="shots">${me && me.touch === false ? 'Flick up for topspin (Space), down to chop (Down), with a curve for sidespin (Z, X), hard on a high ball to smash (Up). Keep still to block.' : 'Swipe up for topspin, down to chop, in a curve for sidespin, hard on a high ball to smash. Keep still to block.'}</p>`; },
    colors: { pt1: '#FFF1E8', pt2: '#C9B7B0', pbg: '24,10,9', pac: '#FF6A3D', pon: '#200600' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (solo()) return `<p>You returned ${S.score[0]} of ${BALLS}${S.score[0] >= S.best && S.score[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>`; const t = S.score; return `<p>${t[0] > t[1] ? 'You won' : 'The computer won'}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null; me = U;
  const st = document.createElement('style'); st.textContent = '.pingpong .pl small{font-variant-numeric:tabular-nums}.pingpong.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.pingpong .mn p.shots{font-size:13px;line-height:1.35;margin:2px 0 4px}.pingpong .shot{position:absolute;left:0;top:0;translate:-50% -100%;padding:4px 11px 4px 9px;border-radius:14px;background:rgba(var(--pbg),.84);color:var(--pt1);font-size:14px;font-weight:650;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .35s,transform .9s cubic-bezier(.2,.7,.3,1);display:flex;align-items:center;gap:6px}.pingpong .shot i{width:8px;height:8px;border-radius:50%}.pingpong .shot.on{opacity:1;transition:opacity .08s}.pingpong .shot.far{font-size:12px;padding:3px 9px 3px 7px}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'pingpong-base.jpg'), glow = G.texture(B + 'pingpong-glow.jpg');
  // ---- the things drawn live: an orange ball, two paddles with red and black rubber on a wooden blade
  const ballM = G.mesh(globe(3, (x, y, z) => Math.abs(x) < .15 || x > .93 ? [.62, .2, .03, .55] : [.98, .44, .07, .55])),   // a seam and a printed mark, to see it turn
    RED = [.62, .035, .03, .5], BLK = [.018, .018, .02, .55], WOOD = [.55, .34, .17, .45], HAND = [.42, .25, .12, .5];
  const disc = lathe([[0, -.0065, RED], [.076, -.0065, WOOD], [.079, -.003, WOOD], [.079, .003, WOOD], [.076, .0065, BLK], [0, .0065]], 40);
  for (let i = 0; i < disc.a.length; i += 3) { [disc.a[i + 1], disc.a[i + 2]] = [disc.a[i + 2], disc.a[i + 1]]; [disc.n[i + 1], disc.n[i + 2]] = [disc.n[i + 2], disc.n[i + 1]]; }
  const batM = G.mesh(join(disc, crate(.012, .0105, .052, HAND, [0, 0, -.128]), crate(.016, .012, .012, WOOD, [0, 0, -.074]))), tableM = G.mesh(crate(W2, NY, .014, [0, 0, 0, 1], [0, NY, TOP - .014]));
  const netM = G.mesh(crate(PX, .004, NH / 2, [0, 0, 0, 1], [0, NY, TOP + NH / 2])), I4 = pose([0, 0, 0], [0, 0, 0, 1]);
  let time = 0, flash = 0, kick = 0, keys = { l: 0, r: 0 }, arm = null, trail = [], aimSeen = 0, bq = [0, 0, 0, 1];
  const tags = [0, 1].map(s => { const e = document.createElement('div'); e.className = 'shot' + (s ? ' far' : ''); e.innerHTML = '<i></i><span></span>'; U.root.append(e); return { e, t: 0 }; });
  /** a stroke's name, for a moment, by the paddle that played it */
  function tag(s, kind, p) {
    const n = SHOT[kind]; if (!n || !n[0] || !U.on() || !G.VP) return; const T = tags[s], P = S.P[s], q = G.at(P.x, P.y, Math.max(P.z, TOP + .1) + (s ? .2 : .16)); T.e.querySelector('i').style.background = css(n[1]); T.e.querySelector('span').textContent = n[0];
    q[0] = clamp(q[0], 60, G.W - 60); T.e.style.transition = 'none'; T.e.style.transform = `translate(${q[0].toFixed(0)}px,${q[1].toFixed(0)}px)`; T.e.classList.add('on'); void T.e.offsetWidth; T.e.style.transition = ''; T.e.style.transform = `translate(${q[0].toFixed(0)}px,${(q[1] - (s ? 14 : 26)).toFixed(0)}px)`; T.t = s ? .75 : .9;
  }
  /** turn the ball so its seam runs through the spin's axis: then the seam is seen to roll */
  function seam(w) { const l = Math.hypot(...w); if (l < 1) return; let n = V.cross(w, [0, 0, 1]); const k = Math.hypot(...n); n = k < 1e-3 ? [1, 0, 0] : n.map(x => x / k); const ax = V.cross([1, 0, 0], n), al = Math.hypot(...ax); bq = al < 1e-4 ? (n[0] > 0 ? [0, 0, 0, 1] : qAxis(0, 0, 1, Math.PI)) : qAxis(ax[0] / al, ax[1] / al, ax[2] / al, Math.atan2(al, n[0])); }
  /** the sound of the paddle: a light wooden tock, crisper on a smash, brushed on a chop */
  function tock(kind, pw) {
    snd.wake(); const g = .05 + .09 * pw;
    if (kind === 'chop') { snd.noise(.06 + .04 * pw, 1500, .07, { type: 'lowpass' }); snd.tone(g * .7, 700, .03, { to: 520 }); }
    else if (kind === 'smash') { snd.tone(.15, 1050, .03, { to: 760 }); snd.noise(.12, 3400, .03, { q: 1.1 }); }
    else if (kind === 'block') snd.tone(.06, 880, .028, { to: 700 });
    else { snd.tone(g, 940 + 90 * pw, .032, { to: 700 }); snd.noise(.03 + .06 * pw, 2600 + 900 * pw, .025, { q: 1 }); if (kind === 'side' || kind === 'drive') snd.noise(.025 + .03 * pw, 5200, .05, { q: .8 }); }
  }
  const pad = s => ({ x: 0, z: TOP + .2, y: PY[s], tx: 0, tz: TOP + .2, sw: 0, wait: 0, aim: null, roll: 0 });
  const fresh = () => ({ phase: 'serve', t: 0, server: 0, first: 0, score: [0, 0], fed: 0, ball: { p: [0, PY[0] + .1, TOP + .2], v: [0, 0, 0], w: [0, 0, 0] }, by: 0, expect: '', serve: false, rally: 0, P: [pad(0), pad(1)], best: bestGet(), why: '' });
  const CK = () => U.on() && CHL[U.ch()] || CHL[1],   /* the rally that plays by itself between games stays at Normal */ bestK = () => 'pingpong-best-' + U.challenge, chTag = (s = '', i = 0) => { const c = i || U.challenge === 'normal' ? '' : U.challenge[0].toUpperCase() + U.challenge.slice(1); return s && c ? s + ' · ' + c : s || c; };
  function bestGet() { const v = keep.get(bestK()); return +(v !== null ? v : U.challenge === 'normal' ? keep.get('pingpong-best') : 0) || 0; }   /* the old single best counts as Normal's */
  S = fresh();
  const solo = () => U.mode === 'solo', human = s => s === 0 && U.on() && !U.open(), you = () => human(0);
  function bar() {
    if (!U.on()) return;
    if (solo()) U.bar([{ name: 'You', big: S.score[0], small: chTag(S.phase === 'over' ? `of ${BALLS}` : `Ball ${Math.min(S.fed, BALLS)} of ${BALLS}`) }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: chTag(S.phase === 'over' ? '' : S.server === i ? 'Serving' : '', i), on: S.server === i && S.phase !== 'over' })));
    const serving = S.phase === 'serve' && S.server === 0 && !solo();
    U.hint(S.phase === 'over' || S.rally > 2 && !serving ? '' : serving ? (U.touch ? 'Swipe up to serve. Sideways aims it.' : 'Flick the mouse up to serve, or press Space.') : U.touch ? 'Move your finger to put the paddle in the ball’s way. Swipe up through it to hit harder, sideways to aim.' : 'The paddle follows the mouse. Flick up through the ball to hit harder; Space or the arrows work too.');
  }
  function start() { S = fresh(); arm = null; trail = []; S.server = S.first = solo() ? 1 : R() < .5 ? 0 : 1; S.phase = 'serve'; S.t = 0; place(); bar(); U.say(solo() ? 'Here they come' : S.server === 0 ? 'Your serve' : 'The computer serves', 1200); }
  function stop() { for (const T of tags) { T.t = 0; T.e.classList.remove('on'); } const b = S.ball; S = fresh(); S.ball = b; S.phase = 'dead'; S.t = .6; arm = null; }
  // ---- the rules: who hit last, where it has come down since, whose point it is
  function point(w, why) {
    if (S.phase !== 'rally' && S.phase !== 'toss') return; S.phase = 'dead'; S.t = 0; arm = null; const live = U.on();
    if (solo()) { if (w === 0) { S.score[0]++; flash = .8; snd.tone(.035, 880, .1); } else if (why) U.say(why, 900); bar(); return; }
    if (!live) { S.server = 1 - S.server; return; }
    S.score[w]++; flash = w === 0 ? 1 : .4; if (why) U.say(why, 1000); if (w === 0) { snd.tone(.045, 660, .1); snd.tone(.035, 990, .14, { at: .08 }); } else snd.tone(.035, 330, .16, { to: 280 });
    const [a, b] = S.score, t = a + b; S.server = (S.first + (a >= 10 && b >= 10 ? t : Math.floor(t / 2))) % 2;
    if (Math.max(a, b) >= 11 && Math.abs(a - b) >= 2) { S.phase = 'over'; U.say(a > b ? 'You win' : 'The computer wins', 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 1800); }
    else if (a >= 10 && b >= 10 && a === b) U.say('Deuce', 900); bar();
  }
  function event(e) {
    const b = S.ball, p = b.p, sp = Math.hypot(...b.v), g = clamp(sp / 9, .15, 1);
    if (e === 'table') { snd.tone(.16 * g, 1180 + R() * 90, .055, { to: 950 }); snd.noise(.07 * g, 3800, .025, { q: .9 }); }
    else if (e === 'net' || e === 'tape') { snd.noise(.14 * g, e === 'net' ? 420 : 900, .09, { type: 'lowpass' }); }
    else if (e === 'floor') snd.tone(.07 * g, 760, .05, { to: 620 });
    if (S.phase !== 'rally') return; const side = p[1] < NY ? 0 : 1, by = S.by, other = 1 - by;
    if (e === 'table') {
      if (S.expect === 'own') { if (side === by) S.expect = 'opp'; else point(other, by === 0 ? 'The serve has to bounce on your side first' : ''); }
      else if (S.expect === 'opp') { if (side !== by) { S.expect = 'hit'; if (solo() && by === 0) point(0); } else point(other, by === 0 ? 'Into your own side' : ''); }
      else if (S.expect === 'hit') point(by, other === 0 ? 'Two bounces' : '');
    } else if (e === 'floor') { if (S.expect === 'hit' || S.expect === 'gone') point(by, other === 0 && !solo() ? 'Missed it' : solo() ? 'Missed' : ''); else point(other, by === 0 ? (S.netted ? 'Net' : 'Out') : ''); }
    else if (e === 'net') S.netted = true;
  }
  // ---- a stroke: the ball leaves the paddle for a point on the other side
  function hit(s, sh) {
    sh.kind = sh.kind || 'drive'; S.shot = sh; const b = S.ball, p = b.p, ty = s ? L - sh.tu : sh.tu; const ck = CK(); let hs = sh.hs * ck.pace, w = spinFor(p, sh.tx, ty, sh.top * ck.spin, (sh.sw || 0) * ck.spin), r = null;
    for (let k = 0; k < 6; k++) { r = solve(p, w, hs, sh.tu, sh.tx, s, 1); if (!(r.r.net || r.r.out) || sh.raw || hs < 3.6) break; hs *= .86; w = w.map(x => x * .9); }   // too flat to clear the net: a slower, rounder stroke
    b.v = r.v.slice(); b.w = w; S.by = s; S.expect = sh.serve ? 'own' : 'opp'; S.netted = false; S.rally++; S.phase = 'rally'; S.t = 0;
    const P = S.P[s]; P.sw = 1; P.kind = sh.kind; P.dir = Math.sign(sh.sw || 0); P.x = mix(P.x, p[0], .7); P.z = p[2]; const pw = clamp((hs - 3) / 10, .1, 1); tock(sh.kind, pw); seam(w); trail = []; tag(s, sh.kind, p);
    if (s === 0 && U.touch && navigator.vibrate && you()) navigator.vibrate(sh.kind === 'smash' ? 30 : pw > .6 ? 20 : 12);
    const O = S.P[1 - s]; O.wait = (U.on() && s === 0 ? (LV[U.level] || LV.normal) : LV.auto).react; O.aim = null; if (S.rally === 3 || S.rally === 1) bar();
  }
  /** a serve: up from the hand and down on your own side first. The best of a few tries lands where it was meant to on the other side */
  function serve(s, tx, tu, back) {
    const b = S.ball, p = b.p; let best = null; p[2] = Math.max(p[2], TOP + .28);
    for (const u1 of [.2, .3, .45, .6]) for (const hs of [3.2, 4.0, 4.8, 5.6, 6.4, 7.2]) {
      const x1 = mix(p[0], tx, .35), w = spinFor(p, tx, s ? L - tu : tu, back ? -(50 + hs * 8) : 6 + hs * 2, 0), r = solve(p, w, hs, u1, x1, s, 1); if (r.r.out || r.r.net) continue;
      const q = land(p, r.v, w, s, 2); if (q.out || q.net || q.u <= NY + .05 || q.u > L - .02 || Math.abs(q.x) > W2 - .02) continue; const c = Math.abs(q.u - tu) + .6 * Math.abs(q.x - tx); if (!best || c < best.c) best = { c, v: r.v, w };
    }
    if (!best) { const w = [0, 0, 0]; best = { v: solve(p, w, 3.4, .55, p[0], s, 1).v, w }; }
    b.v = best.v.slice(); b.w = best.w; S.by = s; S.expect = 'own'; S.netted = false; S.rally = 1; S.phase = 'rally'; S.t = 0; S.P[s].sw = 1; S.P[s].kind = back ? 'chop' : 'drive'; S.P[s].dir = 0; S.shot = { kind: back ? 'chop' : 'serve' }; trail = []; seam(best.w); tock(back ? 'chop' : 'drive', .3); if (back) tag(s, 'chop', p);
    S.P[1 - s].wait = (U.on() && s === 0 ? (LV[U.level] || LV.normal) : LV.auto).react; bar();
  }
  function feed() {   // the ball machine: a ball over to your side, faster and with more spin as it goes
    const k = S.fed / BALLS, b = S.ball; S.fed++; b.p = [(R() - .5) * .5, L + .28, TOP + .32]; b.v = [0, 0, 0]; const kind = R() < .15 + .5 * k ? (R() < .55 ? 'chop' : 'side') : 'drive', tx = (R() - .5) * 1.1 * (.5 + k), tu = mix(1.75, 2.55, R()), hs = (kind === 'chop' ? mix(3.8, 6, k) : mix(4.2, 9.5, k)) + R(),
      w = spinFor(b.p, tx, L - tu, kind === 'chop' ? -mix(70, 150, k) : mix(40, 160, k * R()), kind === 'side' ? (R() < .5 ? -1 : 1) * mix(70, 140, k) : 0);
    const ck = CK(), r = solve(b.p, w.map(x => x * ck.spin), hs * ck.pace, tu, tx, 1); b.v = r.v.slice(); b.w = w.map(x => x * ck.spin); seam(b.w); trail = []; S.by = 1; S.expect = 'opp'; S.netted = false; S.phase = 'rally'; S.rally = 0; S.t = 0; snd.wake(); snd.noise(.06, 700, .05, { type: 'lowpass' }); snd.tone(.05, 140, .06, { to: 90 }); S.shot = { kind }; bar();
  }
  // ---- the players: where a returned ball will be when it is time to meet it
  function meet(s) {   // after the bounce on s's side: past the top of the bounce, or on the way past the end
    const b = { p: S.ball.p.slice(), v: S.ball.v.slice(), w: S.ball.w.slice() }; let bounced = S.expect === 'hit', t = 0;
    for (let i = 0; i < 600; i++) { const e = step(b, 1 / 120); t += 1 / 120; if (e === 'table') { if ((b.p[1] < NY ? 0 : 1) === s) bounced = true; else if (bounced) break; }
      if (e === 'floor' || e === 'net') break; if (bounced && (b.v[2] < 0 && b.p[2] < TOP + .45 || (s ? b.p[1] > L + .12 : b.p[1] < -.12))) return { x: b.p[0], z: b.p[2], t }; }
    return null;
  }
  function ai(s, dt) {
    const P = S.P[s], lv = U.on() && s === 1 ? LV[U.level] || LV.normal : LV.auto; P.wait -= dt;
    const coming = S.phase === 'rally' && S.by !== s && (S.expect === 'opp' || S.expect === 'hit' || S.expect === 'own');
    if (coming && P.wait <= 0 && !P.aim) P.aim = meet(s) || { x: S.ball.p[0] * .5, z: TOP + .25 };
    if (!coming) P.aim = null; const tx = P.aim ? P.aim.x : S.phase === 'serve' && S.server === s ? P.x : P.x * .97;
    P.x += clamp(tx - P.x, -lv.run * dt, lv.run * dt); P.tz = P.aim ? P.aim.z : TOP + .2;
  }
  function aiHit(s) {
    const b = S.ball, lv = U.on() && s === 1 ? LV[U.level] || LV.normal : LV.auto, P = S.P[s], O = S.P[1 - s], sp = Math.hypot(...b.v), spin = Math.hypot(...b.w);
    const hard = clamp((sp - 5) / 9 + spin / 450 + Math.abs(b.p[0] - P.x) / (lv.reach * 2), 0, 1);
    const far = Math.abs(b.p[0] - P.x) / (lv.reach * CK().reach); if (far > 1.6) return false; const lunge = far > 1;
    let p = mix(lv.pow[0], lv.pow[1], R()) + (U.on() ? 0 : .35 * kick); const high = b.p[2] > TOP + .3 && sp < 8, inTop = topOf(b);
    let kind = high && !lunge && R() < lv.smash ? 'smash' : R() < lv.chop + (inTop < -60 ? .2 : 0) ? 'chop' : !lunge && R() < lv.side ? 'side' : lunge || p < .22 ? 'block' : 'drive';
    let tx = clamp(-O.x * .35 + gauss() * .3, -W2 + .16, W2 - .16) + gauss() * lv.err * (1 + hard) * 1.3, tu = mix(NY + .45, L - .3, R()) + gauss() * lv.err * (1 + hard), top = 25 + 115 * p, raw = false;
    if (lunge) p = Math.min(p, .3); if (R() < lv.miss * (.25 + hard) + (lunge ? .35 * (far - 1) / .6 : 0)) { raw = true; const k = R(); if (k < .4) { tu = NY + .04; top = -20; } else if (k < .75) tu = L + .22 + R() * .2; else tx = Math.sign(R() - .5) * (W2 + .15 + R() * .15); }
    let hs = 4.4 + 8.6 * clamp(p, 0, 1), sw = gauss() * 12 * p;
    if (kind === 'smash') { hs = 12 + 2.5 * R(); top = 30; tu = mix(L - .5, L - .22, R()) + gauss() * lv.err; tx = clamp(-Math.sign(O.x || gauss()) * (.35 + .3 * R()), -W2 + .12, W2 - .12) + gauss() * lv.err; }
    else if (kind === 'chop') { hs = 3.8 + 2.2 * p; top = -(80 + 70 * R()) * lv.spin; if (!raw) tu = mix(NY + .7, L - .25, R()); }
    else if (kind === 'side') { top = (40 + 60 * p) * lv.spin; sw = (R() < .5 ? -1 : 1) * (70 + 70 * R()) * lv.spin; }
    else if (kind === 'block') { hs = Math.min(hs, 6); top = 12; }
    if ((kind === 'block' || kind === 'chop') && inTop > 110 && R() < .45 / lv.spin) { kind = 'lob'; hs = 3 + R() * .5; top = 15; tu = mix(L - .7, L - .35, R()); }   // a heavy loop it could not hold down pops up: put it away
    else top = (50 + 130 * p) * lv.spin;
    hit(s, { tx, tu, hs, top, sw, raw, kind }); return true;
  }
  // ---- you: the paddle goes where your finger is; a swipe through the ball hits it, a still paddle blocks it back
  function yours(a, b) {   // a: the stroke you armed, or null for a block; b: the ball
    const P = S.P[0], reach = (U.touch ? .3 : .26) * CK().reach, off = (b.p[0] - P.x) / reach; if (Math.abs(off) > 1) return false;
    const inTop = topOf(b), high = b.p[2] > TOP + .27; let kind = a ? a.kind || 'drive' : 'block', p = a ? a.p : .18, tx = a ? a.aim : b.p[0] * .45 + gauss() * .12, top, sw = 0, hs, tu, raw = false;
    if (kind === 'drive' && p >= .8 && high) kind = 'smash';
    tx += off * .32; p *= 1 - .3 * off * off;
    if (kind === 'smash') { hs = 12 + 3 * clamp(p - .8, 0, .5); top = 30; tu = L - .32; tx *= 1.25; }
    else if (kind === 'chop') { hs = 3.8 + 2.6 * Math.min(1, p); top = -(90 + 80 * Math.min(1, p)); tu = NY + .6 + .6 * Math.min(1, p); }
    else if (kind === 'side') { hs = 4.6 + 7 * Math.min(1, p); top = 50 + 60 * Math.min(1, p); sw = Math.sign(a.curve) * clamp(60 + 9 * Math.abs(a.curve), 60, 150); tu = NY + .45 + .85 * Math.min(1, p); }
    else if (kind === 'block') { hs = 4.6; top = 12; tu = NY + .63;   // a still paddle gives the spin back: a heavy chop drops short, a heavy loop flies long
      if (inTop < -70) { tu -= .25 + (-inTop - 70) / 300; raw = R() < (-inTop - 70) / 160; } else if (inTop > 110) { tu += .25 + (inTop - 110) / 260; raw = R() < (inTop - 110) / 200; } }
    else { hs = 4.2 + 8.8 * Math.min(1, p) + (p > 1 ? 3 * (p - 1) : 0); top = 70 + 120 * Math.min(1, p); tu = NY + .45 + .9 * Math.min(1, p); raw = p > 1.02; }
    hit(0, { tx: clamp(tx, -1.4, 1.4), tu, hs, top, sw, raw, kind }); return true;
  }
  function serveYou(a) { const tx = clamp(a ? a.aim : 0, -.65, .65), tu = a && a.kind !== 'chop' && a.p > .55 ? L - .25 : NY + .55 + (a ? Math.min(1, a.p) : .3) * .9; serve(0, tx, tu, a && a.kind === 'chop'); }
  // ---- the game going on
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); kick = m.kick || 0; S.t += dt; if (U.open()) for (const T of tags) if (T.t > 0) { T.t = 0; T.e.classList.remove('on'); } if (U.open() && U.on()) return;
    if (keys.l || keys.r) { const P = S.P[0]; P.tx = clamp(P.tx + (keys.r - keys.l) * 2.0 * dt, -1.1, 1.1); }
    if (U.motion && U.motion.on && you()) S.P[0].tx = clamp(U.motion.tilt[0] / 18, -1.2, 1.2) * .85;
    for (const s of [0, 1]) { const P = S.P[s]; P.sw = Math.max(0, P.sw - dt * 3.2); if (s === 0 && you()) { P.x += (P.tx - P.x) * (1 - Math.exp(-dt * 16)); P.tz = S.expect === 'hit' && S.by === 1 ? clamp(S.ball.p[2], TOP + .05, TOP + .6) : TOP + .22; } else if (!(solo() && s === 1)) ai(s, dt); P.z += (P.tz - P.z) * (1 - Math.exp(-dt * 9)); P.roll = mix(P.roll, clamp((S.ball.p[0] - P.x) * (s ? -3 : 3), -.8, .8), 1 - Math.exp(-dt * 6)); }
    const b = S.ball;
    if (S.phase === 'serve') {
      const s = S.server, P = S.P[s]; b.p = [clamp(P.x, -.55, .55) + (s ? -.1 : .1), PY[s] + (s ? -.08 : .08), TOP + .17 + .02 * Math.sin(time * 3)]; b.v = [0, 0, 0]; b.w = [0, 0, 0];
      if (solo()) { if (S.t > (S.fed ? 1.6 : 1.2)) { if (S.fed >= BALLS) return over(); feed(); } }
      else if (!human(s) && S.t > (U.on() ? 1.1 : 1.5)) { S.phase = 'toss'; S.t = 0; b.v = [0, 0, 2.3]; }
      else if (human(s) && arm && performance.now() - arm.at < 300) { const a = arm; arm = null; serveYou(a); }
    } else if (S.phase === 'toss') {
      const n = Math.ceil(dt * 240); for (let k = 0; k < n; k++) { b.v[2] -= GR * dt / n; b.p[2] += b.v[2] * dt / n; } if (b.v[2] < 0 && b.p[2] < TOP + .3) { const s = S.server; const lv = U.on() && s === 1 ? LV[U.level] || LV.normal : LV.auto; serve(s, clamp(gauss() * .35, -.6, .6), R() < .7 ? mix(NY + .5, L - .3, R()) : L - .2, R() < lv.chop * 1.4); }
    } else if (S.phase === 'rally' || S.phase === 'dead') {
      const n = Math.max(2, Math.ceil(dt * 480)), h = dt / n;
      for (let k = 0; k < n; k++) {
        const e = step(b, h); if (e) event(e); if (S.phase !== 'rally') { if (S.phase === 'dead') continue; else break; }
        if (S.expect !== 'hit') continue; const s = 1 - S.by, P = S.P[s];
        if (solo() && s === 1) continue;
        const late = b.v[2] < 0 && b.p[2] < TOP + .45 || (s ? b.p[1] > L + .12 : b.p[1] < -.12);
        if (s === 0 && you()) {
          const ready = b.p[1] < .95 && b.v[1] < 0 && b.p[2] > TOP; if (!ready) continue;
          if (arm && performance.now() - arm.at < 260 && Math.abs(b.p[0] - P.x) < (U.touch ? .3 : .26) * CK().reach) { const a = arm; arm = null; if (yours(a, b)) continue; }
          if (late && !yours(null, b)) S.expect = 'gone';   // out of reach: it goes past you
        } else if (late) { if (!aiHit(s)) { S.expect = 'gone';  } }
      }
      if (S.expect === 'gone' && (b.p[2] < .1 || Math.abs(b.p[1] - NY) > 2.4)) point(S.by, S.by === 1 && !solo() ? 'Missed it' : solo() ? 'Missed' : '');
      if (S.phase === 'rally' && S.t > 6) point(1 - S.by, '');
      if (S.phase === 'dead' && S.t > (U.on() ? 1.1 : 1.4)) { if (solo()) { if (S.fed >= BALLS) return over(); feed(); } else { S.phase = 'serve'; S.t = 0; place(); bar(); if (U.on()) U.say(S.server === 0 ? 'Your serve' : '', S.server === 0 ? 800 : 1); } }
    }
    trail.push([b.p[0], b.p[1], b.p[2]]); if (trail.length > 10) trail.shift();
    const wl = Math.hypot(...b.w); if (wl > 1 && S.phase !== 'serve') { bq = qMul(qAxis(b.w[0] / wl, b.w[1] / wl, b.w[2] / wl, Math.min(wl * .075, 12) * dt), bq); const n = Math.hypot(...bq); bq = bq.map(x => x / n); }   // the seam turns the way the ball spins, slowed down to be seen
    for (const T of tags) if (T.t > 0 && (T.t -= dt) <= 0) T.e.classList.remove('on');
  }
  function place() { for (const s of [0, 1]) { const P = S.P[s]; P.aim = null; if (!human(s)) P.x = mix(P.x, (R() - .5) * .3, .5); } }
  function over() { S.phase = 'over'; if (solo() && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bestK(), S.best); } bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 600); }
  // ---- the picture
  const pA = RM.pic(0, -.42, TOP - .12), pB = RM.pic(0, L + .45, TOP + .62), pE = RM.pic(W2, 0, TOP);
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 8 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    const bw = pE[0] * 2 * 1.06, bh = pB[1] - pA[1];
    if (on) { s = Math.max(Math.min(h / bh, w / bw), W / (2 * CAM.tx), H / (2 * CAM.ty)); const over = Math.max(0, s * bh - h); cy = t + h / 2 + s * (pA[1] + pB[1]) / 2 - over * .35; }
    else { s = Math.min(w / (bw * 1.15), h / (bh * 1.3)); cy = t + h * .52 + s * (pA[1] + pB[1]) / 2; }
    s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0)); RM.look(s, clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0);
  }
  function draw(m) {
    if (!U.layout()) return; U.root.style.setProperty('--sy', U.up ? '58%' : '62%'); look(m); const k = m.kick || 0, g = .25 + .4 * k + .2 * (m.bass || 0) + .6 * flash;
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .03 * k });
    G.lights = [[0, .7, 2.38, .35, [2.6, 2.25, 1.75]], [0, 2.04, 2.38, .35, [2.6, 2.25, 1.75]], [0, 2.5, 3.1, 1.5, [.5, .55, .7]], [0, 5.0, 2.5, 1.2, [1.4, .35, .14]], [0, -2.6, 2.4, 2, [1.2, 1.05, .9]]]; G.sky = [.16, .15, .17]; G.gnd = [.20, .06, .04];
    const b = S.ball, over = Math.abs(b.p[0]) < W2 && b.p[1] > 0 && b.p[1] < L && b.p[2] > TOP - .01, zg = over ? TOP + .001 : .001, u = clamp(1 - (b.p[2] - zg) / 1.4, 0, 1), show = S.phase !== 'serve' || true;
    if (show) G.flat(b.p[0], b.p[1], zg, BR * SHOW * (1.3 + 1.5 * (1 - u)), BR * SHOW * (1.2 + 1.4 * (1 - u)), [0, 0, 0], .55 * u * u);
    for (const s of [0, 1]) { if (solo() && s === 1) continue; const P = S.P[s]; G.flat(P.x, P.y + (s ? .05 : -.05), .001, .12, .06, [0, 0, 0], .35); }
    G.flush(); G.solid(); G.draw(tableM, I4, { al: 0, deep: true }); G.draw(netM, I4, { al: 0, deep: true });
    // the ball and the paddles, then the trail of a fast ball behind it
    G.draw(ballM, pose(b.p, bq, BR * SHOW), { shine: .45 });
    for (const s of [0, 1]) {
      if (solo() && s === 1) { G.draw(machM, I4, { shine: .6 }); G.draw(hopM, I4, { shine: .9, al: .35 }); continue; }
      // each stroke moves the paddle its own way: up and over for topspin, down and under for a chop, across for sidespin, long and flat for a smash
      const P = S.P[s], sw = P.sw, f = sw > 0 ? Math.sin(Math.min(1, 1 - sw) * Math.PI) : 0, k = P.kind || 'drive', d = s ? -1 : 1; let fy = .18 * f, fz = 0, fx = 0, pitch = -.25 - .6 * sw, roll = P.roll;
      if (k === 'drive') { fz = .16 * f; pitch = -.3 - .9 * sw; } else if (k === 'smash') { fy = .3 * f; fz = -.06 * f; pitch = -.45 - .6 * sw; } else if (k === 'chop') { fy = .1 * f; fz = -.14 * f; pitch = -.25 + 1.15 * sw; }
      else if (k === 'side') { fx = -.16 * f * (P.dir || 1) * d; fz = .05 * f; roll += .75 * sw * (P.dir || 1); } else if (k === 'block') { fy = .05 * f; pitch = -.15; }
      const q = qMul(qAxis(0, 0, 1, s ? Math.PI : 0), qMul(qAxis(0, 1, 0, roll), qAxis(1, 0, 0, pitch)));
      G.draw(batM, pose([P.x + fx, P.y + d * fy, P.z + fz], q, 1.25), { shine: .55 });
    }
    // the streak behind the ball, in the color of the stroke that sent it: stronger the more it spins
    const sp = Math.hypot(...b.v), sk = (S.shot && S.shot.kind) || 'serve', tint = (SHOT[sk] || SHOT.serve)[1], spun = clamp(Math.hypot(...b.w) / 140, 0, 1);
    if (sp > 2.5 && sk !== 'block' && trail.length > 2 && S.phase === 'rally') { const al = (sk === 'smash' ? .5 : .26 + .26 * spun) * clamp((sp - 2.5) / 5, .45, 1); for (let i = 1; i < trail.length; i++) { const a = G.at(...trail[i - 1]), c = G.at(...trail[i]), wpx = Math.max(.8, RM.s * BR * SHOW * .75 / c[3]); G.line(a[0], a[1], c[0], c[1], wpx * i / trail.length * .9, wpx * (i + 1) / trail.length * .9, tint, al * i / trail.length, 'line', 0, c[2]); } G.flush(true); }
    G.flush();
  }
  // the ball machine for practice: a dark green body on a stand, a clear hopper full of balls, and a nozzle pointing at you
  const MB = L + .36, HOP = [.8, .82, .78, .18], BL = [.98, .44, .07, .55], machBalls = [];
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .02 + .055 * Math.sqrt((i % 9) / 9), z = TOP + .33 + Math.floor(i / 9) * .028 + (i % 9) * .002; machBalls.push(crate(.017, .017, .017, BL, [Math.cos(a) * r, MB + Math.sin(a) * r * .8, z])); }
  const machM = G.mesh(join(crate(.15, .11, .08, [.04, .09, .07, .35], [0, MB, TOP + .22]), crate(.13, .095, .012, [.02, .02, .025, .6], [0, MB, TOP + .135]), ...machBalls,
    crate(.022, .05, .022, [.08, .08, .09, .25], [0, MB - .14, TOP + .22]), crate(.014, .014, (TOP + .14) / 2, [.06, .06, .07, .3], [0, MB, (TOP + .14) / 2]), crate(.16, .13, .012, [.06, .06, .07, .3], [0, MB, .012]))),
    hopM = G.mesh((() => { const m = lathe([[.04, 0, HOP], [.1, .13, HOP], [.1, .14]], 24); for (let i = 0; i < m.a.length; i += 3) { m.a[i + 1] += MB; m.a[i + 2] += TOP + .3; } return m; })());
  // ---- your hand: the paddle follows the finger, and a quick stroke arms a hit for the ball that comes
  const cv = U.cv, track = [];
  function follow(X, Y) { const q = RM.hit(X, Y, [0, 1, 0], PY[0] + .3); if (q && isFinite(q[0])) S.P[0].tx = clamp(q[0] * .92, -1.2, 1.2); }
  function stroke() {   // what the last tenth of a second of the finger says
    const now = performance.now(); while (track.length > 2 && now - track[0][2] > 140) track.shift(); if (track.length < 2) return null; const a = track[0], e = track[track.length - 1], dt = Math.max(16, e[2] - a[2]) / 1000, H = G.H;
    const up = (a[1] - e[1]) / H / dt, side = (e[0] - a[0]) / H / dt, m = track[track.length >> 1], c = ((m[0] - a[0]) * (e[1] - m[1]) - (m[1] - a[1]) * (e[0] - m[0])) / (H * H) * 900;
    if (up > 1.1) return { at: now, kind: Math.abs(c) > 5 ? 'side' : 'drive', p: clamp((up - 1.1) / 3.2, 0, 1.25), aim: clamp(Math.atan2(side, up) * 1.5, -1.1, 1.1) + S.P[0].x * .3, curve: clamp(c, -16, 16) };
    if (up < -1.6) return { at: now, kind: 'chop', p: clamp((-up - 1.6) / 3, .1, 1), aim: clamp(side * .25, -.6, .6) + S.P[0].x * .3 };
    return null;
  }
  cv.addEventListener('pointerdown', e => { if (!U.on() || U.open() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); track.length = 0; track.push([x, y, performance.now()]); follow(x, y); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!U.on() || U.open()) return; if (e.pointerType !== 'mouse' && !e.buttons && !e.pressure) return; const [x, y] = U.spot(e); track.push([x, y, performance.now()]); if (track.length > 40) track.shift(); follow(x, y); const s = stroke(); if (s) arm = s; });
  cv.addEventListener('pointerup', e => { if (!U.on()) return; const [x, y] = U.spot(e); track.push([x, y, performance.now()]); const s = stroke(); if (s) arm = s; });
  function key(e) {
    if (!U.on() || U.open()) return false; const d = { ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
    if (d) { keys[d] = 1; const up = ev => { if (ev.key !== e.key) return; keys[d] = 0; removeEventListener('keyup', up, true); }; addEventListener('keyup', up, true); return true; }
    const aim = (keys.r - keys.l) * .55 + S.P[0].x * .3;
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) arm = { at: performance.now(), kind: 'drive', p: .7, aim }; return true; }
    if (e.key === 'ArrowUp') { if (!e.repeat) arm = { at: performance.now(), kind: 'drive', p: .95, aim }; return true; }
    if (e.key === 'ArrowDown') { if (!e.repeat) arm = { at: performance.now(), kind: 'chop', p: .6, aim: aim * .7 }; return true; }
    if (e.key === 'z' || e.key === 'x' || e.key === 'Z' || e.key === 'X') { if (!e.repeat) arm = { at: performance.now(), kind: 'side', p: .6, aim, curve: /z/i.test(e.key) ? -10 : 10 }; return true; }
    return false;
  }
  // ---- motion: lean to move, swing to hit
  function swing(s) {   // the screen is the paddle's face: tipped back it chops, a roll of the wrist through the swing puts sidespin on, a hard swing on a high ball smashes
    if (!U.on() || U.open()) return; const tw = s.twist || 0, back = s.tilt ? s.tilt[1] : 0, aim = clamp(s.side * .5 + (s.tilt ? s.tilt[0] / 40 : 0), -1, 1);
    arm = Math.abs(tw) > 25 ? { at: performance.now(), kind: 'side', p: .15 + .85 * s.power, aim, curve: clamp(tw / 5, -16, 16) } : back < -15 ? { at: performance.now(), kind: 'chop', p: .2 + .8 * s.power, aim } : { at: performance.now(), kind: 'drive', p: .1 + 1.0 * s.power, aim };
  }
  return U.api({ T: { get S() { return S; }, swing, hit, serve, solve, land, meet, set arm(a) { arm = a; }, get arm() { return arm; } }, state: () => null, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok });
}
return { create, solve, land, step };
})();
if (typeof window !== 'undefined') window.Pingpong = Pingpong;
if (typeof module !== 'undefined') module.exports = Pingpong;
