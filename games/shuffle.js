'use strict';
/* Table shuffleboard, for the Games tab, in one of five rooms (THEMES: the bar, a beach shack, a ski lodge, a neon club, a library; the
   menu picks one, saved on the phone, and a party's guests play in the host's). games/shuffle-base.jpg is the rendered bar seen from high behind the near end of
   the table, -glow.jpg its neon and the glow under the table alone (they pulse with the music), -near.jpg the far end sharper, -mask.jpg
   where the colors you pick go. Pull back and let go to slide a puck: how far back is the weight, the way you pull is the line. Four pucks
   each a frame, turn about; only the side with the farthest puck scores, every puck of theirs past the other side's best. First to 15:
   against the computer, two people on this phone, a friend at the party on theirs, or alone (the most points from eight pucks). With a
   mouse or the keys you pick the spot, hold, and let go in the gold. The odd games (MODES) change the pucks, the walls or the floor.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/shuffle.py. */
const Shuffle = (() => {
const { clamp, mix, ease, pose, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -2.8, 2.4], at: [0, 3, 0], up: [0, 0, 1], tx: .25, ty: .43 }, NEAR = [.37357, .30818, .25286, .09103];
const XW = .255, YE = 6.7, YF = YE - 1.8, Y2 = YE - .6, Y3 = YE - .15, YBP = 7.06, PR = .0294, PH = .0255, Y0 = 0;
const A0 = .62, E = .86, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const MODES = [['bar', 'Shuffleboard', 'First to 15. Only the farthest pucks count'], ['double', 'Double up', 'Two alike turn into the next one up. No gutters', 'here'], ['coins', 'Coin drop', 'Shove the gold off the far end', 'here'], ['magnets', 'Magnets', 'Your own push apart, the others pull', 'here'], ['sea', 'Rough sea', 'The table rolls with the ship. Wait for your moment', 'here']];
const RULE = { bar: { per: 4, goal: 15, solo: 2 }, double: { per: 10, frames: 1 }, coins: { per: 4, frames: 2 }, magnets: { per: 4, goal: 11, solo: 2 }, sea: { per: 4, goal: 11, solo: 2 } };   /* pucks each in a frame; the score to reach, or how many frames */
const CARD = { keys: [['← → ↑ ↓', 'Pick the spot'], ['Hold Space', 'Slide. Let go while the bar is in the gold'], ['W', 'Stop on the spot, or hit hard and go through it']],
  mouse: [['Point', 'Pick the spot the puck should reach'], ['Hold and let go', 'Slide when the bar is in the gold']],
  touch: [['Pull back, let go', 'Slide. Farther back is harder, and pulling sideways turns the line', 'pull'], ['Or flick up', 'A quick slide: faster goes farther', 'flick']] };
const HOWS = { bar: { goal: 'Slide your pucks to the far end. Only the side with the farthest puck scores, for every puck past the other side’s best: 1, 2 or 3 by its zone, and 4 for one hanging over the edge.', tips: ['A puck has to be all the way past a line to count.', 'Knock their best one off before you go for more of your own.', 'The one who slides last in a frame has the hammer. Save something good for it.'] },
  double: { goal: 'Every puck has a number. When two of the same touch they become one with double the number, and you get that many points.', tips: ['There are walls here, so you can come off the side.', 'A new big one shoves its neighbors, and that can set off the next.', 'Keep the small ones in front, where you can still reach them.'] },
  coins: { goal: 'The end of the table is covered in gold. Every coin that goes over the far end is a point, and the big ones are 5. Off the side is worth nothing.', tips: ['Hit hard, and through the middle of a bunch.', 'A puck that stays among the coins helps push next time.', 'The beat shakes the table, and coins at the edge may fall.'] },
  magnets: { goal: 'Shuffleboard with magnets in the pucks. Yours push each other away and pull at the other side’s. Farthest puck scores, first to 11.', tips: ['Pass close to one of theirs and your puck bends toward it.', 'Two that snap together are hard to split. Hit them hard.', 'Your own can shove each other off the end, so spread them out.'] },
  sea: { goal: 'Shuffleboard on a ship. The table leans one way, then the other, and takes your puck with it. Farthest puck scores, first to 11.', tips: ['Aim where you want it, then hold and wait: the gold shows up when the sea would carry it there.', 'It gets rougher every frame.'] } };
const LEV = [0, .027, .034, .0415, .050, .059, .069, .080, .092, .105], LEVC = [0, [.80, .76, .64, .25], [.86, .56, .08, .22], [.86, .26, .04, .22], [.68, .035, .045, .22], [.42, .05, .46, .22], [.05, .16, .68, .22], [.02, .42, .36, .22], [.03, .03, .038, .16], [.85, .58, .16, .14]];   /* Double up: how big each number is, and its color */
const COIN = .0172, BIG = .027, MAG = .0095;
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
/** one step of the table for the pucks that move: drag, the crown, knocks between pucks, off the sides and the end. hit(a, b, v) hears knocks.
    o, for the odd games: pull(s) the push on a puck [x, y] (magnets, the sea), rail: walls all round, meet(a, b): settles a touch its own way */
function step(st, dt, ice, hit, o) {
  if (o && o.pull) for (const s of st) { if (s.fall || s.fade) continue; const a = o.pull(s, st), l = Math.hypot(a[0], a[1]); if (s.mv) { s.vx += a[0] * dt; s.vy += a[1] * dt; } else if (l > A0 * ice.f * 1.08) { s.mv = true; s.vx = a[0] / l * .012; s.vy = a[1] / l * .012; } }
  for (const s of st) {
    if (!s.mv || s.fall) continue; const v = Math.hypot(s.vx, s.vy); if (v < .004) { s.mv = false; s.vx = s.vy = 0; continue; }
    const nv = v - A0 * ice.f * dt; if (nv <= 0) { s.mv = false; s.vx = s.vy = 0; continue; } s.vx *= nv / v; s.vy *= nv / v;
    if (ice.crown && !(o && o.rail)) { const off = ice.warp ? ice.wa * Math.sin(s.y * ice.wk + ice.wp) : 0; s.vx += ice.crown * (s.x - off) * dt; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.vx * 6 * dt;
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = st[i], b = st[j]; if (a.fall || b.fall || a.gone || b.gone || !a.mv && !b.mv) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rr = (a.r || PR) + (b.r || PR); if (d >= rr || d < 1e-6) continue; if (o && o.meet && o.meet(a, b)) continue;
    const ma = 1 / (a.m || 1), mb = 1 / (b.m || 1), nx = dx / d, ny = dy / d, vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, p = (rr - d) / (ma + mb); a.x -= nx * p * ma; a.y -= ny * p * ma; b.x += nx * p * mb; b.y += ny * p * mb; if (vr <= 0) continue;
    const e = o && o.pull && a.team !== b.team && !o.sea ? .12 : ice.e || E, j2 = (1 + e) / (ma + mb) * vr; a.vx -= j2 * nx * ma; a.vy -= j2 * ny * ma; b.vx += j2 * nx * mb; b.vy += j2 * ny * mb; a.mv = b.mv = true; a.hit = b.hit = true; if (hit) hit(a, b, vr);
  }
  for (const s of st) if (!s.fall && !s.gone) { if (o && o.rail) { const r = s.r || PR; if (Math.abs(s.x) > XW - r) { s.x = Math.sign(s.x) * (XW - r); if (s.vx * s.x > 0) s.vx *= -.62; } if (s.y > YE - r) { s.y = YE - r; if (s.vy > 0) s.vy *= -.5; } } else if (Math.abs(s.x) > XW || s.y > YE) { s.fall = Math.abs(s.x) > XW ? (s.x > 0 ? 1 : -1) : 2; s.z = 0; s.vz = 0; } }
}
/** a puck alone from the hand: where it stops, the way it went, and where it is as it crosses y = at (for aiming at a puck) */
function alone(v, xt, ice, at) {
  const l = Math.hypot(xt, YE - Y0), st = [{ x: 0, y: Y0, vx: v * xt / l, vy: v * (YE - Y0) / l, a: 0, mv: true }], dt = 1 / 60; let cross = null, n = 0; const path = [];
  while (st[0].mv && !st[0].fall && n++ < 2400) { const p = st[0]; step(st, dt, ice); if (at != null && cross == null && p.y >= at) cross = p.x; if (n % 5 === 0) path.push([p.x, p.y]); }
  return { x: st[0].x, y: st[0].y, cross, path, off: !!st[0].fall };
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'shuffle', short: q => { RULE.bar.goal = q ? 7 : 15; }, name: 'Shuffleboard', challenge: 'Easy is a slower table that shows your line and where the puck stops; Hard is fast, with a crown that drifts pucks to the gutters; Pro is faster still, and the crown warps differently every frame.', modes: MODES, practice: 'Practice, no limit', get how() { const g = U && (U.on() ? S.gm : U.mod); return { ...CARD, ...(HOWS[g] || HOWS.bar) }; }, onChallenge: () => { if (S && (S.phase === 'free' || S.phase === 'over')) { S.cl = CHL[U.ch()]; S.ice = iceFor(S.cl, 0); } bar(); },
    menu: d => rooms(d), press: (k, b) => press(k, b),
    cpu: 'Against the computer:', solo: 'On your own, for points', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FBF4E8', pt2: '#D9C6A6', pbg: '24,14,9', pac: '#E8B04A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points from ${S.F * S.P} pucks${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = `.shuffle .pl small{font-variant-numeric:tabular-nums}.shuffle .wt{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 12px);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border-radius:24px;border:0;background:rgba(var(--pbg),.86);color:var(--pt1);font:inherit;font-size:15px;font-weight:650}.shuffle .wt svg{width:24px;height:24px}.shuffle .wt:focus-visible{outline:2px solid var(--pac)}
.shuffle.odd:not(.up){--sy:104px}.shuffle.odd:not(.up) .ht{bottom:auto;top:calc(var(--it,0px) + 132px)}.shuffle.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}
.shuffle .cw{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 150px);padding:7px 16px;border-radius:20px;background:rgba(var(--pbg),.86);color:var(--pt1);font-size:15px;font-weight:650;pointer-events:none;white-space:nowrap}
.shuffle:not(.up) .ht{bottom:auto;top:calc(var(--it,0px) + 72px)}.shuffle:not(.up) .cw{left:calc(var(--il,0px) + 12px);translate:none;bottom:calc(var(--ib,0px) + 14px)}`; U.root.append(st);
  const cw = document.createElement('div'); cw.className = 'cw'; cw.hidden = true; const wt = document.createElement('button'); wt.className = 'wt'; wt.type = 'button'; wt.hidden = true; wt.setAttribute('aria-label', 'Stop on the spot, or hit hard and go through it'); U.root.append(cw, wt);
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
  const fresh = () => { const cl = CHL[on() ? U.ch() : 1], gm = on() && RULE[U.run] ? U.run : 'bar', ru = RULE[gm], al1 = on() && U.who.length < 2, s = { gm, P: ru.per * (al1 && gm === 'double' ? 2 : 1), G: ru.goal || 0, F: ru.frames || (al1 ? ru.solo : 0), spots: [{ x: 0, y: Y3 - .12 }, { x: 0, y: Y3 - .12 }], hard: [gm === 'coins', gm === 'coins'], hand: 0, q: [[], []], coins: [], clock: 0, chain: 0, gain: 0, made: { n: 0, ok: 0, run: 0, top: 0 }, phase: 'free', t: 0, fr: 0, hammer: 1, thrown: [0, 0], score: [0, 0], frames: [], pucks: [], cur: null, turn: 0, aim: { w: 0, xt: 0 }, cl, ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal', gm), seed: Math.floor(R() * 1e6), auto: 1, wait: 0, plan: null, msg: '' }; S = s; s.ice = iceFor(cl, 0); return s; }, on = () => U && U.on();
  const bkey = (k, g) => g === 'bar' ? 'shuffle-best-' + k : `shuffle-${g}-best-${k}`, best = (k, g) => +keep.get(bkey(k, g)) || 0; fresh();
  const solo = () => U.who.length < 2, me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  const first = () => 1 - S.hammer, nextUp = () => { if (solo()) return 0; const k = S.thrown[0] + S.thrown[1]; return k % 2 === 0 ? first() : S.hammer; }, frameDone = () => !U.free && S.thrown.every((n, i) => i && solo() || n >= S.P);
  function bar() {
    if (!U.on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] + (S.ice.word ? `, ${S.ice.word}` : '') : '';
    const f = S.made; if (U.free) U.bar([{ name: U.who[0].name, big: S.score[0], small: `${f.ok} of ${f.n} ${S.gm === 'double' ? 'made a pair' : S.gm === 'coins' ? 'won some' : 'counted'}${f.top > 1 ? ` · best run ${f.top}` : ''}` + tag, on: false }]);
    else if (solo()) U.bar([{ name: U.who[0].name, big: S.score[0], small: S.phase === 'over' ? 'Done' : `${S.F > 1 ? `Frame ${Math.min(S.fr + 1, S.F)} of ${S.F} · ` : ''}puck ${Math.min(S.P, S.thrown[0] + 1)} of ${S.P}` + (S.best ? ` · best ${S.best}` : '') + tag, on: false }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.G && S.frames.length ? `${S.frames.filter(e => e[0] === i).length} frames won` : '') : `${i === S.turn && S.F !== 1 && !(S.G && U.up) ? `Frame ${S.fr + 1}${S.F ? ` of ${S.F}` : ''} · ` : ''}${S.P - S.thrown[i]} left${S.hammer === i && S.G ? ' · hammer' : ''}` + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    U.root.classList.toggle('odd', S.gm !== 'bar'); U.hint(S.phase === 'aim' && mine() && hint0 ? (hm() ? (S.gm === 'sea' ? 'Point at a spot and hold. Let go when the gold comes round.' : S.gm === 'double' ? 'Point at a puck with your number, hold, and let go in the gold.' : S.gm === 'coins' ? 'Point at the gold, hold, and let go in the gold of the bar.' : 'Point at a spot, hold, and let go in the gold. Only pucks all the way past a line count.') : S.gm === 'bar' ? 'Pull back anywhere and let go to slide your puck: farther back is harder, sideways sets the line. Only pucks all the way past a line count; one hanging over the end is worth 4.' : S.gm === 'sea' ? 'Pull back and let go. The leaning table takes the puck with it, so wait for your moment.' : S.gm === 'double' ? 'Pull back and let go. Touch a puck with the same number.' : S.gm === 'coins' ? 'Pull back a long way and let go. Shove the gold off the far end.' : 'Pull back and let go. The puck bends toward the other side’s.') : S.phase === 'aim' && me().far ? `${me().name} is sliding.` : '');
    wt.hidden = !(S.phase === 'aim' && mine() && hm() && S.gm !== 'double'); wt.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${S.hard[S.turn] ? '<path d="M12 21V4M6.5 9.5 12 4l5.5 5.5"/>' : '<circle cx="12" cy="9" r="5"/><path d="M12 21v-7"/>'}</svg>${S.hard[S.turn] ? 'Hits hard' : 'Stops there'}`;
  }
  // ---- where to? The mouse and the arrow keys pick a spot at the end; this works out the line, the weight, and how much of the bar is good
  const PC = .62, TOL = [.2, .15, .11, .09], RUN = [1.15, 1.35, 1.6, 1.8]; let SOL = { k: '' }; const hm = () => !U.touch && U.hm;
  /* the push of the sea on everything on the table, at the ship's own time */
  const sea = t => { const c = CHL.indexOf(S.cl), a = Math.min(.32, [.1, .135, .17, .2][c] + .015 * S.fr); return [a * Math.sin(t * 1.7), .3 * a * Math.sin(t * .86 + 1)]; };
  const pullOn = (s, st) => { let x = 0, y = 0; for (const q of st) { if (q === s || q.fall || q.fade) continue; const dx = q.x - s.x, dy = q.y - s.y, d = Math.max(2 * PR, Math.hypot(dx, dy)); if (d > .42 || d < 2 * PR + .0012 && q.team !== s.team) continue; const f = MAG / (d * d * d) * (q.team === s.team ? -1 : 1); x += dx * f; y += dy * f; } return [x, y]; };
  /** the odd rules, for the real table and for trying a slide out. try: { t: the ship's time, first: who's touched first } */
  const rules = (t, real) => S.gm === 'magnets' ? { pull: pullOn } : S.gm === 'sea' ? { pull: () => sea(t), sea: 1 } : S.gm === 'double' ? { rail: 1, meet: real ? merge : null } : null;
  function run(v, xt, at, o = {}) {   /* a slide tried out, among the pucks that matter for it */
    const l = Math.hypot(xt, YE - Y0), n = S.hand || 1, p = { x: 0, y: Y0, vx: v * xt / l, vy: v * (YE - Y0) / l, a: 0, mv: true, team: S.turn, r: S.gm === 'double' ? LEV[n] : PR }, st = [p]; if (o.others) for (const q of live()) st.push({ x: q.x, y: q.y, vx: 0, vy: 0, a: 0, mv: false, team: q.team, r: q.r, m: q.m, id: q }); const dt = 1 / 60; let cross = null, first = null, i = 0, t = o.t || 0; const path = [];
    while (p.mv && !p.fall && i++ < 900) { step(st, dt, S.ice, (a, b) => { if (!first && (a === p || b === p)) first = a === p ? b.id : a.id; }, rules(t, false)); t += dt; if (at != null && cross == null && p.y >= at) cross = p.x; if (i % 5 === 0) path.push([p.x, p.y]); if (first && S.gm === 'double') break; }
    return { x: p.x, y: p.y, cross, first, path, off: !!p.fall };
  }
  function line(x, y, hit) {   /* the slide that stops at x, y, or (hit) goes through it with a couple of meters to spare; the sea isn't in it */
    let v = speedOf(y - Y0 + (hit ? 2.2 : 0), S.ice), xt = x * (YE - Y0) / (y - Y0); if (S.gm === 'sea') return { v, xt };
    const at = q => alone(v, q, S.ice, y - .004), X = a => a.cross == null ? a.x : a.cross; if (!hit) v = speedOf(y - Y0 + .001, S.ice);   /* a crowned table throws a puck wider and wider: how much, found by trying a second one */
    for (let i = 0; i < 9; i++) { const a = at(xt), k = Math.max(.4, (X(at(xt + .004)) - X(a)) / .004); xt = clamp(xt + clamp((x - X(a)) / k, -.12, .12), -.42, .42); if (!hit && !a.off) v *= Math.sqrt(clamp((y - Y0) / Math.max(.3, a.y - Y0), .9, 1.1)); if (Math.abs(x - X(a)) < .0015 && (hit || Math.abs(a.y - y) < .003)) break; }
    if (S.gm === 'magnets' && live().length) for (let i = 0, k = .8; i < 7; i++, k *= .85) { const a = run(v, xt, hit ? y : null, { others: 1 }); if (hit) { if (a.cross == null) break; xt += k * (x - a.cross) * (YE - Y0) / (y - Y0); } else { if (a.off) { v *= .985; continue; } v *= clamp(Math.sqrt((y - Y0) / Math.max(.3, a.y - Y0)), .96, 1.04); xt += k * clamp(x - a.x, -.05, .05); } }
    return { v, xt: clamp(xt, -.42, .42) };
  }
  function solve() {
    const q = S.spots[S.turn], hit = S.hard[S.turn], g = S.gm, c = CHL.indexOf(S.cl), k = [q.x.toFixed(4), q.y.toFixed(4), hit, g, S.ice.f, S.ice.wp, c, S.fr, S.thrown[0], S.thrown[1], S.hand, g === 'sea' ? S.clock.toFixed(2) : ''].join(); if (k === SOL.k) return SOL;
    const twin = g === 'double' && live().find(p => p.n === S.hand && Math.hypot(p.x - q.x, p.y - q.y) < p.r + .012), L = line(twin ? twin.x : q.x, twin ? twin.y : q.y, hit && !twin), D0 = L.v * L.v / (2 * A0 * S.ice.f), v = g === 'sea' ? () => L.v : hit && !twin ? p => speedOf(q.y - Y0 + p * 4.4, S.ice) : p => speedOf(D0 + (p - PC) * RUN[c], S.ice), o = { others: g === 'double' || g === 'magnets', t: S.clock }, zs = zone(q);
    const aim = g === 'magnets' && !hit ? run(v(PC), L.xt, null, o) : null;   /* among magnets a puck can't stop just anywhere: the gold is for ending where the dots end */
    const good = p => { const a = run(v(p), L.xt, hit || twin ? (twin || q).y : null, o); if (twin) return a.first === twin; if (hit) return p > .28 && p < [.8, .72, .64, .6][c] && a.cross != null && Math.abs(a.cross - q.x) < PR * [1.1, .9, .75, .65][c]; if (aim) return !aim.off && !a.off && zone(aim) > 0 && zone(a) > 0 && zone(a) >= zone(aim) && Math.hypot((a.x - aim.x) * 1.3, a.y - aim.y) < TOL[c] * 1.15; return !a.off && !a.first && (g === 'sea' ? zone(a) > 0 : zone(a) === zs) && Math.hypot((a.x - q.x) * (g === 'sea' ? 1.9 : 1.6), a.y - q.y) < TOL[c] * (g === 'sea' ? 1.25 : 1); };
    if (g === 'sea') return SOL = { k, v, xt: L.xt, z: good(PC > .6 && !hit ? PC : .5) ? [.12, 1] : null, path: run(L.v, L.xt, null, o).path };   /* on the ship the bar only fills: it's when you let go that counts */
    const mid = twin ? [.66, .74, .82, .9].find(good) : hit ? .5 : zs === 4 || zs === 3 ? [PC, PC + .012, PC - .012].find(good) : PC; let z = null; if (mid && good(mid)) { let a = mid, b = mid; const e = aim ? .02 : zs > 2 && !hit ? .006 : .015; while (a > .08 && good(a - e)) a -= e; while (b < .985 && good(b + e)) b += e; z = [a - .003, b + .003]; } const path = aim ? aim.path : g === 'magnets' ? run(v(.5), L.xt, null, o).path : null; return SOL = { k, v, xt: L.xt, z, twin, path };
  }
  /* the puck under the pointer: it stands up from the table, so what's behind it on the table isn't what you mean */
  const under = (X, Y) => { let b = null; for (const p of live()) { const h = p.n ? lvH(p.n) : PH, r = p.r || PR, lo = G.at(p.x, p.y - r, 0), hi = G.at(p.x, p.y + r, h), s = G.at(p.x + r, p.y, h / 2), c = G.at(p.x, p.y, h / 2); if (Math.abs(X - c[0]) < Math.abs(s[0] - c[0]) + 3 && Y < lo[1] + 3 && Y > hi[1] - 3 && (!b || p.y < b.y)) b = p; } return b; };
  const spotTo = (x, y) => { const q = S.spots[S.turn], r = S.gm === 'double' ? LEV[S.hand] : 0; q.x = clamp(x, -XW + .03 + r * .4, XW - .03 - r * .4); q.y = clamp(y, YF + PR + .02, S.gm === 'double' ? YE - r : S.gm === 'coins' ? YE - .03 : YE - .008); };
  // ---- the odd games: what's on the table, what happens when things touch, what it's worth
  const point = (n, t) => { S.gain += n; S.score[t] += n; bar(); };
  function merge(a, b) {   /* Double up: two alike become the next one */
    if (!a.n || a.n !== b.n || a.n >= 9) return false; const ma = a.m, mb = b.m, n = a.n + 1, k = a === S.cur || b !== S.cur && a.born < b.born ? a : b, l = k === a ? b : a; k.vx = (a.vx * ma + b.vx * mb) / (ma + mb); k.vy = (a.vy * ma + b.vy * mb) / (ma + mb); const x = (a.x * ma + b.x * mb) / (ma + mb), y = (a.y * ma + b.y * mb) / (ma + mb); k.x = x; k.y = y; k.n = n; k.r = LEV[n]; k.m = (LEV[n] / PR) ** 2; k.mv = true; if (Math.hypot(k.vx, k.vy) < .06) k.vy += .06; k.pop = 1; l.gone = true; l.mv = false; if (S.cur === l) S.cur = k;
    S.chain++; point(2 ** n, S.turn); for (let i = 0; i < 10 + 4 * n; i++) { const t = R() * 6.283, v = .2 + R() * .5; specks.push({ x: x + Math.cos(t) * k.r, y: y + Math.sin(t) * k.r, vx: Math.cos(t) * v, vy: Math.sin(t) * v, t: 0, r: .002 + R() * .003, gold: R() < .6 }); } const f = 330 * 2 ** ((n + S.chain) / 6); snd.tone(.09, f, .22, { type: 'triangle' }); snd.tone(.05, f * 1.5, .3, { type: 'triangle', at: .05 }); flash = Math.max(flash, .06 * n);
    if (U.on()) U.say(S.chain > 1 ? `${2 ** n}, and that’s ${S.chain} in a row` : `${2 ** n}`, 1200, n > 4 || S.chain > 2); return true;
  }
  const roll1 = () => { const r = R(); return r < .55 ? 1 : r < .88 ? 2 : 3; };
  function deal() {   /* a frame's worth of coins, or numbers for the pucks to come */
    S.hand = 0; if (S.gm === 'double') S.q = [0, 1].map(() => Array.from({ length: S.P + 1 }, roll1));
    if (S.gm === 'coins') { S.coins = []; const put = (r, v) => { for (let i = 0; i < 200; i++) { const x = (R() - .5) * (2 * XW - .09), y = YE - .05 - Math.abs(gauss()) * .42 - R() * .1; if (y > YF + .1 && S.coins.every(c => Math.hypot(c.x - x, c.y - y) > c.r + r + .0015)) { S.coins.push({ x, y, vx: 0, vy: 0, a: R() * 6, mv: false, r, m: v > 1 ? .7 : .28, v, al: 1, coin: 1 }); return; } } }; for (let i = 0; i < 4; i++) put(BIG, 5); for (let i = 0; i < 38; i++) put(COIN, 1); }
  }
  function oddTick(dt, m) {
    if (S.gm === 'bar') return; S.clock += dt; for (const p of S.pucks) if (p.pop) p.pop = Math.max(0, p.pop - dt * 2.6);
    if (S.gm === 'coins') { if (m.onKick || m.onDrop) for (const c of S.coins) if (!c.fall) { const v = (m.onDrop ? .11 : .03) * (.6 + .8 * R()); if (!c.mv) { c.vx = (R() - .5) * v * .5; c.vy = v; c.mv = true; } } if (S.phase !== 'run' && U.on()) for (let i = 0; i < 2; i++) step(S.coins, dt / 2, S.ice, null, null);
      for (const c of S.coins) if (c.fall && !c.done) { c.done = 1; if (c.fall === 2 && U.on()) { point(c.v, S.cur && S.phase !== 'aim' && S.phase !== 'ready' ? S.cur.team : S.turn); snd.tone(.05, 1900 + 900 * R(), .16, { type: 'triangle' }); snd.tone(.035, 3100 + 900 * R(), .22, { at: .03 }); if (c.v > 1) U.say('A big one: 5', 1100); } } drop(S.coins, dt); for (const c of S.coins) if (c.fz > 1.2) { c.al = Math.max(0, c.al - dt * 2); if (!c.al) c.gone = true; } S.coins = S.coins.filter(c => !c.gone); }
    if (S.gm === 'sea') { const a = sea(S.clock)[0], b = sea(S.clock - dt)[0], d = sea(S.clock + dt)[0]; if (U.on() && Math.abs(a) > .1 && (a - b) * (d - a) < 0) { snd.noise(.06, 240, .9, { type: 'lowpass', to: 90, atk: .3 }); snd.tone(.022, 96 + R() * 20, .5, { type: 'sawtooth', to: 70, atk: .1 }); }
      if (S.phase === 'aim' || S.phase === 'ready') step(S.pucks, dt, S.ice, knock, rules(S.clock, true)); }
  }
  function cpuOdd(L) {   /* the computer's idea in Double up, Coin drop and on the ship */
    const g = S.gm; let v = 0, xt = 0, t = null;
    if (g === 'coins') { let best = null; for (let i = -4; i <= 4; i++) { const x = i * .05, w = S.coins.filter(c => !c.fall && Math.abs(c.x - x) < c.r + PR * 1.3).reduce((n, c) => n + c.v * (.4 + (c.y - YF) / 1.8), 0) * (.75 + .5 * R()); if (!best || w > best.w) best = { x, w }; } const q = line(best.x, YE - .3, true); v = q.v * (1 + .1 * R()); xt = q.xt; }
    else if (g === 'double') {
      const rl = LEV[S.hand], twins = live().filter(p => p.n === S.hand).sort((a, b) => a.y - b.y); let hit = null; for (const p of twins) for (const off of [0, .3, -.3]) { if (hit) break; const q = line(clamp(p.x + off * (p.r + rl), -XW + rl, XW - rl), p.y, false), w = speedOf(p.y - Y0 + .25, S.ice); if (run(w, q.xt, null, { others: 1 }).first === p) hit = { v: w, xt: q.xt }; }
      if (hit && R() < L.take + .32) { v = hit.v; xt = hit.xt; } else { let best = null; for (let i = 0; i < 16; i++) { const x = (R() - .5) * 2 * (XW - rl), y = mix(YF + rl + .08, YE - rl, R()), q = line(x, y, false), a = run(q.v, q.xt, null, { others: 1 }), w = (a.first ? -1 : 0) + (a.y - YF) * .5 + R() * .2; if (!best || w > best.w) best = { w, v: q.v, xt: q.xt }; } v = best.v; xt = best.xt; }
    } else {   /* it waits for the wave that brings the puck where it wants it */
      const opp = live().filter(q => q.team !== S.turn && zone(q)).sort((a, b) => b.y - a.y)[0], own = live().filter(q => q.team === S.turn).sort((a, b) => b.y - a.y)[0], ko = opp && !(own && own.y > opp.y) && R() < L.take, x = ko ? opp.x : (R() - .5) * .2, y = ko ? opp.y : mix(Y2 + .1, YE - PR, R()), q = line(x, y, false); let best = null; for (let d = 1; d < 5.8; d += .16) for (const k of ko ? [1.12, 1.2] : [.96, 1, 1.04]) { const a = run(q.v * k, q.xt, y, { t: S.clock + d }), w = ko ? a.cross == null ? 9 : Math.abs(a.cross - x) : (a.off ? 1 : 0) + Math.abs(a.x - x) * 1.3 + Math.abs(a.y - y); if (!best || w < best.w) best = { w, v: q.v * k, d }; } v = best.v; xt = q.xt; t = Math.max(.3, best.d - .7);
    }
    return { v, xt, t };
  }
  // ---- the match: frames, turns, the score
  const live = () => S.pucks.filter(p => !p.fall && !p.gone && !p.fade);
  const pack = () => live().map(p => [Math.round(p.x * 10000) / 10000, Math.round(p.y * 10000) / 10000, p.team]);
  const unpack = a => (Array.isArray(a) ? a : []).slice(0, 2 * S.P).map(r => ({ x: clamp(+r[0] || 0, -XW, XW), y: clamp(+r[1] || 0, -.3, YE), team: r[2] ? 1 : 0, vx: 0, vy: 0, a: R() * 6, mv: false, al: 1 }));
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), thrown: S.thrown.slice(), fr: S.fr, hammer: S.hammer, frames: S.frames.slice(-12), pucks: pack(), seed: S.seed, msg: S.msg, ch: U.challenge, th: TH.k, phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 99)); S.thrown = (m.thrown || [0, 0]).map(v => clamp(v | 0, 0, S.P)); S.fr = clamp(m.fr | 0, 0, 60); S.hammer = m.hammer ? 1 : 0; S.frames = Array.isArray(m.frames) ? m.frames.slice(-12) : [];
    S.pucks = unpack(m.pucks); S.cur = null; S.seed = m.seed | 0; if (m.th) useRoom(String(m.th), false); S.cl = CHL[U.ch()]; S.ck = U.challenge; S.ice = iceFor(S.cl, S.fr);
    S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; bar(); const msg = String(m.msg || '').replace(/[<>&]/g, '').slice(0, 60);
    if (S.phase === 'over') U.say(won(S.score), 3000, true); else if (msg) U.say(msg, 1900, true); else U.say(me().you ? 'Your puck' : me().name, 1000);
  }
  function newFrame() { S.pucks = []; S.thrown = [0, 0]; S.cur = null; S.ice = iceFor(S.cl, S.fr); S.turn = nextUp(); S.was = S.score.slice(); deal(); }
  function start() { fresh(); newFrame(); S.phase = 'ready'; S.t = 0; specks = []; drag = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? `${U.who[nextUp()].name} first` : 'Ready', 1100); }
  function stop() { useRoom(keep.get('shuffle-room') || 'bar', false); fresh(); drag = null; cw.hidden = wt.hidden = true; }
  function aimStart() { S.phase = 'aim'; S.t = 0; S.aim = { w: 0, xt: 0 }; S.plan = null; if (S.gm === 'double') { S.hand = S.q[S.turn][0]; const q = S.spots[S.turn]; spotTo(q.x, q.y); } bar(); if (me().cpu) plan(); }
  /* a slide: its speed and its line (where it points at the far edge); everyone sees the same slide */
  function letGo(t) {
    if (S.phase !== 'aim') return; const r = { v: clamp(+t.v || 0, .3, 6), xt: clamp(+t.xt || 0, -.5, .5) }; if (U.net && o.send && !me().far) o.send({ k: 'throw', r }); go(r);
  }
  function go(r) {
    const l = Math.hypot(r.xt, YE - Y0), p = { x: 0, y: Y0, vx: r.v * r.xt / l, vy: r.v * (YE - Y0) / l, a: R() * 6, mv: true, team: S.turn, al: 1, hit: false, id: S.thrown[0] * 2 + S.thrown[1] * 31 + S.turn }; S.chain = S.gain = 0; if (S.gm === 'double') { Object.assign(p, { n: S.hand, r: LEV[S.hand], m: (LEV[S.hand] / PR) ** 2, born: time }); S.q[S.turn].shift(); if (U.free) S.q[0].push(roll1()); }
    S.pucks.push(p); S.cur = p; S.phase = 'run'; S.t = 0; S.wait = 0; S.gotRest = false; S.thrown[S.turn]++; drag = null; cw.hidden = wt.hidden = true; if (U.on() && !me().cpu && !me().far) hint0 = false; U.hint(''); bar(); snd.wake();
    snd.noise(.08, 900, .25, { type: 'bandpass', q: .8, atk: .01 }); snd.tone(.05, 180, .2, { to: 120 });
  }
  function rest() {   /* everything has stopped: a puck short of the foul line comes off the table */
    S.phase = 'settle'; S.t = 0; const c = S.cur;
    judge(c); if (c && !c.fall && c.y - (c.r || PR) < YF && U.on()) { c.fade = 1; U.say('Short of the foul line: off it comes', 1500); }
    else if (S.gm === 'double' || S.gm === 'coins') { if (U.on() && S.gm === 'coins') U.say(S.gain ? `${S.gain} ${S.gain === 1 ? 'point' : 'points'}` : 'Nothing fell', 1300, S.gain > 5); }
    else if (c && !c.fall && zone(c) === 4 && U.on()) hanger(c);
    else if (c && c.fall === 2 && U.on() && !c.hit) U.say('Off the end', 1100);
    if (U.on() && U.net && S.cur && !(U.who[S.cur.team] || {}).far && U.guest && o.send) o.send({ k: 'rest', st: pack() });
  }
  function judge(c) {   /* for practice: how you're doing */
    if (!c || !U.on()) return; const z = c.fall || c.gone ? 0 : zone(c), ok = S.gm === 'double' || S.gm === 'coins' ? S.gain > 0 : z > 0, f = S.made; f.n++; f.ok += ok ? 1 : 0; f.run = ok ? f.run + 1 : 0; f.top = Math.max(f.top, f.run); if (U.free && z && S.gm !== 'double' && S.gm !== 'coins') { S.score[0] += z; if (z < 4) U.say(`${z} ${z === 1 ? 'point' : 'points'}`, 1000); } bar();
  }
  function hanger(c) {
    const drop = time - lastDrop < 2.2; party = drop ? 1 : .5; flash = Math.max(flash, drop ? 1 : .5);
    U.say(drop ? 'A hanger, on the drop!' : 'A hanger: 4', drop ? 2200 : 1600, true); snd.tone(.07, 784, .5, { type: 'triangle' }); snd.tone(.06, 988, .55, { type: 'triangle', at: .1 }); snd.tone(.06, 1175, .7, { type: 'triangle', at: .2 });
    if (drop) { snd.tone(.05, 1568, .8, { type: 'triangle', at: .32 }); for (let i = 0; i < 46; i++) { const a = R() * 6.283, v = .25 + R() * .7; specks.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7, t: 0, r: .003 + R() * .004, gold: R() < .5 }); } }
  }
  function next() {
    if (U.net && U.guest) return; if (frameDone() || !U.free && S.gm === 'coins' && !S.coins.some(c => !c.fall)) return frameScore(); if (U.free) { for (const p of S.pucks) if (p.fall) p.fade = 1; const l = live(), n = S.gm === 'double' ? 24 : 5; if (l.length > n) (S.gm === 'double' ? l.slice().sort((a, b) => a.n - b.n)[0] : l[0]).fade = 1; if (S.gm === 'coins' && S.coins.length < 12) deal(); } S.turn = nextUp(); S.phase = 'ready'; S.t = 0; S.msg = ''; bar(); if (!solo() && !U.net) U.say(me().name, 800); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function frameScore() {
    const on = live(); let msg;
    if (S.gm === 'double' || S.gm === 'coins') { const n = S.score.map((v, i) => v - S.was[i]); S.frames.push([n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1, 0]); S.hammer = 1 - S.hammer; msg = S.F === 1 ? 'That’s the last puck' : solo() ? `Frame ${S.fr + 1}: ${n[0]}` : `${U.who[0].name} ${n[0]}, ${U.who[1].name} ${n[1]}`; }
    else if (solo()) { const p = on.reduce((n, q) => n + zone(q), 0); S.score[0] += p; S.frames.push([0, p]); msg = p ? `Frame ${S.fr + 1}: ${p} ${p === 1 ? 'point' : 'points'}` : `Frame ${S.fr + 1}: nothing counts`; }
    else {
      const far = t => Math.max(-9, ...on.filter(q => q.team === t).map(q => q.y)), lead = on.length ? on.reduce((a, b) => b.y > a.y ? b : a) : null;
      if (!lead || zone(lead) === 0) { S.frames.push([-1, 0]); msg = 'Nothing counts'; }
      else { const t = lead.team, beat = far(1 - t), n = on.filter(q => q.team === t && q.y > beat).reduce((k, q) => k + zone(q), 0); S.score[t] += n; S.frames.push([t, n]); S.hammer = 1 - t; msg = n ? `${U.who[t].you ? 'You score' : U.who[t].name + ' scores'} ${n}` : 'Nothing counts'; }
    }
    S.phase = 'frameshow'; S.t = 0; S.msg = msg; bar(); U.say(msg, 2000, true); snd.tone(.06, 660, .5, { type: 'triangle' }); snd.tone(.05, 990, .6, { type: 'triangle', at: .12 });
  }
  function frameNext() {
    if (U.net && U.guest) return; S.fr++;
    if (S.F ? S.fr >= S.F : Math.max(...S.score) >= S.G) return over(); newFrame(); S.phase = 'ready'; S.t = 0; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); S.msg = '';
  }
  function over() {
    S.phase = 'over'; if (solo() && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bkey(S.ck, S.gm), S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (!solo()) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, solo() ? 600 : 1800);
  }
  // ---- the computer: lag into the 3, knock off the puck that's beating it, or guard its own; on Hard the last puck goes for the hanger
  function plan(free) {
    const L = LV[free ? 'normal' : U.level] || LV.normal, ice = S.ice, on = live(), opp = on.filter(q => q.team !== S.turn && zone(q) > 0).sort((a, b) => b.y - a.y), own = on.filter(q => q.team === S.turn && zone(q) > 0).sort((a, b) => b.y - a.y);
    const lead = opp[0], mineLead = own[0], ahead = mineLead && (!lead || mineLead.y > lead.y), theirs = solo() || free ? 0 : S.P - S.thrown[1 - S.turn], last = S.P - S.thrown[S.turn] === 1;
    let p;
    if (S.gm !== 'bar' && S.gm !== 'magnets') p = cpuOdd(L);
    else if (lead && !ahead && R() < L.take) {   /* a knock-off: straight at it, firm enough to send it into the gutter */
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
      if (S.gm === 'magnets') for (let i = 0; i < 4; i++) { const a = run(v, xt, null, { others: 1 }); if (a.off) { v *= .985; continue; } v *= Math.sqrt(clamp((ty - Y0) / Math.max(.3, a.y - Y0), .9, 1.1)); xt += clamp(tx - a.x, -.06, .06) * .7; }
      p = { v, xt, ty, tx };
    }
    p.v *= 1 + gauss() * L.v; p.xt += gauss() * L.x * (S.gm === 'double' ? .8 : 1); p.t = p.t || .8 + R() * .7; S.plan = p; S.aim = { w: pullOf(p.v, ice, S.cl), xt: p.xt };
  }
  function onKick() { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; }
  function drop(list, dt) {   /* off the edge: it drops into the gutter and stays there till the frame ends */
    for (const s of list) if (s.fall) {
      s.fz = (s.fz || 0) + dt; const gx = s.fall === 2 ? clamp(s.x, -XW, XW) : s.fall * (XW + .04), gy = s.fall === 2 ? Math.min(YE + .14, s.y + .02) : s.y;
      s.x = mix(s.x, gx, 1 - Math.exp(-dt * 9)); s.y = mix(s.y, gy, 1 - Math.exp(-dt * 6)) + (s.fall === 2 ? 0 : s.vy * dt * Math.exp(-s.fz * 4)); s.z = Math.max(-.062, -4.9 * s.fz * s.fz); s.tilt = Math.min(.5, s.fz * 3) * (s.fz < .35 ? 1 : Math.max(0, 1 - (s.fz - .35) * 4));
      if (!s.clunk && s.z <= -.062) { s.clunk = 1; if (U.on() && !s.coin) { snd.tone(.06, 210, .14, { to: 150 }); snd.noise(.05, 700, .08, { type: 'lowpass' }); } }
    }
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.1); party = Math.max(0, party - dt * .5); if (m.onKick) onKick(); if (m.onDrop) { flash = Math.max(flash, .8); lastDrop = time; }
    for (const p of specks) { p.t += dt; const d = Math.exp(-dt * 3.5); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; } specks = specks.filter(p => p.t < 2.2);
    drop(S.pucks, dt); oddTick(dt, m);
    for (const s of S.pucks) if (s.fade) { s.al = Math.max(0, (s.al == null ? 1 : s.al) - dt * 1.8); if (s.al <= 0) s.gone = true; }
    S.pucks = S.pucks.filter(s => !s.gone);
    if (U.open() && U.on()) return; S.t += dt; if (S.phase === 'aim' && mine() && !drag && hm()) S.aim.xt = solve().xt;
    if (S.phase === 'ready' && S.t > 1.0) aimStart();
    else if (S.phase === 'aim') { const auto = me().cpu || !U.on(); if (auto && S.plan && S.t > S.plan.t + .7) letGo(S.plan); else if (auto && S.plan) { const k = clamp((S.t - .3) / S.plan.t, 0, 1); S.aim.w = pullOf(S.plan.v, S.ice, S.cl) * ease(k); } }
    else if (S.phase === 'run') {
      const s = S.cur, n = 4; const all = S.coins.length ? S.pucks.concat(S.coins) : S.pucks, ru = rules(S.clock, true); for (let i = 0; i < n; i++) step(all, dt / n, S.ice, knock, ru); S.pucks = S.pucks.filter(q => !q.gone);
      const v = s && s.mv && !s.fall ? Math.hypot(s.vx, s.vy) : 0; rumble -= dt;
      if (rumble <= 0 && v > .1) { rumble = .11; snd.noise(.012 + .03 * Math.min(1, v / 3), 1800 + 500 * R(), .12, { type: 'bandpass', q: 1.5 }); }
      for (const q of S.pucks) { const qv = q.mv && !q.fall ? Math.hypot(q.vx, q.vy) : 0; if (qv > .5 && R() < qv * dt * 9) specks.push({ x: q.x + (R() - .5) * PR * 2, y: q.y - PR, vx: (R() - .5) * .5, vy: -q.vy * (.05 + R() * .1), t: 0, r: .0016 + R() * .0016 }); }
      if (S.gm === 'magnets' && S.t > 9) for (const q of all) q.mv = false; const mv = all.some(q => q.mv && !q.fall && !q.gone) && !(S.gm === 'sea' && S.t > 7 && !(s && s.mv && !s.fall)); if (!mv) { S.wait += dt; if (S.wait > .3) rest(); } else S.wait = 0;
      if (S.t > 30) { for (const q of S.pucks) q.mv = false; rest(); }
    }
    else if (S.phase === 'settle') { const far = U.on() && S.cur && (U.who[S.cur.team] || {}).far && !U.guest && !S.gotRest; if (S.t > 1.2 && !(far && S.t < 5)) { if (U.on()) next(); else freeNext(); } }
    else if (S.phase === 'frameshow' && S.t > 2.6) { if (U.on()) frameNext(); else freeNext(); }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { S.phase = 'aim'; S.t = 0; plan(true); } }
  }
  function freeNext() {   /* behind the menu, the table plays itself */
    if (S.thrown[0] + S.thrown[1] >= 2 * S.P) { S.pucks = []; S.thrown = [0, 0]; }
    S.turn = (S.thrown[0] + S.thrown[1]) % 2; S.phase = 'free'; S.auto = .7;
  }
  function knock(a, b, v) { if (a.coin && b.coin) { if (v > .15 && R() < .4) snd.tone(.03 * clamp(v, 0, 1), 3000 + 1500 * R(), .07, { type: 'triangle', atk: .001 }); return; } const k = clamp(v / 3, .1, 1); if (!U.on() && R() < .5) return; snd.tone(.05 + .16 * k, 2300 + 700 * R(), .05, { type: 'triangle', atk: .001 }); snd.tone(.03 + .08 * k, 3400 + 400 * R(), .09, { type: 'sine', atk: .001 }); snd.noise(.04 + .1 * k, 4200, .04, { type: 'highpass' }); for (let i = 0; i < 5 * k; i++) specks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (R() - .5) * 1.2, vy: (R() - .5) * 1.2, t: 0, r: .0016 + R() * .002 }); }
  // ---- the view: the whole table while you aim (upright), down it with the puck, over the scoring end when it stops
  const pic = (y, z = 0) => RM.pic(0, y, z);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 70 : 6), bot = I.b + (on ? 14 : 6), h = H - top - bot, up = H > W * 1.05, sMin = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty)) * 1.002;
    const eA = up ? pic(YF - .1) : pic(YF + .25), eB = up ? pic(YBP + .15, .1) : pic(YBP + .25, .3), sEnd = up ? Math.min(W * .9 / ((2 * XW) / 9.4), h / (eB[1] - eA[1])) : Math.max(sMin, h / (eB[1] - eA[1]));
    const a0 = pic(Y0 - .35), b0 = pic(YBP + .9, 1.4), sAim = up ? Math.max(sMin, h / (b0[1] - a0[1])) : Math.max(sMin, h / .2), s0 = S.cur && !S.cur.gone ? S.cur : null;
    let s, fy, wy; const ph = S.phase, far = ph === 'aim' && !up && mine() && hm() && !U.holding(); G.far = far;
    if ((ph === 'aim' || ph === 'ready' || ph === 'free') && up) { s = sAim; fy = top + h / 2; wy = (a0[1] + b0[1]) / 2; }
    else if (far) { const a = pic(YF - .16), b = pic(YBP + .05, .1); s = Math.max(sMin, h / (b[1] - a[1])); wy = (a[1] + b[1]) / 2; fy = top + h / 2; }
    else if (ph === 'aim' || ph === 'ready' || ph === 'free') { s = sAim; fy = top + h * .64; wy = pic(Y0)[1]; }
    else if (ph === 'run' && s0 && s0.mv && !s0.fall) { const k = ease(clamp((s0.y - .8) / (YF - .8), 0, 1)); s = mix(sAim, sEnd, k); wy = up ? mix((a0[1] + b0[1]) / 2, pic(Math.min(s0.y, YE - .4))[1], k) : pic(Math.min(s0.y, YE - .4))[1]; fy = top + h * (up ? .5 : mix(.66, .5, k)); }
    else { s = sEnd; wy = (eA[1] + eB[1]) / 2; fy = top + h / 2; }
    if (tview) { s = tview.s * (up ? W : H); wy = pic(tview.y, tview.z || 0)[1]; fy = top + h * (tview.f || .5); }
    const want = { s, cx: W / 2, cy: fy + s * wy }; if (!cam) cam = want;
    const r = 1 - Math.exp(-(dt || .016) * (ph === 'run' ? 5 : 3)); cam = { s: mix(cam.s, want.s, r), cx: mix(cam.cx, want.cx, r), cy: mix(cam.cy, want.cy, r) };
    const sc = Math.max(sMin, cam.s), cx = clamp(cam.cx, W - sc * CAM.tx, sc * CAM.tx), cy = clamp(cam.cy, H - sc * CAM.ty, sc * CAM.ty); RM.look(sc * (1 + .003 * (m.kick || 0)), cx, cy, 0); const le = S.gm === 'sea' && U.on() ? sea(S.clock)[0] * .21 : 0; if (le) RM.look(sc * (1.02 + Math.abs(le) * .9), cx, cy, 0); tip(le);
  }
  // ---- the odd games' things: numbered pucks, coins, the brass rail, iron filings
  const TIN = [.62, .63, .66, .2], lvH = n => LEV[n] * 1.02, lvMs = {}, lvOf = n => lvMs[n] || (lvMs[n] = (() => { const r = LEV[n], b = n > 7 ? BRASS : TIN, c = LEVC[n], h = lvH(n), q = r * .06, w = [.9, .88, .82, .3]; return G.mesh(join(lathe([[0, 0, b], [r - q, 0, b], [r, q, b], [r, q * 1.8, b], [r - q * .5, q * 2.4, c], [r - q * .5, h * .2, w], [r - q * .4, h * .215, w], [r - q * .4, h * .245, c], [r - q * .5, h * .26, c], [r - q * .5, h * .80, w], [r - q * .4, h * .815, w], [r - q * .4, h * .845, c], [r - q * .5, h * .86, c], [r - q * .5, h - q * 2.4, b], [r, h - q * 1.8, b], [r, h - q, b], [r - q, h, b], [r * .84, h, b], [r * .80, h - q * 1.6, c], [r * .5, h - q * 1.2, c], [0, h - q * .9]], 48))); })());
  const nums = {}, numT = n => { if (!nums[n]) { const c = document.createElement('canvas'), x = c.getContext('2d'), s = String(n); c.width = c.height = 128; x.font = `800 ${[0, 104, 84, 62][s.length]}px "Segoe UI",system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = n < 8 || n === 512 ? '#241406' : '#fff8ea'; x.fillText(s, 64, 70); nums[n] = G.texture(c.toDataURL(), null, true); } return nums[n]; };
  const once = f => { let v = null; return () => v || (v = f()); }, rodY = (x, y0, y1, z, r, c) => { const a = [], n = [], cc = [], ix = [], N = 12; for (let i = 0; i <= N; i++) { const t = i / N * 6.28319, C = Math.cos(t), D = Math.sin(t); a.push(x + r * C, y0, z + r * D, x + r * C, y1, z + r * D); n.push(C, 0, D, C, 0, D); cc.push(...c, ...c); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } return { a, n, c: cc, i: ix }; }, turned = m => { for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const x = m[k][i]; m[k][i] = m[k][i + 1]; m[k][i + 1] = x; } return m; }, put = (m, x, y) => { for (let i = 0; i < m.a.length; i += 3) { m.a[i] += x; m.a[i + 1] += y; } return m; };
  const railM = once(() => { const c = [.40, .25, .085, .2], X = XW + .004, Y = YE + .004, p = []; for (let i = 0; i <= 10; i++) for (const e of [-1, 1]) p.push(put(lathe([[.012, 0, c], [.012, .003, c], [.006, .006, c], [.006, .018, c], [.0095, .021, c], [.0095, .033, c], [.006, .037, c], [0, .038]], 14), e * X, -.1 + i * (Y + .1) / 10)); return G.mesh(join(rodY(-X, -.1, Y, .027, .0062, c), rodY(X, -.1, Y, .027, .0062, c), turned(rodY(Y, -X, X, .027, .0062, c)), ...p)); });
  const coinMs = [COIN, BIG].map((r, j) => once(() => { const g = j ? [.62, .37, .07, .2] : [.52, .29, .05, .24], d = j ? [.44, .24, .035, .34] : [.36, .19, .025, .36], h = j ? .0085 : .0065, k = join(lathe([[0, 0, g], [r - .0006, 0, g], [r, .0006, g], [r, h - .0006, g], [r - .0006, h, g], [r * .84, h, g], [r * .8, h - .0009, d], [0, h - .0009]], 40)); const star = (R0, R1, z) => { const a = [0, 0, z + .0012], n = [0, 0, 1], c = [...g], ix = []; for (let i = 0; i < 10; i++) { const t = i / 10 * 6.28319 + 1.5708, q = i % 2 ? R1 : R0; a.push(Math.cos(t) * q, Math.sin(t) * q, z); const l = Math.hypot(.5, 1); n.push(Math.cos(t) * .5 / l, Math.sin(t) * .5 / l, 1 / l); c.push(...g); ix.push(0, i + 1, (i + 1) % 10 + 1); } return { a, n, c, i: ix }; }; return G.mesh(join(k, star(r * .6, r * .27, h - .0008))); }));
  function oddFlat() {   /* on the table under everything */
    if (S.gm === 'double') { for (const e of [-1, 1]) G.flat(e * (XW - .002), YE / 2, .0005, YE / 2 + .1, .007, [.05, .02, 0], .34, 'line', 0, Math.PI / 2); G.flat(0, YE - .003, .0005, XW, .008, [.05, .02, 0], .34, 'line', 0); }
    if (S.gm === 'coins') for (const c of S.coins) if (!c.fall) G.flat(c.x + .003, c.y + .002, .0005, c.r * 1.2, c.r * 1.2, [.06, .025, 0], .55 * c.al, 'shade');
    if (S.gm === 'magnets') { const on = live(); for (const p of on) { const rnd = i => { const v = Math.sin(i * 12.9898 + p.id * 78.233) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < 46; i++) { const t = rnd(i) * 6.283, d = PR * (1.12 + 1.5 * rnd(i + 99) ** 1.5), x = p.x + Math.cos(t) * d, y = p.y + Math.sin(t) * d; if (Math.abs(x) > XW || y > YE || on.some(q => q !== p && Math.hypot(q.x - x, q.y - y) < PR * 1.1)) continue; let fx = 0, fy = 0; for (const q of on) { const dx = x - q.x, dy = y - q.y, l = Math.max(.02, Math.hypot(dx, dy)), k = (q.team ? 1 : -1) / (l * l * l); fx += dx * k; fy += dy * k; } G.flat(x, y, .0006, .0052 + .003 * rnd(i + 7), .0011, [.05, .05, .06], .82 * clamp(1.7 - d / PR / 2, 0, 1) * (p.al == null ? 1 : p.al), 'line', 0, Math.atan2(fy, fx)); } } }
  }
  /* the number on the front of a tin; it turns with nothing, so you can always read it */
  const topNum = (x, y, z, r, n, al) => { const h = r * 1.02, w = r * .46, m = z + h * .53, T = numT(n), Y = y - r * .985; G.sprite(T, [0, 0, 1, 1], [[x - w, Y, m + w * .82], [x + w, Y, m + w * .82], [x - w, Y, m - w * .82], [x + w, Y, m - w * .82]], { al }); };
  function oddDraw(all, rest) {
    if (S.gm === 'double') { G.draw(railM(), pose([0, 0, 0], [0, 0, 0, 1]), { shine: 1.2 }); const L = all.concat(rest); for (const s of L) { const n = s.n || S.hand || 1, k = 1 + (s.pop ? Math.sin(s.pop * 9) * s.pop * .13 : 0), al = s.al == null ? 1 : s.al, z = s.z || 0; if (!z) { const M = pose([s.x, s.y, 0], qAxis(0, 0, 1, s.a || 0), k); for (const i of [8, 9, 10]) M[i] = -M[i]; G.draw(lvOf(n), M, { shine: .5, al: .15 * al }); } G.draw(lvOf(n), pose([s.x, s.y, z], qAxis(0, 0, 1, s.a || 0), k), { shine: 1.1, al }); } for (const s of L) { const n = s.n || S.hand || 1; topNum(s.x, s.y, s.z || 0, LEV[n] * (1 + (s.pop ? Math.sin(s.pop * 9) * s.pop * .13 : 0)), 2 ** n, s.al == null ? 1 : s.al); } G.solid(); }
    if (S.gm === 'coins') for (const c of S.coins) { const M = pose([c.x, c.y, c.z || 0], c.tilt ? [Math.sin(c.tilt * .7) * (c.fall === 2 ? 1 : 0), Math.sin(c.tilt * .7) * (c.fall === 2 ? 0 : c.fall), 0, Math.cos(c.tilt * .7)] : qAxis(0, 0, 1, c.a)); G.draw(coinMs[c.v > 1 ? 1 : 0](), M, { shine: 1.25, al: c.al }); }
  }
  /* on the ship the whole picture leans; hit: where a point of the leaning glass is on the table */
  let lean = 0; const hitT = (X, Y) => { if (lean) { const c = Math.cos(-lean), s = Math.sin(-lean), x = X - G.W / 2, y = Y - G.H / 2; X = G.W / 2 + x * c - y * s; Y = G.H / 2 + x * s + y * c; } return RM.hit(X, Y, [0, 0, 1], 0); };
  function tip(a) { lean = a; if (!a) return; const c = Math.cos(a), s = Math.sin(a), w = G.W / G.H, K = [c, s / w, -s * w, c], A = RM.A, B = RM.B; RM.A = [K[0] * A[0] + K[1] * A[2], K[0] * A[1] + K[1] * A[3], K[2] * A[0] + K[3] * A[2], K[2] * A[1] + K[3] * A[3]]; RM.B = [K[0] * B[0] + K[1] * B[1], K[2] * B[0] + K[3] * B[1]]; G.VP = Parlor.mul(new Float32Array([K[0], K[2], 0, 0, K[1], K[3], 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), G.VP); }
  const pinM = once(() => { const w = [.9, .9, .92, .3], c = [.05, .14, .46, .3]; return G.mesh(lathe([[0, 0, c], [.0125, .026, c], [.0125, .029, w], [.0125, .035, c], [.006, .037, c], [.006, .058, c], [0, .059]], 20)); });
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
    if (S.gm !== 'bar') oddFlat(); const spot = aiming && mine() && !drag && hm(), q0 = S.spots[S.turn], th = G.far || !up ? 1 : 2; if (spot) { const ux = A.xt / l, uy = (YE - Y0) / l, an = Math.atan2(uy, ux), q = solve(), to = q.twin ? q.twin.y - q.twin.r : q0.y; if (S.cl.see && S.gm === 'bar') { for (const p of alone(q.v(S.hard[S.turn] ? .5 : PC), q.xt, S.ice).path) if (p[1] > .15 && p[1] < to) G.flat(p[0], p[1], .0006, .008, .008, INK, .85, 'disc', 0); } else if (q.path) { const n = q.path.length * (CHL.indexOf(S.cl) > 1 ? .7 : 1); q.path.forEach((p, i) => { if (i < n && p[1] > .15) G.flat(p[0], p[1], .0006, .0085, .0085, INK, .8, 'disc', 0); }); } else for (let d = .2; d < Math.min(to / uy - .05, 9); d += .13) G.flat(ux * d, Y0 + uy * d, .0006, .024, .0045 * th, INK, .6, 'disc', 0, an); }
    if (!spot && aiming && (mine() || drag)) {
      const ux = A.xt / l, uy = (YE - Y0) / l, len = S.cl.see ? 0 : A.w > .02 ? 1.2 + 2.2 * clamp(A.w / .6, 0, 1) : 1.1, an = Math.atan2(uy, ux);
      for (let d = .25; d < len; d += .16) G.flat(ux * d, Y0 + uy * d, .0006, .022, .006, INK, .8 * (1 - d / (len + .6)), 'disc', 0, an);
      guess = null; if (S.cl.see) { const a = guess = A.w > .03 ? alone(speedOf(reach(A.w, S.cl), S.ice), A.xt, S.ice) : null; const path = a ? a.path : [[0, Y0], [ux * 3, Y0 + uy * 3]]; for (const p of path) if (p[1] > Y0 + .15) G.flat(p[0], p[1], .0006, .01, .01, INK, .85, 'disc', 0); if (a && !a.off) { G.flat(a.x, a.y, .0007, PR * 1.25, PR * 1.25, INK, 1, 'ring', 0); G.flat(a.x, a.y, .0007, PR * 1.1, PR * 1.1, INK, 1, 'ring', 0); } }
    }
    const waiting = (S.phase === 'aim' || S.phase === 'ready' || S.phase === 'free') && (U.on() ? U.free || S.thrown[S.turn] < S.P : true), pull = drag || U.holding() ? .05 * A.w : 0;
    const all = S.pucks.slice(); if (waiting) all.push({ x: 0, y: Y0 - .06 - pull, team: S.turn, a: Math.atan2(A.xt, YE) * 6, al: 1, hand: 1 });
    const rest = []; if (U.on()) for (let t = 0; t < (solo() ? 1 : 2); t++) { const db = S.gm === 'double', w1 = waiting && t === S.turn && S.phase === 'aim' ? 1 : 0; for (let i = 0; i < (U.free ? 3 : Math.min(db ? 3 : 9, S.P - S.thrown[t] - (waiting && t === S.turn ? 1 : 0))); i++) { const p = waitingAt(solo() ? 1 : t, i); rest.push({ x: p[0] * (db ? 1.02 : 1), y: db ? -.18 + i * .115 : p[1], z: p[2], team: t, a: db ? 0 : i, al: 1, n: db ? S.q[t][i + (S.phase === 'aim' || S.phase === 'ready' ? (t === S.turn ? 1 : 0) : 0)] || 1 : 0 }); } }
    const hr = S.gm === 'double' ? LEV[S.hand || (S.q[S.turn] || [])[0] || 1] : PR; if (S.gm === 'double') for (const s of all) if (s.hand) s.n = S.hand || (S.q[S.turn] || [])[0] || 1;
    for (const s of all) if (!s.fall) G.flat(s.x + .006, s.y + .004, .0005, (s.r || hr) * 1.25, (s.r || hr) * 1.25, [0, 0, 0], .5 * (s.al == null ? 1 : s.al), 'shade');
    for (const p of specks) { const a = clamp(1 - p.t / 2.2, 0, 1); G.flat(p.x, p.y, .0008, p.r, p.r, p.gold ? [1, .78, .35] : [.95, .95, .92], (p.gold ? .95 : .7) * a, 'disc', 0); }
    G.flush();
    const gl = .3 + .5 * k + .8 * flash; G.lights = [[.15, -.35, .92, -1, [1.3, 1.2, 1.05]], [-.5, .6, .62, -1, [.25, .27, .34]], [0, 3.2, 1.6, 1.2, [3.2, 2.7, 2.1]], [0, YE - .5, 1.75, 1, [2.4 * gl, 2 * gl, 1.6 * gl]], [0, .9, 1.6, 1.2, [2.6, 2.2, 1.7]]]; const tone = { beach: [.85, .85, 1.1], lodge: [1.15, .85, .62], club: [.7, .7, 1.1], library: [1.1, .9, .68] }[R0.k] || [1, 1, 1]; G.sky = [.36, .3, .24].map((v, i) => v * tone[i]); G.gnd = (R0.k === 'club' ? [.12, .12, .16] : R0.k === 'beach' ? [.4, .38, .36] : [.5, .36, .22]).map((v, i) => v * tone[i]);
    G.solid();
    oddDraw(all, rest); if (S.gm !== 'double') for (const s of all.concat(rest)) {   /* the puck, and its reflection in the finish while it's on the top */
      const al = s.al == null ? 1 : s.al, z = s.z || 0, q = s.tilt ? [Math.sin(s.tilt * .5) * (s.fall === 2 ? 1 : 0), Math.sin(s.tilt * .5) * (s.fall === 2 ? 0 : s.fall), 0, Math.cos(s.tilt * .5)] : qAxis(0, 0, 1, s.a || 0);
      if (!s.fall && z === 0) { const Mr = pose([s.x, s.y, 0], q); for (const i of [8, 9, 10]) Mr[i] = -Mr[i]; G.draw(pucksOf(TH)[s.team], Mr, { shine: .5, al: .16 * al }); }
      G.draw(pucksOf(TH)[s.team], pose([s.x, s.y, z], q), { shine: 1.1, al });
    }
    if (spot && (up || !U.holding())) { const u = q0; G.draw(pinM(), pose([u.x, u.y, (S.gm === 'double' && SOL.twin ? lvH(SOL.twin.n) : 0) + .012 + .007 * Math.sin(time * 4)], qAxis(0, 0, 1, time), th), { shine: .8 }); } G.flush();
    if (U.on() && (!up || S.gm !== 'bar' && S.phase === 'aim') && !G.far && S.phase !== 'frameshow' && S.phase !== 'settle' && !(S.phase === 'run' && S.cur && S.cur.y > YF - 1.2)) endMap(team);
  }
  /* sideways the scoring end is off the top of the screen while you aim: a little drawing of it, with the pucks on it */
  function endMap(team) {
    const up = G.H > G.W * 1.05, hh = Math.min(up ? 300 : 200, G.H - U.ins.t - U.ins.b - 120), sc = hh / (YE - YF + .35), w = XW * 2 * sc, x = G.W - U.ins.r - w / 2 - 22, y0 = U.ins.t + 84, dk = TH.k === 'lodge' || TH.k === 'club', top = { beach: [.74, .68, .58], lodge: [.2, .11, .055], club: [.03, .03, .035], library: [.46, .17, .08] }[TH.k] || [.72, .55, .34], ln = team ? gam(TH.k === 'club' ? team[2] : team[0]) : [.25, .12, .06], ink = dk ? [.9, .88, .8] : [.06, .14, .42], Y = yy => y0 + (YE + .1 - yy) * sc;
    const rect = (x0, ya, x1, yb, c, al) => { for (let yy = ya + 1.4; yy < yb; yy += 2.6) G.line(x0, yy, x1, yy, 2.2, 2.2, c, al, 'line', 0); };
    rect(x - w / 2 - 9, Y(YE + .2) - 8, x + w / 2 + 9, Y(YF - .25) + 6, [.05, .03, .02], .82); rect(x - w / 2 - 5, Y(YE + .12), x + w / 2 + 5, Y(YF - .25), [.12, .07, .035], 1); rect(x - w / 2, Y(YE), x + w / 2, Y(YF - .25), top, 1);
    for (const yy of [YF, Y2, Y3]) G.line(x - w / 2, Y(yy), x + w / 2, Y(yy), 1, 1, ln, .95, 'line', 0);
    for (const c of S.coins) if (!c.fall) G.spot(x + c.x * sc, Y(c.y), Math.max(1.6, c.r * sc), Math.max(1.6, c.r * sc), c.v > 1 ? [1, .86, .4] : [.93, .7, .25], 1, 'disc', 0);
    for (const s of live()) { if (s.y < YF - .25) continue; if (s.n) { const r = Math.max(3, s.r * sc); G.spot(x + s.x * sc, Y(s.y), r, r, [.85, .85, .87], 1, 'disc', 0); G.spot(x + s.x * sc, Y(s.y), r * .84, r * .84, LEVC[s.n].slice(0, 3).map(v => Math.pow(v, 1 / 2.2)), 1, 'disc', 0); continue; } G.spot(x + s.x * sc, Y(s.y), Math.max(5, PR * sc * 1.2), Math.max(5, PR * sc * 1.2), TH.body[s.team].slice(0, 3), 1, 'disc', 0); G.spot(x + s.x * sc, Y(s.y), Math.max(3.6, PR * sc * .85), Math.max(3.6, PR * sc * .85), TH.cap[s.team].slice(0, 3), 1, 'disc', 0); }
    if (mine() && hm() && !drag) { const q = S.spots[S.turn]; G.spot(x + q.x * sc, Y(q.y), 5.5, 5.5, [1, 1, 1], 1, 'disc', 0); G.spot(x + q.x * sc, Y(q.y), 3.8, 3.8, [.1, .25, .6], 1, 'disc', 0); }
    if (guess && !guess.off && S.phase === 'aim' && guess.y > YF - .25) { G.spot(x + guess.x * sc, Y(guess.y), 7, 7, ink, 1, 'ring', 0); G.spot(x + guess.x * sc, Y(guess.y), 5.5, 5.5, ink, 1, 'ring', 0); }
    G.flush();
  }
  /** the spot you pick for the puck; arrows past it when it's to be hit hard */
  function mark(q0, th, ink) { const r = PR * .92 * (1 + .05 * Math.sin(time * 4)) * th; G.flat(q0.x, q0.y, .001, r * 1.4, r * 1.4, [.1, .05, 0], .3, 'shade'); G.flat(q0.x, q0.y, .001, r, r, [1, 1, 1], .95, 'disc', 0); G.flat(q0.x, q0.y, .001, r * .82, r * .82, [.08, .2, .55], .95, 'disc', 0); G.flat(q0.x, q0.y, .001, r * .32, r * .32, [1, 1, 1], .95, 'disc', 0); if (S.hard[S.turn]) for (let i = 0; i < 3; i++) for (const e of [-1, 1]) G.flat(q0.x + e * .016 * th, q0.y + (.062 + i * .032) * th, .001, .023 * th, .006 * th, [.08, .2, .55], .95 - .25 * i, 'line', 0, -e * .72); }
  U.hold({ rate: 1.5, get bounce() { return S.gm !== 'sea'; }, can: mine, get label() { return S.gm === 'sea' ? 'Point, hold, and wait for the gold' : 'Point, then hold'; }, zone: () => solve().z, at: () => U.up ? [G.W / 2, G.H - U.ins.b - 84] : null,
    point(X, Y) { if (U.holding()) return; const u = (S.gm === 'double' || S.hard[S.turn]) && under(X, Y), p = u ? [u.x, u.y] : hitT(X, Y); if (p) spotTo(p[0], p[1]); }, nudge(x, y) { if (U.holding()) return; const q = S.spots[S.turn]; spotTo(q.x + x * .3, q.y + y * .6); },
    lift(p) { S.aim.w = p * .7; cw.hidden = true; }, go(p) { const q = solve(); letGo({ v: q.v(p), xt: q.xt }); } });
  wt.addEventListener('click', e => { e.stopPropagation(); if (!mine()) return; S.hard[S.turn] = !S.hard[S.turn]; snd.tone(.04, S.hard[S.turn] ? 380 : 460, .05, { type: 'triangle' }); bar(); });
  // ---- your hand on the glass: pull back and let go, or flick
  const cv = U.cv, PULL = () => Math.min(G.H * .34, 280);
  function aimFrom(x, y) { const dx = x - drag.x, dy = y - drag.y, pull = Math.max(0, dy); S.aim.w = clamp(pull / PULL(), 0, 1); S.aim.xt = clamp(-dx / Math.max(pull, 70) * .42, -.42, .42); weightWord(); }
  function weightWord() {
    const d = reach(S.aim.w, S.cl), w = S.aim.w; cw.hidden = !(mine() && w > .02); if (w < .03) { cw.textContent = ''; return; }
    cw.textContent = S.gm === 'double' ? (d < YF ? 'Too soft' : d < YE - PR ? 'Lag weight' : 'Bounces off the end') : S.cl.see ? (d < YF + PR ? 'Short of the foul line' : d < Y2 + PR ? 'Into the 1' : d < Y3 + PR ? 'Into the 2' : d < YE - PR ? 'Into the 3' : d < YE ? 'Hanging over the end' : d < YE + 1.2 ? 'Off the end' : 'Knock-off weight') : (d < YF ? 'Too soft' : d < YE ? 'Lag weight' : d < YE + 1.2 ? 'Firm' : 'Knock-off weight');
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
  function key(e) {   /* the arrows and Space belong to U.hold */
    if (!mine()) return false; const k = e.key; if (k === 'w' || k === 'W') { if (hm() && S.gm !== 'double') wt.click(); return true; } return false;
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
    el.innerHTML = `<p>Table colors</p><div class="lks">${TH.looks.map((x, i) => sw('tl:' + i, x[0], String(i) === v, x[1], x[2])).join('')}</div><label>Your own: <input type="color" value="${own[0]}" aria-label="First color"><input type="color" value="${own[1]}" aria-label="Second color"></label>`;
    const [a, b] = el.querySelectorAll('input'); for (const x of [a, b]) x.addEventListener('input', () => { keep.set(lookKey(), a.value + ',' + b.value); lookC = null; el.querySelectorAll('.on').forEach(e => e.classList.remove('on')); });
  }
  function rooms(d) {
    const at = d.querySelector('[data-do=sound]'), r = document.createElement('div'), c = document.createElement('div'); r.className = c.className = 'lk';
    r.innerHTML = U.guest ? `<p>The room: ${TH.name}, the host's pick</p>` : `<p>The room</p><div class="lks">${THEMES.map(t => sw('room:' + t.k, t.name, t === TH, t.looks[0][1], t.looks[0][2])).join('')}</div>`;
    d.insertBefore(r, at || null); d.insertBefore(c, at || null); colorsRow(c);
  }
  function press(k, b) {
    if (k.startsWith('tl:')) { keep.set(lookKey(), k.slice(3)); lookC = null; } else if (k.startsWith('room:') && !U.guest) {
      useRoom(k.slice(5), true); const c = b.closest('.lk').nextElementSibling; if (c) colorsRow(c); if (U.net && o.send && S.phase !== 'run') o.send({ k: 'state', st: state() });
    } else return;
    b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on');
  }
  return U.api({ T: { get S() { return S; }, solve, run, rules, sea, bar, letGo, alone, speedOf, reach, pullOf, zone, step, hear, plan, get cam() { return cam; }, set warp(v) { warp = clamp(v | 0, 1, 40); }, set view(v) { tview = v; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); for (let i = 0; i < warp; i++) tick(dt, i ? {} : m); draw(m, dt); }, ready: () => { const p = picsOf(TH); return p.base.ok && p.glow.ok; },
    join(m, i) { U.seat(m, i); fresh(); load(m); }, hear });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Shuffle;
