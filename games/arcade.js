'use strict';
/* Neon Arcade, playable: the arcade scene's games with you at the controls, drawn the same way (chunky pixels at a quarter size,
   scaled up sharp, a painted stage behind and a neon floor).
   Lanes: tap the four lanes as the notes reach the line. Every note is one of the song's kicks; a two-lane note is a hard kick
   after a pause, and a drop is a chord across the lanes that sets off FEVER (double points for a while).
   Dash: a runner on the neon floor. Each kick sends a wall to jump or a bar to slide under, and it reaches the marks on the beat.
   The notes come from the song's beat map when the player has one (music.map: notes, nlane, njump, drops, bpm; music.t: where the
   song is, in seconds). Without one, the game follows the live kicks (music.onKick) and keeps their tempo.
   The odd ones: Swapping lanes (the lanes trade places while the notes fall), Robot brawl (robots walk up on the beat from both sides:
   punch left or right) and Play it back (the machine plays two bars on four pads, you play them back from memory).
   Needs games/parlor.js. */
const Arcade = (() => {
const { clamp, table } = Parlor;
const LANE = [[255, 90, 200], [90, 230, 255], [130, 255, 140], [255, 226, 90]], NEON = [[90, 230, 255], [255, 90, 200], [255, 226, 90]];
const WHITE = [255, 255, 255], RED = [255, 84, 84], WHO = [[255, 255, 255], [255, 226, 90]];
// how long a note is in view (s), the timing windows for PERFECT, GREAT and GOOD (s), the least time between two notes in Lanes and
// in Dash, two-lane notes or not, the life a miss costs, how often the computer misses
const LV = {
  easy: { lead: 1.75, win: [.07, .12, .17], gap: .3, dgap: .5, jumps: false, miss: .05, cpu: .2 },
  normal: { lead: 1.4, win: [.05, .095, .145], gap: .14, dgap: .36, jumps: true, miss: .08, cpu: .1 },
  hard: { lead: 1.08, win: [.038, .075, .12], gap: 0, dgap: .27, jumps: true, miss: .11, cpu: .04 },
  pro: { lead: .9, win: [.03, .06, .1], gap: 0, dgap: .21, jumps: true, miss: .14, cpu: .04 } };   /* the challenge picks the chart, the windows and the life lost; cpu is the computer's own skill (its misses), from the race buttons */
const JUDGE = ['PERFECT', 'GREAT', 'GOOD'], PTS = [300, 200, 100], HZ = [523.25, 587.33, 659.25, 783.99];
// the lanes of a song with no beat map: one phrase of eight beats after another
const PATS = [[0, 1, 2, 3, 0, 1, 2, 3], [0, 2, 1, 3, 0, 2, 1, 3], [3, 2, 1, 0, 3, 2, 1, 0], [1, 2, 1, 2, 0, 3, 0, 3], [0, 3, 1, 2, 0, 3, 1, 2], [2, 1, 0, 1, 2, 3, 2, 1], [0, 0, 3, 3, 1, 1, 2, 2], [1, 3, 2, 0, 1, 3, 2, 0]];
// the runner, a pixel at a time: o is white, c the suit
const RUN = [['..oo...', '..oo...', '.cccc..', 'c.cc.c.', '..cc..c', '..cc...', '.c..c..', 'c....c.', 'c.....c'],
  ['..oo...', '..oo...', '.cccc..', '.ccc.c.', 'c.cc...', '..cc...', '..cc...', '.c.c...', '.c..c..']];
const JUMP = ['..oo...', '..oo...', 'ccccc.c', '..cc...', '..cc...', '.c..c..', 'c....c.'], SLIDE = ['......oo', 'cccccccoo', 'c.c......'];
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mixC = (p, q, u) => p.map((v, i) => Math.round(v + (q[i] - v) * u));
const lastAt = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const keep = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* a private window */ } } };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const PAL = { o: WHITE, k: [22, 12, 44], s: [255, 200, 156], r: [255, 74, 92], R: [190, 30, 66], y: [255, 226, 90], h: [70, 60, 150], g: [150, 160, 196], G: [98, 106, 150], n: [16, 26, 52] };
// the brawl's own figures, a pixel at a time: c is the suit, m a robot's shell (M its shade), e its eyes
const HERO = [['......kkkkk', '.....kccccck', '..yykccocccck', '.y.kyyyyyyyyk', '...kssskssksk', '...kssssssssk', '....kssssook', '.....kkkkkkkkk', '...kkccccckrrk', '..krrkccckrorrk', '.krorrkcckrrrRk', '.krrrRkccckrRk', '..kRRkooookkk', '....khhhhhhk', '....khhkkhhk', '....kssk.kssk', '...kookk.kookk', '...kkkkk.kkkkk'],
  ['', '......kkkkk', '.....kccccck', '..yykccocccck', 'yy.kyyyyyyyyk', '...kssskssksk', '...kssssssssk', '....kssssook', '...kkkkkkkkkkk', '..krrkcccckrrrk', '.krorrkcckrorrRk', '.krrrRkccckrrRk', '..kRRkoooookkk', '....khhhhhhk', '....khhkkhhk', '....kssk.kssk', '...kookk.kookk', '...kkkkk.kkkkk']];
const PUNCH = ['', '.......kkkkk', '......kccccck', '..yyykccocccck', '.y..kyyyyyyyyk', '....kssskssksk', '....kssssssssk', '.....ksssooook..kkkk', '....kkkkkkkkkkkkrrrrk', '...krrkcccccsssskrorrrk', '..krorrkcccccssskrrrrRk', '..krrRkccccckkkkkrrrRRk', '...kkkkoooook...kkkkk', '....khhhhhhhk', '...khhhkkkhhhk', '..ksskk...kkssk', '.kookk......kookk', '.kkkkk......kkkkk'];
const BOT = [['.......rr', '.......kk', '...kkkkkkkkkk', '..kmmmmmmmmmMk', '..kmnnnnnnnnMk', '..kmneennneeMk', '..kmnneennenMk', '..kmnnnnnnnnMk', '..kmmmmmmmmMMk', '...kkkGgGgkkk', '.kkkmmmmmmmMkkk', 'kgGkmyrmmmmMkgGk', 'kgGkmmmmmmMMkgGk', '.kk.kkkkkkkk.kk', '...kgGk..kkkk', '...kkkk'],
  ['', '.......rr', '...kkkkkkkkkk', '..kmmmmmmmmmMk', '..kmnnnnnnnnMk', '..kmneennneeMk', '..kmnneennenMk', '..kmnnnnnnnnMk', '..kmmmmmmmmMMk', '...kkkGgGgkkk', 'kkkkmmmmmmmMkkkk', 'kgGkmyrmmmmMkgGk', '.kkkmmmmmmMMkkk', '....kkkkkkkk', '...kkkk..kgGk', '.........kkkk']];
const drawn = (rows, P) => { const c = mk(Math.max(...rows.map(r => r.length)), rows.length), x = c.getContext('2d'); rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) { const p = P[r[i]] || PAL[r[i]]; if (!p) continue; x.fillStyle = css(p); x.fillRect(i, y, 1, 1); } }); return c; };
const MODES = [['lanes', 'Lanes', 'Four lanes. Hit each note on the line'], ['dash', 'Dash', 'Run. Jump the walls, slide under the bars'], ['swap', 'Swapping lanes', 'The lanes trade places while the notes fall'], ['brawl', 'Robot brawl', 'They come from both sides on the beat. Punch left or right'], ['echo', 'Play it back', 'It plays two bars, you play them from memory']];
const HOW = { goal: 'Every note is a kick of the song that’s on. Hit it as it reaches the line.',
  keys: [['D F J K', 'The four lanes, from the left. The arrows too'], ['Space or ↑', 'Dash: jump a wall. W as well'], ['S or ↓', 'Dash: slide under a bar'], ['A or D', 'Robot brawl: punch left or right. The arrows too']],
  mouse: [['Click', 'A lane, or the side to punch. In Dash: jump'], ['Press and pull down', 'Dash: slide under a bar']],
  touch: [['Tap a lane', 'As the note reaches the line', 'tap'], ['Tap', 'Dash: jump a wall', 'tap'], ['Swipe down', 'Dash: slide under a bar', 'pull'], ['Tap left or right', 'Robot brawl: punch that way', 'tap']],
  two: { keys: [['A S D F', 'Player 1, the four lanes'], ['J K L ;', 'Player 2. The arrows too'], ['W S and ↑ ↓', 'Dash: player 1 and player 2'], ['A D and ← →', 'Robot brawl: player 1 and player 2']], touch: [['Your own half', 'Tap on your own side of the screen', 'tap']] },
  tips: ['Hit when the note covers its outline, not before.', 'Hits in a row are worth more. A drop in the song doubles your points for a while.', 'Songs with a clear beat have the most notes.', 'A miss costs life, a hit gives a little back.'] };
const sprite = (rows, col) => { const c = mk(Math.max(...rows.map(r => r.length)), rows.length), x = c.getContext('2d'); rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { x.fillStyle = css(r[i] === 'o' ? WHITE : col); x.fillRect(i, y, 1, 1); } }); return c; };

