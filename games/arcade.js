'use strict';
/* Neon Arcade, playable: the arcade scene's games with you at the controls, drawn the same way (chunky pixels at a quarter size,
   scaled up sharp, a painted stage behind and a neon floor).
   Lanes: tap the four lanes as the notes reach the line. Every note is one of the song's kicks; a two-lane note is a hard kick
   after a pause, and a drop is a chord across the lanes that sets off FEVER (double points for a while).
   Dash: a runner on the neon floor. Each kick sends a wall to jump or a bar to slide under, and it reaches the marks on the beat.
   The notes come from the song's beat map when the player has one (music.map: notes, nlane, njump, drops, bpm; music.t: where the
   song is, in seconds). Without one, the game follows the live kicks (music.onKick) and keeps their tempo.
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
const sprite = (rows, col) => { const c = mk(Math.max(...rows.map(r => r.length)), rows.length), x = c.getContext('2d'); rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { x.fillStyle = css(r[i] === 'o' ? WHITE : col); x.fillRect(i, y, 1, 1); } }); return c; };

// a song's notes for one game and level, from its beat map: T the times, K the lanes (a bit each) and 16 for a FEVER chord
function chartOf(m, lv, game) {
  const key = game + lv; if (!m._arcade) m._arcade = {}; if (m._arcade[key]) return m._arcade[key];
  const L = LV[lv], gap = Math.max(game === 'dash' ? L.dgap : L.gap, .09), T = [], K = [], drops = m.drops || [], fev = lv === 'easy' ? 9 : 15; let di = 0, last = -9;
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
  const def = {
    id: 'arcade', name: 'Neon Arcade', challenge: 'harder brings more notes, closer together and faster down the screen, with tighter timing, and a miss costs more. Easy spaces them out and forgives more.', solo: 'Play', cpu: 'Or race the computer:', two: 'Two players, side by side',
    colors: { pac: '#FF5FD2', pon: '#1A0420', pbg: '16,8,34', pt2: '#C7B9E8' },
    note: () => `<p>Play along with the song that’s on: every note is one of its kicks.</p><div class="lv">${[['lanes', 'Lanes'], ['dash', 'Dash']].map(([k, t]) => `<button type="button" data-do="g:${k}"${S.game === k ? ' class="go"' : ''}>${t}</button>`).join('')}</div><p>${S.game === 'lanes' ? 'Tap the lanes as the notes reach the line.' : 'Jump the walls, slide under the bars.'}</p>`,
    start: mode => begin(mode), stop: () => end(), back: () => { S.hintAt = performance.now(); },
    press: k => { if (k.startsWith('g:')) { S.game = k.slice(2); keep.set('loudbox-arcade-game', S.game); setGame(); U.menu(); } },
    key: e => key(e),
  };
  const U = table(o, def);
  if (!U) return null;
  const S = { game: keep.get('loudbox-arcade-game') === 'dash' ? 'dash' : 'lanes', mode: 'auto', W: 0, H: 0, k: 0, src: '', map: null, ch: null, ptr: 0, t: 0, ft: 0,
    live: { K: [], A: 0, P: .5, ok: false, last: -9, next: 0 }, gems: [], obs: [], P: [], sparks: [], card: null, over: 0, stage: 0, banner: { t: '', at: -1e9 }, judged: 0, hintAt: 0, drawn: false, barTxt: '', scroll: 0, ph: 0 };
  U.level = ['easy', 'normal', 'hard'].includes(keep.get('loudbox-arcade-level')) ? keep.get('loudbox-arcade-level') : 'normal';
  if (keep.get('loudbox-arcade-challenge') === null && LV[U.level]) { U.challenge = U.level; keep.set('loudbox-arcade-challenge', U.challenge); }   /* the level picked before there was a challenge row carries over */
  S.lv = 'normal';   /* the challenge this run plays at: taken from the menu when a run starts, Normal while it plays by itself */
  const cap = k => k[0].toUpperCase() + k.slice(1);
  // parlor reads cpu and two from def each time it shows the menu: only Lanes has them
  const setGame = () => Object.assign(def, S.game === 'lanes' ? { cpu: 'Or race the computer:', two: 'Two players, side by side' } : { cpu: '', two: '' });
  setGame();
  // the drawing: a full-size canvas over parlor's own (which stays empty), and the game's quarter-size pixels
  if (!document.getElementById('arcadeCss')) { const st = document.createElement('style'); st.id = 'arcadeCss'; st.textContent = '.parlor.arcade .mn [data-do^="lv:"].on{box-shadow:inset 0 0 0 2px var(--pac);background:rgba(255,95,210,.16)}'; document.head.append(st); }
  const cv = mk(1, 1); U.root.insertBefore(cv, U.$('.pb')); const g = cv.getContext('2d'), qc = mk(1, 1), q = qc.getContext('2d');
  const pics = {}; const pic = name => { let p = pics[name]; if (!p) { p = pics[name] = new Image(); p.onload = () => { S.bgFor = null; }; p.src = (o.scenes || 'scenes/') + name + '.jpg'; } return p.complete && p.naturalWidth ? p : null; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---- where the song is, and what is coming
  const L = () => LV[S.lv] || LV.normal, lead = () => L().lead * (S.game === 'dash' ? 1.05 : 1);
  function clearNotes() { S.gems = []; S.obs = []; }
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
    if (v.ok) for (const x of S.gems.concat(S.obs)) if (x.k != null && !x.fixed) x.t = v.A + x.k * v.P;   // the beats move with the tempo until they're played
  }
  function liveNote(k) {   // beat k of a song with no beat map: its lanes, or nothing
    const v = S.live, Lv = L(), gap = S.game === 'dash' ? Lv.dgap : Lv.gap, step = Math.max(1, Math.ceil((gap - .02) / v.P)); if (k % step) return 0;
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
    if (S.game === 'lanes') { for (let l = 0; l < 4; l++) if (mask & (1 << l)) S.gems.push({ t, l, k, chord: (mask & 15) !== 1 << l, fever: !!(mask & 16), done: new Array(n).fill(0) }); }
    else S.obs.push({ t, k, kind: mask & 16 ? 'gate' : (mask & 15) & ((mask & 15) - 1) ? 'tall' : mask & 6 ? 'bar' : 'wall', done: 0, q: -1, at: 0 });
  }

  // ---- the players
  const player = (kind) => ({ kind, score: 0, shown: 0, combo: 0, max: 0, life: .8, n: [0, 0, 0, 0], judge: { t: '', at: -1e9, c: WHITE }, flash: [-1e9, -1e9, -1e9, -1e9], fever: -1e9, out: false });
  const on = () => U.mode !== 'auto';
  function fresh(now) {   // a new song: its own score, and the stage number
    if (!S.P.length) return; for (const P of S.P) { P.score = P.shown = P.combo = P.max = 0; P.n = [0, 0, 0, 0]; }
    S.judged = 0; S.stage++; S.done = false; if (on()) S.banner = { t: S.stage > 1 ? 'STAGE ' + S.stage : 'GO!', at: now };
  }
  const best = () => S.src === 'map' && S.ch ? +keep.get(`loudbox-arcade-${S.game}-${S.lv}-${S.ch.sig}`) || 0 : +keep.get(`loudbox-arcade-${S.game}-${S.lv}-live`) || 0;
  function saveBest() { const P = S.P[0]; if (!P || P.kind !== 'you' || !P.score) return false; const k = `loudbox-arcade-${S.game}-${S.lv}-${S.src === 'map' && S.ch ? S.ch.sig : 'live'}`; if (P.score > (+keep.get(k) || 0)) { keep.set(k, String(Math.round(P.score))); return true; } return false; }
  function hit(P, pi, qq, x, now) {
    P.combo++; P.max = Math.max(P.max, P.combo); P.n[qq]++; S.judged++;
    const fev = now < P.fever; P.score += Math.round(PTS[qq] * (1 + Math.min(P.combo, 100) / 100) * (fev ? 2 : 1)); P.life = Math.min(1, P.life + .015);
    P.judge = { t: JUDGE[qq], at: now, c: qq === 0 ? NEON[2] : qq === 1 ? LANE[2] : NEON[0] };
    if (x.fever && !fev) { P.fever = now + 7000; P.judge = { t: 'FEVER!!', at: now, c: null }; if (pi === 0 || P.kind === 'you') { U.snd.tone(.03, 784, .25, { type: 'triangle' }); U.snd.tone(.025, 988, .25, { type: 'triangle', at: .07 }); U.snd.tone(.025, 1175, .3, { type: 'triangle', at: .14 }); } }
    if (P.kind === 'you' && x.l != null) { U.snd.tone(qq === 0 ? .03 : .022, HZ[x.l], .11, { type: 'triangle' }); if (qq === 0) U.snd.tone(.012, HZ[x.l] * 2, .07); }
  }
  function miss(P, now) {
    P.combo = 0; P.n[3]++; S.judged++; P.judge = { t: 'MISS', at: now, c: RED };
    if (P.kind === 'auto' || P.kind === 'cpu') return; P.life -= L().miss; if (P.kind === 'you' || P.kind === 'two') U.snd.tone(.018, 130, .16, { to: 90 });
    if (P.life <= 0) { P.life = 0; P.out = true; if (S.P.every(x => x.out || x.kind === 'cpu')) { S.over = now; saveBest(); results(now, true); } }
  }
  const roll = (x, pi) => Math.abs(Math.sin((x.t * 97.13 + (x.l || 0) * 13.7) * 12.9898 + pi * 78.233) * 43758.5453) % 1;
  function judgeAuto(now) {
    const win = L().win, t = S.t, paused = U.open();
    S.P.forEach((P, pi) => {
      for (const x of S.game === 'lanes' ? S.gems : S.obs) {
        const done = S.game === 'lanes' ? x.done[pi] : x.done; if (done) continue;
        if (P.kind === 'auto' || P.kind === 'cpu') {
          if (x.t > t) continue; const r = roll(x, pi);
          if (P.kind === 'cpu' && r < (LV[U.level] || LV.normal).cpu) { mark(x, pi, 2); miss(P, now); }
          else { mark(x, pi, 1); hit(P, pi, P.kind === 'auto' ? 0 : r < .55 ? 0 : r < .85 ? 1 : 2, x, now); if (x.l != null) { P.flash[x.l] = now; sparks(pi, x.l, now); } if (S.game === 'dash') act(x.kind === 'bar' ? 'slide' : x.kind === 'gate' ? '' : 'jump', x.t); }
        } else if (x.t < t - win[2]) { mark(x, pi, 2); if (P.out || paused) continue; if (S.game === 'dash' && x.kind === 'gate') { hit(P, pi, 0, x, now); continue; } miss(P, now); if (S.game === 'dash') { S.crash = now; U.snd.noise(.03, 380, .22); } }
        else if (S.game === 'dash' && x.kind === 'gate' && x.t <= t) { mark(x, pi, 1); if (!P.out) hit(P, pi, 0, x, now); }
      }
    });
  }
  const mark = (x, pi, v) => { if (S.game === 'lanes') x.done[pi] = v; else { x.done = v; x.at = performance.now(); } };
  function sparks(pi, l, now) { for (let i = 0; i < 6 && S.sparks.length < 80; i++) S.sparks.push({ pi, l, vx: rnd(-1.3, 1.3), vy: rnd(-2.6, -.6), t0: now }); }

  // ---- your input. tin: the song's time when it happened
  const tin = () => S.t + (S.src === 'map' || S.live.ok ? (performance.now() - S.frameAt) / 1000 : 0);
  function tap(pi, l) {
    const P = S.P[pi]; if (!P || P.out || (P.kind !== 'you' && P.kind !== 'two')) return; const t = tin(), win = L().win, now = performance.now(); P.flash[l] = now;
    let best = null, bd = 9; for (const x of S.gems) { if (x.l !== l || x.done[pi]) continue; const d = Math.abs(t - x.t); if (d <= win[2] && d < bd) { best = x; bd = d; } }
    if (!best) { U.snd.tone(.008, HZ[l] / 2, .05, { type: 'triangle' }); return; }
    best.done[pi] = 1; hit(P, pi, bd < win[0] ? 0 : bd < win[1] ? 1 : 2, best, now); sparks(pi, l, now);
  }
  function act(kind, t) { if (!kind) return; S.act = { kind, at: t }; }
  function dash(kind) {
    const P = S.P[0]; if (!P || P.out || P.kind === 'auto' || P.kind === 'cpu') return; const t = tin(), win = L().win, now = performance.now(); act(kind, t);
    U.snd.tone(.014, kind === 'jump' ? 392 : 262, .12, { type: 'triangle', to: kind === 'jump' ? 659 : 196 });
    let best = null, bd = 9; for (const x of S.obs) { if (x.done || x.kind === 'gate' || (x.kind === 'bar') !== (kind === 'slide')) continue; const d = Math.abs(t - x.t); if (d <= win[2] && d < bd) { best = x; bd = d; } }
    if (!best) return; best.done = 1; best.q = bd < win[0] ? 0 : bd < win[1] ? 1 : 2; best.at = now; best.fixed = true; hit(P, 0, best.q, best, now);
  }
  const KEYS1 = { d: 0, f: 1, j: 2, k: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, 1: 0, 2: 1, 3: 2, 4: 3 }, KEYS_A = { a: 0, s: 1, d: 2, f: 3 }, KEYS_B = { j: 0, k: 1, l: 2, ';': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
  function key(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (S.game === 'dash') { const kind = [' ', 'ArrowUp', 'w', 'j'].includes(k) ? 'jump' : ['ArrowDown', 's', 'k'].includes(k) ? 'slide' : ''; if (!kind) return false; if (!e.repeat) dash(kind); return true; }
    if (U.mode === 'two') { if (k in KEYS_A) { if (!e.repeat) tap(0, KEYS_A[k]); return true; } if (k in KEYS_B) { if (!e.repeat) tap(1, KEYS_B[k]); return true; } return false; }
    if (k in KEYS1) { if (!e.repeat) tap(0, KEYS1[k]); return true; } return false;
  }
  cv.addEventListener('pointerdown', e => {
    if (!on() || U.open()) return; e.preventDefault(); const r = cv.getBoundingClientRect(), X = (e.clientX - r.left) / 4, Y = (e.clientY - r.top) / 4;
    if (S.game === 'dash') { S.sw = { id: e.pointerId, y: e.clientY, at: performance.now() }; dash('jump'); return; }   // a tap anywhere jumps; a swipe down turns it into a slide
    S.fields.forEach((f, pi) => { if (X >= f.x - 4 && X < f.x + f.w + 4) tap(pi, clamp(Math.floor((X - f.x) / f.lw), 0, 3)); });
  });

  cv.addEventListener('pointermove', e => { const w = S.sw; if (S.game !== 'dash' || !w || w.id !== e.pointerId) return; if (performance.now() - w.at > 400) { S.sw = null; return; } if (e.clientY - w.y > 22) { S.sw = null; dash('slide'); } });
  cv.addEventListener('pointerup', () => { S.sw = null; }); cv.addEventListener('pointercancel', () => { S.sw = null; });

  // ---- starting and stopping
  function begin(mode) {
    const now = performance.now(); S.mode = mode; S.P = mode === 'cpu' ? [player('you'), player('cpu')] : mode === 'two' ? [player('two'), player('two')] : [player('you')];
    if (S.game === 'dash') S.P.length = 1;
    S.lv = LV[U.challenge] ? U.challenge : 'normal'; if (S.map) S.ch = chartOf(S.map, S.lv, S.game); clearNotes(); aheadFrom(S.t); S.stage = 0; S.card = null; S.over = 0; fresh(now); S.hintAt = now; S.sparks = [];
  }
  function end() { S.lv = 'normal'; S.stopped = true; S.P = []; S.card = null; S.over = 0; clearNotes(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); S.drawn = false; S.barTxt = ''; }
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
    song(m, now); S.frameAt = now; feed(); judgeAuto(now);
    if (S.src === 'map' && S.ch && !S.done && S.t > S.ch.end + 1.4) { S.done = true; if (on() && S.judged > 8) results(now, false); }
    S.gems = S.gems.filter(x => x.t > S.t - .5 || !x.done.every(Boolean)); S.obs = S.obs.filter(x => x.t > S.t - 1.2);
    S.sparks = S.sparks.filter(p => now - p.t0 < 420);
    for (const P of S.P) P.shown += (P.score - P.shown) * Math.min(1, dt * 12);
    S.ph = (S.ph + dt * (.4 + (m.level || .3) * .9)) % 1; S.kick = m.kick || 0; S.drop = Math.max(S.drop * Math.exp(-dt * 2.5) || 0, m.onDrop ? 1 : 0);
    draw(now, m); S.drawn = true; bar();
    const want = on() && !U.open() && now - S.hintAt < 6500 && !S.over; if (want !== !!S.hintOn) { S.hintOn = want; U.hint(want ? (S.game === 'dash' ? (U.touch ? 'Tap anywhere to jump a wall, swipe down to slide under a bar, as each one crosses the marks.' : 'Space or Up to jump, Down to slide, as each wall or bar crosses the marks.') : U.touch ? 'Tap the lanes as the notes reach the line.' : U.mode === 'two' ? 'Player 1: A S D F. Player 2: J K L ; or the arrows.' : 'D F J K or the arrows, as the notes reach the line.') : ''); }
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
    if (S.game === 'lanes') lanes(now, { w, h, vl, vt, vr, vb, px, text, fl }); else runner(now, { w, h, vl, vt, vr, vb, px, text, fl });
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
      for (let l = 0; l < 4; l++) { const lit = now - P.flash[l] < 120; if (lit) px(LANE[l], .25, fx + l * LW + 1, top - 4, LW - 1, hitY - top + rr + 4); q.drawImage(lit ? spr.white : spr.ring[l], fx + l * LW + half - G, hitY - rr); }
      px(WHITE, .25, fx - 2, hitY + rr + 2, LW * 4 + 4, 1);
      // the notes coming down; a chord's gems are joined
      const rows = new Map();
      for (const x of S.gems) {
        if (x.done[pi] === 1 || x.t > t + lead) continue; const y = Math.round(hitY - (x.t - t) / lead * (hitY - top)); if (y > hitY + 10) continue;
        const missed = x.done[pi] === 2, gx = fx + x.l * LW + half;
        if (missed) { q.globalAlpha = .3; q.drawImage(spr.solid[x.l], gx - G, y - rr); q.globalAlpha = 1; continue; }
        q.drawImage(x.fever ? spr.white : spr.solid[x.l], gx - G, y - rr);
        if (x.chord) { const r = rows.get(x.t) || [y, 9, -9, x.fever]; r[1] = Math.min(r[1], x.l); r[2] = Math.max(r[2], x.l); rows.set(x.t, r); }
      }
      for (const [, [y, a, b, f]] of rows) if (b > a) px(f ? WHITE : [255, 255, 255], f ? .7 : .45, fx + a * LW + half + G + 1, y, (b - a) * LW - 2 * G - 2, 1);
      // its life, up the right side; its call and combo
      const lh = hitY - top; px(WHITE, .35, fx + LW * 4 + 4, top - 4, 2, lh + 8); px(mixC([255, 90, 90], [130, 255, 140], P.life), 1, fx + LW * 4 + 4, top - 4 + Math.round((lh + 8) * (1 - P.life)), 2, Math.round((lh + 8) * P.life));
      if (P.out) text('OUT', mid, (top + hitY) / 2, RED, 12);
      const jd = now - P.judge.at; if (jd < 520) text(P.judge.t, mid, hitY - 26 - (jd < 80 ? 2 : 0), P.judge.c, P.judge.t === 'FEVER!!' ? (N > 1 ? 9 : 12) : N > 1 ? 7 : 8);
      if (P.combo > 1 && !S.card) { const fr = now - P.judge.at < 80; text(String(P.combo), mid, top + (hitY - top) * .22 - (fr ? 2 : 0), fr ? WHITE : NEON[1], N > 1 ? 13 : 18); text('COMBO', mid, top + (hitY - top) * .22 + (N > 1 ? 13 : 17), WHITE, N > 1 ? 6 : 7); }
      if (fev) text('FEVER x2', mid, top + (hitY - top) * .22 + (N > 1 ? 21 : 26), null, 6);
      for (const p of S.sparks) if (p.pi === pi) { const age = (now - p.t0) / 16; px(LANE[p.l], 1 - (now - p.t0) / 420, fx + p.l * LW + half + p.vx * age, hitY + p.vy * age + .06 * age * age, 2, 2); }
    });
    if (S.src === 'map' && S.ch && S.ch.end) { const bx = Math.round(cx - total / 2) + 1, y = Math.min(h - 2, hitY + rr + 5); px(WHITE, .3, bx, y, total - 2, 1); px(NEON[2], 1, bx, y, Math.round((total - 2) * clamp(S.t / (S.ch.end + 1), 0, 1)), 1); }
  }
  function runner(now, { w, h, vl, vt, vr, vb, px, text, fl }) {
    const Z = 2, ground = vb - (U.up ? 34 : 16), bg = backdrop(w, ground, 'arcade'); q.drawImage(bg, 0, 0); if (fl > .02) { q.globalCompositeOperation = 'lighter'; q.globalAlpha = fl; q.drawImage(bg, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; }
    // a jump or a slide started on the beat is at its middle when the wall or bar reaches the runner, .18 s after it crosses the marks
    const runX = vl + Math.max(12, Math.round((vr - vl) * .14)), lead = L().lead * 1.05, speed = (vr + 8 - runX) / (lead + .18), lineX = Math.round(runX + .18 * speed), t = S.t, P = S.P[0] || player('auto');
    S.scroll = (S.scroll + S.dt * speed) % 12; S.slideY = vt + (vb - vt) * .62; q.imageSmoothingEnabled = false;
    // the floor: dark, its edge lit, its lines going by
    px([12, 6, 34], .97, 0, ground, w, h - ground); px([255, 90, 200], .9, 0, ground, w, 1); px([255, 90, 200], .25 + .3 * S.kick, 0, ground + 1, w, 1);
    for (let i = -1; i < w / 12 + 1; i++) { const X = Math.round(i * 12 - S.scroll); for (let y = ground + 2; y < h; y += 2) px([80, 220, 255], .35, X + (y - ground) * .6, y); }
    for (let j = 0; j < 3; j++) px([80, 220, 255], .3, 0, ground + 4 + j * j * 4 + Math.round(S.ph * 4), w, 1);
    // the marks: where a wall or a bar is on the beat
    const fev = now < P.fever, mc = fev ? NEON[((now / 90) | 0) % 3] : NEON[2]; for (let y = ground - 30; y < ground; y += 3) px(mc, .55, lineX, y, 1, 1); px(mc, 1, lineX - 2, ground + 2, 5, 1); px(mc, 1, lineX - 1, ground + 1, 3, 1);
    // what's coming
    for (const x of S.obs) {
      const X = Math.round(lineX + (x.t - t) * speed); if (X > w + 20 || X < -24) continue; const cleared = x.done === 1, broke = x.done === 2 && P.kind === 'you', al = broke ? .35 : 1;
      if (x.kind === 'gate') { const c = NEON[((now / 90) | 0) % 3]; if (cleared && now - x.at > 300) continue; for (let a = 0; a < 24; a++) { const an = a / 24 * 6.283; px(c, cleared ? .5 : 1, X + Math.cos(an) * 8, ground - 16 + Math.sin(an) * 14, 2, 2); } continue; }
      if (x.kind === 'bar') { const c = LANE[1], y = ground - 23; px(c, al, X, y, 18, 6); px(WHITE, al * .85, X + 2, y + 2, 14, 2); px(c, .25 * al, X - 1, y - 1, 20, 8); }
      else { const hh = x.kind === 'tall' ? 24 : 16, c = LANE[0]; px(c, .25 * al, X - 2, ground - hh - 2, 12, hh + 2); px(c, al, X, ground - hh, 8, hh); px(WHITE, al * .9, X, ground - hh, 8, 2); px([120, 20, 90], al, X + 6, ground - hh + 2, 2, hh - 2); }
      if (cleared && now - x.at < 360) { const u = (now - x.at) / 360, top = x.kind === 'bar' ? ground - 23 : ground - (x.kind === 'tall' ? 24 : 16); for (let i = 0; i < 6; i++) px(i % 2 ? NEON[2] : WHITE, 1 - u, X + 9 + Math.cos(i * 1.05) * (4 + u * 14), top - 2 - Math.sin(i * 1.05) * u * 12 + u * u * 8, 2, 2); }
    }
    // the runner: running on the beat, or up in the air, or down sliding
    const a = S.act && t - S.act.at < .36 && t >= S.act.at - .05 ? S.act : null, crash = now - (S.crash || -1e9) < 260, body = crash ? RED : fev ? NEON[((now / 90) | 0) % 3] : NEON[0];
    const key = body.join(','); if (S.sprCol !== key) { S.sprCol = key; S.spr = { run: RUN.map(r => sprite(r, body)), jump: sprite(JUMP, body), slide: sprite(SLIDE, body) }; }
    const put = (s, X, Y) => q.drawImage(s, Math.round(X), Math.round(Y), s.width * Z, s.height * Z);
    if (a && a.kind === 'jump') { const u = clamp((t - a.at) / .36, 0, 1); put(S.spr.jump, runX - 7, ground - 14 - 30 * 4 * u * (1 - u)); }
    else if (a && a.kind === 'slide') put(S.spr.slide, runX - 9, ground - 6);
    else { const beat = S.src === 'map' && S.map && S.map.bpm ? 60 / S.map.bpm : S.live.ok ? S.live.P : .25, leg = Math.floor(t * 2 / beat) % 2; put(S.spr.run[leg], runX - 7, ground - 18 + (crash ? 2 : 0)); }
    px([0, 0, 0], .35, runX - 7, ground + 1, 16, 1);
    // the call, the combo
    const jd = now - P.judge.at, cxV = (vl + vr) / 2; if (jd < 520 && on() && !S.card) text(P.judge.t, runX + 4, ground - 52 - (jd < 80 ? 2 : 0), P.judge.c, P.judge.t === 'FEVER!!' ? 11 : 8);
    if (P.combo > 1 && !S.card) text(P.combo + ' COMBO', cxV, vt + (on() ? 17 : 6), P.combo > 9 ? NEON[1] : WHITE, 9);
    if (on() && now - S.hintAt < 6500 && U.touch) { text('TAP TO JUMP', cxV, (vt + S.slideY) / 2, WHITE, 6); text('SWIPE DOWN TO SLIDE', cxV, (vt + S.slideY) / 2 + 12, WHITE, 6); }
    // its life
    if (on()) { const lx = vl + 4, lw = Math.min(40, vr - vl - 8), y = Math.min(h - 3, ground + 6); px(WHITE, .4, lx, y, lw, 3); px(mixC([255, 90, 90], [130, 255, 140], P.life), 1, lx, y, Math.round(lw * P.life), 3); }
    if (S.src === 'map' && S.ch && S.ch.end) { px(WHITE, .3, vl + 2, h - 2, vr - vl - 4, 1); px(NEON[2], 1, vl + 2, h - 2, Math.round((vr - vl - 4) * clamp(t / (S.ch.end + 1), 0, 1)), 1); }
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
