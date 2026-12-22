'use strict';
/* Axe throwing, for the Games tab. games/axe-base.jpg is the rendered hall (our lane between chain-link cages, its end-grain board on
   a plank backstop, a lane either side), -glow.jpg what lights up on the beat, -mask.jpg where the colors you pick go, and -near.jpg /
   -nearbig.jpg the board alone, sharp, at its two sizes (Easy throws at the bigger one); axe-neon-* the same for the neon warehouse
   (loudbox-2/games3d/axe.py). Tap the board to aim, then pull back and flick forward to throw. How hard you flick, and how long you hold
   at the back, set how far the axe carries for each turn it makes; it only sticks if it arrives blade first, after one whole turn,
   so you step in or back on the ruler to match your throw. Rings 5 to 1, and on the last throw you may call a kill shot: hit one of
   the two green dots for 7, or score nothing. Ten throws each: alone, against the computer, two people taking turns on this phone, or
   a friend at the party on theirs. Needs games/parlor.js. x right, y toward the board (its face is y = 0), z up; meters. */
const Axe = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, qRot, lathe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -5.6, 1.7], at: [0, 0, 1.38], up: [0, 0, 1], tx: .40, ty: .32 };
const BZ = 1.52, RG = [.05, .11, .17, .23, .29], KILL = [[-.30, .31], [.30, .31]], KR = .03, BW = .92, BH = 1.04, EDGE = .04, THROWS = 10, DMIN = 2.6, DMAX = 5.0, D0 = 3.66;
const NEARX = [.30865, .22187, .3827, .47417], NUX = .3827 / 1.7, NUZ = .47417 / 1.7;   /* where the board's close picture goes, and how much of it a meter is */
const HALLS = [{ id: 'hall', name: 'Log hall', pic: 'axe' }, { id: 'neon', name: 'Neon warehouse', pic: 'axe-neon' }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge, for everyone throwing: the turn window (how far from one whole turn still sticks), the board's size, whether your
   feet and the marks get moved between throws, how far the board sways on the beat (m), and how much the hand wanders (m) */
const CHL = [{ win: .17, sc: 1.25, move: 0, sway: 0, jit: .008 }, { win: .11, sc: 1, move: 0, sway: 0, jit: .012 }, { win: .075, sc: 1, move: 1, sway: 0, jit: .016 }, { win: .055, sc: 1, move: 1, sway: .024, jit: .02 }];
/* the computer: how much its flick wanders, how well it judges its distance, its aim (m), and how likely it calls a kill shot when behind */
const LV = { easy: { f: .24, d: .1, aim: .14, call: .25 }, normal: { f: .14, d: .05, aim: .09, call: .55 }, hard: { f: .08, d: .025, aim: .055, call: .9 } };
const gauss = () => (R() + R() + R() + R() - 2) * .87, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** how far one whole turn of the axe carries, for a flick f (0 soft … 1 hard) after holding at the back for hold seconds */
const turnLen = (f, hold) => 3.66 * (1.22 - .44 * clamp(f, 0, 1)) * (1 - .12 * clamp(hold - .4, -.4, 1.1));
const ftin = d => { const i = Math.round(d / .0254), f = Math.floor(i / 12); return `${f}′ ${i - f * 12}″`; };
/** what a blade at (x, z) on the board scores: its edge runs EDGE above and below, and the best ring it touches counts */
function worth(x, z, sc, call) {
  const off = Math.abs(x) > BW * sc / 2 || Math.abs(z) > BH * sc / 2, r = Math.hypot(x, Math.max(0, Math.abs(z) - EDGE)), kill = !off && KILL.some(([kx, kz]) => Math.hypot(x - kx * sc, Math.max(0, Math.abs(z - kz * sc) - EDGE)) <= KR * sc);
  let ring = 0; if (!off) for (let i = 0; i < 5; i++) if (r <= RG[i] * sc) { ring = 5 - i; break; }
  return { off, ring, kill, pts: call ? (kill ? 7 : 0) : ring };
}
/* ---- the axe: a hickory handle with a taped grip, a blackened head with a honed, polished bit. Its middle (origin) is where it
   turns about; the handle runs up z, the bit faces +y. */
const tris = () => { const o = { a: [], n: [], c: [], i: [] }; o.t = (p, q, r, c, h) => { let n = V.norm(V.cross(V.sub(q, p), V.sub(r, p))); if (h && V.dot(n, h) < 0) { [q, r] = [r, q]; n = n.map(v => -v); } const b = o.a.length / 3; o.a.push(...p, ...q, ...r); for (let k = 0; k < 3; k++) { o.n.push(...n); o.c.push(...c); } o.i.push(b, b + 1, b + 2); }; o.q = (a, b, c, d, col, h) => { o.t(a, b, c, col, h); o.t(a, c, d, col, h); }; return o; };
const AS = 1.15, AX = { bit: [0, .112 * AS, .10 * AS], grip: [0, 0, -.27 * AS], top: [0, 0, .15 * AS] };   /* AS: the axe is drawn this much bigger than life, so it reads from the line */
function axeParts() {
  const KN = [.07, .045, .03, .45], GR = [.05, .045, .04, .8], ASH = [.52, .34, .17, .42], HC = [.085, .085, .095, .36], EC = [.80, .81, .84, .08];
  const hd = lathe([[0, -.305, KN], [.017, -.30, KN], [.0195, -.285, KN], [.0168, -.272, GR], [.0168, -.17, GR], [.0152, -.166, ASH], [.0146, 0, ASH], [.0132, .08, ASH], [.0126, .15, ASH], [.009, .166, ASH], [0, .167]], 14);
  for (let i = 0; i < hd.a.length; i += 3) { hd.a[i] *= .78; hd.n[i] *= 1.2; }   /* an oval handle */
  const T = tris(), top = [[-.036, .074], [-.036, .131], [-.004, .141], [.04, .128], [.084, .156]], bot = [[.068, .044], [.038, .081], [-.004, .067]];
  const E = [[.103, .171], [.109, .14], [.112, .10], [.108, .06], [.097, .027]], B = E.map(([y, z]) => [y - .016, z + (.1 - z) * .12]);
  const O = [...top, ...B, ...bot], c = [.035, .104], th = y => y < .03 ? .0135 : mix(.0135, .0018, clamp((y - .03) / .075, 0, 1)), P = (s, [y, z], t) => [s * (t == null ? th(y) : t), y, z], n = O.length;
  for (const s of [1, -1]) { for (let i = 0; i < n; i++) T.t(P(s, c), P(s, O[i]), P(s, O[(i + 1) % n]), HC, [s, 0, 0]); for (let i = 0; i < E.length - 1; i++) T.q(P(s, B[i]), P(s, B[i + 1]), P(s, E[i + 1], .0005), P(s, E[i], .0005), EC, [s, 0, 0]); }
  for (let i = 0; i < n; i++) { const p = O[i], q = O[(i + 1) % n]; T.q(P(1, p), P(1, q), P(-1, q), P(-1, p), HC, [0, (p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1]]); }
  for (let i = 0; i < E.length - 1; i++) { const p = E[i], q = E[i + 1]; T.q(P(1, p, .0005), P(1, q, .0005), P(-1, q, .0005), P(-1, p, .0005), EC, [0, (p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1]]); }
  for (const [s, e] of [[0, 1], [E.length - 1, 1]]) { const p = B[s], q = E[s]; T.q(P(1, p), P(1, q, .0005), P(-1, q, .0005), P(-1, p), EC, [0, s ? -.3 : .3, s ? -1 : 1]); }
  return join(hd, T);
}

function create(o) {
  let S = null, HL = 'hall', pend = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const HI = id => Math.max(0, HALLS.findIndex(h => h.id === id)), cap = s => s[0].toUpperCase() + s.slice(1);
  const won = t => t[0] === t[1] ? (S.kills[0] !== S.kills[1] ? `${U.who[S.kills[0] > S.kills[1] ? 0 : 1].you ? 'You' : U.who[S.kills[0] > S.kills[1] ? 0 : 1].name} won on kill shots` : 'A draw') : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'axe', name: 'Axe throwing', challenge: 'Easy sticks if the turn is roughly right, on a bigger board; Hard wants it close and moves your feet between throws; Pro wants it exact, and the board sways to the beat.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) S.cl = CHL[U.ch()]; bar(); },
    get extra() { return U && U.guest ? '' : `<p>Lane: ${HALLS[HI(HL)].name}</p><div class="lv hl">${HALLS.map(h => `<button type="button" data-do="hall:${h.id}"${h.id === HL ? ' class="on"' : ''}>${h.name}</button>`).join('')}</div>`; },
    press(k) { const m = /^hall:(\w+)$/.exec(k); if (!m || !HALLS.some(h => h.id === m[1])) return; hall(m[1], true); U.menu(S && S.phase === 'over' ? 'again' : ''); },
    looksTitle: 'Lane colors', looks: [['Lumberjack', '#7A2A1E', '#C8A040', '#FFB060'], ['Pine', '#2E5A3A', '#E0D2A8', '#FFD27A'], ['Lake', '#2A4A6E', '#D8DCE0', '#FFE2A8'], ['Ember', '#8A3A12', '#2A2420', '#FF7A30'], ['Neon pink', '#B02A7A', '#30C8E8', '#FF4FB0'], ['Ice', '#3A6A8A', '#C8E8F4', '#7FE0FF'], ['Lime', '#4A7A1A', '#E8F070', '#C8FF6A']],
    motion: 'Tilt the phone to aim, then swing it forward over your head to throw. Step in or back on the ruler.', swing: s => swung(s), cpu: 'Against the computer, ten throws each:', solo: 'By yourself, ten throws for your best', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F7EFE4', pt2: '#D2C2AA', pbg: '18,13,10', pac: '#E89A3C', pon: '#1E1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points${S.kills[0] ? ', with a kill shot' : ''}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.axe .pl small{font-variant-numeric:tabular-nums}.axe .lv.hl button.on{background:var(--pt2);color:#111;font-weight:700}.parlor.axe{--sy:calc(var(--it,0px) + 104px)}'
    + '.axe .axr{position:absolute;right:calc(var(--ir,0px) + 10px);top:calc(var(--it,0px) + 78px);bottom:calc(var(--ib,0px) + 92px);width:58px;border-radius:16px;background:rgba(var(--pbg),.66);box-shadow:inset 0 0 0 1px rgba(255,230,200,.14);touch-action:none;cursor:ns-resize}.axe.up .axr{top:62%}'
    + '.axe .axr i{position:absolute;left:0;right:0;text-align:center;font:600 11px/1 system-ui,sans-serif;color:var(--pt2);font-style:normal}.axe .axr .t0{top:7px}.axe .axr .t1{bottom:7px}.axe .axr .tr{position:absolute;left:0;right:0;top:24px;bottom:24px}'
    + '.axe .axr .tk{position:absolute;left:8px;width:12px;height:2px;margin-top:-1px;background:rgba(255,236,210,.42);border-radius:1px}.axe .axr .tk span{position:absolute;left:15px;top:-6px;font:600 10.5px/1 system-ui,sans-serif;color:rgba(255,236,210,.62)}'
    + '.axe .axr b{position:absolute;left:3px;right:3px;height:0;transition:top .25s}.axe .axr b::before{content:"";position:absolute;left:0;right:0;top:-2px;height:4px;border-radius:2px}.axe .axr .me::before{background:var(--pac)}.axe .axr .gh::before{top:-1px;height:0;border-top:2px dashed rgba(255,255,255,.7)}'
    + '.axe .axr b span{position:absolute;right:calc(100% + 8px);top:-11px;padding:4px 8px;border-radius:11px;background:rgba(var(--pbg),.86);font:700 12px/1.1 system-ui,sans-serif;color:var(--pac);white-space:nowrap;box-shadow:inset 0 0 0 1px rgba(255,230,200,.18)}.axe .axr .gh span{color:rgba(255,255,255,.85);font-weight:600;box-shadow:inset 0 0 0 1px rgba(255,255,255,.4)}'
    + '.axe .axc{position:absolute;right:calc(var(--ir,0px) + 10px);bottom:calc(var(--ib,0px) + 14px);min-height:58px;padding:0 18px;border-radius:29px;border:0;background:rgba(var(--pbg),.88);box-shadow:inset 0 0 0 2px #4FA86A;color:var(--pt1);font:inherit;font-size:15.5px;font-weight:700;line-height:1.15}.axe .axc.on{background:#2F7A48;box-shadow:inset 0 0 0 2px #B8F0C8;color:#fff}'
    + '.axe.up .ht{bottom:calc(var(--ib,0px) + 84px);max-width:calc(100% - 100px)}.axe:not(.up) .ht{left:calc(var(--il,0px) + 14px);translate:none;bottom:calc(var(--ib,0px) + 16px);max-width:min(300px,34%);text-align:left}'; U.root.append(st);
  const rl = document.createElement('div'); rl.className = 'axr'; rl.hidden = true; rl.setAttribute('aria-label', 'Where you stand'); rl.innerHTML = '<i class="t0">Board</i><div class="tr"></div><b class="gh"><span>1 turn</span></b><b class="me"><span></span></b><i class="t1">Back</i>'; U.root.append(rl);
  const tr = rl.querySelector('.tr'), meEl = rl.querySelector('.me'), ghEl = rl.querySelector('.gh');
  const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'axc'; cb.hidden = true; U.root.append(cb);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', TX = {};
  /** a hall's pictures, loaded when it is first picked */
  const tex = id => TX[id] || (TX[id] = Object.fromEntries(['base', 'glow', 'mask', 'near', 'nearbig'].map(k => [k, G.texture(B + HALLS[HI(id)].pic + '-' + k + '.jpg')])));
  function hall(id, save) { if (!HALLS.some(h => h.id === id)) id = 'hall'; if (save) keep.set('axe-hall', id); if (save && U.on() && U.net && S.phase !== 'over') { pend = id; U.say('That lane is next game', 1400); return; } HL = id; pend = null; tex(HL); }
  HL = (v => HALLS.some(h => h.id === v) ? v : 'hall')(keep.get('axe-hall')); tex(HL);
  const AXM = G.mesh(axeParts()), chipM = G.mesh(crate(.006, .0025, .013, [.58, .44, .27, .8])), chipD = G.mesh(crate(.004, .002, .009, [.30, .20, .11, .8]));
  let time = 0, flash = 0, punch = 0, lastK = -9, Tb = .5, swayPh = 0, lastDrop = -9, chips = [], drag = null, kd = null, barT = 0, rlK = '';
  const view = { s: 0, a: 0, b: 0, ok: false }, on = () => U && U.on(), best = k => +keep.get('axe-best-' + k) || 0;
  const fresh = () => ({ turn: 0, n: [0, 0], score: [0, 0], kills: [0, 0], d: [D0, D0], gh: [null, null], phase: 'free', t: 0, call: false, aim: [0, 0], am: [[0, 0], [0, 0]], draw: 0, fly: null, stuck: [], loose: [], auto: 1.2, cpu: null, tick: 0, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal') });
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open(), last = i => S.n[i] === THROWS - 1;
  /** where the board is pushed by its sway (Pro), now or ahead seconds from now: [x, z] */
  const swayAt = (ahead = 0) => { const a = on() ? S.cl.sway : 0; if (!a) return [0, 0]; const p = swayPh + ahead * Math.PI / Math.max(.3, Tb); return [a * Math.sin(p), -a * .22 * Math.abs(Math.sin(p))]; };
  function bar() {
    ruler(); callBtn(); if (!U.on()) return; const n = U.who.length;
    U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.kills[i] ? 'Kill shot' : `${THROWS} throws`) : i === S.turn || n < 2 ? `Throw ${Math.min(S.n[i] + 1, THROWS)}/${THROWS}` + (S.cl.move ? '' : ` · ${ftin(S.d[i])}`) + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '') : S.n[i] >= THROWS ? 'Done' : 'Next', on: n > 1 && i === S.turn && S.phase !== 'over' })));
    const first = S.n[S.turn] < 2 && S.n.slice(0, n).every(v => v < 2);
    U.hint(S.phase !== 'aim' ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : last(S.turn) && !S.call ? 'Last throw: call a kill shot for 7, or throw for the rings.' : !first ? '' : U.motion.on && U.motion.can ? 'Tilt to aim, then swing the phone forward over your head. It sticks after one whole turn: step in or back on the ruler.' : U.touch ? 'Tap the board to aim. Pull down and flick up to throw. It sticks after one whole turn, so step in or back on the ruler.' : 'Click the board to aim; drag down and flick up to throw (or hold Space). It sticks after one whole turn: W and S step in and back.');
  }
  /** the ruler at the side: where the thrower stands (top is near the board), and where their last throw would have stuck */
  function ruler() {
    const show = U.on() && S.phase !== 'over' && S.phase !== 'free' && !me().far; rl.hidden = !show || U.open(); if (!show) return; const k = (S.cl.move ? 'm' + S.tick.toFixed(3) : 'f') + (U.up ? 'u' : 'w');
    if (k !== rlK) { rlK = k; let h = ''; for (let f = 8; f <= 17; f++) { const y = (f * .3048 + S.tick - DMIN) / (DMAX - DMIN); if (y > .01 && y < .99) h += `<div class="tk" style="top:${(y * 100).toFixed(2)}%">${S.cl.move ? '' : `<span>${f}′</span>`}</div>`; } tr.innerHTML = h; }
    const at = d => `calc(24px + (100% - 48px) * ${((d - DMIN) / (DMAX - DMIN)).toFixed(4)})`, d = S.d[S.turn], g = S.gh[S.turn];
    meEl.style.top = at(d); meEl.firstChild.textContent = S.cl.move ? 'You' : ftin(d); ghEl.hidden = g == null; if (g != null) { ghEl.style.top = at(g); ghEl.firstChild.style.visibility = Math.abs(g - d) < .16 ? 'hidden' : ''; } rl.style.cursor = mine() ? 'ns-resize' : 'default';
  }
  function callBtn() { const show = mine() && last(S.turn); cb.hidden = !show; if (show) { cb.classList.toggle('on', S.call); cb.innerHTML = S.call ? 'Kill shot<br>called' : 'Call a<br>kill shot'; } }
  const step = (d, say) => { if (!mine() && !(me().cpu && S.phase === 'aim')) return; const was = S.d[S.turn]; S.d[S.turn] = clamp(d, DMIN, DMAX); if (Math.abs(S.d[S.turn] - was) > .02 && say !== false) snd.noise(.03, 380, .06, { type: 'lowpass' }); if (U.who.length < 2 && !S.cl.move && !me().cpu) keep.set('axe-stand', S.d[0].toFixed(3)); ruler(); if ((barT -= 1) < 0) { barT = 6; bar(); } };
  rl.addEventListener('pointerdown', e => { e.stopPropagation(); if (!mine()) return; const r = tr.getBoundingClientRect(), f = y => DMIN + clamp((y - r.top) / r.height, 0, 1) * (DMAX - DMIN); step(f(e.clientY)); try { rl.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } const mv = x => step(f(x.clientY)), up = () => { rl.removeEventListener('pointermove', mv); rl.removeEventListener('pointerup', up); rl.removeEventListener('pointercancel', up); barT = 0; bar(); }; rl.addEventListener('pointermove', mv); rl.addEventListener('pointerup', up); rl.addEventListener('pointercancel', up); e.preventDefault(); });
  rl.addEventListener('wheel', e => { if (!mine()) return; e.preventDefault(); step(S.d[S.turn] + Math.sign(e.deltaY) * .0254); }, { passive: false });
  cb.addEventListener('pointerdown', e => e.stopPropagation()); cb.addEventListener('click', e => { e.stopPropagation(); if (!mine() || !last(S.turn)) return; S.call = !S.call; S.aim = S.call ? [KILL[S.aim[0] > 0 ? 1 : 0][0] * S.cl.sc, KILL[0][1] * S.cl.sc] : [0, 0]; snd.tone(.05, S.call ? 880 : 660, .12, { type: 'triangle' }); bar(); });
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, n: S.n.slice(), score: S.score.slice(), kills: S.kills.slice(), d: S.d.map(v => +v.toFixed(3)), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.n = (m.n || [0, 0]).map(v => clamp(v | 0, 0, THROWS)); S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 70)); S.kills = (m.kills || [0, 0]).map(v => clamp(v | 0, 0, 1)); S.d = (m.d || [D0, D0]).map((v, i) => i === 1 && U.guest ? S.d[1] : clamp(+v || D0, DMIN, DMAX));
    S.cl = CHL[U.ch()]; S.ck = U.challenge; S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; S.fly = null; S.call = false; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your throw' : me().name, 900);
  }
  function start() { S = fresh(); const sv = +keep.get('axe-stand'); if (U.who.length < 2 && sv >= DMIN && sv <= DMAX && !S.cl.move) S.d[0] = sv; S.phase = 'ready'; chips = []; drag = null; rlK = ''; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? U.who[0].name : 'Ten throws', 1000); }
  function stop() { S = fresh(); drag = null; kd = null; if (pend) hall(pend); bar(); }
  function aimStart() {
    S.phase = 'aim'; S.t = 0; S.call = false; S.aim = (S.am[S.turn] || [0, 0]).slice(); S.draw = 0; S.cpu = null; S.stuck = S.stuck.filter(a => a.t < .1); S.loose = []; drag = null;
    if (S.cl.move && !me().far) { S.tick = (R() - .5) * .3; const k = (R() < .5 ? -1 : 1) * mix(.2, .45, R()); S.d[S.turn] = clamp(S.d[S.turn] + k, DMIN + .1, DMAX - .1); U.say('The marks moved', 900); }
    bar();
  }
  // ---- a throw: how hard the flick (f), how long held at the back (hold), how far off straight (side), where you stand (d), the aim
  const FLY = 1.7;   /* the flight is shown this much slower than life, so the turns read */
  function result(p) {
    const L = turnLen(p.f, p.hold), n = p.d / L, dl = n - 1, w = S.cl.win, stick = Math.abs(dl) <= w ? 0 : Math.abs(dl) <= w + .06 ? 1 : 2, j = S.cl.jit * (1 + Math.abs(p.side) * 2), T = (p.d - .5) / (7.5 + 4 * clamp(p.f, 0, 1));
    const s0 = swayAt(0), s1 = swayAt(T * FLY), x = clamp(p.aim[0] + p.side * p.d * .2 + gauss() * j + s0[0] - s1[0], -1.4, 1.4), z = clamp(p.aim[1] + (p.f - .5) * .2 - Math.max(0, p.hold - 1.3) * .08 + gauss() * j + s0[1] - s1[1], -1.1, 1.2);
    const h = worth(x, z, S.cl.sc, p.call); return { x, z, n, d: p.d, L, stick, pts: stick ? 0 : h.pts, kill: !stick && h.kill && !!p.call, call: !!p.call, off: h.off, ring: h.ring, T };
  }
  function throwIt(p) { if (S.phase !== 'aim') return; if (!p.call && U.on()) S.am[S.turn] = p.aim.slice(); const r = result(p); r.who = S.turn; if (U.net && o.send) o.send({ k: 'hit', r }); fire(r); }
  function fire(r) {
    S.phase = 'fly'; S.t = 0; drag = null; S.cpu = null; U.hint(''); cb.hidden = true; const d = r.d, wide = U.on() ? S.d[S.turn] = d : d;
    S.fly = { r, t: 0, T: r.T * FLY, from: [.13, -wide + .5, 1.98], who: S.turn }; if (U.on()) S.n[S.turn]++;
    snd.wake(); snd.noise(.08, 600, .32, { to: 2000, q: 1.1, atk: .05 }); const k = Math.max(1, Math.round(r.n * 3)); for (let i = 1; i < k; i++) snd.noise(.035, 420, .07, { at: i * r.T * FLY / (r.n * 3), type: 'lowpass', atk: .01 });
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(10);
  }
  const hitW = r => { const s = swayAt(0); return [r.x + s[0], 0, BZ + r.z + s[1]]; };
  function burst(P, n, big) { for (let j = 0; j < n; j++) { const a = R() * 6.2832, s = .5 + R() * (big ? 2.2 : 1.3); chips.push({ p: add(P, [0, -.01, 0]), v: [Math.cos(a) * s * .7, -.5 - R() * 1.2, Math.sin(a) * s * .6 + .7], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 34, (R() - .5) * 34, (R() - .5) * 34], t: 0, k: R() < .35 ? 1 : 0 }); } }
  function landed() {
    const F = S.fly, r = F.r, dl = r.n - 1, P = hitW(r), te = -2 * Math.PI * r.n, drop = time - lastDrop < 1.6 && U.on(); S.fly = null; S.phase = U.on() ? 'show' : 'free'; S.t = 0;
    if (r.stick < 2) { S.stuck.push({ x: r.x, z: r.z, dl, t: 0, a0: Math.atan2(Math.sin(te), Math.cos(te)), who: F.who, drop: r.stick === 1, yaw: (r.x > .05 ? 1 : r.x < -.05 ? -1 : R() < .5 ? -1 : 1) * (.35 + R() * .25) }); burst(P, r.stick ? 5 : drop ? 30 : 12, drop);
      snd.noise(.42, 230, .16, { type: 'lowpass', to: 60 }); snd.tone(.26, 112, .15, { to: 52 }); snd.noise(.07, 2800, .05, { type: 'highpass' }); if (r.kill) [0, 4, 7, 12].forEach((q, k) => snd.tone(.08, 523 * Math.pow(2, q / 12), .3, { at: .08 + k * .08, type: 'triangle' }));
      if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(r.pts >= 5 ? [20, 30, 20] : 18); }
    else { const q = qAxis(1, 0, 0, te), o0 = add(P, qRot(q, AX.bit), -1); S.loose.push({ p: o0, v: [(R() - .5) * .6, -.55 - R() * .45, .5 + R() * .5], a: te, w: 5 + R() * 5, yaw: (R() - .5) * 2, t: 0, rest: false, who: F.who }); burst(P, 3); snd.tone(.11, 1240, .22, { type: 'triangle', to: 1190 }); snd.tone(.06, 1870, .18); snd.noise(.12, 1700, .06); }
    if (r.stick === 0 && drop) { flash = 1; punch = 1; }
    if (!U.on()) return; S.score[S.turn] += r.pts; if (r.kill) S.kills[S.turn] = 1; S.gh[S.turn] = clamp(r.L, DMIN, DMAX); bar();
    const say = r.stick === 2 ? (dl > 0 ? 'Too much spin' : 'Not enough spin') : r.stick === 1 ? 'It bit, then dropped' : r.call ? (r.kill ? 'Kill shot! 7' : 'Called, and missed') : r.off ? 'In the backstop' : r.pts ? String(r.pts) : 'Off the rings';
    U.say(say, 1200, r.stick === 0 && !r.off); const tip = `${r.n.toFixed(2)} turns` + (Math.abs(dl) <= S.cl.win * .5 ? '' : dl > 0 ? ': step in' : ': step back');
    setTimeout(() => { if (U.on() && S.phase !== 'over') U.say(drop && r.stick === 0 ? 'On the drop!' : tip, 1100); }, 1050);
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length; if (S.n.slice(0, n).every(v => v >= THROWS)) return over();
    let t = (S.turn + 1) % n; while (S.n[t] >= THROWS) t = (t + 1) % n; S.turn = t; S.phase = 'ready'; S.t = 0; bar(); if (n > 1) U.say(me().you && U.net ? 'Your throw' : me().name, 800); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('axe-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); else U.say(`${S.score[0]} points`, 2000, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700);
  }
  // ---- the computer: steps to where its usual throw turns once, winds up, throws; calls a kill shot when it is behind at the end
  function cpuTick(dt) {
    const L = LV[U.level] || LV.normal, i = S.turn;
    if (!S.cpu) { const L0 = turnLen(.5, .45), behind = S.score[1 - i] - S.score[i], call = last(i) && U.who.length > 1 && behind >= 1 && behind <= 7 && R() < L.call; S.call = call; const k = R() < .5 ? 0 : 1;
      S.cpu = { t: 0, want: clamp(L0 * (1 + gauss() * L.d), DMIN, DMAX), f: .5 + gauss() * L.f, hold: clamp(.45 + gauss() * .12, 0, 1.5), aim: call ? [KILL[k][0] * S.cl.sc + gauss() * L.aim * .5, KILL[k][1] * S.cl.sc + gauss() * L.aim * .5] : [gauss() * L.aim, gauss() * L.aim], wind: 1.1 + R() * .5 }; if (call) U.say(`${me().name} calls a kill shot`, 1300); }
    const c = S.cpu; c.t += dt; if (c.t < .9) S.d[i] = mix(S.d[i], c.want, 1 - Math.exp(-dt * 5)); else S.d[i] = c.want; S.aim = [mix(S.aim[0], c.aim[0], 1 - Math.exp(-dt * 4)), mix(S.aim[1], c.aim[1], 1 - Math.exp(-dt * 4))];
    if (c.t > c.wind) S.draw = Math.min(1, S.draw + dt / .45); if (c.t > c.wind + .45 + c.hold) throwIt({ f: c.f, hold: c.hold, side: gauss() * .04, d: c.want, aim: c.aim, call: S.call });
    if ((barT -= dt) < 0) { barT = .3; ruler(); }
  }
  function demo(dt) {   /* nobody is playing: a thrower now and then, mostly sticking */
    S.auto -= dt; if (S.auto > 0 || S.fly) return; S.auto = 2.4 + R() * 2; if (S.stuck.length + S.loose.length >= 4) { S.stuck = []; S.loose = []; }
    const f = .5 + gauss() * .1; S.phase = 'aim'; throwIt({ f, hold: .45, side: gauss() * .05, d: turnLen(.5, .45) * (1 + gauss() * .03), aim: [gauss() * .1, gauss() * .1], call: false }); S.phase = 'free';
  }
  function swung(s) { if (!mine()) return; const tl = U.motion.tilt; S.aim = [clamp(tl[0] / 25 * .45, -.6, .6), clamp(-tl[1] / 25 * .45, -.6, .6)]; throwIt({ f: clamp(s.power, 0, 1), hold: .45, side: clamp(s.side, -1, 1) * .25, d: S.d[S.turn], aim: S.aim, call: S.call }); }
  function onKick() { const d = time - lastK; if (d > .25 && d < 1.5) Tb = mix(Tb, d, .3); lastK = time; const r = Math.round(swayPh / Math.PI) * Math.PI; swayPh = mix(swayPh, r, .35); }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); punch = Math.max(0, punch - dt * .8); if (m.onKick) onKick(); if (m.onDrop) lastDrop = time; swayPh += dt * Math.PI / Math.max(.3, Tb);
    for (const b of chips) { b.t += dt; b.v[2] -= 7 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; if (b.p[2] < .01) { b.p[2] = .01; b.v = [b.v[0] * .3, b.v[1] * .3, 0]; b.w = [0, 0, 0]; } const l = Math.hypot(...b.w); if (l > 0) b.q = qMul(qAxis(b.w[0] / l, b.w[1] / l, b.w[2] / l, l * dt), b.q); }
    chips = chips.filter(b => b.t < 2.2); for (const a of S.stuck) { a.t += dt; if (a.drop && a.t > .38 && !a.gone) { a.gone = true; const s = swayAt(0), q = qAxis(1, 0, 0, stuckA(a)), P = [a.x + s[0], 0, BZ + a.z + s[1]]; S.loose.push({ p: add(add(P, qRot(q, AX.bit), -1), [0, -.03, 0]), v: [0, -.4, 0], a: stuckA(a), w: 2, yaw: (R() - .5), t: 0, rest: false }); } }
    S.stuck = S.stuck.filter(a => !a.gone);
    for (const l of S.loose) { l.t += dt; if (l.rest) continue; l.v[2] -= 9.8 * dt; for (let k = 0; k < 3; k++) l.p[k] += l.v[k] * dt; l.a += l.w * dt; if (l.p[2] < .2 && l.v[2] < 0) { l.rest = true; l.p[2] = .016; l.p[1] = Math.min(l.p[1], -.12); snd.noise(.14, 520, .12, { type: 'lowpass' }); snd.tone(.05, 940, .16, { type: 'triangle' }); } }
    if (S.fly) { S.fly.t += dt; if (S.fly.t >= S.fly.T) landed(); }
    if (U.open() && U.on()) return; S.t += dt;
    if (S.phase === 'free') { demo(dt); return; }
    if (S.phase === 'ready' && S.t > (S.n[S.turn] === 0 ? 1.2 : .7)) aimStart();
    else if (S.phase === 'aim') { if (me().cpu) cpuTick(dt); else if (mine() && kd) { const v = .35 * dt; if (kd.l) S.aim[0] -= v; if (kd.r) S.aim[0] += v; if (kd.u) S.aim[1] += v; if (kd.d) S.aim[1] -= v; S.aim = [clamp(S.aim[0], -.65, .65), clamp(S.aim[1], -.65, .65)]; if (kd.sp) { kd.th += dt; S.draw = Math.min(1, kd.th / .45); } } }
    else if (S.phase === 'show' && S.t > 1.9) { if (U.on()) next(); }
  }
  const stuckA = a => -.62 - clamp(a.dl, -.22, .22) * 2.4 + (a.drop ? -.5 : 0);
  // ---- the picture: the hall, closer as you step in; a punch toward the board when an axe sticks on the drop
  function look(dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 66 : 4), bot = I.b + 6, w = W - I.l - I.r - (on && !U.up ? 76 : 0), h = H - top - bot, s0 = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty));
    const d = on && S.phase !== 'over' ? S.d[S.turn] : D0, z = on ? Math.pow(5.6 / (d + .3), .7) : 1.1 + .03 * Math.sin(time * .13), sc = on ? S.cl.sc : 1;
    let s = s0 * z * (1 + .1 * ease(punch)); if (on) s = Math.max(s0, Math.min(s, w * .97 / ((BW * sc + .16) / 5.6), h * (U.up ? .62 : .8) / ((BH * sc + .2) / 5.6)) * (1 + .1 * ease(punch)));
    const p = RM.pic(on && !U.up ? .1 : 0, 0, on ? BZ - .02 : 1.5 + .04 * Math.sin(time * .1));
    if (!view.ok) { view.s = s; view.a = p[0]; view.b = p[1]; view.ok = true; } const k = 1 - Math.exp(-(dt || .016) * 3); view.s = Math.exp(mix(Math.log(view.s), Math.log(s), k)); view.a = mix(view.a, p[0], k); view.b = mix(view.b, p[1], k);
    const S2 = view.s; let cx = I.l + w / 2 - view.a * S2, cy = top + h * (on && U.up ? .4 : .5) + view.b * S2; cx = clamp(cx, W - S2 * CAM.tx, S2 * CAM.tx); cy = clamp(cy, H - S2 * CAM.ty, S2 * CAM.ty); RM.look(S2, cx, cy, 0);
  }
  /** the axe somewhere: its middle at P, turned a about x (0: head up, bit toward the board), then yawed */
  const QA = (a, yaw = 0, roll = 0) => qMul(qAxis(0, 0, 1, yaw), qMul(qAxis(0, 1, 0, roll), qAxis(1, 0, 0, a))), drawAxe = (P, a, yaw = 0, roll = 0, al = 1) => G.draw(AXM, pose(P, QA(a, yaw, roll), AS), { shine: 1.1, al });
  function held() {   /* the axe in the thrower's hand: up at the shoulder, drawn back over the head as they pull */
    const d = S.d[S.turn], p = ease(clamp(S.draw, 0, 1)), a = p * 1.95, grip = [mix(.42, .14, p), -d + mix(.62, .28, p), mix(.84, 1.95, p)], q = qAxis(1, 0, 0, a);
    drawAxe(add(grip, qRot(q, AX.grip), -1), a, mix(.1, .02, p), mix(-.2, -.04, p));
  }
  const LP = [0, -1.25, 2.95], onBoard = P => { const t = -P[1] / (P[1] - LP[1]); return [P[0] + (P[0] - LP[0]) * t, 0, P[2] + (P[2] - LP[2]) * t]; };
  function stuckAt(a, sw) { const ang = a.t < .12 ? mix(a.a0, stuckA(a), ease(a.t / .12)) : stuckA(a) + .07 * Math.sin(a.t * 42) * Math.exp(-a.t * 6), yaw = (a.yaw || 0) * (a.t < .12 ? ease(a.t / .12) : 1), q = QA(ang, yaw, yaw * .4), P = [a.x + sw[0], .028, BZ + a.z + sw[1]]; return { o: add(P, qRot(q, AX.bit), -1), ang, q, yaw }; }
  function draw(m, dt) {
    if (!U.layout()) return; look(dt); const k = m.kick || 0, T = tex(HL), sc = U.on() ? S.cl.sc : 1, nt = sc > 1 ? T.nearbig : T.near, sw = swayAt(0), ppm = view.s / 5.6, neon = HL === 'neon';
    G.begin(); G.plate(T.base, RM.A, RM.B, { maskTex: T.mask, team: U.looks(), glowTex: T.glow, glow: .32 + .5 * k + .2 * (m.bass || 0) + .9 * flash, lamp: .02 * k + .1 * flash, nearTex: nt, near: nt.ok ? 1 : 0, X: [NEARX[0] + sw[0] * NUX, NEARX[1] - sw[1] * NUZ, NEARX[2], NEARX[3]] });
    for (const a of S.stuck) { const s = stuckAt(a, sw), g = onBoard(add(s.o, qRot(s.q, AX.grip))), h = onBoard(add(s.o, qRot(s.q, [0, .05, .1]))), A = G.at(...g), Bq = G.at(...h); G.line(A[0], A[1], Bq[0], Bq[1], .012 * ppm, .03 * ppm, [0, 0, 0], .32, 'line', 0); }
    for (const l of S.loose) if (l.rest) G.flat(l.p[0], l.p[1], .002, .24, .05, [0, 0, 0], .5, 'shade', 0, l.yaw); else G.flat(l.p[0], l.p[1], .002, .2, .06, [0, 0, 0], clamp(.5 - l.p[2] * .3, 0, .5), 'shade', 0, 0);
    G.flush();
    G.lights = [[LP[0], LP[1], LP[2], 1, [5.5, 4.4, 3.1]], [0, -6.2, 2.6, 1, [24, 20, 15]], [-1, -2, 2.4, 1, (neon ? [2.4, .5, 1.5] : [1.8, 1.1, .5]).map(v => v * (1 + .7 * k))], [1, -2, 2.4, 1, (neon ? [.5, 1.6, 2.2] : [1.8, 1.1, .5]).map(v => v * (1 + .7 * k))], [0, .5, .6, -1, [.12, .1, .08]]];
    G.sky = neon ? [.06, .05, .09] : [.09, .07, .05]; G.gnd = [.035, .026, .018]; G.solid();
    for (const a of S.stuck) { const s = stuckAt(a, sw); drawAxe(s.o, s.ang, s.yaw, s.yaw * .4); }
    for (const l of S.loose) if (l.rest) drawAxe(l.p, 0, l.yaw, Math.PI / 2); else drawAxe(l.p, l.a, l.yaw * .3);
    if (S.fly) { const F = S.fly, r = F.r, u = clamp(F.t / F.T, 0, 1), te = -2 * Math.PI * r.n, O1 = add(add(hitW(r), [0, r.stick < 2 ? .028 : 0, 0]), qRot(qAxis(1, 0, 0, te), AX.bit), -1), at = v => add(add(F.from, V.sub(O1, F.from), v), [0, 0, .22 * 4 * v * (1 - v)]);
      for (let g = 3; g >= 0; g--) { const v = u - g * .03; if (v < 0 || (g && u > .97)) continue; drawAxe(at(v), te * v, .05 * Math.sin(v * 9), .04 * Math.sin(v * 5 + 1), g ? .3 - g * .07 : 1); } }   /* the turn shows as a fan of fainter axes behind it */
    if (U.on() && (S.phase === 'aim' || S.phase === 'ready') && !me().far) held();
    for (const b of chips) { const l = Math.hypot(...b.q); G.draw(b.k ? chipD : chipM, pose(b.p, b.q.map(x => x / l)), { shine: .3, al: clamp((2.2 - b.t) * 2, 0, 1) }); }
    if (U.on() && S.phase === 'aim' && (mine() || me().cpu)) {   /* where the blade will go: a ring, and the line its edge covers */
      const al = me().cpu ? .5 : .95, c = [1, .93, .82], P = G.at(S.aim[0] + sw[0], -.004, BZ + S.aim[1] + sw[1]), e = EDGE * ppm;
      G.spot(P[0], P[1], 15, 15, [0, 0, 0], .35 * al, 'ring', 0); G.spot(P[0], P[1], 13, 13, c, al, 'ring', 0); G.line(P[0], P[1] - e, P[0], P[1] + e, 1.6, 1.6, [0, 0, 0], .45 * al, 'line', 0); G.line(P[0], P[1] - e, P[0], P[1] + e, .9, .9, c, al, 'line', 0);
    }
    if (U.on() && S.call && (S.phase === 'aim' || S.phase === 'fly')) for (const [kx, kz] of KILL) { const P = G.at(kx * sc + sw[0], -.004, BZ + kz * sc + sw[1]), r = KR * sc * ppm + 7 + 3 * k; G.spot(P[0], P[1], r + 1.5, r + 1.5, [0, 0, 0], .4, 'ring', 0); G.spot(P[0], P[1], r, r, [.62, 1, .72], .95, 'ring', 0); }
    G.flush();
  }
  // ---- your hand: tap the board to aim; press, pull down, and flick up to throw
  const cv = U.cv, now = () => performance.now();
  const aimAt = p => { const w = RM.hit(p[0], p[1], [0, 1, 0], 0), s = swayAt(0); S.aim = [clamp(w[0] - s[0], -.65, .65), clamp(w[2] - BZ - s[1], -.65, .65)]; if (S.call) { const k = S.aim[0] > 0 ? 1 : 0; S.aim = [KILL[k][0] * S.cl.sc, KILL[k][1] * S.cl.sc]; } snd.tone(.03, 1320, .05, { type: 'triangle' }); };
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const p = U.spot(e), t = now(); drag = { id: e.pointerId, p0: p, maxY: p[1], tMax: t, t0: t, fl: 0, path: [[t, p[0], p[1]]], far: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } U.hint(''); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const p = U.spot(e), t = now(); drag.path.push([t, p[0], p[1]]); while (drag.path.length > 3 && t - drag.path[0][0] > 160) drag.path.shift(); drag.far = Math.max(drag.far, Math.hypot(p[0] - drag.p0[0], p[1] - drag.p0[1]));
    if (p[1] > drag.maxY) { drag.maxY = p[1]; drag.tMax = t; drag.fl = 0; } else if (!drag.fl && p[1] < drag.maxY - 10) drag.fl = t;
    const pull = clamp((drag.maxY - drag.p0[1]) / Math.max(70, G.H * .12), 0, 1); S.draw = drag.fl ? pull * clamp(1 - (drag.maxY - p[1]) / Math.max(40, drag.maxY - drag.p0[1]), 0, 1) : pull; });
  const letGo = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (e.type !== 'pointerup' || !mine()) { S.draw = 0; return; } const p = U.spot(e), t = now(), pull = (d.maxY - d.p0[1]) / Math.max(70, G.H * .12);
    if (d.far < 14 && t - d.t0 < 600) { S.draw = 0; aimAt(d.p0); return; }
    const old = d.path.find(q => t - q[0] <= 90) || d.path[0], dt = Math.max(.008, (t - old[0]) / 1000), vy = (old[2] - p[1]) / dt, vx = (p[0] - old[1]) / dt, up = d.maxY - p[1];
    if (pull < .3 || vy < 300 || up < 25) { S.draw = 0; if (pull >= .3) U.say('Flick it forward to throw', 900); return; }
    throwIt({ f: clamp((vy / G.H - .9) / 4.2, 0, 1), hold: clamp(((d.fl || t) - d.tMax) / 1000, 0, 3), side: clamp(vx / Math.max(1, vy), -1, 1), d: S.d[S.turn], aim: S.aim.slice(), call: S.call });
  };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
  function key(e) {
    if (!mine()) return false; const K = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', ArrowDown: 'd' }[e.key];
    if (K) { kd = kd || { th: 0 }; kd[K] = true; addEventListener('keyup', function f(x) { if (x.key === e.key) { if (kd) kd[K] = false; removeEventListener('keyup', f, true); } }, true); return true; }
    if (e.key === 'w' || e.key === 'PageUp' || e.key === 's' || e.key === 'PageDown') { step(S.d[S.turn] + (e.key === 'w' || e.key === 'PageUp' ? -1 : 1) * .0254 * (e.shiftKey ? 6 : 1)); return true; }
    if (e.key === 'c' && last(S.turn)) { cb.click(); return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) { kd = kd || {}; kd.sp = true; kd.th = 0; snd.wake(); U.hint(''); const k0 = e.key; addEventListener('keyup', function f(x) { if (x.key !== k0) return; removeEventListener('keyup', f, true); const th = kd ? kd.th : 0; kd = null; if (!mine()) return; if (th < .3) { S.draw = 0; return; } throwIt({ f: clamp(.52 + gauss() * .05, 0, 1), hold: Math.max(0, th - .45), side: gauss() * .03, d: S.d[S.turn], aim: S.aim.slice(), call: S.call }); }, true); } return true; }
    return false;
  }
  return U.api({ T: { get S() { return S; }, result, throwIt, fire, step, worth, turnLen, get view() { return view; }, hall }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(dt); tick(dt, m); draw(m, dt); }, ready: () => tex(HL).base.ok && tex(HL).glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) { if (m.k === 'hit' && m.r && me().far && (S.phase === 'aim' || S.phase === 'ready')) { const r = m.r; fire({ x: clamp(+r.x || 0, -1.4, 1.4), z: clamp(+r.z || 0, -1.1, 1.2), n: clamp(+r.n || 1, .3, 3), d: clamp(+r.d || D0, DMIN, DMAX), L: clamp(+r.L || D0, 1, 8), stick: clamp(r.stick | 0, 0, 2), pts: clamp(r.pts | 0, 0, 7), kill: !!r.kill, call: !!r.call, off: !!r.off, ring: clamp(r.ring | 0, 0, 5), T: clamp(+r.T || .35, .15, 1), who: S.turn }); } else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Axe;