// a song's notes for one game and level, from its beat map: T the times, K the lanes (a bit each) and 16 for a FEVER chord
function chartOf(m, lv, game) {
  const key = game + lv; if (!m._arcade) m._arcade = {}; if (m._arcade[key]) return m._arcade[key];
  const L = LV[lv], gap = Math.max(game === 'dash' ? L.dgap : game === 'brawl' ? Math.max(L.gap, .2) : L.gap, .09), T = [], K = [], drops = m.drops || [], fev = lv === 'easy' ? 9 : 15; let di = 0, last = -9;
  const put = (t, k) => { T.push(t); K.push(k); last = t; };
  for (let j = 0; j < m.notes.length; j++) {
    const t = +m.notes[j];
    while (di < drops.length && drops[di] <= t + .08) { const d = +drops[di++]; if (d > 2 && d - last >= gap * .8) put(d, fev | 16); }
    if (t - last < gap) continue;
    const l = (m.nlane ? m.nlane[j] : j * 7 % 11) & 3, two = L.jumps && m.njump && m.njump[j];
    put(t, (1 << l) | (two ? 1 << (3 - l) : 0));
  }
  while (di < drops.length) { const d = +drops[di++]; if (d - last >= gap * .8) put(d, fev | 16); }
  const n = m.notes.length;
  return (m._arcade[key] = { T: Float64Array.from(T), K: Uint8Array.from(K), end: T.length ? T[T.length - 1] : 0, sig: m.k || `${m.bpm || 0}-${n}-${Math.round((n ? +m.notes[n - 1] : 0) * 10)}` });
}

