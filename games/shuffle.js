'use strict';
/* Table shuffleboard, for the Games tab, in one of five rooms (THEMES: the bar, a beach shack, a ski lodge, a neon club, a library; the
   menu picks one, saved on the phone, and a party's guests play in the host's). games/shuffle-base.jpg is the rendered bar seen from high behind the near end of
   the table, -glow.jpg its neon and the glow under the table alone (they pulse with the music), -near.jpg the far end sharper, -mask.jpg
   where the colors you pick go. Pull back and let go to slide a puck: how far back is the weight, the way you pull is the line. Four pucks
   each a frame, turn about; only the side with the farthest puck scores, every puck of theirs past the other side's best. First to 15:
   against the computer, two people on this phone, a friend at the party on theirs, or alone (the most points from eight pucks).
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/shuffle.py. */
const Shuffle = (() => {
const { clamp, mix, ease, pose, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -2.8, 2.4], at: [0, 3, 0], up: [0, 0, 1], tx: .25, ty: .43 }, NEAR = [.37357, .30818, .25286, .09103];
const XW = .255, YE = 6.7, YF = YE - 1.8, Y2 = YE - .6, Y3 = YE - .15, YBP = 7.06, PR = .0294, PH = .0255, Y0 = 0;
const A0 = .62, E = .86, PER = 4, GOAL = 15, SOLO = 2, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge, for everyone at the table: f the table's drag (lower is faster: knocked pucks fly farther), lo/hi where the middle of the
   pull lands (a wider spread is gentler), see (Easy shows the line and where the puck stops), crown (pucks drift to the sides as they
   run), warp (the crown bends differently every frame) */
const CHL = [{ f: 1.15, lo: 5.2, hi: 6.9, see: 1, crown: 0, warp: 0 }, { f: 1, lo: 4.8, hi: 7.1, see: 0, crown: 0, warp: 0 }, { f: .82, lo: 4.5, hi: 7.4, see: 0, crown: .22, warp: 0 }, { f: .68, lo: 4.2, hi: 7.8, see: 0, crown: .34, warp: 1 }];
const LV = { easy: { v: .05, x: .045, take: .3, guard: 0 }, normal: { v: .026, x: .022, take: .6, guard: .2 }, hard: { v: .013, x: .011, take: .85, guard: .35 } };   /* the computer: weight and line, give or take; how often it knocks you off, and guards */
const CAP = [[.74, .07, .05, .22], [.07, .2, .66, .22]], STEEL = [.70, .71, .74, .1];   /* red, blue */
const BRASS = [.78, .58, .26, .16], COPPER = [.72, .36, .2, .16], DARK = [.16, .16, .18, .08];
/* the rooms (loudbox-2/games3d/shuffle.py and shuffle_<k>.py render them; games/<pic>-base/glow/mask/near.jpg, loaded only when picked):
   f the table's drag (higher is slower: the lodge's table, so knocked pucks don't go as far), e how lively the knocks are (the library's
   heavy pucks hardly bounce, the beach's light ones spring), the pucks' caps and bodies for each side, the colors you can pick there
   ([name, main, second, neon]), and how the room answers the music (draw) */
const THEMES = [
  { k: 'bar', name: 'Bar', pic: 'shuffle', f: 1, e: .86, cap: CAP, body: [STEEL, STEEL], sides: ['Red', 'Blue'],
    looks: [['Tavern', '#3B1F12', '#9E1B1B', '#FF9A5A'], ['Navy', '#1F3466', '#C9A24A', '#7AF0FF'], ['Ruby', '#7A1028', '#D9B26A', '#FF6A8A'], ['Forest', '#1E5A34', '#C9A24A', '#9CFF9A'], ['Midnight', '#22252E', '#7A8296', '#B98CFF'], ['Copper', '#8A4A1E', '#2B2B2B', '#FF8A3D'], ['Black and gold', '#141414', '#C9A24A', '#FFD27A']] },
  { k: 'beach', name: 'Beach shack', pic: 'shuffle-beach', f: .94, e: .93, cap: [[.88, .3, .17, .2], [.03, .45, .47, .2]], body: [STEEL, STEEL], sides: ['Coral', 'Teal'],
    looks: [['Sunset', '#132447', '#1E8C8C', '#FF8A4A'], ['Lagoon', '#0E3B43', '#E8A33D', '#7AF0E0'], ['Hibiscus', '#5A0F2A', '#F2C14E', '#FF6A9A'], ['Driftwood', '#3A2A1E', '#C8BBA4', '#FFD27A']] },
  { k: 'lodge', name: 'Ski lodge', pic: 'shuffle-lodge', f: 1.14, e: .8, cap: [[.55, .05, .04, .3], [.06, .26, .12, .3]], body: [BRASS, BRASS], sides: ['Red', 'Green'],
    looks: [['Hearth', '#E8D9B5', '#7A1410', '#FFB060'], ['Pine', '#D8E3D0', '#1F4A2C', '#FFB060'], ['Birch', '#F2EEE6', '#2B2B2B', '#FFB060'], ['Alpine', '#E6EEF8', '#1F3A66', '#FFB060']] },
  { k: 'club', name: 'Neon club', pic: 'shuffle-club', f: .9, e: .88, cap: [[.85, .06, .5, .14], [.05, .68, .85, .14]], body: [DARK, DARK], sides: ['Pink', 'Cyan'], shift: 1,
    looks: [['Electric', '#8A1B5A', '#C0C4CC', '#FF3DD8'], ['Ultraviolet', '#2A1A5A', '#9A7BFF', '#8A5CFF'], ['Ice', '#123C52', '#E6F2FF', '#5CE1FF'], ['Acid', '#1C3A12', '#D8FF5C', '#A6FF3D']] },
  { k: 'library', name: 'Library', pic: 'shuffle-library', f: 1, e: .7, cap: [[.4, .06, .05, .3], [.05, .24, .13, .3]], body: [COPPER, BRASS], sides: ['Copper', 'Brass'],
    looks: [['Club green', '#C9A24A', '#1E4A2E', '#8BE08A'], ['Oxblood', '#D9B26A', '#5A1018', '#FFC27A'], ['Navy', '#E6D2A0', '#1A2A4A', '#9AC8FF'], ['Ivory', '#EFE6D2', '#3A2416', '#FFD8A0']] }];
const theme = k => THEMES.find(t => t.k === k) || THEMES[0];
const gauss = () => (R() + R() + R() + R() - 2) * .87;
/** the pull, 0…1, to how far the puck would run on a level table: the first stretch is short of the foul line, the middle the scoring
    end, the last a knock-off */
const reach = (w, cl) => w <= .2 ? mix(.6, cl.lo, w / .2) : w <= .85 ? mix(cl.lo, cl.hi, (w - .2) / .65) : mix(cl.hi, 16, Math.pow((w - .85) / .15, 1.4));
const speedOf = (d, ice) => Math.sqrt(2 * A0 * ice.f * Math.max(.05, d)), pullOf = (v, ice, cl) => { const d = v * v / (2 * A0 * ice.f); return d <= cl.lo ? clamp((d - .6) / (cl.lo - .6) * .2, 0, .2) : d <= cl.hi ? .2 + (d - cl.lo) / (cl.hi - cl.lo) * .65 : clamp(.85 + Math.pow((d - cl.hi) / (16 - cl.hi), 1 / 1.4) * .15, .85, 1); };
/** the zone a resting puck is in: it must be all the way past a line; a hanger is over the far edge */
const zone = p => p.y + PR > YE ? 4 : p.y - PR >= Y3 ? 3 : p.y - PR >= Y2 ? 2 : p.y - PR >= YF ? 1 : 0;
/** one step of the table for the pucks that move: drag, the crown, knocks between pucks, off the sides and the end. hit(a, b, v) hears knocks */
function step(st, dt, ice, hit) {
  for (const s of st) {
    if (!s.mv || s.fall) continue; const v = Math.hypot(s.vx, s.vy); if (v < .004) { s.mv = false; s.vx = s.vy = 0; continue; }
    const nv = v - A0 * ice.f * dt; if (nv <= 0) { s.mv = false; s.vx = s.vy = 0; continue; } s.vx *= nv / v; s.vy *= nv / v;
    if (ice.crown) { const off = ice.warp ? ice.wa * Math.sin(s.y * ice.wk + ice.wp) : 0; s.vx += ice.crown * (s.x - off) * dt; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.vx * 6 * dt;
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = st[i], b = st[j]; if (a.fall || b.fall || !a.mv && !b.mv) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * PR || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, o = (2 * PR - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (vr <= 0) continue;
    const j2 = (1 + (ice.e || E)) / 2 * vr; a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny; a.mv = b.mv = true; a.hit = b.hit = true; if (hit) hit(a, b, vr);
  }
  for (const s of st) if (!s.fall && (Math.abs(s.x) > XW || s.y > YE)) { s.fall = Math.abs(s.x) > XW ? (s.x > 0 ? 1 : -1) : 2; s.z = 0; s.vz = 0; }
}
/** a puck alone from the hand: where it stops, the way it went, and where it is as it crosses y = at (for aiming at a puck) */
function alone(v, xt, ice, at) {
  const l = Math.hypot(xt, YE - Y0), st = [{ x: 0, y: Y0, vx: v * xt / l, vy: v * (YE - Y0) / l, a: 0, mv: true }], dt = 1 / 60; let cross = null, n = 0; const path = [];
  while (st[0].mv && !st[0].fall && n++ < 2400) { const p = st[0]; step(st, dt, ice); if (at != null && cross == null && p.y >= at) cross = p.x; if (n % 5 === 0) path.push([p.x, p.y]); }
  return { x: st[0].x, y: st[0].y, cross, path, off: !!st[0].fall };
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'shuffle', name: 'Shuffleboard', challenge: 'Easy is a slower table that shows your line and where the puck stops; Hard is fast, with a crown that drifts pucks to the gutters; Pro is faster still, and the crown warps differently every frame.', onChallenge: () => { if (S && (S.phase === 'free' || S.phase === 'over')) { S.cl = CHL[U.ch()]; S.ice = iceFor(S.cl, 0); } bar(); },
    menu: d => rooms(d), press: (k, b) => press(k, b),
    cpu: 'Against the computer, first to 15:', solo: 'Alone: the most points from eight pucks', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FBF4E8', pt2: '#D9C6A6', pbg: '24,14,9', pac: '#E8B04A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points from ${SOLO * PER} pucks${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = `.shuffle .pl small{font-variant-numeric:tabular-nums}.shuffle.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}
.shuffle .cw{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 150px);padding:7px 16px;border-radius:20px;background:rgba(var(--pbg),.86);color:var(--pt1);font-size:15px;font-weight:650;pointer-events:none;white-space:nowrap}
.shuffle:not(.up) .ht{bottom:auto;top:calc(var(--it,0px) + 72px)}.shuffle:not(.up) .cw{left:calc(var(--il,0px) + 12px);translate:none;bottom:calc(var(--ib,0px) + 14px)}`; U.root.append(st);
  const cw = document.createElement('div'); cw.className = 'cw'; cw.hidden = true; U.root.append(cw);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/';
  /* the room: yours (saved on this phone), or the host's while you're a guest at their table. Its pictures load the first time it's
     picked, and the room you had stays up until they're in */
  let thK = keep.get('shuffle-room') || 'bar', TH = theme(thK), shown = null; const pics = {}, puckMs = {};
  const picsOf = t => pics[t.k] || (pics[t.k] = { base: G.texture(B + t.pic + '-base.jpg'), glow: G.texture(B + t.pic + '-glow.jpg'), mask: G.texture(B + t.pic + '-mask.jpg'), near: G.texture(B + t.pic + '-near.jpg') });
  const view = () => { const p = picsOf(TH); if (p.base.ok) shown = TH; return shown ? picsOf(shown) : p; };
  const pucksOf = t => puckMs[t.k] || (puckMs[t.k] = t.cap.map((c, i) => { const b = t.body[i]; return G.mesh(join(lathe([[0, 0, b], [PR * .96, 0, b], [PR, .002, b], [PR, .0145, b], [PR * .99, .016, c], [PR * .985, .0225, c], [PR * .94, PH, c], [PR * .34, PH, [.82, .82, .85, .08]], [PR * .3, PH + .0004, [.82, .82, .85, .08]], [0, PH + .0004]], 40))); }));
  function useRoom(k, save) { const t = theme(k); if (save) keep.set('shuffle-room', t.k); if (t === TH) return; TH = t; thK = t.k; picsOf(t); lookC = null; if (S && !(S.cur && S.cur.mv)) S.ice = iceFor(S.cl, S.fr); }
  /* the colors for the room: one of its own, or your own pair (with the room's first neon) */
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), litC = h => { const c = lin(h), m = Math.max(...c, .001); return c.map(v => v / m); }, hexOk = h => /^#[0-9a-f]{6}$/i.test(h);
  const lookKey = () => TH.k === 'bar' ? 'shuffle-look' : 'shuffle-look-' + TH.k; let lookC = null;
  const lookNow = () => { const v = keep.get(lookKey()) || '0'; if (v.includes(',')) { const [a, b] = v.split(','); if (hexOk(a) && hexOk(b)) return ['Your own', a, b, TH.looks[0][3]]; } return TH.looks[+v] || TH.looks[0]; };
  const looks = () => lookC || (lookC = (t => [lin(t[1]), lin(t[2]), litC(t[3])])(lookNow()));
  // ---- the pucks (pucksOf): a steel, brass or copper body with a colored cap, a bright ring where they meet, a steel dot in the middle
  let warp = 1, tview = null, time = 0, flash = 0, party = 0, T = .6, lastK = -9, lastDrop = -9, drag = null, specks = [], cam = null, rumble = 0, sendT = 0, hint0 = true;
  /* the table for a frame: Pro bends the crown differently every frame, the same on every phone (from the seed) */
  function iceFor(cl, fr) { const r = Math.abs(Math.sin(fr * 12.9898 + (S ? S.seed : 1) * 78.233)) * 43758.5 % 1, r2 = Math.abs(Math.sin(fr * 39.346 + (S ? S.seed : 1) * 11.135)) * 24634.6 % 1; return { f: cl.f * TH.f, e: TH.e, crown: cl.crown, warp: cl.warp, wa: cl.warp ? mix(.05, .12, r) * (r2 < .5 ? -1 : 1) : 0, wk: mix(.5, 1.1, r2), wp: r * 6.28, word: cl.warp ? (r > .6 ? 'warped' : r > .3 ? 'bowed' : 'rolling') : '' }; }
  const fresh = () => { const cl = CHL[on() ? U.ch() : 1], s = { phase: 'free', t: 0, fr: 0, hammer: 1, thrown: [0, 0], score: [0, 0], frames: [], pucks: [], cur: null, turn: 0, aim: { w: 0, xt: 0 }, cl, ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), seed: Math.floor(R() * 1e6), auto: 1, wait: 0, plan: null, msg: '' }; S = s; s.ice = iceFor(cl, 0); return s; }, on = () => U && U.on();
  const best = k => +keep.get('shuffle-best-' + k) || 0; fresh();
  const solo = () => U.who.length < 2, me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  const first = () => 1 - S.hammer, nextUp = () => { if (solo()) return 0; const k = S.thrown[0] + S.thrown[1]; return k % 2 === 0 ? first() : S.hammer; }, frameDone = () => solo() ? S.thrown[0] >= PER : S.thrown[0] >= PER && S.thrown[1] >= PER;
  function bar() {
    if (!U.on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] + (S.ice.word ? `, ${S.ice.word}` : '') : '';
    if (solo()) U.bar([{ name: U.who[0].name, big: S.score[0], small: S.phase === 'over' ? 'Done' : `Frame ${Math.min(S.fr + 1, SOLO)} of ${SOLO} · puck ${Math.min(PER, S.thrown[0] + 1)} of ${PER}` + (S.best ? ` · best ${S.best}` : '') + tag, on: false }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.frames.length ? `${S.frames.filter(e => e[0] === i).length} frames won` : '') : `${i === S.turn ? `Frame ${S.fr + 1} · ` : ''}${PER - S.thrown[i]} left${S.hammer === i ? ' · hammer' : ''}` + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase === 'aim' && mine() && hint0 ? (U.touch ? 'Pull back anywhere and let go to slide your puck: farther back is harder, sideways sets the line. Only pucks all the way past a line count; one hanging over the end is worth 4.' : 'Drag back and let go to slide, or use the arrow keys and space. Only pucks all the way past a line count; one hanging over the end is worth 4.') : S.phase === 'aim' && me().far ? `${me().name} is sliding.` : '');
  }
  // ---- the match: frames, turns, the score
  const live = () => S.pucks.filter(p => !p.fall && !p.gone && !p.fade);
  const pack = () => live().map(p => [Math.round(p.x * 10000) / 10000, Math.round(p.y * 10000) / 10000, p.team]);
  const unpack = a => (Array.isArray(a) ? a : []).slice(0, 2 * PER).map(r => ({ x: clamp(+r[0] || 0, -XW, XW), y: clamp(+r[1] || 0, -.3, YE), team: r[2] ? 1 : 0, vx: 0, vy: 0, a: R() * 6, mv: false, al: 1 }));
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), thrown: S.thrown.slice(), fr: S.fr, hammer: S.hammer, frames: S.frames.slice(-12), pucks: pack(), seed: S.seed, msg: S.msg, ch: U.challenge, th: TH.k, phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 99)); S.thrown = (m.thrown || [0, 0]).map(v => clamp(v | 0, 0, PER)); S.fr = clamp(m.fr | 0, 0, 60); S.hammer = m.hammer ? 1 : 0; S.frames = Array.isArray(m.frames) ? m.frames.slice(-12) : [];
    S.pucks = unpack(m.pucks); S.cur = null; S.seed = m.seed | 0; if (m.th) useRoom(String(m.th), false); S.cl = CHL[U.ch()]; S.ck = U.challenge; S.ice = iceFor(S.cl, S.fr);
    S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; bar(); const msg = String(m.msg || '').replace(/[<>&]/g, '').slice(0, 60);
    if (S.phase === 'over') U.say(won(S.score), 3000, true); else if (msg) U.say(msg, 1900, true); else U.say(me().you ? 'Your puck' : me().name, 1000);
  }
  function newFrame() { S.pucks = []; S.thrown = [0, 0]; S.cur = null; S.ice = iceFor(S.cl, S.fr); S.turn = nextUp(); }
  function start() { fresh(); newFrame(); S.phase = 'ready'; S.t = 0; specks = []; drag = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? `${U.who[nextUp()].name} first` : 'Ready', 1100); }
  function stop() { useRoom(keep.get('shuffle-room') || 'bar', false); fresh(); drag = null; cw.hidden = true; }
  function aimStart() { S.phase = 'aim'; S.t = 0; S.aim = { w: 0, xt: 0 }; S.plan = null; bar(); if (me().cpu) plan(); }
  /* a slide: its speed and its line (where it points at the far edge); everyone sees the same slide */
  function letGo(t) {
    if (S.phase !== 'aim') return; const r = { v: clamp(+t.v || 0, .3, 6), xt: clamp(+t.xt || 0, -.5, .5) }; if (U.net && o.send && !me().far) o.send({ k: 'throw', r }); go(r);
  }
  function go(r) {
    const l = Math.hypot(r.xt, YE - Y0), p = { x: 0, y: Y0, vx: r.v * r.xt / l, vy: r.v * (YE - Y0) / l, a: R() * 6, mv: true, team: S.turn, al: 1, hit: false };
    S.pucks.push(p); S.cur = p; S.phase = 'run'; S.t = 0; S.wait = 0; S.gotRest = false; S.thrown[S.turn]++; drag = null; cw.hidden = true; if (U.on() && !me().cpu && !me().far) hint0 = false; U.hint(''); bar(); snd.wake();
    snd.noise(.08, 900, .25, { type: 'bandpass', q: .8, atk: .01 }); snd.tone(.05, 180, .2, { to: 120 });
  }
  function rest() {   /* everything has stopped: a puck short of the foul line comes off the table */
    S.phase = 'settle'; S.t = 0; const c = S.cur;
    if (c && !c.fall && c.y - PR < YF && U.on()) { c.fade = 1; U.say('Short of the foul line: off it comes', 1500); }
    else if (c && !c.fall && zone(c) === 4 && U.on()) hanger(c);
    else if (c && c.fall === 2 && U.on() && !c.hit) U.say('Off the end', 1100);
    if (U.on() && U.net && S.cur && !(U.who[S.cur.team] || {}).far && U.guest && o.send) o.send({ k: 'rest', st: pack() });
  }
  function hanger(c) {
    const drop = time - lastDrop < 2.2; party = drop ? 1 : .5; flash = Math.max(flash, drop ? 1 : .5);
    U.say(drop ? 'A hanger, on the drop!' : 'A hanger: 4', drop ? 2200 : 1600, true); snd.tone(.07, 784, .5, { type: 'triangle' }); snd.tone(.06, 988, .55, { type: 'triangle', at: .1 }); snd.tone(.06, 1175, .7, { type: 'triangle', at: .2 });
    if (drop) { snd.tone(.05, 1568, .8, { type: 'triangle', at: .32 }); for (let i = 0; i < 46; i++) { const a = R() * 6.283, v = .25 + R() * .7; specks.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7, t: 0, r: .003 + R() * .004, gold: R() < .5 }); } }
  }
  function next() {
    if (U.net && U.guest) return; if (frameDone()) return frameScore(); S.turn = nextUp(); S.phase = 'ready'; S.t = 0; S.msg = ''; bar(); if (!solo() && !U.net) U.say(me().name, 800); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function frameScore() {
    const on = live(); let msg;
    if (solo()) { const p = on.reduce((n, q) => n + zone(q), 0); S.score[0] += p; S.frames.push([0, p]); msg = p ? `Frame ${S.fr + 1}: ${p} ${p === 1 ? 'point' : 'points'}` : `Frame ${S.fr + 1}: nothing counts`; }
    else {
      const far = t => Math.max(-9, ...on.filter(q => q.team === t).map(q => q.y)), lead = on.length ? on.reduce((a, b) => b.y > a.y ? b : a) : null;
      if (!lead || zone(lead) === 0) { S.frames.push([-1, 0]); msg = 'Nothing counts'; }
      else { const t = lead.team, beat = far(1 - t), n = on.filter(q => q.team === t && q.y > beat).reduce((k, q) => k + zone(q), 0); S.score[t] += n; S.frames.push([t, n]); S.hammer = 1 - t; msg = n ? `${U.who[t].you ? 'You score' : U.who[t].name + ' scores'} ${n}` : 'Nothing counts'; }
    }
    S.phase = 'frameshow'; S.t = 0; S.msg = msg; bar(); U.say(msg, 2000, true); snd.tone(.06, 660, .5, { type: 'triangle' }); snd.tone(.05, 990, .6, { type: 'triangle', at: .12 });
  }
  function frameNext() {
    if (U.net && U.guest) return; S.fr++;
    if (solo() ? S.fr >= SOLO : Math.max(...S.score) >= GOAL) return over(); newFrame(); S.phase = 'ready'; S.t = 0; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); S.msg = '';
  }
  function over() {
    S.phase = 'over'; if (solo() && S.score[0] > S.best) { S.best = S.score[0]; keep.set('shuffle-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (!solo()) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, solo() ? 600 : 1800);
  }
  // ---- the computer: lag into the 3, knock off the puck that's beating it, or guard its own; on Hard the last puck goes for the hanger
  function plan(free) {
    const L = LV[free ? 'normal' : U.level] || LV.normal, ice = S.ice, on = live(), opp = on.filter(q => q.team !== S.turn && zone(q) > 0).sort((a, b) => b.y - a.y), own = on.filter(q => q.team === S.turn && zone(q) > 0).sort((a, b) => b.y - a.y);
    const lead = opp[0], mineLead = own[0], ahead = mineLead && (!lead || mineLead.y > lead.y), theirs = solo() || free ? 0 : PER - S.thrown[1 - S.turn], last = PER - S.thrown[S.turn] === 1;
    let p;
    if (lead && !ahead && R() < L.take) {   /* a knock-off: straight at it, firm enough to send it into the gutter */
      const v = speedOf(lead.y - Y0 + 2.2, ice); let xt = lead.x * (YE - Y0) / (lead.y - Y0);
      for (let i = 0; i < 6; i++) { const a = alone(v, xt, ice, lead.y); if (a.cross == null) break; xt += (lead.x - a.cross) * (YE - Y0) / (lead.y - Y0); }
      p = { v, xt, ty: 99, tx: lead.x };
    } else {   /* a lag to the 3 (or, guarding, short of its own leader; or the hanger) */
      let ty = mix(Y3 + PR + .02, YE - PR - .02, R()), tx = (R() - .5) * .22;
      if (ahead && theirs > 0 && zone(mineLead) >= 2 && R() < L.guard) { ty = mineLead.y - .7 - R() * .3; tx = mineLead.x; }
      else if (last && U.level === 'hard' && !free && R() < .35) ty = YE - PR * .45;
      for (const q of on) if (Math.abs(q.y - ty) < .09 && Math.abs(q.x - tx) < .07) tx = clamp(q.x + (q.x > 0 ? -.09 : .09), -.2, .2);
      let v = speedOf(ty - Y0, ice), xt = tx * (YE - Y0) / (ty - Y0);
      for (let i = 0; i < 8; i++) { const a = alone(v, xt, ice); if (a.off) { v *= .97; continue; } v *= Math.sqrt(Math.max(.3, (ty - Y0) / Math.max(.3, a.y - Y0))); xt += (tx - a.x) * (YE - Y0) / (ty - Y0); }
      p = { v, xt, ty, tx };
    }
    p.v *= 1 + gauss() * L.v; p.xt += gauss() * L.x; p.t = .8 + R() * .7; S.plan = p; S.aim = { w: pullOf(p.v, ice, S.cl), xt: p.xt };
  }
  function onKick() { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.1); party = Math.max(0, party - dt * .5); if (m.onKick) onKick(); if (m.onDrop) { flash = Math.max(flash, .8); lastDrop = time; }
    for (const p of specks) { p.t += dt; const d = Math.exp(-dt * 3.5); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; } specks = specks.filter(p => p.t < 2.2);
    for (const s of S.pucks) if (s.fall) {   /* off the edge: it drops into the gutter and stays there till the frame ends */
      s.fz = (s.fz || 0) + dt; const gx = s.fall === 2 ? clamp(s.x, -XW, XW) : s.fall * (XW + .04), gy = s.fall === 2 ? Math.min(YE + .14, s.y + .02) : s.y;
      s.x = mix(s.x, gx, 1 - Math.exp(-dt * 9)); s.y = mix(s.y, gy, 1 - Math.exp(-dt * 6)) + (s.fall === 2 ? 0 : s.vy * dt * Math.exp(-s.fz * 4)); s.z = Math.max(-.062, -4.9 * s.fz * s.fz); s.tilt = Math.min(.5, s.fz * 3) * (s.fz < .35 ? 1 : Math.max(0, 1 - (s.fz - .35) * 4));
      if (!s.clunk && s.z <= -.062) { s.clunk = 1; if (U.on()) { snd.tone(.06, 210, .14, { to: 150 }); snd.noise(.05, 700, .08, { type: 'lowpass' }); } }
    }
    for (const s of S.pucks) if (s.fade) { s.al = Math.max(0, (s.al == null ? 1 : s.al) - dt * 1.8); if (s.al <= 0) s.gone = true; }
    S.pucks = S.pucks.filter(s => !s.gone);
    if (U.open() && U.on()) return; S.t += dt;
    if (S.phase === 'ready' && S.t > 1.0) aimStart();
    else if (S.phase === 'aim') { const auto = me().cpu || !U.on(); if (auto && S.plan && S.t > S.plan.t + .7) letGo(S.plan); else if (auto && S.plan) { const k = clamp((S.t - .3) / S.plan.t, 0, 1); S.aim.w = pullOf(S.plan.v, S.ice, S.cl) * ease(k); } }
    else if (S.phase === 'run') {
      const s = S.cur, n = 4; for (let i = 0; i < n; i++) step(S.pucks, dt / n, S.ice, knock);
      const v = s && s.mv && !s.fall ? Math.hypot(s.vx, s.vy) : 0; rumble -= dt;
      if (rumble <= 0 && v > .1) { rumble = .11; snd.noise(.012 + .03 * Math.min(1, v / 3), 1800 + 500 * R(), .12, { type: 'bandpass', q: 1.5 }); }
      for (const q of S.pucks) { const qv = q.mv && !q.fall ? Math.hypot(q.vx, q.vy) : 0; if (qv > .5 && R() < qv * dt * 9) specks.push({ x: q.x + (R() - .5) * PR * 2, y: q.y - PR, vx: (R() - .5) * .5, vy: -q.vy * (.05 + R() * .1), t: 0, r: .0016 + R() * .0016 }); }
      const mv = S.pucks.some(q => q.mv && !q.fall); if (!mv) { S.wait += dt; if (S.wait > .3) rest(); } else S.wait = 0;
      if (S.t > 30) { for (const q of S.pucks) q.mv = false; rest(); }
    }
    else if (S.phase === 'settle') { const far = U.on() && S.cur && (U.who[S.cur.team] || {}).far && !U.guest && !S.gotRest; if (S.t > 1.2 && !(far && S.t < 5)) { if (U.on()) next(); else freeNext(); } }
    else if (S.phase === 'frameshow' && S.t > 2.6) { if (U.on()) frameNext(); else freeNext(); }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { S.phase = 'aim'; S.t = 0; plan(true); } }
  }
  function freeNext() {   /* behind the menu, the table plays itself */
    if (S.thrown[0] + S.thrown[1] >= 2 * PER) { S.pucks = []; S.thrown = [0, 0]; }
    S.turn = (S.thrown[0] + S.thrown[1]) % 2; S.phase = 'free'; S.auto = .7;
  }
  function knock(a, b, v) { const k = clamp(v / 3, .1, 1); if (!U.on() && R() < .5) return; snd.tone(.05 + .16 * k, 2300 + 700 * R(), .05, { type: 'triangle', atk: .001 }); snd.tone(.03 + .08 * k, 3400 + 400 * R(), .09, { type: 'sine', atk: .001 }); snd.noise(.04 + .1 * k, 4200, .04, { type: 'highpass' }); for (let i = 0; i < 5 * k; i++) specks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (R() - .5) * 1.2, vy: (R() - .5) * 1.2, t: 0, r: .0016 + R() * .002 }); }
  // ---- the view: the whole table while you aim (upright), down it with the puck, over the scoring end when it stops
  const pic = (y, z = 0) => RM.pic(0, y, z);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 70 : 6), bot = I.b + (on ? 14 : 6), h = H - top - bot, up = H > W * 1.05, sMin = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty)) * 1.002;
    const eA = up ? pic(YF - .1) : pic(YF + .25), eB = up ? pic(YBP + .15, .1) : pic(YBP + .25, .3), sEnd = up ? Math.min(W * .9 / ((2 * XW) / 9.4), h / (eB[1] - eA[1])) : Math.max(sMin, h / (eB[1] - eA[1]));
    const a0 = pic(Y0 - .35), b0 = pic(YBP + .9, 1.4), sAim = up ? Math.max(sMin, h / (b0[1] - a0[1])) : Math.max(sMin, h / .2), s0 = S.cur && !S.cur.gone ? S.cur : null;
    let s, fy, wy; const ph = S.phase;
    if ((ph === 'aim' || ph === 'ready' || ph === 'free') && up) { s = sAim; fy = top + h / 2; wy = (a0[1] + b0[1]) / 2; }
    else if (ph === 'aim' || ph === 'ready' || ph === 'free') { s = sAim; fy = top + h * .64; wy = pic(Y0)[1]; }
    else if (ph === 'run' && s0 && s0.mv && !s0.fall) { const k = ease(clamp((s0.y - .8) / (YF - .8), 0, 1)); s = mix(sAim, sEnd, k); wy = up ? mix((a0[1] + b0[1]) / 2, pic(Math.min(s0.y, YE - .4))[1], k) : pic(Math.min(s0.y, YE - .4))[1]; fy = top + h * (up ? .5 : mix(.66, .5, k)); }
    else { s = sEnd; wy = (eA[1] + eB[1]) / 2; fy = top + h / 2; }
    if (tview) { s = tview.s * (up ? W : H); wy = pic(tview.y, tview.z || 0)[1]; fy = top + h * (tview.f || .5); }
    const want = { s, cx: W / 2, cy: fy + s * wy }; if (!cam) cam = want;
    const r = 1 - Math.exp(-(dt || .016) * (ph === 'run' ? 5 : 3)); cam = { s: mix(cam.s, want.s, r), cx: mix(cam.cx, want.cx, r), cy: mix(cam.cy, want.cy, r) };
    const sc = Math.max(sMin, cam.s), cx = clamp(cam.cx, W - sc * CAM.tx, sc * CAM.tx), cy = clamp(cam.cy, H - sc * CAM.ty, sc * CAM.ty); RM.look(sc * (1 + .003 * (m.kick || 0)), cx, cy, 0);
  }
  // ---- the picture
  const gam = c => c.map(v => Math.pow(v, 1 / 2.2));
  /* how each room answers the music: the bar's neon and under-glow on the kick; the beach's bulbs warm and sway; the lodge's fire
     flickers on its own and leaps on the kick; the club's neon walks round the colors and jumps a step on each kick; the library's lamps
     swell slowly */
  let hueT = 0, swell = 0;
  function hue(t, r, k) {
    if (!r.shift) return t; hueT += .0025 + .03 * k * k; const a = hueT * 6.283, c = t[2], m = (c[0] + c[1] + c[2]) / 3;
    const rot = [0, 1, 2].map(i => { const w = a + i * 2.094; return clamp(m + (c[0] - m) * Math.cos(w) + (c[1] - m) * Math.cos(w - 2.094) + (c[2] - m) * Math.cos(w + 2.094), 0, 1); }), mx = Math.max(...rot, .001);
    return [t[0], t[1], rot.map(v => v / mx)];
  }
  function pulse(r, k, b) {
    swell += ((.2 + .6 * k) - swell) * .04;
    if (r.k === 'beach') return .2 + .22 * k + .08 * b + .04 * Math.sin(time * .9) + .55 * flash;
    if (r.k === 'lodge') return .32 + .12 * Math.sin(time * 7.3) * Math.sin(time * 3.1 + 1) + .06 * Math.sin(time * 13) + .3 * k + .55 * flash;
    if (r.k === 'club') return .24 + .5 * k + .18 * b + .6 * flash;
    if (r.k === 'library') return .12 + .5 * swell + .5 * flash;
    return .14 + .3 * k + .1 * b + .55 * flash;
  }
  let guess = null;   /* on Easy, where the puck you're pulling would stop */
  const waitingAt = (t, i) => [t ? XW + .04 : -XW - .04, -.22 + i * .068, -.05];   /* the pucks still to slide, in the near gutters: red left, blue right */
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, P = view(), R0 = shown || TH, INK = R0.k === "lodge" || R0.k === "club" ? [.9, .88, .8] : [.06, .14, .42], team = hue(looks(), R0, k), up = G.H > G.W * 1.05;
    G.begin(); G.plate(P.base, RM.A, RM.B, { maskTex: P.mask, team, glowTex: P.glow, glow: pulse(R0, k, m.bass || 0), lamp: .02 * k + .05 * flash, nearTex: P.near, near: 1, X: NEAR, tint: R0.k === 'lodge' ? [1, .9, .8] : undefined });
    // on the top: the line you aim (and on Easy, the way it runs and where it stops), shadows, beads kicked up
    const aiming = S.phase === 'aim', A = S.aim, l = Math.hypot(A.xt, YE - Y0);
    if (aiming && (mine() || drag)) {
      const ux = A.xt / l, uy = (YE - Y0) / l, len = S.cl.see ? 0 : A.w > .02 ? 1.2 + 2.2 * clamp(A.w / .6, 0, 1) : 1.1, an = Math.atan2(uy, ux);
      for (let d = .25; d < len; d += .16) G.flat(ux * d, Y0 + uy * d, .0006, .022, .006, INK, .8 * (1 - d / (len + .6)), 'disc', 0, an);
      guess = null; if (S.cl.see) { const a = guess = A.w > .03 ? alone(speedOf(reach(A.w, S.cl), S.ice), A.xt, S.ice) : null; const path = a ? a.path : [[0, Y0], [ux * 3, Y0 + uy * 3]]; for (const p of path) if (p[1] > Y0 + .15) G.flat(p[0], p[1], .0006, .01, .01, INK, .85, 'disc', 0); if (a && !a.off) { G.flat(a.x, a.y, .0007, PR * 1.25, PR * 1.25, INK, 1, 'ring', 0); G.flat(a.x, a.y, .0007, PR * 1.1, PR * 1.1, INK, 1, 'ring', 0); } }
    }
    const waiting = (S.phase === 'aim' || S.phase === 'ready' || S.phase === 'free') && (U.on() ? S.thrown[S.turn] < PER : true), pull = drag ? .05 * A.w : 0;
    const all = S.pucks.slice(); if (waiting) all.push({ x: 0, y: Y0 - .06 - pull, team: S.turn, a: Math.atan2(A.xt, YE) * 6, al: 1, hand: 1 });
    const rest = []; if (U.on()) for (let t = 0; t < (solo() ? 1 : 2); t++) for (let i = 0; i < PER - S.thrown[t] - (waiting && t === S.turn ? 1 : 0); i++) { const p = waitingAt(solo() ? 1 : t, i); rest.push({ x: p[0], y: p[1], z: p[2], team: t, a: i, al: 1 }); }
    for (const s of all) if (!s.fall) G.flat(s.x + .006, s.y + .004, .0005, PR * 1.25, PR * 1.25, [0, 0, 0], .5 * (s.al == null ? 1 : s.al), 'shade');
    for (const p of specks) { const a = clamp(1 - p.t / 2.2, 0, 1); G.flat(p.x, p.y, .0008, p.r, p.r, p.gold ? [1, .78, .35] : [.95, .95, .92], (p.gold ? .95 : .7) * a, 'disc', 0); }
    G.flush();
    const gl = .3 + .5 * k + .8 * flash; G.lights = [[.15, -.35, .92, -1, [1.3, 1.2, 1.05]], [-.5, .6, .62, -1, [.25, .27, .34]], [0, 3.2, 1.6, 1.2, [3.2, 2.7, 2.1]], [0, YE - .5, 1.75, 1, [2.4 * gl, 2 * gl, 1.6 * gl]], [0, .9, 1.6, 1.2, [2.6, 2.2, 1.7]]]; const tone = { beach: [.85, .85, 1.1], lodge: [1.15, .85, .62], club: [.7, .7, 1.1], library: [1.1, .9, .68] }[R0.k] || [1, 1, 1]; G.sky = [.36, .3, .24].map((v, i) => v * tone[i]); G.gnd = (R0.k === 'club' ? [.12, .12, .16] : R0.k === 'beach' ? [.4, .38, .36] : [.5, .36, .22]).map((v, i) => v * tone[i]);
    G.solid();
    for (const s of all.concat(rest)) {   /* the puck, and its reflection in the finish while it's on the top */
      const al = s.al == null ? 1 : s.al, z = s.z || 0, q = s.tilt ? [Math.sin(s.tilt * .5) * (s.fall === 2 ? 1 : 0), Math.sin(s.tilt * .5) * (s.fall === 2 ? 0 : s.fall), 0, Math.cos(s.tilt * .5)] : qAxis(0, 0, 1, s.a || 0);
      if (!s.fall && z === 0) { const Mr = pose([s.x, s.y, 0], q); for (const i of [8, 9, 10]) Mr[i] = -Mr[i]; G.draw(pucksOf(TH)[s.team], Mr, { shine: .5, al: .16 * al }); }
      G.draw(pucksOf(TH)[s.team], pose([s.x, s.y, z], q), { shine: 1.1, al });
    }
    G.flush();
    if (U.on() && !up && S.phase !== 'frameshow' && S.phase !== 'settle' && !(S.phase === 'run' && S.cur && S.cur.y > YF - 1.2)) endMap(team);
  }
  /* sideways the scoring end is off the top of the screen while you aim: a little drawing of it, with the pucks on it */
  function endMap(team) {
    const hh = Math.min(200, G.H - U.ins.t - U.ins.b - 120), sc = hh / (YE - YF + .35), w = XW * 2 * sc, x = G.W - U.ins.r - w / 2 - 22, y0 = U.ins.t + 84, dk = TH.k === 'lodge' || TH.k === 'club', top = { beach: [.74, .68, .58], lodge: [.2, .11, .055], club: [.03, .03, .035], library: [.46, .17, .08] }[TH.k] || [.72, .55, .34], ln = team ? gam(TH.k === 'club' ? team[2] : team[0]) : [.25, .12, .06], ink = dk ? [.9, .88, .8] : [.06, .14, .42], Y = yy => y0 + (YE + .1 - yy) * sc;
    const rect = (x0, ya, x1, yb, c, al) => { for (let yy = ya + 1.4; yy < yb; yy += 2.6) G.line(x0, yy, x1, yy, 2.2, 2.2, c, al, 'line', 0); };
    rect(x - w / 2 - 9, Y(YE + .2) - 8, x + w / 2 + 9, Y(YF - .25) + 6, [.05, .03, .02], .82); rect(x - w / 2 - 5, Y(YE + .12), x + w / 2 + 5, Y(YF - .25), [.12, .07, .035], 1); rect(x - w / 2, Y(YE), x + w / 2, Y(YF - .25), top, 1);
    for (const yy of [YF, Y2, Y3]) G.line(x - w / 2, Y(yy), x + w / 2, Y(yy), 1, 1, ln, .95, 'line', 0);
    for (const s of live()) { if (s.y < YF - .25) continue; G.spot(x + s.x * sc, Y(s.y), Math.max(5, PR * sc * 1.2), Math.max(5, PR * sc * 1.2), TH.body[s.team].slice(0, 3), 1, 'disc', 0); G.spot(x + s.x * sc, Y(s.y), Math.max(3.6, PR * sc * .85), Math.max(3.6, PR * sc * .85), TH.cap[s.team].slice(0, 3), 1, 'disc', 0); }
    if (guess && !guess.off && S.phase === 'aim' && guess.y > YF - .25) { G.spot(x + guess.x * sc, Y(guess.y), 7, 7, ink, 1, 'ring', 0); G.spot(x + guess.x * sc, Y(guess.y), 5.5, 5.5, ink, 1, 'ring', 0); }
    G.flush();
  }
  // ---- your hand: pull back and let go, or flick
  const cv = U.cv, PULL = () => Math.min(G.H * .34, 280);
  function aimFrom(x, y) { const dx = x - drag.x, dy = y - drag.y, pull = Math.max(0, dy); S.aim.w = clamp(pull / PULL(), 0, 1); S.aim.xt = clamp(-dx / Math.max(pull, 70) * .42, -.42, .42); weightWord(); }
  function weightWord() {
    const d = reach(S.aim.w, S.cl), w = S.aim.w; cw.hidden = !(mine() && w > .02); if (w < .03) { cw.textContent = ''; return; }
    cw.textContent = S.cl.see ? (d < YF + PR ? 'Short of the foul line' : d < Y2 + PR ? 'Into the 1' : d < Y3 + PR ? 'Into the 2' : d < YE - PR ? 'Into the 3' : d < YE ? 'Hanging over the end' : d < YE + 1.2 ? 'Off the end' : 'Knock-off weight') : (d < YF ? 'Too soft' : d < YE ? 'Lag weight' : d < YE + 1.2 ? 'Firm' : 'Knock-off weight');
  }
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e);
    if (mine()) { drag = { id: e.pointerId, x, y, h: [[x, y, performance.now()]] }; S.aim.w = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); }
  });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const [x, y] = U.spot(e); drag.h.push([x, y, performance.now()]); if (drag.h.length > 12) drag.h.shift(); aimFrom(x, y); });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return; const L = drag.h[drag.h.length - 1], x = L[0], y = L[1], now = performance.now(); aimFrom(x, y); const h = drag.h.filter(p => now - p[2] < 130), f = h[0], dyUp = f ? f[1] - y : 0, dt = f ? Math.max(16, L[2] - f[2]) / 1000 : 1;   /* where the finger last moved: some phones report the lift somewhere else */
    drag = null; if (e.type !== 'pointerup' || !mine()) { S.aim.w = 0; cw.hidden = true; return; }
    if (S.aim.w > .04) return letGo({ v: speedOf(reach(S.aim.w, S.cl), S.ice), xt: S.aim.xt });
    if (dyUp > 30 && dyUp / dt > 500) { const w = clamp((dyUp / dt - 500) / 2600, .05, 1), xt = clamp((x - f[0]) / Math.max(dyUp, 40) * .42, -.42, .42); S.aim = { w, xt }; return letGo({ v: speedOf(reach(w, S.cl), S.ice), xt }); }   /* a flick up: faster goes farther */
    S.aim.w = 0; cw.hidden = true;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function key(e) {
    if (!mine()) return false; const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { S.aim.xt = clamp(S.aim.xt + (k === 'ArrowLeft' ? -.01 : .01), -.42, .42); return true; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { S.aim.w = clamp(S.aim.w + (k === 'ArrowUp' ? .01 : -.01), 0, 1); weightWord(); return true; }
    if ((k === ' ' || k === 'Enter') && !e.repeat) { if (S.aim.w > .04) letGo({ v: speedOf(reach(S.aim.w, S.cl), S.ice), xt: S.aim.xt }); return true; }
    return false;
  }
  function hear(m) {
    if (m.k === 'throw' && m.r && me().far && S.phase === 'aim') { const r = m.r; go({ v: clamp(+r.v || 0, .3, 6), xt: clamp(+r.xt || 0, -.5, .5) }); }
    else if (m.k === 'throw' && m.r && me().far && S.phase === 'ready') { aimStart(); hear(m); }
    else if (m.k === 'rest' && !U.guest && S.cur && (U.who[S.cur.team] || {}).far && (S.phase === 'run' || S.phase === 'settle')) { const was = S.pucks.filter(p => p.fall); S.pucks = unpack(m.st).concat(was); S.cur = null; S.gotRest = true; if (S.phase === 'run') { S.phase = 'settle'; S.t = 0; } }
    else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
  }
  // ---- the menu: the room, and its colors (the host's room is the guests')
  const sw = (k, t, on, a, b) => `<button type="button" data-do="${k}"${on ? ' class="on"' : ''} style="--a:${a};--b:${b}"><i></i>${t}</button>`;
  function colorsRow(el) {
    const v = keep.get(lookKey()) || '0', own = v.includes(',') ? v.split(',') : [TH.looks[0][1], TH.looks[0][2]];
    el.innerHTML = `<p>Table colors</p><div class="sw">${TH.looks.map((x, i) => sw('tl:' + i, x[0], String(i) === v, x[1], x[2])).join('')}</div><label>Your own: <input type="color" value="${own[0]}" aria-label="First color"><input type="color" value="${own[1]}" aria-label="Second color"></label>`;
    const [a, b] = el.querySelectorAll('input'); for (const x of [a, b]) x.addEventListener('input', () => { keep.set(lookKey(), a.value + ',' + b.value); lookC = null; el.querySelectorAll('.on').forEach(e => e.classList.remove('on')); });
  }
  function rooms(d) {
    const at = d.querySelector('[data-do=sound]'), r = document.createElement('div'), c = document.createElement('div'); r.className = c.className = 'lk';
    r.innerHTML = U.guest ? `<p>The room: ${TH.name}, the host's pick</p>` : `<p>The room</p><div class="sw">${THEMES.map(t => sw('room:' + t.k, t.name, t === TH, t.looks[0][1], t.looks[0][2])).join('')}</div>`;
    d.insertBefore(r, at || null); d.insertBefore(c, at || null); colorsRow(c);
  }
  function press(k, b) {
    if (k.startsWith('tl:')) { keep.set(lookKey(), k.slice(3)); lookC = null; } else if (k.startsWith('room:') && !U.guest) {
      useRoom(k.slice(5), true); const c = b.closest('.lk').nextElementSibling; if (c) colorsRow(c); if (U.net && o.send && S.phase !== 'run') o.send({ k: 'state', st: state() });
    } else return;
    b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on');
  }
  return U.api({ T: { get S() { return S; }, bar, letGo, alone, speedOf, reach, pullOf, zone, step, hear, plan, get cam() { return cam; }, set warp(v) { warp = clamp(v | 0, 1, 40); }, set view(v) { tview = v; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); for (let i = 0; i < warp; i++) tick(dt, i ? {} : m); draw(m, dt); }, ready: () => { const p = picsOf(TH); return p.base.ok && p.glow.ok; },
    join(m, i) { U.seat(m, i); fresh(); load(m); }, hear });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Shuffle;