function create(o) {
  if (keep.get('loudbox-arcade-mode') === null && keep.get('loudbox-arcade-game') === 'dash') keep.set('loudbox-arcade-mode', 'dash');   /* the game picked before there was a mode row */
  const def = {
    id: 'arcade', name: 'Neon Arcade', challenge: 'harder brings more notes, closer together and faster down the screen, with tighter timing, and a miss costs more. Easy spaces them out and forgives more.', solo: 'Play', practice: 'Practice, no limit', cpu: 'Or race the computer:', two: 'Two players, side by side', modes: MODES, how: HOW, onMod: () => pickGame(),
    get pad() { const two = U && U.mode === 'two', g = S && S.game; return g === 'dash' ? (two ? { 0: 'w', 12: 'w', 13: 's', 1: 's' } : { 1: 'ArrowDown' }) : g === 'brawl' ? { 14: two ? 'a' : 'ArrowLeft', 15: two ? 'd' : 'ArrowRight', 2: two ? 'a' : 'ArrowLeft', 1: two ? 'd' : 'ArrowRight' } : two ? { 14: 'a', 13: 's', 12: 'd', 15: 'f', 2: 'a', 0: 's', 3: 'd', 1: 'f' } : { 2: 'ArrowLeft', 0: 'ArrowDown', 3: 'ArrowUp', 1: 'ArrowRight' }; },
    pad2: { 14: 'ArrowLeft', 13: 'ArrowDown', 12: 'ArrowUp', 15: 'ArrowRight', 2: 'ArrowLeft', 0: 'ArrowDown', 3: 'ArrowUp', 1: 'ArrowRight' },
    colors: { pac: '#FF5FD2', pon: '#1A0420', pbg: '16,8,34', pt2: '#C7B9E8' },
    note: () => '<p>Play along with the song that’s on: every note is one of its kicks.</p>',
    start: mode => begin(mode), stop: () => end(), back: () => { S.hintAt = performance.now(); },
    key: e => key(e),
  };
  let U = null, S = null; U = table(o, def);
  if (!U) return null;
  S = { game: U.mod, ord: [0, 1, 2, 3], from: [0, 1, 2, 3], swAt: -9, swB: 0, calls: [], acts: [], crashes: [], bots: [], face: [1, 1], pun: [-1e9, -1e9], hurt: [-1e9, -1e9], mode: 'auto', W: 0, H: 0, k: 0, src: '', map: null, ch: null, ptr: 0, t: 0, ft: 0,
    live: { K: [], A: 0, P: .5, ok: false, last: -9, next: 0 }, gems: [], obs: [], P: [], sparks: [], card: null, over: 0, stage: 0, banner: { t: '', at: -1e9 }, judged: 0, hintAt: 0, drawn: false, barTxt: '', scroll: 0, ph: 0 };
  U.level = ['easy', 'normal', 'hard'].includes(keep.get('loudbox-arcade-level')) ? keep.get('loudbox-arcade-level') : 'normal';
  if (keep.get('loudbox-arcade-challenge') === null && LV[U.level]) { U.challenge = U.level; keep.set('loudbox-arcade-challenge', U.challenge); }   /* the level picked before there was a challenge row carries over */
  S.lv = 'normal';   /* the challenge this run plays at: taken from the menu when a run starts, Normal while it plays by itself */
  const cap = k => k[0].toUpperCase() + k.slice(1);
  const pickGame = () => { S.game = on() ? U.run : U.mod; if (!on() && !S.stopped) { S.P = []; clearNotes(); if (S.map) S.ch = chartOf(S.map, S.lv, S.game); aheadFrom(S.t); } };
  // the drawing: a full-size canvas over parlor's own (which stays empty), and the game's quarter-size pixels
  if (!document.getElementById('arcadeCss')) { const st = document.createElement('style'); st.id = 'arcadeCss'; st.textContent = '.parlor.arcade .mn [data-do^="lv:"].on{box-shadow:inset 0 0 0 2px var(--pac);background:rgba(255,95,210,.16)}'; document.head.append(st); }
  const cv = mk(1, 1); U.root.insertBefore(cv, U.$('.pb')); const g = cv.getContext('2d'), qc = mk(1, 1), q = qc.getContext('2d');
  const pics = {}; const pic = name => { let p = pics[name]; if (!p) { p = pics[name] = new Image(); p.onload = () => { S.bgFor = null; }; p.src = (o.scenes || 'scenes/') + name + '.jpg'; } return p.complete && p.naturalWidth ? p : null; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---- where the song is, and what is coming
  const L = () => LV[S.lv] || LV.normal, lead = () => L().lead * (S.game === 'dash' ? 1.05 : S.game === 'swap' ? 1.2 : S.game === 'brawl' ? 1.15 : 1), beat = () => S.src === 'map' && S.map && S.map.bpm ? 60 / S.map.bpm : S.live.ok ? S.live.P : .5;
  function clearNotes() { S.gems = []; S.obs = []; S.calls = []; S.bots = []; }
  function aheadFrom(t) { const ch = S.ch; S.ptr = ch ? lastAt(ch.T, t + lead() * .92) + 1 : 0; const v = S.live; if (v.ok) v.next = Math.floor((t + lead() * .92 - v.A) / v.P) + 1; }
  function song(m, now) {
    const map = m.map && m.map.notes && m.map.notes.length && m.t != null && m.synced !== false ? m.map : null;
    if (map) {
      if (S.src !== 'map' || map !== S.map) {   // a new song; or the same one again after a pause, which carries on
        if (map !== S.map) { if (S.map && S.judged > 8 && !S.done && on()) results(now, false); S.map = map; S.ch = chartOf(map, S.lv, S.game); S.done = false; fresh(now); }
        S.src = 'map'; S.t = +m.t; clearNotes(); aheadFrom(S.t);
      }
      const t = +m.t; if (t < S.t - .06 || t - S.t > .6) { clearNotes(); aheadFrom(t); }
      S.t = t;
    } else {
      if (S.src !== 'live') { S.src = 'live'; S.ft = 0; S.live = { K: [], A: 0, P: .5, ok: false, last: -9, next: 0 }; clearNotes(); }
      liveStep(m);
      S.t = S.ft;
    }
  }
  // without a beat map: the tempo of the kicks heard so far, and where its beats fall
  function liveStep(m) {
    const v = S.live; S.ft += S.dt;
    if (m.onKick) {
      const t = S.ft; v.K.push(t); if (v.K.length > 14) v.K.shift(); v.last = t;
      const d = []; for (let i = 1; i < v.K.length; i++) { let x = v.K[i] - v.K[i - 1]; while (x > 1.05) x /= 2; if (x >= .26) d.push(x); }
      if (d.length >= 2) { d.sort((a, b) => a - b); const med = d[d.length >> 1]; v.P = v.ok ? v.P + (med - v.P) * .25 : med; }
      if (!v.ok && v.K.length >= 3 && d.length >= 2) { v.ok = true; v.A = t; clearNotes(); aheadFrom(t); fresh(performance.now()); }
      else if (v.ok) { const k = Math.round((t - v.A) / v.P), err = t - (v.A + k * v.P); if (Math.abs(err) < v.P * .3) v.A += err * .3; }
    }
    if (v.ok && S.ft - v.last > Math.max(2.6, v.P * 5)) { v.ok = false; v.K = []; clearNotes(); }
    if (v.ok) for (const x of S.gems.concat(S.obs, S.calls)) if (x.k != null && !x.fixed) x.t = v.A + x.k * v.P;   // the beats move with the tempo until they're played
  }
  function liveNote(k) {   // beat k of a song with no beat map: its lanes, or nothing
    const v = S.live, Lv = L(), gap = S.game === 'dash' ? Lv.dgap : S.game === 'brawl' ? Math.max(.2, Lv.gap) : Lv.gap, step = Math.max(1, Math.ceil((gap - .02) / v.P)); if (k % step) return 0;
    const l = PATS[(Math.floor(k / 8) * 5 + (k >> 5) * 3) % 8][k % 8]; if (k % 64 === 63) return (S.lv === 'easy' ? 9 : 15) | 16;
    return (1 << l) | (Lv.jumps && k % 8 === 7 ? 1 << (3 - l) : 0);
  }
  function feed() {
    const until = S.t + lead();
    if (S.src === 'map' && S.ch) { const { T, K } = S.ch; while (S.ptr < T.length && T[S.ptr] < until) { add(T[S.ptr], K[S.ptr], null); S.ptr++; } }
    else if (S.live.ok) { const v = S.live; while (v.A + v.next * v.P < until) { const k = v.next++, mask = liveNote(k); if (mask) add(v.A + k * v.P, mask, k); } }
  }
  function add(t, mask, k) {
    const n = S.P.length;
    if (S.game === 'echo') return echo(t, mask, k, n); if (S.game === 'brawl') { const all = mask & 15, both = all & (all - 1) && (all & 3) && (all & 12), side = all & 3 ? 0 : 1; for (const l of both ? [0, 1] : [side]) S.gems.push({ t, l, k, chord: !!both, fever: !!(mask & 16), done: new Array(n).fill(0) }); return; }
    if (S.game !== 'dash') { for (let l = 0; l < 4; l++) if (mask & (1 << l)) S.gems.push({ t, l, k, chord: (mask & 15) !== 1 << l, fever: !!(mask & 16), done: new Array(n).fill(0) }); }
    else S.obs.push({ t, k, kind: mask & 16 ? 'gate' : (mask & 15) & ((mask & 15) - 1) ? 'tall' : mask & 6 ? 'bar' : 'wall', done: new Array(n).fill(0), at: new Array(n).fill(0) });
  }
  /** Play it back: a note in the machine's two bars is shown and heard, and is yours to play eight beats later */
  const PH = 8, phase = t => { const v = S.live, A = S.src === 'map' ? (S.ch && S.ch.T[0]) || 0 : v.A, b = (t - A) / beat() + .25; return { n: Math.floor(b / PH), u: ((b % PH) + PH) % PH }; };
  function echo(t, mask, k, n) {
    const p = phase(t); if (p.n & 1) return; const room = { easy: 1.9, normal: .95, hard: .95, pro: .45 }[S.lv] * beat(), most = { easy: 3, normal: 4, hard: 6, pro: 8 }[S.lv], mine = S.calls.filter(c => c.n === p.n); if (mine.filter(c => c.u < 4.2 === p.u < 4.2).length >= Math.ceil(most / 2) || mine.some(c => Math.abs(c.t - t) < room)) return;
    const all = mask & 15, l = all & 1 ? 0 : all & 2 ? 1 : all & 4 ? 2 : 3; S.calls.push({ t, l, k, n: p.n, u: p.u, said: false }); S.gems.push({ t: t + PH * beat(), l, k: k == null ? null : k + PH, n: p.n + 1, u: p.u, chord: false, fever: !!(mask & 16), done: new Array(n).fill(0) });
  }
  function echoTick(now) { for (const c of S.calls) if (!c.said && c.t <= S.t) { c.said = true; c.at = now; if (on() && S.t - c.t < .3) U.snd.tone(.03, HZ[c.l], .16, { type: 'square' }); } S.calls = S.calls.filter(c => c.t > S.t - PH * beat() * 2.2); }
  /** Swapping lanes: two of them trade places every few beats, all four turn round on a drop */
  function swapTick(m) {
    const b = Math.floor((S.t - (S.src === 'map' && S.ch ? S.ch.T[0] || 0 : S.live.A)) / beat() / { easy: 12, normal: 8, hard: 6, pro: 4 }[S.lv]); if (b === S.swB && !m.onDrop || S.t - S.swAt < 1) return; const first = b < 1 && !m.onDrop; S.swB = b; if (first) return;
    S.from = S.ord.slice(); if (m.onDrop) S.ord.reverse(); else { const i = Math.random() * 4 | 0, j = (i + 1 + (Math.random() * 3 | 0)) % 4; [S.ord[i], S.ord[j]] = [S.ord[j], S.ord[i]]; } S.swAt = S.t; if (on()) U.snd.noise(.025, 1400, .18, { to: 500 });
  }
  /** where a lane stands just now, 0 to 3 from the left, on its way to its new place */
  const lanePos = l => { if (S.game !== 'swap') return l; const u = clamp((S.t - S.swAt) / .5, 0, 1), e = u * u * (3 - 2 * u); return S.from.indexOf(l) * (1 - e) + S.ord.indexOf(l) * e; };

  // ---- the players
  const player = (kind) => ({ kind, score: 0, shown: 0, combo: 0, max: 0, life: .8, n: [0, 0, 0, 0], judge: { t: '', at: -1e9, c: WHITE }, flash: [-1e9, -1e9, -1e9, -1e9], fever: -1e9, out: false });
  const on = () => U.mode !== 'auto';
  function fresh(now) {   // a new song: its own score, and the stage number
    if (!S.P.length) return; for (const P of S.P) { P.score = P.shown = P.combo = P.max = 0; P.n = [0, 0, 0, 0]; }
    S.judged = 0; S.stage++; S.done = false; if (on()) S.banner = { t: S.stage > 1 ? 'STAGE ' + S.stage : 'GO!', at: now };
  }
  const best = () => S.src === 'map' && S.ch ? +keep.get(`loudbox-arcade-${S.game}-${S.lv}-${S.ch.sig}`) || 0 : +keep.get(`loudbox-arcade-${S.game}-${S.lv}-live`) || 0;
  function saveBest() { const P = S.P[0]; if (!P || U.free || P.kind !== 'you' || !P.score) return false; const k = `loudbox-arcade-${S.game}-${S.lv}-${S.src === 'map' && S.ch ? S.ch.sig : 'live'}`; if (P.score > (+keep.get(k) || 0)) { keep.set(k, String(Math.round(P.score))); return true; } return false; }
  function hit(P, pi, qq, x, now) {
    P.combo++; P.max = Math.max(P.max, P.combo); P.n[qq]++; S.judged++;
    const fev = now < P.fever; P.score += Math.round(PTS[qq] * (1 + Math.min(P.combo, 100) / 100) * (fev ? 2 : 1)); P.life = Math.min(1, P.life + .015);
    P.judge = { t: JUDGE[qq], at: now, c: qq === 0 ? NEON[2] : qq === 1 ? LANE[2] : NEON[0] };
    if (x.fever && !fev) { P.fever = now + 7000; P.judge = { t: 'FEVER!!', at: now, c: null }; if (pi === 0 || P.kind === 'you') { U.snd.tone(.03, 784, .25, { type: 'triangle' }); U.snd.tone(.025, 988, .25, { type: 'triangle', at: .07 }); U.snd.tone(.025, 1175, .3, { type: 'triangle', at: .14 }); } }
    if (P.kind === 'you' && x.l != null) { U.snd.tone(qq === 0 ? .03 : .022, HZ[x.l], .11, { type: 'triangle' }); if (qq === 0) U.snd.tone(.012, HZ[x.l] * 2, .07); }
  }
  function miss(P, now) {
    P.combo = 0; P.n[3]++; S.judged++; P.judge = { t: 'MISS', at: now, c: RED };
    if (P.kind === 'auto' || P.kind === 'cpu') return; P.life -= L().miss; if (U.free) P.life = Math.max(.12, P.life); if (P.kind === 'you' || P.kind === 'two') U.snd.tone(.018, 130, .16, { to: 90 });
    if (P.life <= 0) { P.life = 0; P.out = true; if (S.P.every(x => x.out || x.kind === 'cpu')) { S.over = now; saveBest(); results(now, true); } }
  }
  const roll = (x, pi) => Math.abs(Math.sin((x.t * 97.13 + (x.l || 0) * 13.7) * 12.9898 + pi * 78.233) * 43758.5453) % 1;
  function judgeAuto(now) {
    const win = L().win, t = S.t, paused = U.open();
    S.P.forEach((P, pi) => {
      for (const x of S.game === 'dash' ? S.obs : S.gems) {
        if (x.done[pi]) continue;
        if (P.kind === 'auto' || P.kind === 'cpu') {
          if (x.t > t) continue; const r = roll(x, pi);
          if (P.kind === 'cpu' && r < (LV[U.level] || LV.normal).cpu) { mark(x, pi, 2); miss(P, now); }
          else { mark(x, pi, 1); hit(P, pi, P.kind === 'auto' ? 0 : r < .55 ? 0 : r < .85 ? 1 : 2, x, now); if (x.l != null) { P.flash[x.l] = now; struck(pi, x, now); } if (S.game === 'dash') act(pi, x.kind === 'bar' ? 'slide' : x.kind === 'gate' ? '' : 'jump', x.t); }
        } else if (x.t < t - win[2]) { mark(x, pi, 2); if (P.out || paused) continue; if (S.game === 'dash' && x.kind === 'gate') { hit(P, pi, 0, x, now); continue; } miss(P, now); if (S.game === 'dash') { S.crashes[pi] = now; U.snd.noise(.03, 380, .22); } if (S.game === 'brawl') { S.hurt[pi] = now; S.face[pi] = x.l ? 1 : -1; U.snd.noise(.04, 300, .16); } }
        else if (S.game === 'dash' && x.kind === 'gate' && x.t <= t) { mark(x, pi, 1); if (!P.out) hit(P, pi, 0, x, now); }
      }
    });
  }
  const mark = (x, pi, v) => { x.done[pi] = v; if (x.at) x.at[pi] = performance.now(); };
  /** a note was hit: sparks from its lane, or a robot sent flying */
  function struck(pi, x, now) { if (S.game !== 'brawl') return sparks(pi, x.l, now); S.face[pi] = x.l ? 1 : -1; S.pun[pi] = now; S.bots.push({ pi, d: x.l ? 1 : -1, t0: now, vy: rnd(-3.2, -2.2), vx: rnd(1.6, 2.6), gold: x.fever, s: rnd(.8, 1.3) }); if (S.bots.length > 24) S.bots.shift(); U.snd.noise(.05, 700, .07, { to: 200 }); }
  function sparks(pi, l, now) { for (let i = 0; i < 6 && S.sparks.length < 80; i++) S.sparks.push({ pi, l, vx: rnd(-1.3, 1.3), vy: rnd(-2.6, -.6), t0: now }); }

  // ---- your input. tin: the song's time when it happened
  const tin = () => S.t + (S.src === 'map' || S.live.ok ? (performance.now() - S.frameAt) / 1000 : 0);
  function tap(pi, l) {
    const P = S.P[pi]; if (!P || P.out || (P.kind !== 'you' && P.kind !== 'two')) return; if (S.game === 'swap') l = S.ord[l]; if (S.game === 'brawl') { S.face[pi] = l ? 1 : -1; S.pun[pi] = performance.now(); } const t = tin(), win = L().win, now = performance.now(); P.flash[l] = now;
    let best = null, bd = 9; for (const x of S.gems) { if (x.l !== l || x.done[pi]) continue; const d = Math.abs(t - x.t); if (d <= win[2] && d < bd) { best = x; bd = d; } }
    if (!best) { U.snd.tone(.008, HZ[l] / 2, .05, { type: 'triangle' }); return; }
    best.done[pi] = 1; hit(P, pi, bd < win[0] ? 0 : bd < win[1] ? 1 : 2, best, now); struck(pi, best, now);
  }
  function act(pi, kind, t) { if (!kind) return; S.acts[pi] = { kind, at: t }; }
  function dash(kind, pi = 0) {
    const P = S.P[pi]; if (!P || P.out || P.kind === 'auto' || P.kind === 'cpu') return; const t = tin(), win = L().win, now = performance.now(); act(pi, kind, t);
    U.snd.tone(.014, kind === 'jump' ? 392 : 262, .12, { type: 'triangle', to: kind === 'jump' ? 659 : 196 });
    let best = null, bd = 9; for (const x of S.obs) { if (x.done[pi] || x.kind === 'gate' || (x.kind === 'bar') !== (kind === 'slide')) continue; const d = Math.abs(t - x.t); if (d <= win[2] && d < bd) { best = x; bd = d; } }
    if (!best) return; best.done[pi] = 1; best.at[pi] = now; best.fixed = true; hit(P, pi, bd < win[0] ? 0 : bd < win[1] ? 1 : 2, best, now);
  }
  const KEYS1 = { d: 0, f: 1, j: 2, k: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, 1: 0, 2: 1, 3: 2, 4: 3 }, KEYS_A = { a: 0, s: 1, d: 2, f: 3 }, KEYS_B = { j: 0, k: 1, l: 2, ';': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
  function key(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (S.game === 'dash' && U.mode === 'two') { const q = { w: [0, 'jump'], s: [0, 'slide'], ' ': [0, 'jump'], ArrowUp: [1, 'jump'], ArrowDown: [1, 'slide'], i: [1, 'jump'], k: [1, 'slide'] }[k]; if (!q) return false; if (!e.repeat) dash(q[1], q[0]); return true; }
    if (S.game === 'brawl') { const two = U.mode === 'two', q = { a: [0, 0], d: [0, 1], f: [0, 0], j: [two ? 1 : 0, two ? 0 : 1], l: [1, 1], ArrowLeft: [1, 0], ArrowRight: [1, 1] }[k]; if (!q || two && k === 'f') return false; if (!e.repeat) tap(two ? q[0] : 0, q[1]); return true; }
    if (S.game === 'dash') { const kind = [' ', 'ArrowUp', 'w', 'j'].includes(k) ? 'jump' : ['ArrowDown', 's', 'k'].includes(k) ? 'slide' : ''; if (!kind) return false; if (!e.repeat) dash(kind); return true; }
    if (U.mode === 'two') { if (k in KEYS_A) { if (!e.repeat) tap(0, KEYS_A[k]); return true; } if (k in KEYS_B) { if (!e.repeat) tap(1, KEYS_B[k]); return true; } return false; }
    if (k in KEYS1) { if (!e.repeat) tap(0, KEYS1[k]); return true; } return false;
  }
  cv.addEventListener('pointerdown', e => {
    if (!on() || U.open()) return; e.preventDefault(); const r = cv.getBoundingClientRect(), X = (e.clientX - r.left) / 4, Y = (e.clientY - r.top) / 4;
    if (S.game === 'dash') { const pi = S.P.length > 1 && S.mode === 'two' && Y > S.mid ? 1 : 0; (S.sw = S.sw || {})[e.pointerId] = { y: e.clientY, at: performance.now(), pi }; dash('jump', pi); return; }
    if (S.game === 'brawl') { S.fields.forEach((f, pi) => { if (X >= f.x && X < f.x + f.w && Y >= f.y && Y < f.y + f.h) tap(S.mode === 'two' ? pi : 0, X < f.x + f.w / 2 ? 0 : 1); }); return; }   // a tap anywhere jumps; a swipe down turns it into a slide
    S.fields.forEach((f, pi) => { if (X >= f.x - 4 && X < f.x + f.w + 4 && (f.y == null || Y >= f.y && Y < f.y + f.h)) tap(pi, clamp(Math.floor((X - f.x) / f.lw), 0, 3)); });
  });

  cv.addEventListener('pointermove', e => { const w = S.sw && S.sw[e.pointerId]; if (S.game !== 'dash' || !w) return; if (performance.now() - w.at > 400) { delete S.sw[e.pointerId]; return; } if (e.clientY - w.y > 22) { delete S.sw[e.pointerId]; dash('slide', w.pi); } });
  const swUp = e => { if (S.sw) delete S.sw[e.pointerId]; }; cv.addEventListener('pointerup', swUp); cv.addEventListener('pointercancel', swUp);

  // ---- starting and stopping
  function begin(mode) {
    const now = performance.now(); S.mode = mode; S.P = mode === 'cpu' ? [player('you'), player('cpu')] : mode === 'two' ? [player('two'), player('two')] : [player('you')];
    S.game = U.run || 'lanes'; S.ord = [0, 1, 2, 3]; S.from = [0, 1, 2, 3]; S.swAt = -9; S.swB = 0; S.acts = []; S.crashes = []; S.hurt = [-1e9, -1e9]; S.pun = [-1e9, -1e9]; S.face = [1, 1];
    S.lv = LV[U.challenge] ? U.challenge : 'normal'; if (S.map) S.ch = chartOf(S.map, S.lv, S.game); clearNotes(); aheadFrom(S.t); S.stage = 0; S.card = null; S.over = 0; fresh(now); S.hintAt = now; S.sparks = [];
  }
  function end() { S.lv = 'normal'; S.game = U.mod; S.stopped = true; S.P = []; S.card = null; S.over = 0; clearNotes(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); S.drawn = false; S.barTxt = ''; }
  function results(now, over) {
    const rows = S.P.map(P => { const tot = P.n[0] + P.n[1] + P.n[2] + P.n[3], acc = tot ? (P.n[0] + P.n[1] * .8 + P.n[2] * .5) / tot : 0; return { P, acc, grade: acc >= .95 ? 'S' : acc >= .85 ? 'A' : acc >= .7 ? 'B' : acc >= .5 ? 'C' : 'D' }; });
    S.card = { at: now, over, rows, newBest: !over && saveBest(), win: S.P.length > 1 ? (S.P[0].score === S.P[1].score ? -1 : S.P[0].score > S.P[1].score ? 0 : 1) : -1 };
    if (over) setTimeout(() => { if (S.over === now && on()) U.menu('again'); }, 3600);
  }

  // ---- each picture
  function frame(dt, m) {
    if (!U.layout()) return; const now = performance.now(); S.dt = dt;
    if (on() || U.open()) S.stopped = false; else if (S.stopped) return;   // stopped: leave the screen to the scene behind
    if (!S.P.length) { S.P = [player('auto')]; S.stage = 0; }
    song(m, now); S.frameAt = now; if (S.game === 'swap' && (S.src === 'map' || S.live.ok)) swapTick(m); feed(); if (S.game === 'echo') echoTick(now); judgeAuto(now);
    if (S.src === 'map' && S.ch && !S.done && S.t > S.ch.end + 1.4) { S.done = true; if (on() && S.judged > 8) results(now, false); }
    S.gems = S.gems.filter(x => x.t > S.t - .5 || !x.done.every(Boolean)); S.obs = S.obs.filter(x => x.t > S.t - 1.2);
    S.sparks = S.sparks.filter(p => now - p.t0 < 420);
    for (const P of S.P) P.shown += (P.score - P.shown) * Math.min(1, dt * 12);
    S.ph = (S.ph + dt * (.4 + (m.level || .3) * .9)) % 1; S.kick = m.kick || 0; S.drop = Math.max(S.drop * Math.exp(-dt * 2.5) || 0, m.onDrop ? 1 : 0);
    draw(now, m); S.drawn = true; bar();
    const want = on() && !U.open() && now - S.hintAt < 6500 && !S.over; if (want !== !!S.hintOn) { S.hintOn = want; const two = U.mode === 'two', T = U.touch; U.hint(want ? ({ lanes: T ? 'Tap the lanes as the notes reach the line.' : two ? 'Player 1: A S D F. Player 2: J K L ; or the arrows.' : 'D F J K or the arrows, as the notes reach the line.', dash: T ? 'Tap anywhere to jump a wall, swipe down to slide under a bar, as each one crosses the marks.' : two ? 'Player 1: W jumps, S slides. Player 2: ↑ and ↓.' : 'Space or ↑ to jump, ↓ to slide, as each wall or bar crosses the marks.', swap: T ? 'Tap each note where its lane is now.' : (two ? 'A S D F and J K L ;' : 'D F J K') + ', by where the lane is now, from the left.', brawl: T ? 'Tap left or right as a robot reaches its mark.' : two ? 'Player 1: A and D. Player 2: ← and →.' : 'A or ← punches left, D or → right, as a robot reaches its mark.', echo: (T ? 'Listen and watch, then tap it back in the same rhythm.' : 'Listen and watch, then play it back' + (two ? '.' : ' on D F J K.')) }[S.game]) : ''); }
  }
  function bar() {
    if (!on()) return; const rows = S.P.map((P, i) => ({ name: P.kind === 'cpu' ? 'Computer' : P.kind === 'two' ? 'Player ' + (i + 1) : 'You', big: String(Math.round(P.shown)), small: P.out ? 'Out' : P.combo > 1 ? `Combo ${P.combo}` : P.kind === 'cpu' ? cap(U.level) : i === 0 && best() ? `Best ${best()}${S.lv === 'normal' ? '' : ' · ' + cap(S.lv)}` : cap(S.lv), on: S.P.length > 1 && P.score > S.P[1 - i].score }));
    const txt = JSON.stringify(rows); if (txt !== S.barTxt) { S.barTxt = txt; U.bar(rows); }
  }

  // ---- drawing
  function sized() {
    const W = Math.round(U.G.W), H = Math.round(U.G.H), k = U.G.dpr || 1; if (W === S.W && H === S.H && k === S.k) return;
    S.W = W; S.H = H; S.k = k; cv.width = Math.round(W * k); cv.height = Math.round(H * k); qc.width = Math.ceil(W / 4); qc.height = Math.ceil(H / 4); S.bgFor = null; S.floorFor = '';
    const sc = mk(1, Math.max(2, Math.round(4 * k))), sx = sc.getContext('2d'); sx.fillStyle = 'rgba(0,0,0,.14)'; sx.fillRect(0, 0, 1, Math.max(1, Math.round(k))); S.scan = g.createPattern(sc, 'repeat');
  }
  function backdrop(w, hz, name) {   // the painted stage, scaled down once to the game's pixels; a dithered sunset until it loads
    const p = pic(name), id = (p ? name : 'sun') + w + 'x' + hz; if (S.bgFor === id) return S.bg; S.bgFor = id;
    S.bg = mk(w, hz); const x = S.bg.getContext('2d');
    if (p) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; const s = Math.max(w / p.naturalWidth, hz / p.naturalHeight), dw = p.naturalWidth * s, dh = p.naturalHeight * s; x.drawImage(p, (w - dw) / 2, hz - dh, dw, dh); return S.bg; }
    const SKY = [[18, 10, 58], [58, 16, 96], [124, 24, 122], [206, 50, 120], [250, 120, 80]];
    for (let y = 0; y < hz; y++) { const t = y / hz * 4, i = Math.min(3, t | 0), fr = t - i; x.fillStyle = css(SKY[i]); x.fillRect(0, y, w, 1); if (fr > .25) { x.fillStyle = css(SKY[i + 1]); const st = fr > .6 ? 2 : 4; for (let X = (y % 2) * (st / 2); X < w; X += st) x.fillRect(X, y, 1, 1); } }
    const cx = w / 2, cy = hz - 6, R = Math.round(Math.min(w, hz) * .3);
    for (let y = -R; y <= 6; y++) { if (y > -R * .2 && y % 4 === 0) continue; const half = Math.round(Math.sqrt(Math.max(0, R * R - y * y))); x.fillStyle = css(mixC([255, 232, 96], [255, 60, 150], Math.round((y + R) / (R + 6) * 5) / 5)); x.fillRect(cx - half, cy + y, half * 2, 1); }
    let v = 0, yy = 0; for (let i = 0; i < w; i += 3) { v += (Math.sin(i * 1.7) + Math.sin(i * .37)) * .8; v *= .8; yy = clamp(yy + v, 2, hz * .2); x.fillStyle = css([34, 14, 70]); x.fillRect(i, hz - yy - 2, 3, yy + 2); x.fillStyle = css([255, 90, 200], .8); x.fillRect(i, hz - yy - 2, 3, 1); }
    return S.bg;
  }
  function floor(w, h, hz, cx) {   // the neon floor's lines that run to the horizon, drawn once
    const id = w + 'x' + h + 'x' + hz + 'x' + cx; if (S.floorFor === id) return S.floor; S.floorFor = id;
    S.floor = mk(w, h - hz); const x = S.floor.getContext('2d'); x.fillStyle = css([12, 6, 34], .96); x.fillRect(0, 0, w, h - hz); x.fillStyle = css([80, 220, 255], .45);
    for (let i = -16; i <= 16; i++) { if (Math.abs(i) < 2) continue; const x0 = cx + i * 3, x1 = cx + i * w * .1; for (let y = 0; y < h - hz; y += 2) x.fillRect(Math.round(x0 + (x1 - x0) * y / (h - hz)), y, 1, 1); }
    return S.floor;
  }
  function gemSprites(G) {   // a gem of each lane's color, solid and as an outline, and a white one
    if (S.gemG === G) return S.gemS; S.gemG = G; const rr = G >> 1, mkGem = (c, solid) => { const s = mk(2 * G + 1, 2 * rr + 1), x = s.getContext('2d'); x.fillStyle = css(c); for (let r = -rr; r <= rr; r++) { const hw = Math.max(0, G - Math.abs(r) * 2); if (solid || !hw) x.fillRect(G - hw, r + rr, hw * 2 + 1, 1); else { x.fillRect(G - hw, r + rr, 2, 1); x.fillRect(G + hw - 1, r + rr, 2, 1); } } if (solid) { x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(G - 1, rr - 1, 3, 1); } return s; };
    S.gemS = { solid: LANE.map(c => mkGem(c, true)), ring: LANE.map(c => mkGem(c, false)), white: mkGem(WHITE, true), rr }; return S.gemS;
  }
  function draw(now, m) {
    sized(); const w = qc.width, h = qc.height, I = U.ins, vl = Math.round(I.l / 4), vt = Math.round(I.t / 4), vr = Math.round((S.W - I.r) / 4), vb = Math.round((S.H - I.b) / 4), TX = [];
    const px = (c, al, X, Y, w2 = 1, h2 = 1) => { q.fillStyle = css(c, al); q.fillRect(Math.round(X), Math.round(Y), w2, h2); };
    const text = (s, X, Y, c, size = 8, align = 'center') => TX.push([s, X, Y, c, size, align]);
    q.clearRect(0, 0, w, h); const fl = Math.min(.55, S.kick * .3 + S.drop * .45);
    const C = { w, h, vl, vt, vr, vb, px, text, fl }; if (S.game === 'dash') { const N = S.P.length, low = U.up ? 20 : 0, mid = S.mid = Math.round((vt + vb - low) / 2) + 6; if (N < 2) runner(now, C, 0, 0, h); else for (const i of [0, 1]) { q.save(); q.beginPath(); q.rect(0, i ? mid : 0, w, i ? h - mid : mid); q.clip(); runner(now, { ...C, vt: i ? mid - 14 : vt, vb: i ? vb - low : mid }, i, i ? mid : 0, i ? h : mid); q.restore(); } if (N > 1) px([255, 90, 200], 1, 0, mid - 1, w, 1); } else if (S.game === 'brawl') brawl(now, C); else if (S.game === 'echo') pads4(now, C); else lanes(now, C);
    // the stage's call: GO, a new stage, READY while there is no beat yet
    const cxV = (vl + vr) / 2, bd = now - S.banner.at;
    if (on() && !S.card && !(S.src === 'map' || S.live.ok)) text(S.src === 'live' && S.live.K.length ? 'LISTENING…' : 'PLAY SOME MUSIC', cxV, (vt + vb) * .42, NEON[2], 10);
    else if (bd < 1100) text(S.banner.t, cxV, (vt + vb) * .4 - bd / 60, NEON[((now / 90) | 0) % 3], S.banner.t === 'GO!' ? 20 : 14);
    if (S.card) card(now, cxV, vt, vb, px, text);
    // up to the full size, sharp; then the words, the scan lines
    const k = S.k; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(qc, 0, 0, w * 4 * k, h * 4 * k);
    if (now - (S.flashAt || -1e9) < 90) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, cv.width, cv.height); }
    g.textBaseline = 'top'; g.lineJoin = 'round';
    for (const [s, X, Y, c, size, align] of TX) { const fs = Math.round(size * 3.6 * k); g.font = `800 ${fs}px Consolas, "Cascadia Mono", ui-monospace, monospace`; g.textAlign = align; g.lineWidth = Math.max(3, fs * .2); g.strokeStyle = 'rgba(0,0,0,.9)'; g.strokeText(s, X * 4 * k, Y * 4 * k); g.fillStyle = css(c || NEON[((now / 90) | 0) % 3]); g.fillText(s, X * 4 * k, Y * 4 * k); }
    g.fillStyle = S.scan; g.fillRect(0, 0, cv.width, cv.height);
  }
  function lanes(now, { w, h, vl, vt, vr, vb, px, text, fl }) {
    const N = S.P.length, VW = vr - vl, gap = 8, LW = clamp(Math.floor((VW - 8 - N * 8 - (N - 1) * gap) / (4 * N)), 8, 18), FW = LW * 4 + 6, total = N * FW + (N - 1) * gap, cx = Math.round((vl + vr) / 2);
    const hz = Math.round(h * .58), bg = backdrop(w, hz, 'arcade-stage'); q.drawImage(bg, 0, 0); if (fl > .02) { q.globalCompositeOperation = 'lighter'; q.globalAlpha = fl; q.drawImage(bg, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; }
    q.drawImage(floor(w, h, hz, cx), 0, hz); for (let j = 0; j < 8; j++) px([255, 70, 200], .3 + .3 * S.kick, 0, hz + (h - hz) * Math.pow((j + S.ph) / 8, 2.2), w, 1);
    const top = vt + (on() ? 16 : 6), hitY = vb - (U.up ? 26 : 14), lead = L().lead, G = LW >= 14 ? 6 : LW >= 10 ? 4 : 3, spr = gemSprites(G), rr = spr.rr, t = S.t;
    S.fields = [];
    S.P.forEach((P, pi) => {
      const fx = Math.round(cx - total / 2 + pi * (FW + gap)) + 3, mid = fx + LW * 2, fev = now < P.fever, half = LW >> 1;
      S.fields.push({ x: fx, w: LW * 4, lw: LW });
      px([6, 4, 20], P.out ? .92 : .82, fx - 3, top - 4, FW, hitY - top + 12);
      const edge = fev ? NEON[((now / 90) | 0) % 3] : N > 1 ? WHO[pi] : [150, 90, 230]; px(edge, 1, fx - 3, top - 4, 1, hitY - top + 12); px(edge, 1, fx + LW * 4 + 2, top - 4, 1, hitY - top + 12);
      for (let l = 1; l < 4; l++) px(WHITE, .08, fx + l * LW, top - 4, 1, hitY - top + 12);
      for (let l = 0; l < 4; l++) { const lit = now - P.flash[l] < 120; if (lit) px(LANE[l], .25, fx + lanePos(l) * LW + 1, top - 4, LW - 1, hitY - top + rr + 4); if (S.game === 'swap') px(LANE[l], .10, fx + lanePos(l) * LW + 1, top - 4, LW - 1, hitY - top + 4); q.drawImage(lit ? spr.white : spr.ring[l], Math.round(fx + lanePos(l) * LW) + half - G, hitY - rr); }
      px(WHITE, .25, fx - 2, hitY + rr + 2, LW * 4 + 4, 1);
      // the notes coming down; a chord's gems are joined
      const rows = new Map();
      for (const x of S.gems) {
        if (x.done[pi] === 1 || x.t > t + lead) continue; const y = Math.round(hitY - (x.t - t) / lead * (hitY - top)); if (y > hitY + 10) continue;
        const missed = x.done[pi] === 2, lp = lanePos(x.l), gx = Math.round(fx + lp * LW) + half;
        if (missed) { q.globalAlpha = .3; q.drawImage(spr.solid[x.l], gx - G, y - rr); q.globalAlpha = 1; continue; }
        q.drawImage(x.fever ? spr.white : spr.solid[x.l], gx - G, y - rr);
        if (x.chord) { const r = rows.get(x.t) || [y, 9, -9, x.fever]; r[1] = Math.min(r[1], lp); r[2] = Math.max(r[2], lp); rows.set(x.t, r); }
      }
      for (const [, [y, a, b, f]] of rows) if (b > a) px(f ? WHITE : [255, 255, 255], f ? .7 : .45, fx + a * LW + half + G + 1, y, (b - a) * LW - 2 * G - 2, 1);
      // its life, up the right side; its call and combo
      const lh = hitY - top; px(WHITE, .35, fx + LW * 4 + 4, top - 4, 2, lh + 8); px(mixC([255, 90, 90], [130, 255, 140], P.life), 1, fx + LW * 4 + 4, top - 4 + Math.round((lh + 8) * (1 - P.life)), 2, Math.round((lh + 8) * P.life));
      if (P.out) text('OUT', mid, (top + hitY) / 2, RED, 12);
      const jd = now - P.judge.at; if (jd < 520) text(P.judge.t, mid, hitY - 26 - (jd < 80 ? 2 : 0), P.judge.c, P.judge.t === 'FEVER!!' ? (N > 1 ? 9 : 12) : N > 1 ? 7 : 8);
      if (P.combo > 1 && !S.card) { const fr = now - P.judge.at < 80; text(String(P.combo), mid, top + (hitY - top) * .22 - (fr ? 2 : 0), fr ? WHITE : NEON[1], N > 1 ? 13 : 18); text('COMBO', mid, top + (hitY - top) * .22 + (N > 1 ? 13 : 17), WHITE, N > 1 ? 6 : 7); }
      if (fev) text('FEVER x2', mid, top + (hitY - top) * .22 + (N > 1 ? 21 : 26), null, 6);
      for (const p of S.sparks) if (p.pi === pi) { const age = (now - p.t0) / 16; px(LANE[p.l], 1 - (now - p.t0) / 420, fx + lanePos(p.l) * LW + half + p.vx * age, hitY + p.vy * age + .06 * age * age, 2, 2); }
    });
    if (S.src === 'map' && S.ch && S.ch.end) { const bx = Math.round(cx - total / 2) + 1, y = Math.min(h - 2, hitY + rr + 5); px(WHITE, .3, bx, y, total - 2, 1); px(NEON[2], 1, bx, y, Math.round((total - 2) * clamp(S.t / (S.ch.end + 1), 0, 1)), 1); }
  }
  function runner(now, { w, vl, vt, vr, vb, px, text, fl }, pi, by, h) {
    const Z = 2, two = S.P.length > 1, ground = vb - (two ? 11 : U.up ? 34 : 16), bg = backdrop(w, Math.max(8, two ? Math.max(S.mid - 11, ground - by) : ground - by), 'arcade'), bgY = ground - bg.height; q.drawImage(bg, 0, bgY); if (fl > .02) { q.globalCompositeOperation = 'lighter'; q.globalAlpha = fl; q.drawImage(bg, 0, bgY); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; }
    // a jump or a slide started on the beat is at its middle when the wall or bar reaches the runner, .18 s after it crosses the marks
    const runX = vl + Math.max(12, Math.round((vr - vl) * .14)), lead = L().lead * 1.05, speed = (vr + 8 - runX) / (lead + .18), lineX = Math.round(runX + .18 * speed), t = S.t, P = S.P[pi] || player('auto');
    if (!pi) S.scroll = (S.scroll + S.dt * speed) % 12; S.slideY = vt + (vb - vt) * .62; q.imageSmoothingEnabled = false;
    // the floor: dark, its edge lit, its lines going by
    px([12, 6, 34], .97, 0, ground, w, h - ground); px([255, 90, 200], .9, 0, ground, w, 1); px([255, 90, 200], .25 + .3 * S.kick, 0, ground + 1, w, 1);
    for (let i = -1; i < w / 12 + 1; i++) { const X = Math.round(i * 12 - S.scroll); for (let y = ground + 2; y < h; y += 2) px([80, 220, 255], .35, X + (y - ground) * .6, y); }
    for (let j = 0; j < 3; j++) px([80, 220, 255], .3, 0, ground + 4 + j * j * 4 + Math.round(S.ph * 4), w, 1);
    // the marks: where a wall or a bar is on the beat
    const fev = now < P.fever, mc = fev ? NEON[((now / 90) | 0) % 3] : NEON[2]; for (let y = ground - 30; y < ground; y += 3) px(mc, .55, lineX, y, 1, 1); px(mc, 1, lineX - 2, ground + 2, 5, 1); px(mc, 1, lineX - 1, ground + 1, 3, 1);
    // what's coming
    for (const x of S.obs) {
      const X = Math.round(lineX + (x.t - t) * speed); if (X > w + 20 || X < -24) continue; const cleared = x.done[pi] === 1, broke = x.done[pi] === 2 && P.kind !== 'auto', al = broke ? .35 : 1;
      if (x.kind === 'gate') { const c = NEON[((now / 90) | 0) % 3]; if (cleared && now - x.at[pi] > 300) continue; for (let a = 0; a < 24; a++) { const an = a / 24 * 6.283; px(c, cleared ? .5 : 1, X + Math.cos(an) * 8, ground - 16 + Math.sin(an) * 14, 2, 2); } continue; }
      if (x.kind === 'bar') { const c = LANE[1], y = ground - 23; px(c, al, X, y, 18, 6); px(WHITE, al * .85, X + 2, y + 2, 14, 2); px(c, .25 * al, X - 1, y - 1, 20, 8); }
      else { const hh = x.kind === 'tall' ? 24 : 16, c = LANE[0]; px(c, .25 * al, X - 2, ground - hh - 2, 12, hh + 2); px(c, al, X, ground - hh, 8, hh); px(WHITE, al * .9, X, ground - hh, 8, 2); px([120, 20, 90], al, X + 6, ground - hh + 2, 2, hh - 2); }
      if (cleared && now - x.at[pi] < 360) { const u = (now - x.at[pi]) / 360, top = x.kind === 'bar' ? ground - 23 : ground - (x.kind === 'tall' ? 24 : 16); for (let i = 0; i < 6; i++) px(i % 2 ? NEON[2] : WHITE, 1 - u, X + 9 + Math.cos(i * 1.05) * (4 + u * 14), top - 2 - Math.sin(i * 1.05) * u * 12 + u * u * 8, 2, 2); }
    }
    // the runner: running on the beat, or up in the air, or down sliding
    const A = S.acts[pi], a = A && t - A.at < .36 && t >= A.at - .05 ? A : null, crash = now - (S.crashes[pi] || -1e9) < 260, body = crash ? RED : fev ? NEON[((now / 90) | 0) % 3] : pi ? NEON[2] : NEON[0];
    const key = body.join(','), SP = S.sprs = S.sprs || {}; S.spr = SP[key] || (SP[key] = { run: RUN.map(r => sprite(r, body)), jump: sprite(JUMP, body), slide: sprite(SLIDE, body) });
    const put = (s, X, Y) => q.drawImage(s, Math.round(X), Math.round(Y), s.width * Z, s.height * Z);
    if (a && a.kind === 'jump') { const u = clamp((t - a.at) / .36, 0, 1); put(S.spr.jump, runX - 7, ground - 14 - 30 * 4 * u * (1 - u)); }
    else if (a && a.kind === 'slide') put(S.spr.slide, runX - 9, ground - 6);
    else { const beat = S.src === 'map' && S.map && S.map.bpm ? 60 / S.map.bpm : S.live.ok ? S.live.P : .25, leg = Math.floor(t * 2 / beat) % 2; put(S.spr.run[leg], runX - 7, ground - 18 + (crash ? 2 : 0)); }
    px([0, 0, 0], .35, runX - 7, ground + 1, 16, 1);
    // the call, the combo
    const jd = now - P.judge.at, cxV = (vl + vr) / 2; if (jd < 520 && on() && !S.card) text(P.judge.t, runX + 4, ground - 52 - (jd < 80 ? 2 : 0), P.judge.c, P.judge.t === 'FEVER!!' ? 11 : 8);
    if (P.combo > 1 && !S.card) text(P.combo + ' COMBO', cxV, vt + (on() ? 17 : 6), P.combo > 9 ? NEON[1] : WHITE, two ? 7 : 9); if (P.out) text('OUT', cxV, (vt + ground) / 2, RED, 12);
    if (on() && !two && now - S.hintAt < 6500 && U.touch) { text('TAP TO JUMP', cxV, (vt + S.slideY) / 2, WHITE, 6); text('SWIPE DOWN TO SLIDE', cxV, (vt + S.slideY) / 2 + 12, WHITE, 6); }
    // its life
    if (on()) { const lx = vl + 4, lw = Math.min(40, vr - vl - 8), y = Math.min(h - 3, ground + 6); px(WHITE, .4, lx, y, lw, 3); px(mixC([255, 90, 90], [130, 255, 140], P.life), 1, lx, y, Math.round(lw * P.life), 3); }
    if (S.src === 'map' && S.ch && S.ch.end) { px(WHITE, .3, vl + 2, h - 2, vr - vl - 4, 1); px(NEON[2], 1, vl + 2, h - 2, Math.round((vr - vl - 4) * clamp(t / (S.ch.end + 1), 0, 1)), 1); }
  }
  const figs = {}, sp = (k, rows, P) => figs[k] || (figs[k] = drawn(rows, P));
  function brawl(now, { w, h, vl, vt, vr, vb, px, text, fl }) {
    const N = S.P.length, stack = N > 1 && U.up, mid = Math.round((vt + vb) / 2) + 6, t = S.t, L1 = lead(); S.fields = []; q.imageSmoothingEnabled = false;
    S.P.forEach((P, pi) => {
      const R = N < 2 ? [0, 0, w, h, vl, vt, vr, vb] : stack ? [0, pi ? mid : 0, w, pi ? h - mid : mid, vl, pi ? mid - 14 : vt, vr, pi ? vb : mid] : [pi ? Math.round((vl + vr) / 2) : 0, 0, pi ? w - Math.round((vl + vr) / 2) : Math.round((vl + vr) / 2), h, pi ? Math.round((vl + vr) / 2) : vl, vt, pi ? vr : Math.round((vl + vr) / 2), vb], [rx, ry, rw, rh, x0, y0, x1, y1] = R;
      S.fields.push({ x: rx, y: ry, w: rw, h: rh }); q.save(); q.beginPath(); q.rect(rx, ry, rw, rh); q.clip();
      const cx = Math.round((x0 + x1) / 2), Z = x1 - x0 >= 150 && y1 - y0 >= 96 ? 2 : 1, ground = Math.round(stack ? y1 - 16 : y0 + (y1 - y0) * (U.up ? .66 : .78)), hz = ground - ry - 5 * Z, bg = backdrop(w, stack ? Math.max(8, Math.max(mid - 16 - 5 * Z, h - mid)) : hz, 'arcade-stage'), by = ry + hz - bg.height;
      q.drawImage(bg, 0, by); if (fl > .02) { q.globalCompositeOperation = 'lighter'; q.globalAlpha = fl; q.drawImage(bg, 0, by); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; }
      const fy = ry + hz, fh = ry + rh - fy, FL = floor(w, Math.max(fh, 4) + 400, 400, Math.round((vl + vr) / 2)); q.drawImage(FL, 0, fy); for (let j = 0; j < 7; j++) px([255, 70, 200], .25 + .3 * S.kick, 0, fy + fh * Math.pow((j + S.ph) / 7, 2.2), w, 1);
      // a round stage with a lit edge, and the marks: a robot is in reach when it stands on one
      const fev = now < P.fever, reach = 19 * Z, edge = fev ? NEON[((now / 90) | 0) % 3] : pi ? NEON[2] : NEON[0]; for (let y = -4 * Z; y <= 4 * Z; y++) { const hw = Math.round(Math.sqrt(1 - (y / (4 * Z + .5)) ** 2) * (reach + 13 * Z)); const hn = Math.abs(y) < 4 * Z ? Math.round(Math.sqrt(Math.max(0, 1 - ((Math.abs(y) + 1) / (4 * Z + .5)) ** 2)) * (reach + 13 * Z)) : 0, ew = Math.max(Z, hw - hn); px([30, 14, 62], 1, cx - hw, ground + y, hw * 2, 1); px(edge, y < 0 ? .55 : .95, cx - hw, ground + y, ew, 1); px(edge, y < 0 ? .55 : .95, cx + hw - ew, ground + y, ew, 1); if (y === 4 * Z) for (let k = 1; k <= Z * 2; k++) px([18, 8, 40], 1, cx - hw - Z * 2, ground + y + k, hw * 2 + Z * 4, 1); }
      for (const d of [-1, 1]) { const lit = S.face[pi] === d && now - S.pun[pi] < 130; for (let k = 0; k < 3; k++) px(lit ? WHITE : mixC(edge, [30, 14, 62], .25), .9 - k * .25, cx + d * reach - 5 * Z + k * Z, ground + 1 + k, (10 - k * 2) * Z, 1); }
      const put = (img, X, Y, flip, al = 1) => { q.globalAlpha = al; if (flip) { q.save(); q.translate(Math.round(X), 0); q.scale(-1, 1); q.drawImage(img, 0, Math.round(Y), img.width * Z, img.height * Z); q.restore(); } else q.drawImage(img, Math.round(X), Math.round(Y), img.width * Z, img.height * Z); q.globalAlpha = 1; };
      const bot = (x, k) => x.fever || x.gold ? sp('gold' + k, BOT[k], { m: [255, 214, 74], M: [214, 140, 34], e: [255, 74, 92] }) : (x.l != null ? x.l : x.d > 0 ? 1 : 0) ? sp('pink' + k, BOT[k], { m: LANE[0], M: [178, 40, 146], e: [255, 238, 120] }) : sp('blue' + k, BOT[k], { m: [84, 160, 255], M: [40, 92, 196], e: [255, 238, 120] });
      // the robots on their way, a step on every half beat
      const travel = (x1 - x0) / 2 + 12 * Z - reach, st = Math.floor(t * 2 / beat());
      for (const x of S.gems) { const u = (x.t - t) / L1; if (x.done[pi] === 1 || u > 1 || u < -.32) continue; const d = x.l ? 1 : -1, X = cx + d * (reach + u * travel), k = (st + x.l) & 1, img = bot(x, k), gone = x.done[pi] === 2; px([0, 0, 0], .4, X - 7 * Z, ground + Z, 14 * Z, Z); put(img, X + (d > 0 ? -8 * Z : 8 * Z), ground - 16 * Z + Z, d < 0, gone ? Math.max(0, .5 + u * 1.4) : 1); }
      // the ones that have been hit, going end over end, with a bolt or two
      for (const b of S.bots) { if (b.pi !== pi) continue; const a = (now - b.t0) / 16.7; if (a > 60) continue; const X = cx + b.d * (reach + 4 * Z + b.vx * a * Z), Y = ground - 9 * Z + (b.vy * a + .085 * a * a) * Z, img = bot(b, 0); q.save(); q.globalAlpha = a > 44 ? (60 - a) / 16 : 1; q.translate(Math.round(X), Math.round(Y)); q.rotate(Math.round(b.d * a * .16 * b.s / (Math.PI / 8)) * Math.PI / 8); q.drawImage(img, -8 * Z, -8 * Z, img.width * Z, img.height * Z); q.restore(); q.globalAlpha = 1; for (let i = 0; i < 4; i++) px(i & 1 ? NEON[2] : [200, 206, 230], a > 30 ? 0 : 1, X - b.d * (6 + i * 5) * Z * .6 + Math.sin(i * 7 + b.t0) * a * .3 * Z, Y + (Math.cos(i * 5) * a * .3 + .02 * a * a) * Z, Z, Z); }
      S.bots = S.bots.filter(b => now - b.t0 < 1100);
      // the fighter
      const pa = now - S.pun[pi], hurt = now - S.hurt[pi] < 260, d = S.face[pi], suit = hurt ? RED : fev ? NEON[((now / 90) | 0) % 3] : pi ? NEON[2] : NEON[0], pc = { c: suit }, ck = suit.join(), im = pa < 170 && !hurt ? sp('p' + ck, PUNCH, pc) : sp('h' + (st & 1) + ck, HERO[st & 1], pc), ox = 7 * Z, X = cx - d * (ox - (pa < 60 ? 3 * Z : 0)) - (hurt ? d * 2 * Z : 0); px([0, 0, 0], .45, cx - 9 * Z, ground + Z, 18 * Z, Z); put(im, X, ground - 18 * Z + 2 * Z, d < 0, P.out ? .35 : 1);
      if (pa < 130) { const hitB = S.bots.some(b => b.pi === pi && now - b.t0 < 130); if (hitB) for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283 + .3, r = (4 + pa / 130 * 12) * Z; px(i % 3 ? NEON[2] : WHITE, 1 - pa / 180, cx + d * (reach - 3 * Z) + Math.cos(an) * r, ground - 9 * Z + Math.sin(an) * r * .8, 2 * Z, Z); } }
      // its call, combo and life
      const jd = now - P.judge.at, top = y0 + (on() ? 17 : 6); if (P.out) text('OUT', cx, (top + ground) / 2 - 8, RED, 12); if (jd < 520 && on() && !S.card) text(P.judge.t, cx, ground - 28 * Z - (Z < 2 ? 6 : 0) - (jd < 80 ? 2 : 0), P.judge.c, P.judge.t === 'FEVER!!' ? 11 : N > 1 ? 7 : 8);
      if (P.combo > 1 && !S.card) text(P.combo + ' COMBO', cx, top, P.combo > 9 ? NEON[1] : WHITE, N > 1 ? 7 : 9); if (on()) { const lw = Math.min(50, x1 - x0 - 16), lx = cx - (lw >> 1), y = ground + 7 * Z + 6; px(WHITE, .4, lx, y, lw, 3); px(mixC([255, 90, 90], [130, 255, 140], P.life), 1, lx, y, Math.round(lw * P.life), 3); }
      q.restore();
    });
    if (N > 1) stack ? px([255, 90, 200], 1, 0, mid - 1, w, 1) : px([255, 90, 200], 1, Math.round((vl + vr) / 2), 0, 1, h);
    if (S.src === 'map' && S.ch && S.ch.end) { px(WHITE, .3, vl + 2, vb - 2, vr - vl - 4, 1); px(NEON[2], 1, vl + 2, vb - 2, Math.round((vr - vl - 4) * clamp(t / (S.ch.end + 1), 0, 1)), 1); }
  }
  function pads4(now, { w, h, vl, vt, vr, vb, px, text, fl }) {
    const N = S.P.length, stack = N > 1 && U.up, M = stack ? 1 : N, VW = vr - vl, gap = 8, LW = clamp(Math.floor((VW - 8 - M * 8 - (M - 1) * gap) / (4 * M)), 9, N > 1 ? 22 : 30), FW = LW * 4 + 6, total = M * FW + (M - 1) * gap, cx = Math.round((vl + vr) / 2), CY = vt + (vb - vt) * .56, ph = stack ? clamp(Math.round((vb - vt) * .17), 18, 26) : clamp(Math.round((vb - vt) * .2), 22, LW + 10);
    const hz = Math.round(h * .58), bg = backdrop(w, hz, 'arcade-stage'); q.drawImage(bg, 0, 0); if (fl > .02) { q.globalCompositeOperation = 'lighter'; q.globalAlpha = fl; q.drawImage(bg, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; }
    q.drawImage(floor(w, h, hz, cx), 0, hz); for (let j = 0; j < 8; j++) px([255, 70, 200], .3 + .3 * S.kick, 0, hz + (h - hz) * Math.pow((j + S.ph) / 8, 2.2), w, 1);
    const go = S.src === 'map' || S.live.ok, p = go ? phase(S.t) : { n: 0, u: 0 }, call = !(p.n & 1), base = call ? p.n : p.n - 1, G = Math.min(12, (LW >> 1) - 2), spr = gemSprites(G), rr = spr.rr, notes = S.calls.filter(c => c.n === base); S.fields = [];
    S.P.forEach((P, pi) => {
      const cy = Math.round(stack ? vt + (vb - 14 - vt) * (pi ? .79 : .29) + 4 : CY), fx = Math.round(cx - total / 2 + (stack ? 0 : pi * (FW + gap))) + 3, mid = fx + LW * 2, fev = now < P.fever, half = LW >> 1, H = 24 + ph, y0 = cy - (H >> 1), padY = y0 + 20 + (ph >> 1), tl = y0 + 11, tw = LW * 4 - 8; S.fields.push({ x: fx, w: LW * 4, lw: LW, ...(stack ? { y: pi ? (vt + vb) / 2 : -99, h: 999 } : {}) }); if (stack && !pi) S.fields[0].h = 99 + (vt + vb) / 2;
      px([6, 4, 20], P.out ? .94 : .88, fx - 3, y0, FW, H); const edge = fev ? NEON[((now / 90) | 0) % 3] : call ? NEON[0] : NEON[2]; px(edge, 1, fx - 3, y0, FW, 1); px(edge, 1, fx - 3, y0 + H, FW, 1); px(edge, 1, fx - 3, y0, 1, H); px(edge, 1, fx + FW - 4, y0, 1, H);
      // the four pads: they light as the machine plays, and as you do
      for (let l = 0; l < 4; l++) { const c = call && notes.find(c => c.l === l && c.said && now - c.at < 300), me = now - P.flash[l] < 130, X = fx + l * LW + half; const pt = padY - (ph >> 1), pw = LW - 3, dn = me || c ? 1 : 0; px(mixC(LANE[l], [10, 6, 26], .72), 1, fx + l * LW + 1, pt + 3, pw, ph); px(mixC(LANE[l], [10, 6, 26], me || c ? .12 : .5), 1, fx + l * LW + 1, pt + dn, pw, ph - 1); px(mixC(LANE[l], WHITE, me || c ? .6 : .1), me || c ? 1 : .6, fx + l * LW + 1, pt + dn, pw, 1); px(mixC(LANE[l], [10, 6, 26], me || c ? 0 : .66), 1, fx + l * LW + 3, pt + 2 + dn, pw - 4, ph - 5); q.drawImage(c || me ? spr.white : spr.ring[l], X - G - 1, padY - rr + dn); if (c) { const r = G + 2 + (now - c.at) / 300 * 7; for (let i = 0; i < 16; i++) px(LANE[l], 1 - (now - c.at) / 300, X + Math.cos(i / 16 * 6.283) * r, padY + Math.sin(i / 16 * 6.283) * r * .6); } }
      // two bars as a line of eight beats, what was played on it, and where it is now
      px(WHITE, .22, fx + 4, tl + 3, tw, 1); for (let b = 0; b <= PH; b++) px(WHITE, b % 4 ? .35 : .8, fx + 4 + Math.round(b / PH * tw), tl + (b % 4 ? 2 : 1), 1, b % 4 ? 3 : 5);
      for (const c of notes) { const X = fx + 4 + Math.round((c.u - .25) / PH * tw), gem = S.gems.find(x => x.n === base + 1 && x.l === c.l && Math.abs(x.u - c.u) < .01), dn = gem ? gem.done[pi] : 0; if (call ? !c.said : dn || S.lv !== 'hard' && S.lv !== 'pro') px(call ? LANE[c.l] : dn === 1 ? LANE[2] : dn === 2 ? RED : S.lv === 'easy' ? LANE[c.l] : WHITE, call && !c.said ? 0 : 1, X - 1, tl + 1, 3, 5); if (call && c.said) px(LANE[c.l], 1, X - 1, tl + 1, 3, 5); }
      if (go) { const X = fx + 4 + Math.round(clamp((p.u - .25) / PH, 0, 1) * tw); px(edge, 1, X, tl - 2, 1, 11); px(edge, 1, X - 1, tl - 3, 3, 1); }
      const lh = H; px(WHITE, .35, fx + LW * 4 + 4, y0, 2, lh); px(mixC([255, 90, 90], [130, 255, 140], P.life), 1, fx + LW * 4 + 4, y0 + Math.round(lh * (1 - P.life)), 2, Math.round(lh * P.life));
      if (P.out) text('OUT', mid, padY - 4, RED, 12); else if (go && on() && !S.card) text(call ? (p.u > PH - 1.2 && notes.length ? 'GET READY' : 'LISTEN') : 'YOUR TURN', mid, y0 - (N > 1 ? 11 : 14), call ? NEON[0] : NEON[2], N > 1 ? 8 : 11);
      const jd = now - P.judge.at; if (jd < 520 && !S.card) text(P.judge.t, mid, y0 + H + 5, P.judge.c, N > 1 ? 7 : 9); if (P.combo > 1 && !S.card && (!stack || jd >= 520)) text(P.combo + ' COMBO', mid, y0 + H + (stack ? 5 : 17), NEON[1], N > 1 ? 6 : 8);
      for (const s of S.sparks) if (s.pi === pi) { const age = (now - s.t0) / 16; px(LANE[s.l], 1 - (now - s.t0) / 420, fx + s.l * LW + half + s.vx * age, padY + s.vy * age + .06 * age * age, 2, 2); }
    });
    if (S.src === 'map' && S.ch && S.ch.end) { px(WHITE, .3, vl + 2, vb - 2, vr - vl - 4, 1); px(NEON[2], 1, vl + 2, vb - 2, Math.round((vr - vl - 4) * clamp(S.t / (S.ch.end + 1), 0, 1)), 1); }
  }
  function card(now, cx, vt, vb, px, text) {   // the results at the end of a song, or when you're out
    const c = S.card, age = now - c.at, e = clamp(age / 400, 0, 1) * (c.over ? 1 : clamp((6000 - age) / 500, 0, 1)); if (!c.over && age > 6000) { S.card = null; return; } if (e <= 0) return;
    const N = c.rows.length, PW = Math.min(qc.width - 12, N > 1 ? 120 : 92), PH = N > 1 ? 70 : 76, py = Math.round((vt + vb) / 2 - PH / 2 + (1 - e) * 20), Lx = Math.round(cx - PW / 2);
    px([6, 3, 18], .93 * e, Lx, py, PW, PH); px(NEON[1], e, Lx, py, PW, 1); px(NEON[1], e, Lx, py + PH - 1, PW, 1); px(NEON[1], e, Lx, py, 1, PH); px(NEON[1], e, Lx + PW - 1, py, 1, PH);
    if (e < .6) return;
    text(c.over ? 'GAME OVER' : 'RESULTS', cx, py + 4, c.over ? RED : NEON[2], 9);
    if (N === 1) {
      const r = c.rows[0], P = r.P, gc = { S: NEON[2], A: LANE[2], B: NEON[0], C: [255, 160, 120], D: RED }[r.grade];
      text(r.grade, cx - 22, py + 17, gc, 26); text(String(Math.round(P.score)).padStart(7, '0'), cx + 14, py + 18, WHITE, 9); text('MAX ' + P.max, cx + 14, py + 29, NEON[0], 7);
      text(`${P.n[0]} PERFECT  ${P.n[1]} GREAT`, cx, py + 45, WHITE, 6); text(`${P.n[2]} GOOD  ${P.n[3]} MISS`, cx, py + 53, WHITE, 6);
      if (c.newBest) text('NEW BEST!', cx, py + 63, ((now / 120) | 0) % 2 ? NEON[2] : NEON[1], 8);
    } else {
      c.rows.forEach((r, i) => { const P = r.P, y = py + 18 + i * 18; text((P.kind === 'cpu' ? 'CPU ' : 'P' + (i + 1) + ' ') + r.grade, cx - PW / 2 + 6, y, WHO[i], 8, 'left'); text(String(Math.round(P.score)).padStart(7, '0'), cx + PW / 2 - 6, y, WHITE, 8, 'right'); });
      text(c.win < 0 ? 'A TIE' : S.P[c.win].kind === 'cpu' ? 'THE COMPUTER WINS' : S.P.length > 1 && S.mode === 'two' ? `PLAYER ${c.win + 1} WINS` : 'YOU WIN', cx, py + 56, c.win === 0 ? NEON[2] : NEON[0], 8);
    }
  }

  return U.api({ frame, T: S });
}
return { create };
})();
if (typeof window !== 'undefined') window.Arcade = Arcade;
if (typeof module !== 'undefined') module.exports = Arcade;
