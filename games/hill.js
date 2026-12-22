'use strict';
/* Bass Hills: drive a vehicle side on over a road made of the song that's on. Every kick is a bump, a hard kick after a pause is a
   kicker, a drop is a big jump (a cliff on Pro, a gap between roofs in the city), and the quiet parts roll. The road comes from the
   beat map when the player has one (music.map, music.t), laid out at the speed of a car going well, so that driving well puts you
   on the bumps on the beat; without a map it follows the tempo of the live kicks.
   Drive: as far as you can in one tank (cans and checkpoints refill it); a hit on the head, a fall or a dry tank ends the run.
   Coins, flips, big air, wheelies, close calls and gaps pay; coins buy vehicles, upgrades and worlds (HillGarage), and each world
   has missions. Races: against the computer (or a Cup of three), two players on one phone, your best run's ghost, a friend's phone.
   The odd modes: Cake on the roof (five layers that slide off if you drive like a brute), Runaway boulder (it rolls after you, faster
   and faster) and Waves in the road (every kick sends one down the road behind you, to ride or to bounce over).
   Pieces: hill-kit (data, saves), hill-road (road, physics), hill-cars, hill-art (pictures), hill-garage; needs games/parlor.js. */
const Hill = (() => {
const { table } = Parlor;
const K = HillKit, R = HillRoad, { clamp, mix, rng, tm, num, keep } = K, { CHL, hAt, slopeAt } = R;
const CHN = ['easy', 'normal', 'hard', 'pro'], DRIVE = 6000, X0 = 4;
/* the computer: how much gas, how fast it likes to go, how well it lands, how often it gets one wrong (a second) */
const CPU = { easy: { thr: .78, vmax: 15, k: 1.3, err: .35 }, normal: { thr: .92, vmax: 19.5, k: 2.1, err: .14 }, hard: { thr: 1, vmax: 30, k: 3.1, err: .04 } };
const PAY = { easy: 60, normal: 120, hard: 250 }, CUP = { easy: 300, normal: 600, hard: 1200 };
const MODES = [['road', 'The open road', 'Hills, jumps and coins, as the song goes'], ['cake', 'Cake on the roof', 'Five layers. Drive gently or they slide off'], ['boulder', 'Runaway boulder', 'It rolls after you, faster and faster'], ['wave', 'Waves in the road', 'Every kick sends a wave under you. Ride it']];
const HOW = { goal: 'Drive as far as you can on one tank, or race to the flag. The road is made from the song.',
  keys: [['→ or D', 'Gas. Space, W and ↑ too'], ['← or A', 'Brake, then back up. S and ↓ too'], ['→ in the air', 'Tips the nose up'], ['← in the air', 'Tips the nose down']],
  mouse: [['Hold the right side', 'Gas'], ['Hold the left side', 'Brake, then back up']],
  touch: [['Hold the right side', 'Gas. In the air: nose up', 'hold'], ['Hold the left side', 'Brake. In the air: nose down', 'hold']],
  two: { keys: [['A D', 'Player 1: brake and gas'], ['← →', 'Player 2: brake and gas']], touch: [['Your own half', 'Its right side is gas, its left side brakes', 'hold']] },
  tips: ['Land on both wheels, along the slope. Never on your head.', 'Red cans and checkpoints fill the tank.', 'Flips, long jumps and wheelies pay coins. Coins buy vehicles, upgrades and worlds in the Garage.', 'Let go of the gas when the nose climbs too far.'] };
/* the boulder: how fast it sets off and how much it gains each second, by challenge; and how high the waves are */
const ROCK = [[5, .03], [7.5, .04], [9, .05], [9, .06]], ROCKR = 2.3, WAVE = [.6, .8, .95, 1.1], WAVEW = 3.4;
const cap = s => s[0].toUpperCase() + s.slice(1);
const CSS = '.parlor.hill.two.up .pa{top:50%;bottom:auto;translate:0 -50%}.parlor.hill.two:not(.up) .pa{right:auto;left:50%;top:50%;translate:-50% -50%;flex-direction:column}.parlor.hill.two:not(.up) .ht{bottom:auto;top:calc(var(--it,0px) + 92px)}.parlor.hill.up .ht{bottom:auto;top:calc(var(--it,0px) + 126px);max-width:calc(100% - 40px)}'
  + '.hst{display:flex;flex-wrap:wrap;gap:6px}.hst span{padding:5px 11px;border-radius:14px;background:rgba(255,255,255,.08);font-size:14px;display:flex;align-items:center;gap:6px}.hst i{width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#FFF3B0,#F2B728 55%,#A86A10)}'
  + '.hms{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:14px}.hms li{display:flex;gap:8px;align-items:center;color:var(--pt2)}.hms li:before{content:"";flex:0 0 12px;height:12px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.35)}.hms li.ok:before{background:#7ED37A;box-shadow:none}.hms li b{margin-left:auto;color:#F2C94C;font-weight:700}.hms li.ok b{color:#7ED37A}.hres{color:inherit!important;font-weight:600}';

function create(o) {
  const S = { T: null, W: K.WORLDS[0], P: K.load(), cars: [], ghost: null, rec: [], views: [], cams: [], fx: [], pops: [], phase: 'auto', sub: '', next: '', cup: null, t: 0, count: 0, map: null, mt: 0, beat: [], bpm: 120, kick: 0, wind: 0, windT: 0, pal: null, palT: 0, palW: '', VW: 0, VH: 0, k: 0, keys: {}, ptr: new Map(), barT: 0, barTxt: '', sendT: 0, far: null, res: null, earn: 0, race: 0, md: 'road', rock: null, wv: [], bits: [], shake: 0, long: 0, far0: 0 };
  const def = {
    id: 'hill', name: 'Bass Hills', solo: 'Drive: as far as you can', cpu: 'Race the computer:', practice: 'Practice, no limit', two: 'Two players here', friend: true, modes: MODES, how: HOW,
    get pad() { return U && U.mode === 'two' && !U.net ? { 14: 'a', 6: 'a', 1: 'a', 2: 'a', 15: 'd', 7: 'd', 0: 'd' } : { 1: 'ArrowLeft', 2: 'ArrowLeft' }; }, pad2: { 14: 'ArrowLeft', 6: 'ArrowLeft', 1: 'ArrowLeft', 2: 'ArrowLeft', 15: 'ArrowRight', 7: 'ArrowRight', 0: 'ArrowRight' },
    colors: { pac: '#FFB23F', pon: '#2A1400', pbg: '18,22,30', pt2: '#C4C9D2' },
    challenge: 'Easy has gentle hills and a big tank; Hard is steeper, with less fuel; Pro turns drops into cliffs, with wind and a heavier load.',
    motion: 'Tilt the phone to lean in the air.',
    note: why => note(why), get extra() { return extra(); }, press: k => press(k),
    start: mode => begin(mode), stop: () => end(), key: e => key(e, true), over: () => S.phase === 'over', win: () => S.won,
  };
  let U = null; U = table(o, def); if (!U) return null;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const cv = K.mk(1, 1); U.root.insertBefore(cv, U.$('.pb')); const g = cv.getContext('2d'), A = HillArt.make();
  const on = () => U.mode !== 'auto', L = () => CHL[S.T ? S.T.ci : on() ? U.ch() : 1], human = c => c.kind === 'you' || c.kind === 'two';

  /* ---------- the menu: what you have, where you drive, the missions there ---------- */
  function note(why) {
    const p = S.P = K.load(), v = K.veh(p.veh), w = K.world(p.world), md = U ? U.mod : 'road', far = md === 'road' ? p.best[w.id] : +keep.get(farKey(md)) || 0, ms = (md === 'road' && K.MIS[w.id] || []).map((m, i) => `<li class="${p.done[w.id + i] ? 'ok' : ''}">${m[2]}<b>${p.done[w.id + i] ? 'Done' : '+' + num(m[3])}</b></li>`).join('');
    const res = why === 'again' && S.res ? `<p class="hres">${S.res}</p>` : '<p>Every kick of the song is a bump in the road, every drop a jump. Coins, flips and big air pay for new vehicles, upgrades and worlds.</p>';
    return `${res}<div class="hst"><span><i></i>${num(p.coins)}</span><span>${v.name}</span><span>${w.name}${far ? ' · best ' + num(far) + ' m' : ''}</span></div>${ms ? `<ul class="hms">${ms}</ul>` : ''}`;
  }
  function extra() {
    const lv = cap(U.level), c = S.cup && S.cup.i < 3 && S.cup.res == null ? S.cup : null;
    return `<div class="lv"><button type="button" data-do="garage">Garage</button><button type="button" data-do="worlds">Worlds</button></div>${U && U.mod !== 'road' ? '' : `${c ? `<button type="button" data-do="cupnext" class="go">Next Cup race (${c.i + 1} of 3)</button>` : ''}<button type="button" data-do="trial" class="mo">Time trial<small>Race the ghost of your best run</small></button><button type="button" data-do="cup" class="mo">Cup at ${lv}<small>Three races against the computer, in your worlds</small></button>`}`;
  }
  function press(k) {
    if (k === 'garage' || k === 'worlds') { U.snd.wake(); HillGarage.open(U.root, { tab: k === 'worlds' ? 'worlds' : 'cars', snd: U.snd, onClose: p => { S.P = p; S.pal = null; if (!on()) S.cars = []; U.menu(on() ? 'again' : undefined); } }); }
    else if (k === 'trial') { S.next = 'trial'; U.start('solo'); }
    else if (k === 'cup') { S.next = 'cup'; S.cup = null; U.start('cpu', U.level); }
    else if (k === 'cupnext') { S.next = 'cup'; U.start('cpu', S.cup.lvl); }
  }

  /* ---------- the song, and a road made of it ---------- */
  function song(m, dt) {
    S.kick = m.kick || 0; S.mt = m.t; S.map = m.map && m.map.notes && m.map.notes.length && m.t != null && m.synced !== false ? m.map : null;
    S.t += dt; if (m.onKick) { S.beat.push(S.t); if (S.beat.length > 12) S.beat.shift(); const d = []; for (let i = 1; i < S.beat.length; i++) { let x = S.beat[i] - S.beat[i - 1]; while (x > 1.05) x /= 2; if (x > .27) d.push(x); } if (d.length > 2) { d.sort((a, b) => a - b); S.bpm = 60 / d[d.length >> 1]; } }
  }
  function road(ci, wid, drive, seed, ev) {
    seed = seed || (Math.random() * 1e9) | 0; const Rn = rng(seed ^ 0x5bd1e995), len = drive ? DRIVE : CHL[ci].len, w = K.world(wid);
    if (!ev) ev = R.eventsOf(S.map, S.map ? +S.mt + 3 : 0, CHL[ci], Rn, S.map && S.map.bpm || S.bpm, len + 280);
    S.W = w; S.T = R.build({ seed, ev, ci, w, len, drive }); return S.T;
  }
  const myV = () => { const p = S.P; return K.tuned(K.veh(p.veh), p.up[p.veh]); };
  const make = (kind, ci, V) => { const c = R.car(kind, V || myV(), ci, X0, S.T); c.earn = 0; c.hb = [0, 0, 0, 0]; c.lv = [0, 0]; return c; };

  /* ---------- starting, driving, ending ---------- */
  const names = () => U.who.map(w => w.name), farKey = md => 'loudbox-hill-far-' + md + '-' + CHN[U ? U.ch() : 1], farBest = () => S.md === 'road' ? S.P.best[S.W.id] : S.far0 || 0;
  function begin(mode) {
    S.P = K.load(); const ci = U.ch(), sub = mode === 'solo' ? (S.next === 'trial' ? 'trial' : 'drive') : mode === 'cpu' ? (S.next === 'cup' ? 'cup' : 'race') : U.net ? 'friend' : 'two'; S.next = ''; S.sub = sub; S.md = sub === 'trial' || sub === 'cup' ? 'road' : U.run || 'road'; S.far0 = +keep.get(farKey(S.md)) || 0; S.rock = null; S.wv = []; S.bits = []; S.shake = 0; S.long = 0;
    if (sub === 'cup' && !S.cup) { const op = K.WORLDS.filter(w => S.P.worlds[w.id]).map(w => w.id), cur = S.P.world, rest = op.filter(w => w !== cur).sort(() => Math.random() - .5), ws = [cur].concat(rest); while (ws.length < 3) ws.push(ws[ws.length % op.length]); S.cup = { i: 0, wins: [], worlds: ws.slice(0, 3), lvl: U.level, earn: 0, res: null }; }
    if (sub !== 'cup') S.cup = null;
    S.res = null; S.fx = []; S.pops = []; S.ptr.clear(); S.keys = {}; S.rec = []; S.far = null; S.earn = 0; S.firstAt = 0;
    if (!U.guest) road(ci, sub === 'cup' ? S.cup.worlds[S.cup.i] : S.P.world, sub === 'drive');
    const V = myV(); S.cars = mode === 'cpu' ? [make('you', 0, V), make('cpu', 2, V)] : mode === 'two' && !U.net ? [make('two', 0, V), make('two', 1, V)] : U.net ? [make('you', U.guest ? 1 : 0, V)] : [make('you', 0, V)];
    if (U.net) S.far = { kind: 'far', ci: U.guest ? 0 : 1, V: K.veh(S.farV || 'rattler'), p: [X0, hAt(S.T, X0) + 1], v: [0, 0], a: 0, d: 0, fuel: 1, fin: 0, out: 0, crash: 0, wh: [{ ang: 0, cmp: 0 }, { ang: 0, cmp: 0 }], tp: null, seen: 0, got: new Set(), cans: new Set(), hb: [0, 0, 0, 0] };
    if (S.md === 'cake') for (const c of S.cars.concat(S.far ? [S.far] : [])) bake(c, 5); if (S.md === 'boulder') S.rock = { r: ROCKR, x: X0 - 26, y: hAt(S.T, X0 - 26) + ROCKR, vy: 0, v: 0, a: 0 };
    if (S.md !== 'road' && sub !== 'friend') U.say({ cake: 'Keep the cake on the roof', boulder: 'Don’t let it catch you', wave: 'Every kick is a wave' }[S.md], 2400);
    const b = best(); S.ghost = sub === 'trial' && b && b.g && b.g.length > 4 ? b : null;
    S.phase = 'count'; S.count = 3.2; S.race = 0; S.cams = []; U.root.classList.toggle('two', mode === 'two' && !U.net);
    if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() });
    if (sub === 'cup') U.say(`Cup race ${S.cup.i + 1} of 3 · ${S.W.name}`, 2200);
    U.hint(U.touch ? (mode === 'two' && !U.net ? 'Each of you holds your own half: the right side is gas, the left side brakes and backs up.' : 'Hold the right side for gas, the left side to brake and back up. In the air, gas tips the nose up and brake tips it down: land on your wheels, never on your head.') : mode === 'two' && !U.net ? 'Player 1: A brakes, D is gas. Player 2: the Left and Right arrows.' : 'Right arrow (or D, or Space) for gas, Left arrow (or A) to brake. In the air they tip the nose.');
    setTimeout(() => { if (S.phase === 'count') U.hint(''); }, 7000); bar(true);
  }
  function end() { S.phase = 'auto'; S.cars = []; S.md = 'road'; S.rock = null; S.wv = []; S.bits = []; S.far = null; S.ghost = null; S.ptr.clear(); S.keys = {}; U.root.classList.remove('two'); S.T = null; S.cams = []; S.res = null; S.pops = []; if (S.cup && S.cup.res != null) S.cup = null; }
  const bestKey = () => 'loudbox-hill-best-' + CHN[S.T ? S.T.ci : U.ch()] + (S.W.id === 'country' ? '' : '-' + S.W.id) + (S.md && S.md !== 'road' ? '-' + S.md : '');
  const best = () => { try { return JSON.parse(keep.get(bestKey()) || 'null'); } catch (e) { return null; } };
  const better = (a, b) => !b ? true : a.t && b.t ? a.t < b.t : a.t ? true : b.t ? false : a.d > b.d;
  const dist = c => Math.max(0, Math.round((c.best || c.p[0]) - X0));
  /* the coins of a run go into your purse at the end, with the bonuses: distance on a Drive, a win against the computer */
  function bank(extra) {
    const p = S.P = K.load(); let n = extra || 0; for (const c of S.cars) if (human(c)) n += c.earn; n = Math.round(n); p.coins += n; p.total += n;
    const you = S.cars[0], d = you ? dist(you) : 0, newW = []; if (S.sub === 'drive' && S.md === 'road' && d > p.best[S.W.id]) { p.best[S.W.id] = d; newW.push(...K.reach(p)); } K.save(p); S.earn = n; return newW;
  }
  function finish() {
    if (S.phase === 'over') return; S.phase = 'over'; const cs = S.cars.slice(); if (S.far) cs.push(S.far); const lay = c => c.cake ? c.cake.length : 0, score = c => c.fin ? 1e6 + lay(c) * 1e4 - c.fin : (c.kind === 'far' ? c.d : c.best - X0);
    const you = S.cars[0], d = dist(you); let bonus = 0, head = '', line = '';
    if (S.sub === 'drive') { const why = you.why || 'Out of fuel', was = S.md === 'road' ? K.load().best[S.W.id] : S.far0; if (S.md !== 'road' && d > was) keep.set(farKey(S.md), d); bonus = Math.floor(d / 10); const nw = bank(bonus); head = why; line = `${why} at ${num(d)} m${d > was ? ', your best here yet' : was ? ` (best ${num(was)} m)` : ''}. You earned ${num(S.earn)} coins` + (bonus ? ` (${num(bonus)} for the distance).` : '.') + (nw.length ? ` ${nw.map(w => w.name).join(' and ')} is open now!` : ''); }
    else if (cs.length < 2) { const run = { t: you.fin ? +you.fin.toFixed(2) : 0, d, g: S.rec, v: S.P.veh }, was = best(), nb = better(run, was); if (nb) keep.set(bestKey(), JSON.stringify(run)); bonus = nb && was ? 50 : 0; bank(bonus); head = you.fin ? 'Finish!' : you.why || 'Out of fuel'; line = (you.fin ? `To the flag in ${tm(you.fin)}` : `${head} at ${d} m`) + (nb ? ', your best yet' : was ? `. Your best: ${was.t ? tm(was.t) : was.d + ' m'}` : '') + `. +${num(S.earn)} coins.`; }
    else { const s = cs.map(score), w = s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1; S.won = w; const me = U.guest ? 1 : 0, mine = i => U.net ? (i === 0 ? me : 1 - me) : i, nm = i => U.who[i] ? U.who[i].name : i ? 'Player 2' : 'You', gap = cs[0].fin && cs[1].fin ? ` by ${Math.abs(cs[0].fin - cs[1].fin).toFixed(1)} s` : '', youWon = w === 0 && (S.cars[0].kind === 'you');
      if (youWon && (S.sub === 'race' || S.sub === 'cup')) bonus = PAY[U.level] || 100; else if (youWon && U.net) bonus = 100; if (S.sub === 'cup') { S.cup.wins.push(w === 0 ? 1 : 0); S.cup.i++; } bank(bonus);
      head = w < 0 ? 'Dead heat' : U.who[mine(w)] && U.who[mine(w)].you ? 'You win!' : `${nm(mine(w))} wins`; const lost = cs[1 - w], how = w < 0 ? '' : S.md === 'cake' && cs[0].fin && cs[1].fin ? (lay(cs[0]) === lay(cs[1]) ? ` with ${lay(cs[w])} layer${lay(cs[w]) === 1 ? '' : 's'} each` + gap : ` with ${lay(cs[w])} layer${lay(cs[w]) === 1 ? '' : 's'} of cake to ${lay(lost)}`) : S.md === 'boulder' && lost.flat ? ', and the boulder got the other one' : gap; line = (w < 0 ? 'A dead heat.' : (U.who[mine(w)] && U.who[mine(w)].you ? 'You won' : `${nm(mine(w))} won`) + how + '.') + ` +${num(S.earn)} coins` + (bonus ? ` (${num(bonus)} for the win).` : '.');
      if (S.sub === 'cup') { const c = S.cup, won = c.wins.reduce((a, b) => a + b, 0); c.earn += S.earn; if (c.i >= 3) { c.res = won >= 2; const cb = c.res ? CUP[c.lvl] || 500 : 0; if (cb) bank(cb); head = c.res ? 'Cup won!' : 'Cup over'; line = `${c.res ? 'You won the Cup' : 'The computer took the Cup'}, ${won} race${won === 1 ? '' : 's'} to ${3 - won}.` + (cb ? ` +${num(cb)} coins for the Cup.` : ''); } else line += ` Cup: ${won} of ${c.i} won so far.`; } }
    S.res = line; U.say(head, 2200, true); U.snd.tone(.06, 784, .2, { type: 'triangle' }); U.snd.tone(.05, 988, .2, { type: 'triangle', at: .12 }); U.snd.tone(.05, 1319, .35, { type: 'triangle', at: .24 }); bar(true); eng.off();
    setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 2600);
  }
  /* ---------- the controls ---------- */
  const GAS = [' ', 'ArrowRight', 'd', 'D', 'ArrowUp', 'w', 'W'], BRK = ['ArrowLeft', 'a', 'A', 'ArrowDown', 's', 'S'];
  function key(e, down) { if (!on()) return false; const k = e.key; if (!GAS.includes(k) && !BRK.includes(k)) return false; S.keys[k] = down; return true; }
  const up = e => { if (!cv.isConnected) { removeEventListener('keyup', up, true); removeEventListener('blur', blur); return; } if (S.keys[e.key]) S.keys[e.key] = false; }, blur = () => { S.keys = {}; S.ptr.clear(); };
  addEventListener('keyup', up, true); addEventListener('blur', blur);
  function zone(e) {   // which view a finger is in, and which pedal
    const r = cv.getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top;
    for (let i = 0; i < S.views.length; i++) { const v = S.views[i]; if (X < v.x || X >= v.x + v.w || Y < v.y || Y >= v.y + v.h) continue; const lx = v.rot ? v.w - (X - v.x) : X - v.x; return { v: i, gas: lx > v.w / 2 }; }
    return null;
  }
  cv.addEventListener('pointerdown', e => { if (!on() || U.open() || S.phase === 'over') return; e.preventDefault(); U.snd.wake(); const z = zone(e); if (!z) return; S.ptr.set(e.pointerId, z); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } });
  cv.addEventListener('pointermove', e => { if (S.ptr.has(e.pointerId)) { const z = zone(e); if (z && z.v === S.ptr.get(e.pointerId).v) S.ptr.set(e.pointerId, z); } });
  const lift = e => S.ptr.delete(e.pointerId); cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  function inputs() {
    const two = S.cars.length === 2 && S.cars[1].kind === 'two', Kk = S.keys, any = ks => ks.some(k => Kk[k]);
    S.cars.forEach((c, i) => {
      if (!human(c)) return; let gas = 0, brk = 0;
      for (const z of S.ptr.values()) if (z.v === (two ? i : 0)) { if (z.gas) gas = 1; else brk = 1; }
      if (two) { if (i === 0) { if (Kk.d || Kk.D) gas = 1; if (Kk.a || Kk.A) brk = 1; } else { if (Kk.ArrowRight) gas = 1; if (Kk.ArrowLeft) brk = 1; } }
      else { if (any(GAS)) gas = 1; if (any(BRK)) brk = 1; }
      c.gas = S.phase === 'go' ? gas : 0; c.brk = S.phase === 'go' ? brk : 0; c.lean = U.motion.on && i === 0 && !two ? clamp(-U.motion.tilt[0] / 22, -1, 1) : 0;
    });
  }
  function brain(c, lv, dt) {   // the computer at the wheel
    const T = S.T, sp = Math.hypot(c.v[0], c.v[1]), th = c.think; th.t -= dt; if (th.t < 0) { th.t = 1; th.err = Math.random() < lv.err ? (Math.random() < .5 ? 1 : -1) : 0; }
    const air = c.air > .08, rel = c.a - Math.atan(slopeAt(T, c.p[0])), gap = T.gaps.find(q => q[0] > c.p[0] && q[0] - c.p[0] < 26), k = lv.k * 6.2 / c.V.air;
    if (air) { const tgt = Math.atan(slopeAt(T, c.p[0] + c.v[0] * .45)), e = c.a - tgt + th.err * .5, u = clamp(-e * k - c.w * .45 * 6.2 / c.V.air, -1, 1); c.gas = Math.max(0, u); c.brk = Math.max(0, -u); if (c.V.thrust && c.v[1] < -6) c.gas = Math.max(c.gas, .6); }
    else { const vm = lv.vmax * (S.md === 'cake' && c.kind === 'cpu' ? .72 : 1); c.gas = sp > (gap ? Math.max(vm, 17) : vm) * (c.V.vmax / 25) ? 0 : gap ? 1 : lv.thr * (S.md === 'cake' && c.kind === 'cpu' ? .8 : 1); c.brk = 0; if (rel > .62 && c.w > -.2) c.gas = 0; if (rel > .85) c.brk = .7; if (c.v[0] < -.5 && rel < .3) c.gas = 1; if (T.ceil && sp > 14 && !gap) c.gas = Math.min(c.gas, .5); }
    if (S.phase !== 'go' && c.kind !== 'auto') c.gas = c.brk = 0;
  }

  /* ---------- dust, splashes, sparks; the words that pop up ---------- */
  function fx(kind, W, k) {
    if (S.fx.length > 80) return; const rw = .4;
    if (kind === 'dust') S.fx.push({ k: 0, x: W.q[0] - .1, y: W.q[1] - rw * .8, vx: -1 - Math.random() * 2, vy: .6 + Math.random() * 1.2, t: 0, life: .7 + Math.random() * .4, r: (S.W.id === 'peaks' ? .3 : .22) + Math.random() * .18 });
    else if (kind === 'land') { for (let i = 0; i < 4; i++) S.fx.push({ k: 0, x: W.q[0] + (Math.random() - .5), y: W.q[1] - rw * .7, vx: (Math.random() - .5) * 4, vy: .8 + Math.random(), t: 0, life: .6, r: .25 + Math.random() * .2 }); S.landK = Math.max(S.landK || 0, k); }
    else if (kind === 'splash') S.fx.push({ k: 2, x: W.q[0], y: k, vx: W.u[0] * .3 + (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, t: 0, life: .7, r: .12 + Math.random() * .1 });
    else if (kind === 'bonk' || kind === 'crash') for (let i = 0; i < 10; i++) S.fx.push({ k: 1, x: W.q[0], y: W.q[1], vx: (Math.random() - .5) * 9, vy: Math.random() * 6, t: 0, life: .45 + Math.random() * .3, r: .1 });
    else if (kind === 'thud') S.thudK = Math.max(S.thudK || 0, k);
  }
  function pop(c, text, coins, col) { if (!human(c)) return; if (coins) c.earn += coins; S.pops.push({ c, text, sub: coins ? '+' + num(coins) : '', col: col || '#FFE58A', t: 0 }); if (S.pops.length > 5) S.pops.shift(); U.snd.tone(.035, 880, .1, { type: 'triangle' }); if (coins) U.snd.tone(.03, 1320, .12, { type: 'triangle', at: .07 }); }
  /* missions: counted for whoever drives on this phone, in the world of the run */
  function tally(c, key, val, max) {
    if (!human(c) || S.cars[0] !== c || U.free || S.md !== 'road') return; const st = c.st; st[key] = max ? Math.max(st[key] || 0, val) : val; const ms = K.MIS[S.W.id]; if (!ms) return; const p = S.P;
    ms.forEach((m, i) => { if (m[0] !== key || p.done[S.W.id + i] || st[key] < m[1]) return; const q = K.load(); q.done[S.W.id + i] = true; q.coins += m[3]; q.total += m[3]; K.save(q); S.P = q; S.pops.push({ c, text: 'Mission done!', sub: m[2] + ' · +' + num(m[3]), col: '#9CF09C', t: -.6 }); U.snd.tone(.05, 659, .15, { type: 'triangle' }); U.snd.tone(.05, 880, .15, { type: 'triangle', at: .12 }); U.snd.tone(.05, 1175, .3, { type: 'triangle', at: .24 }); });
  }
  /* ---------- stunts: flips counted from how far the body turned in the air, big air, wheelies, close calls, gaps ---------- */
  function stunts(c, dt) {
    const st = c.st, T = S.T; if (c.crash || c.fin || c.out) { st.rot = 0; st.airT = 0; st.wheel = 0; return; }
    if (!c.onG) { st.rot += c.w * dt; st.airT += dt; if (c.wh[0].on || c.wh[1].on) st.airT = 0; }
    else {
      if (st.airT > .25 || Math.abs(st.rot) > 4) {
        const n = Math.floor((Math.abs(st.rot) + .6) / 6.2832), back = st.rot > 0, rel = Math.abs(c.a - Math.atan(slopeAt(T, c.p[0])));
        if (n > 0) { const pay = (back ? 25 : 30) * n * n; pop(c, (n > 1 ? ['', '', 'Double ', 'Triple ', 'Quad '][Math.min(4, n)] : '') + (n > 1 ? (back ? 'back flip' : 'front flip') : back ? 'Back flip' : 'Front flip'), pay); st.flipB += back ? n : 0; st.flipF += back ? 0 : n; st.flips += n; tally(c, 'flipB', st.flipB); tally(c, 'flipF', st.flipF); tally(c, 'flips', st.flips); }
        if (st.airT > 1.2) { pop(c, `Big air ${st.airT.toFixed(1)} s`, Math.round(st.airT * 12)); } tally(c, 'air', st.airT, 1);
        if (rel > .95 && rel < 1.6 && st.airT > .4) { pop(c, 'Close call', 20); st.close++; tally(c, 'close', st.close); }
      }
      st.rot = 0; st.airT = 0;
    }
    const wl = c.wh[0].on && !c.wh[1].on && c.v[0] > 3; if (wl) st.wheel += dt; else { if (st.wheel > 1.2) { pop(c, `Wheelie ${st.wheel.toFixed(1)} s`, Math.round(st.wheel * 10)); tally(c, 'wheelie', st.wheel, 1); } st.wheel = 0; }
    for (let i = 0; i < T.gaps.length; i++) { const q = T.gaps[i]; if (c.p[0] > q[1] + 1.2 && !(c.gaps || (c.gaps = new Set())).has(i) && c.p[1] > hAt(T, q[1]) - 1) { c.gaps.add(i); if (c.p[0] < q[1] + 30) { pop(c, 'Gap cleared', 20); st.gaps++; tally(c, 'gaps', st.gaps); } } }
    if (T.ceil && !c.onG) { const H = c.V.head, hq = R.local(c, H[0], H[1]), room = R.cAt(T, hq[0]) - hq[1] - H[2]; if (room < .35 && room > 0 && !st.shave) { st.shave = 1; pop(c, 'Close shave', 15); st.close++; tally(c, 'close', st.close); } if (room > 1) st.shave = 0; }
  }
  /* ---------- each moment of a run: fuel, cans, coins, checkpoints, the flag, a crash or a fall ---------- */
  function live(c, dt) {
    const T = S.T, Lc = CHL[T.ci], drive = S.sub === 'drive' && human(c);
    if (c.crash) { c.crash += dt; if (c.crash > 1.5) { if (drive && !U.free) { c.out = S.race || .01; c.why = c.why || 'Head hit'; } else respawn(c); } return; }
    if (c.fin || c.out) return; c.best = Math.max(c.best, c.p[0]);
    if (S.phase === 'go' || c.kind === 'auto') c.fuel = U.free ? 1 : Math.max(0, c.fuel - dt / (Lc.fuel * c.V.tank) * (.5 + .5 * c.gas)); if (U.free) S.long = Math.max(S.long, c.p[0] - (c.from == null ? c.from = X0 : c.from));
    for (let i = 0; i < T.cans.length; i++) { const n = T.cans[i]; if (!c.cans.has(i) && Math.abs(n.x - c.p[0]) < 1.8 && Math.abs(n.y - c.p[1]) < 2.6) { c.cans.add(i); c.fuel = 1; if (human(c)) { c.st.lastCan = c.p[0]; U.snd.tone(.05, 523, .12, { type: 'triangle' }); U.snd.tone(.05, 784, .16, { type: 'triangle', at: .08 }); } } }
    for (let i = HillArt.from(T.coins, c.p[0] - 2); i < T.coins.length; i++) { const n = T.coins[i]; if (n.x > c.p[0] + 2) break; if (c.got.has(i)) continue; if (Math.abs(n.x - c.p[0]) < 1.3 && Math.abs(n.y - c.p[1] - .2) < 1.2) { c.got.add(i); c.coins += n.v; if (human(c)) { c.earn += n.v; c.st.coins += n.v; tally(c, 'coins', c.st.coins); U.snd.tone(.03, n.v >= 25 ? 1568 : 1319, .08, { type: 'triangle' }); U.snd.tone(.025, n.v >= 25 ? 2093 : 1760, .1, { type: 'triangle', at: .05 }); } } }
    for (const x of T.checks) if (c.p[0] > x && !(c.chk || (c.chk = new Set())).has(x)) { c.chk.add(x); c.fuel = 1; const more = c.cake && c.cake.length < 5; if (more) bake(c, c.cake.length + 1); pop(c, more ? 'Checkpoint, and a new layer' : 'Checkpoint', 50, '#8FD8FF'); }
    if (human(c)) { tally(c, 'dist', dist(c), 1); if (!c.cans.size) tally(c, 'dry', dist(c), 1); }
    if (T.gaps.length && c.p[1] < hAt(T, c.p[0]) - 3.5 && T.gaps.some(q => c.p[0] > q[0] - 1 && c.p[0] < q[1] + 1)) { if (drive && !U.free) { c.out = S.race || .01; c.why = 'Fell'; U.snd.noise(.1, 400, .5, { type: 'lowpass', to: 60 }); } else { c.crash = 1e-6; c.fall = 1; } return; }
    if (!T.drive && c.p[0] >= T.len + X0) { c.fin = S.race; if (human(c)) U.snd.tone(.05, 988, .25, { type: 'triangle' }); return; }
    if (c.fuel <= 0) { if (c.p[0] > (c.dryX || -1e9) + .5) { c.dryX = c.p[0]; c.still = 0; } else c.still += dt; if (c.still > 3) { c.out = S.race || .01; c.why = 'Out of fuel'; } } else { c.still = 0; c.dryX = -1e9; }
  }
  function respawn(c) {
    const T = S.T, gp = T.gaps.find(q => c.p[0] > q[0] - 8 && c.p[0] < q[1] + 2), x = gp ? gp[0] - 22 : Math.max(X0, Math.min(c.best, c.p[0]) - 3), n = R.car(c.kind, c.V, c.ci, x, T);
    for (const k of ['fuel', 'best', 'coins', 'got', 'cans', 'think', 'earn', 'st', 'chk', 'gaps']) n[k] = c[k]; n.hb = [0, 0, 0, 0]; n.lv = [0, 0]; const ck = c.cake; Object.assign(c, n); c.crash = 0; c.fall = 0; if (ck) bake(c, U.free ? 5 : Math.max(ck.length, 1)); c.from = x;
  }
  /* ---------- the cake: each layer slides on the one under it, held by its icing; past its edge it goes, with all above it ---------- */
  const rack = V => { if (V.kind === 'bike') return [-.62, .92]; const t = Math.max(...V.hull.map(h => h[1])), p = V.hull.filter(h => h[1] > t - .01); return [p.reduce((a, h) => a + h[0], 0) / p.length, Math.max(t, V.head[1] + V.head[2]) + .13]; };
  function bake(c, n) { c.cake = c.cake || []; while (c.cake.length > n) c.cake.pop(); while (c.cake.length < n) c.cake.push({ x: 0, v: 0, i: c.cake.length, y: 0, s: .5 }); c.push = 0; }
  function drop(c, j) {   // from layer j up
    const V = c.V, [rx, ry] = rack(V), ca = Math.cos(c.a), sa = Math.sin(c.a); let off = 0; c.cake.forEach((l, i) => { off += l.x; if (i < j) return; const lx = rx + off, ly = ry + .05 + i * HillCars.CAKEH; S.bits.push({ i: l.i, x: c.p[0] + lx * ca - ly * sa, y: c.p[1] + lx * sa + ly * ca, vx: c.v[0] + l.v * 1.2, vy: c.v[1] + 1.2 + Math.random(), a: c.a, w: -Math.sign(l.x || l.v || 1) * (2 + Math.random() * 3), t: 0 }); }); c.cake.length = j; if (S.bits.length > 24) S.bits.splice(0, S.bits.length - 24);
    if (human(c)) { pop(c, j ? `${j} layer${j === 1 ? '' : 's'} left` : 'The cake is gone', 0, '#FFB3CC'); U.snd.noise(.07, 900, .16, { type: 'lowpass', to: 160 }); if (U.touch && navigator.vibrate) navigator.vibrate(18); }
  }
  function cakeTick(c, dt, lx, ly) {
    if (c.crash) { if (c.cake.length && !c.spilt) { c.spilt = 1; drop(c, Math.max(0, S.sub === 'drive' ? 0 : c.cake.length - 2)); } return; } c.spilt = 0; if (c.fin || c.out || !c.cake.length) return;
    const g0 = S.W.g, soft = c.kind === 'cpu' ? { easy: .85, normal: .55, hard: .38 }[U.level] || .55 : [.46, .62, .8, .95][S.T.ci], lat = clamp(-lx - g0 * Math.sin(c.a), -26, 26), up = ly + g0 * Math.cos(c.a); c.push = c.push * (1 - Math.min(1, dt * 14)) + lat * Math.min(1, dt * 14);
    for (let i = 0; i < c.cake.length; i++) {
      const l = c.cake[i], lim = HillCars.CAKEW(i) * .4; l.v += (c.push * (.72 + i * .16) * soft - 34 * l.x - 5.2 * l.v) * dt; if (up > 45) l.v += (l.x >= 0 ? 1 : -1) * Math.min(1.1, (up - 45) * .006) * soft; l.x += l.v * dt; l.s += ((up > 30 ? -.9 : 0) - l.y * 160 - l.s * 12) * dt; l.y = clamp(l.y + l.s * dt, -.12, .12);
      if (Math.abs(l.x) > lim || up < -5 && Math.cos(c.a) < 0) { if (i || Math.abs(l.x) > lim) { drop(c, i); break; } }
    }
    if (!c.cake.length && S.sub === 'drive') { if (U.free) { c.again = 2; } else { c.out = S.race || .01; c.why = 'No cake left'; } }
  }
  /* ---------- the boulder: always at the heels of whoever is last, and it gains with time; it drops off crests and thuds down ---------- */
  function rockTick(dt) {
    const q = S.rock, T = S.T; if (!q) return; if (S.phase === 'go' || S.phase === 'over') { const kk = Math.pow(S.W.g / K.WORLDS[0].g, .4) * (T.ceil ? .86 : 1), [v0, up] = ROCK[T.ci].map(v => v * kk); q.v = S.phase === 'over' ? Math.max(0, q.v - 8 * dt) : (v0 + up * S.race + clamp((Math.min(1e9, ...S.cars.filter(c => !c.out && !c.fin).map(c => c.p[0])) - q.x - 6) * .9, 0, 14)) * Math.min(1, S.race / 1.5); q.x += q.v * dt; q.a += q.v / q.r * dt; }
    const gap = T.gaps.find(p => q.x > p[0] - 1 && q.x < p[1] + 1); let y; if (gap) y = mix(hAt(T, gap[0] - 1.2), hAt(T, gap[1] + 1.2), clamp((q.x - gap[0]) / (gap[1] - gap[0]), 0, 1)) + q.r; else { y = -1e9; for (let d = -.95; d < .96; d += .19) y = Math.max(y, hAt(T, q.x + d * q.r) + q.r * Math.sqrt(1 - d * d)); }
    q.vy -= S.W.g * dt; q.y += q.vy * dt; if (q.y <= y) { const vn = (y - q.y) / Math.max(dt, .004); if (q.vy < -3.4) { S.shake = Math.min(1, -q.vy / 14); const near = clamp(1 - Math.abs(q.x - S.cars[0].p[0]) / 34, 0, 1); if (near) { U.snd.noise(.1 * near, 110, .26, { type: 'lowpass', to: 45 }); if (U.touch && navigator.vibrate && near > .6) navigator.vibrate(15); } for (let i = 0; i < 7; i++) S.fx.push({ k: 0, x: q.x + (Math.random() - .5) * 3, y: y - q.r + .2, vx: (Math.random() - .5) * 7, vy: 1 + Math.random() * 2, t: 0, life: .9, r: .35 + Math.random() * .35 }); } q.y = y; q.vy = Math.min(vn, q.v * .55) * .5; if (q.v > 2 && Math.random() < dt * 14) S.fx.push({ k: 0, x: q.x - q.r * .6, y: y - q.r + .15, vx: -1 - Math.random() * 2, vy: .8 + Math.random(), t: 0, life: .8, r: .28 + Math.random() * .25 }); }
    if (S.phase !== 'go') return;
    for (const c of S.cars) { if (c.fin || c.out || c.kind === 'auto') continue; const dx = c.p[0] - q.x; if (dx > q.r + .9 || c.p[1] - q.y > q.r + .7) continue; if (dx < -q.r - 2 && c.p[1] > q.y) continue;
      if (U.free) { q.x = c.p[0] - 34; q.vy = 0; q.y = hAt(T, q.x) + q.r; S.race = Math.max(0, S.race - 25); pop(c, 'Caught. It gives you a head start', 0, '#FF9A7A'); c.from = c.p[0]; continue; }
      c.out = S.race || .01; c.flat = .001; c.why = 'Flattened'; c.v = [0, 0]; c.w = 0; if (human(c)) { U.snd.noise(.16, 260, .5, { type: 'lowpass', to: 60 }); U.snd.tone(.07, 70, .4, { to: 34 }); if (S.sub !== 'drive') S.pops.push({ c, text: 'Flattened!', sub: '', col: '#FF9A7A', t: 0 }); } }
  }
  /* ---------- the waves: each kick sets one off behind you; the road is lifted as it runs along ---------- */
  function waveTick(m, dt) {
    if (S.md !== 'wave' || !S.T) return; const T = S.T; if (!T.h0) { T.h0 = T.h.slice(); T.vis0 = T.vis.slice(); T.was = null; } S.quiet = m.onKick ? 0 : (S.quiet || 0) + dt;
    if (S.phase === 'go' && (m.onKick || S.quiet > 1.6) && !(S.wv.length && S.wv[S.wv.length - 1].t < .32)) { S.quiet = 0; const cs = S.cars.filter(c => !c.out && !c.fin); if (cs.length) { const back = Math.min(...cs.map(c => c.p[0])), v = Math.max(...cs.map(c => c.v[0]), 4); S.wv.push({ x: back - 9, v: v + 7.5, t: 0, A: WAVE[T.ci] * Math.min(1, S.W.g / K.WORLDS[0].g * 1.15) * (m.onKick ? .8 + .3 * Math.min(1, m.kick || .6) : .7) }); } }
    for (const w of S.wv) { w.t += dt; w.x += w.v * dt; w.a = w.A * Math.min(1, w.t / .4) * clamp((4.2 - w.t) / .8, 0, 1); } S.wv = S.wv.filter(w => w.t < 4.2);
    const X = i => i * R.DX - R.OFF, I = x => clamp(Math.floor((x + R.OFF) / R.DX), 0, T.n - 1); if (T.was) for (let i = T.was[0]; i <= T.was[1]; i++) { T.h[i] = T.h0[i]; T.vis[i] = T.vis0[i]; } T.was = null;
    for (const w of S.wv) { const a = I(w.x - WAVEW), b = I(w.x + WAVEW); T.was = T.was ? [Math.min(T.was[0], a), Math.max(T.was[1], b)] : [a, b]; for (let i = a; i <= b; i++) { const x = X(i), u = (x - w.x) / WAVEW; if (Math.abs(u) >= 1) continue; const y = w.a * calm(x) * Math.cos(u * Math.PI / 2) ** 2; T.h[i] += y; T.vis[i] += y; } }
  }
  /* the road lies still where you need a run-up: before a gap and just after it */
  const calm = x => { let k = 1; for (const q of S.T.gaps) { if (x < q[0] - 34) break; if (x < q[1] + 10) k = Math.min(k, x < q[0] ? clamp((q[0] - 26 - x) / 8, 0, 1) : clamp((x - q[1] - 3) / 7, 0, 1)); } return k; };
  const waveY = x => { let y = 0; for (const w of S.wv || []) { const u = (x - w.x) / WAVEW; if (Math.abs(u) < 1) y += w.a * Math.cos(u * Math.PI / 2) ** 2; } return y * (y ? calm(x) : 1); };
  const waveUp = x => { let y = 0; for (const w of S.wv) { const u = (x - w.x) / WAVEW; if (Math.abs(u) < 1) y += w.a * Math.PI / 2 / WAVEW * Math.sin(u * Math.PI) * w.v; } return y ? y * calm(x) : 0; };
  function bitsTick(dt) { for (const b of S.bits) { b.t += dt; if (b.lie) continue; b.vy -= S.W.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; const gy = hAt(S.T, b.x); if (b.y < gy + .08 && b.vy < 2) { b.lie = 1; b.sq = S.t; } } S.bits = S.bits.filter(b => b.t < 14); }

  function tick(dt) {
    const T = S.T; if (!T) return; const Lc = CHL[T.ci], W = S.W;
    S.windT += dt; S.wind = Lc.wind ? Lc.wind * (-.45 + .7 * Math.sin(S.windT * .31) + .3 * Math.sin(S.windT * 1.7)) : 0;
    if (S.phase === 'count') { const was = Math.ceil(S.count); S.count -= dt; const now = Math.ceil(S.count); if (now !== was && now > 0) U.snd.tone(.05, 660, .12, { type: 'triangle' }); if (S.count <= 0) { S.phase = 'go'; S.race = 0; U.snd.tone(.07, 990, .3, { type: 'triangle' }); } }
    if (S.phase === 'go') S.race += dt;
    inputs(); for (const c of S.cars) if (c.kind === 'cpu' || c.kind === 'auto' || S.bot) brain(c, CPU[c.kind === 'auto' ? 'normal' : U.level] || CPU.normal, dt);
    const n = Math.max(2, Math.ceil(dt / (1 / 540))), h = dt / n;
    for (const c of S.cars) { const E = { g: W.g, grip: W.grip, roll: W.roll, wind: S.wind, heavy: Lc.heavy, fx: human(c) || c.kind === 'auto' ? fx : (k, Wh, v) => k !== 'land' && k !== 'bonk' && fx(k, Wh, v), lift: S.md === 'wave' && S.wv.length ? waveUp : null }; const vx = c.v[0], vy = c.v[1];
      for (let i = 0; i < n; i++) R.step(c, T, h, E); for (const Wh of c.wh) Wh.ang += Wh.s * dt; live(c, dt); stunts(c, dt);
      const ax = (c.v[0] - vx) / dt, ay = (c.v[1] - vy) / dt, ca = Math.cos(c.a), sa = Math.sin(c.a), lx = ax * ca + ay * sa, ly = -ax * sa + ay * ca, hb = c.hb;   /* the head lags the body, on a spring */
      hb[2] += (-260 * hb[0] - 18 * hb[2] - clamp(lx, -60, 60) * .9) * dt; hb[3] += (-260 * hb[1] - 18 * hb[3] - clamp(ly, -60, 60) * .9) * dt; hb[0] = clamp(hb[0] + hb[2] * dt, -.07, .07); hb[1] = clamp(hb[1] + hb[3] * dt, -.07, .07); if (c.cake) { cakeTick(c, dt, lx, ly); if (c.again && (c.again -= dt) <= 0) { c.again = 0; bake(c, 5); } } }
    rockTick(dt); if (S.bits.length) bitsTick(dt); S.shake = Math.max(0, (S.shake || 0) - dt * 3);
    if (T.rocks.length) R.rocks(T, dt, S.cars, { g: W.g, fx });
    if (S.landK) { if (S.landK > 6) { U.snd.noise(.05 + .02 * Math.min(4, S.landK - 6), 180, .18, { type: 'lowpass', to: 70 }); U.snd.tone(.05, 70, .16, { to: 45 }); if (U.touch && navigator.vibrate && on()) navigator.vibrate(12); } S.landK = 0; }
    if (S.thudK) { U.snd.noise(.03 + .01 * Math.min(4, S.thudK), 120, .2, { type: 'lowpass', to: 50 }); S.thudK = 0; }
    for (const c of S.cars) if (c.crash && c.crash < .05 && !c.crashSaid) { c.crashSaid = 1; if (human(c)) { U.snd.noise(.14, 320, .4, { type: 'lowpass', to: 90 }); U.snd.tone(.06, 90, .3); if (U.touch && navigator.vibrate) navigator.vibrate(40); S.pops.push({ c, text: c.fall ? 'Fell!' : 'Helmet bonk!', sub: S.sub === 'drive' ? '' : 'back in a moment', col: '#FF9A7A', t: 0 }); } }
    for (const c of S.cars) if (!c.crash) c.crashSaid = 0;
    for (const p of S.fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.k ? -W.g : .4) * dt; p.vx *= 1 - 1.5 * dt; } S.fx = S.fx.filter(p => p.t < p.life);
    for (const p of S.pops) p.t += dt; S.pops = S.pops.filter(p => p.t < 1.6);
    if (S.far) farStep(dt);
    const me = S.cars.find(human); if (me && on() && S.phase !== 'over') eng.set(clamp(Math.abs(me.wh[0].s * me.V.rw) / me.V.vmax, 0, 1), me.gas && me.fuel > 0 ? 1 : 0, !me.crash && !me.out && !me.fin); else eng.off();
    if (S.phase === 'go') {
      const you = S.cars[0]; if (S.cars.length === 1 && !U.net) { S.recT = (S.recT || 0) - dt; if (S.recT <= 0 && !you.fin && !you.out) { S.recT = .25; S.rec.push(+Math.max(0, you.p[0] - X0).toFixed(1)); } }
      const racers = S.cars.concat(S.far ? [S.far] : []), cpu = S.cars.find(c => c.kind === 'cpu'), done = c => c.fin || c.out;
      if (cpu && S.md !== 'cake') { if (done(you) || cpu.fin) finish(); }
      else if (racers.every(done)) finish();
      else if (racers.length > 1 && racers.some(c => c.fin)) { if (!S.firstAt) S.firstAt = S.race; if (S.race - S.firstAt > (S.md === 'cake' ? 20 : 12)) { for (const c of racers) if (!done(c)) c.out = S.race; finish(); } }
      else if (S.far && done(you) && !S.far.tp && S.race > 30) { S.far.out = S.race; finish(); }
    }
    if (U.net && o.send) { S.sendT -= dt; if (S.sendT <= 0 && S.cars[0]) { S.sendT = .1; const c = S.cars[0]; o.send({ k: 'car', x: +c.p[0].toFixed(2), y: +c.p[1].toFixed(2), a: +c.a.toFixed(3), f: +c.fuel.toFixed(2), d: dist(c), fin: c.fin ? +c.fin.toFixed(2) : 0, out: c.out ? 1 : 0, cr: c.crash ? 1 : 0, v: S.P.veh, ck: c.cake ? c.cake.length : 0, fl: c.flat ? 1 : 0 }); } }
  }
  function farStep(dt) { const F = S.far; if (!F.tp) return; const k = 1 - Math.exp(-dt * 12), ox = F.p[0]; F.p[0] += (F.tp.x - F.p[0]) * k; F.p[1] += (F.tp.y - F.p[1]) * k; let da = F.tp.a - F.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; F.a += da * k; F.v = [(F.p[0] - ox) / dt, 0]; for (const W of F.wh) W.ang += (F.p[0] - ox) / F.V.rw; }
  /* ---------- the engine: a soft hum on its own little sound graph, its pitch following the wheels; it fades if the frames stop ---------- */
  const eng = (() => {
    let c = null, o1, o2, f, gn, last = 0, dog = 0; const lv = () => ({ soft: .45, full: 1, off: 0 })[U.snd.level] || 0;
    const off = () => { if (gn) gn.gain.setTargetAtTime(0, c.currentTime, .06); };
    return { off, set(rpm, gas, run) {
      if (!c) { if (!run || !lv()) return; try { c = new (window.AudioContext || window.webkitAudioContext)(); o1 = c.createOscillator(); o2 = c.createOscillator(); f = c.createBiquadFilter(); gn = c.createGain(); o1.type = 'triangle'; o2.type = 'sine'; f.type = 'lowpass'; f.Q.value = .7; gn.gain.value = 0; o1.connect(f); o2.connect(f); f.connect(gn); gn.connect(c.destination); o1.start(); o2.start(); } catch (e) { c = null; return; }
        dog = setInterval(() => { if (!cv.isConnected) { clearInterval(dog); try { c.close(); } catch (e) { /* closed */ } c = null; return; } if (performance.now() - last > 250) off(); }, 200); }
      if (c.state === 'suspended') c.resume().catch(() => {}); last = performance.now(); const t = c.currentTime, fr = 46 + 74 * rpm + 8 * gas;
      o1.frequency.setTargetAtTime(fr, t, .06); o2.frequency.setTargetAtTime(fr / 2, t, .06); f.frequency.setTargetAtTime(240 + 380 * rpm + 160 * gas, t, .08); gn.gain.setTargetAtTime(run ? (.03 + .035 * gas) * lv() : 0, t, .09);
    } };
  })();
  /* ---------- the views: one, or two side by side (one of them turned round when you sit across a phone from each other) ---------- */
  function views() {
    const W = S.VW, H = S.VH, two = S.cars.length === 2 && S.cars[1].kind === 'two';
    if (!two) return [{ x: 0, y: 0, w: W, h: H, rot: false, c: 0 }];
    if (H > W) { const h2 = Math.floor(H / 2); return [{ x: 0, y: h2, w: W, h: H - h2, rot: false, c: 0 }, { x: 0, y: 0, w: W, h: h2, rot: true, c: 1 }]; }
    const w2 = Math.floor(W / 2); return [{ x: 0, y: 0, w: w2, h: H, rot: false, c: 0 }, { x: w2, y: 0, w: W - w2, h: H, rot: false, c: 1 }];
  }
  function camera(i, v, c, dt) {
    const base = Math.min(v.w, v.h * 1.25) / (v.h > v.w ? 14.5 : 17) * (S.zoom || 1) * (c.V && c.V.kind === 'monster' ? .9 : 1) * (S.T && S.T.ceil ? 1.15 : 1) * (S.rock ? .78 : S.md === 'cake' ? .92 : 1), sp = c.v ? Math.hypot(c.v[0], c.v[1]) : 10, s = base / (1 + sp / 70), vx = c.v ? c.v[0] : 10;
    const ty = c.p[1] + (c.v ? c.v[1] * .08 : 0) + (S.T && S.T.ceil ? 1.2 : v.h * (v.h > v.w * 1.1 ? .2 : .1) / s);
    const tx = c.p[0] + v.w * (.5 - (vx >= -1 ? S.rock ? .52 : .34 : .6)) / s + vx * .18;
    let C = S.cams[i]; if (!C || Math.abs(C.x - tx) > 40 || C.T !== S.T) C = S.cams[i] = { x: tx, y: ty, s, T: S.T };
    const kx = 1 - Math.exp(-dt * 5), ky = 1 - Math.exp(-dt * 3.2); C.x += (tx - C.x) * kx; C.y += (ty - C.y) * ky; C.s += (s - C.s) * (1 - Math.exp(-dt * 1.5)); return C;
  }
  function sized() { const W = Math.round(U.G.W), H = Math.round(U.G.H), k = U.G.dpr || 1; if (W === S.VW && H === S.VH && k === S.k) return; S.VW = W; S.VH = H; S.k = k; cv.width = Math.round(W * k); cv.height = Math.round(H * k); A.k = k; A.reset(); }

  /* ---------- the picture ---------- */
  function draw(dt, tint) {
    sized(); if (!S.pal || S.palW !== S.W.id || (S.palT -= dt) <= 0) { S.palT = 30; const n = HillArt.palette(S.W, tint, S.tod); if (!S.pal || n.k !== S.pal.k || n.w !== S.pal.w || n.top.join() !== S.pal.top.join()) { S.pal = n; S.palW = S.W.id; } }
    S.views = views(); g.setTransform(1, 0, 0, 1, 0, 0);
    S.views.forEach((v, i) => {
      const c = S.cars[v.c] || S.cars[0]; if (!c) return; const C0 = camera(i, v, c, dt), sk = (S.shake || 0) * (S.rock ? clamp(1 - Math.abs(S.rock.x - c.p[0]) / 30, 0, 1) : 0) * .16, C = sk > .005 ? { ...C0, x: C0.x + Math.sin(S.t * 91) * sk, y: C0.y + Math.sin(S.t * 73) * sk } : C0, k = S.k;
      g.save(); if (v.rot) g.setTransform(-k, 0, 0, -k, (v.x + v.w) * k, (v.y + v.h) * k); else g.setTransform(k, 0, 0, k, v.x * k, v.y * k); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip();
      scene(v, C, S.pal, c); hud(v, c, i); g.restore();
    });
    if (S.views.length > 1) { g.setTransform(S.k, 0, 0, S.k, 0, 0); g.fillStyle = 'rgba(10,12,16,.9)'; const v = S.views[1]; if (v.rot) g.fillRect(0, v.h - 1.5, S.VW, 3); else g.fillRect(v.x - 1.5, 0, 3, S.VH); }
  }
  function scene(v, C, P, me) {
    const T = S.T, s = C.s, X = x => v.w / 2 + (x - C.x) * s, Y = y => v.h / 2 - (y - C.y) * s;
    g.drawImage(A.sky(v, P), 0, 0, v.w, v.h); A.strips(g, v, P, C, T ? hAt(T, 0) : 0);
    if (!T) return; const x0 = C.x - v.w / 2 / s - 2, x1 = C.x + v.w / 2 / s + 2;
    A.ground(g, v, C, T, P, X, Y, x0, x1); A.roadside(g, v, C, T, P, X, Y, x0, x1, S.kick, { drive: T.drive });
    if (on() && !T.drive) for (const [fx0, fin] of [[X0, false], [T.len + X0, true]]) if (fx0 > x0 - 4 && fx0 < x1 + 4) gate(X(fx0), Y(hAt(T, fx0)), s, fin ? 'fin' : 'start');
    for (const x of T.checks) if (x > x0 - 4 && x < x1 + 4) gate(X(x), Y(hAt(T, x)), s, me.chk && me.chk.has(x) ? 'passed' : 'check');
    if (T.drive && !U.free && farBest() > 20 && me === S.cars[0]) { const bx = farBest() + X0; if (bx > x0 - 2 && bx < x1 + 2) bestPost(X(bx), Y(hAt(T, bx)), s, farBest()); }
    A.things(g, C, T, P, X, Y, x0, x1); const wy = S.md === 'wave' ? waveY : () => 0;
    for (const b of S.bits || []) if (b.x > x0 - 1 && b.x < x1 + 1) { const L = HillCars.layer(b.i, s, S.k, b.lie), u = b.lie ? clamp((S.t - b.sq) / .25, 0, 1) : 1, gy = b.lie ? hAt(T, b.x) : b.y; g.save(); g.translate(X(b.x), Y(gy)); g.rotate(b.lie ? -Math.atan(slopeAt(T, b.x)) : -b.a); if (b.lie) g.scale(.7 + .3 * u + .18 * Math.sin(u * Math.PI), 1.5 - .5 * u); g.globalAlpha = clamp((14 - b.t) / 1.5, 0, 1); g.drawImage(L.c, -L.w * s / 2, -(L.h - .03) * s, L.w * s, L.h * s); g.restore(); }
    for (let i = 0; i < T.cans.length; i++) { const n = T.cans[i]; if (n.x < x0 || n.x > x1 || me.cans && me.cans.has(i)) continue; can(X(n.x), Y(n.y + wy(n.x) + .1 * Math.sin(S.t * 3 + i)), s); }
    const spin = Math.cos(S.t * 3.2); for (let i = HillArt.from(T.coins, x0); i < T.coins.length; i++) { const n = T.coins[i]; if (n.x > x1) break; if (me.got && me.got.has(i)) continue; coin(X(n.x), Y(n.y + wy(n.x)), s, spin, n.v); }
    if (S.ghost && S.phase !== 'auto') { const G = S.ghost.g, gi = Math.min(G.length - 1, S.race / .25), a = G[Math.floor(gi)] || 0, b = G[Math.ceil(gi)] || a, gx = X0 + a + (b - a) * (gi % 1); if (gx > x0 - 3 && gx < x1 + 3) { const V = K.veh(S.ghost.v || 'rattler'); g.globalAlpha = .38; vehicle({ V, p: [gx, hAt(T, gx) + V.rw + V.L0 - Math.min(V.mounts[0][1], V.mounts[1][1]) + .05], a: Math.atan(slopeAt(T, gx)), ci: 0, wh: [{ ang: gx / V.rw, cmp: .1 }, { ang: gx / V.rw, cmp: .1 }], hb: [0, 0] }, X, Y, s, true); g.globalAlpha = 1; } }
    const all = S.cars.concat(S.far ? [S.far] : []); for (const c of all) if (c !== me && c.p[0] > x0 - 3 && c.p[0] < x1 + 3) { shadow(c, X, Y, s); vehicle(c, X, Y, s); }
    shadow(me, X, Y, s); vehicle(me, X, Y, s);
    if (S.rock && S.rock.x > x0 - S.rock.r - 1) { const q = S.rock, gy = hAt(T, q.x), u = clamp(1 - (q.y - q.r - gy) / 4, .15, 1); g.fillStyle = `rgba(0,0,0,${.34 * u})`; g.beginPath(); g.ellipse(X(q.x), Y(gy) + .06 * s, q.r * .95 * s, .24 * s, -Math.atan(slopeAt(T, q.x)), 0, 7); g.fill(); A.boulder(g, q, P, X, Y, s); }
    const pf = A.puff(P), dr = A.water(P); for (const p of S.fx) { const u = p.t / p.life, px = X(p.x), py = Y(p.y);
      if (p.k === 1) { g.strokeStyle = `rgba(255,${200 - u * 120 | 0},90,${1 - u})`; g.lineWidth = .05 * s; g.beginPath(); g.moveTo(px, py); g.lineTo(px - p.vx * .03 * s, py + p.vy * .03 * s); g.stroke(); }
      else if (p.k === 2) { const r = p.r * s; g.globalAlpha = 1 - u; g.drawImage(dr, px - r, py - r, r * 2, r * 2); g.globalAlpha = 1; }
      else { const r = p.r * s * (1 + u * 1.6); g.globalAlpha = (1 - u) * .8; g.drawImage(pf, px - r, py - r, r * 2, r * 2); g.globalAlpha = 1; } }
    A.ceiling(g, v, C, T, P, X, Y, x0, x1); A.weather(g, v, P, C, S.t);
    if (S.wind) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const yy = (i * 97 + 30) % v.h, xx = v.w - ((S.t * 260 * -Math.sign(S.wind) + i * 173) % (v.w + 80) + v.w + 80) % (v.w + 80); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + 26, yy); g.stroke(); } }
    for (const p of S.pops) if (p.c === me && p.t > 0) { const u = p.t / 1.6, a = u < .1 ? u / .1 : u > .75 ? (1 - u) / .25 : 1, sz = Math.min(26, v.w / 16); g.globalAlpha = clamp(a, 0, 1); const i = S.pops.filter(q => q.c === me && q.t > 0).indexOf(p); label(v.w / 2, v.h * .3 - i * sz * 1.9 - u * 24, p.text, p.col, sz); if (p.sub) label(v.w / 2, v.h * .3 - i * sz * 1.9 - u * 24 + sz * .95, p.sub, '#F3F1EC', sz * .62); g.globalAlpha = 1; }
  }
  function shadow(c, X, Y, s) { const gy = hAt(S.T, c.p[0]), u = clamp(1 - (c.p[1] - gy - 1) / 6, 0, 1); if (u <= 0) return; g.fillStyle = `rgba(0,0,0,${.28 * u})`; g.beginPath(); g.ellipse(X(c.p[0]), Y(gy) + .05 * s, 1.5 * s * (1.2 - u * .2), .16 * s, 0, 0, 7); g.fill(); }
  /* a vehicle: what joins its wheels to it (springs you can see squeeze, a fork, arms, a track), the driver's head on its own spring,
     the body, the wheels */
  function vehicle(c, X, Y, s, ghost) {
    if (c.flat && !c.flatting) { c.flat = Math.min(1, c.flat + .09); const u = c.flat, gy = Y(hAt(S.T, c.p[0])), a = c.a; c.flatting = 1; g.save(); g.translate(X(c.p[0]), gy + .05 * s); g.rotate(-Math.atan(slopeAt(S.T, c.p[0]))); g.scale(1 + .22 * u, 1 - .8 * u); g.translate(-X(c.p[0]), -Y(c.p[1]) - .62 * s); c.a = a * (1 - u); vehicle(c, X, Y, s, true); g.restore(); c.a = a; c.flatting = 0; return; }
    const V = c.V, Cn = Math.cos(c.a), Sn = Math.sin(c.a), Cl = K.paint(V, c.ci), k = S.k, at = (lx, ly) => [c.p[0] + lx * Cn - ly * Sn, c.p[1] + lx * Sn + ly * Cn];
    const wq = j => c.wh[j].q || at(V.mounts[j][0], V.mounts[j][1] - V.L0 + (c.wh[j].cmp || 0)), q0 = wq(0), q1 = wq(1), wl = HillCars.wheel(V, s, k), line = (a, b, w, col) => { g.strokeStyle = col; g.lineWidth = w * s; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); };
    g.lineCap = 'round';
    if (V.link === 'shock' || V.link === 'none' || V.link === 'arm') for (const j of [0, 1]) { const m = at(V.mounts[j][0], V.mounts[j][1] + (V.link === 'arm' ? .15 : 0)), q = j ? q1 : q0;
      if (V.link === 'arm') { line(at(V.mounts[j][0] * .35, V.mounts[j][1] - .05), q, .11, '#2A2E35'); line(at(V.mounts[j][0] * .35, V.mounts[j][1] - .05), q, .06, '#8D949D'); }
      const n = 7, dx = q[0] - m[0], dy = q[1] - m[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l, w = V.link === 'none' ? .05 : .09; g.strokeStyle = V.link === 'none' ? '#3A3E46' : '#C8A23A'; g.lineWidth = .035 * s; g.beginPath(); g.moveTo(X(m[0]), Y(m[1]));
      for (let i = 1; i < n; i++) { const u = i / n, sg = i % 2 ? 1 : -1; g.lineTo(X(m[0] + dx * u + px * w * sg), Y(m[1] + dy * u + py * w * sg)); } g.lineTo(X(q[0]), Y(q[1])); g.stroke(); line(m, [mix(m[0], q[0], .45), mix(m[1], q[1], .45)], .05, '#2A2E35'); }
    if (V.link === 'bike') { const piv = at(-.1, .05), head = at(.44, .56); line(piv, q0, .13, '#2A2E35'); line(piv, q0, .08, '#6A7079'); line(head, q1, .1, '#2A2E35'); const mid = [mix(head[0], q1[0], .45), mix(head[1], q1[1], .45)]; line(head, mid, .075, '#C9CED6'); line(mid, q1, .085, '#3C4048'); const sh = at(-.42, .4); g.strokeStyle = '#C8A23A'; g.lineWidth = .03 * s; g.beginPath(); g.moveTo(X(sh[0]), Y(sh[1])); g.lineTo(X(mix(piv[0], q0[0], .55)), Y(mix(piv[1], q0[1], .55))); g.stroke(); }
    const hd = HillCars.head(V, Cl, s, k), hb = c.hb || [0, 0], hp = at(V.head[0] + hb[0], V.head[1] + hb[1]); if (!c.crash || ghost) g.drawImage(hd.c, X(hp[0]) - hd.R * s, Y(hp[1]) - hd.R * s, 2 * hd.R * s, 2 * hd.R * s);
    else { g.save(); g.translate(X(hp[0]), Y(hp[1])); g.rotate(-c.a + .6 * Math.sin(c.crash * 9)); g.drawImage(hd.c, -hd.R * s, -hd.R * s, 2 * hd.R * s, 2 * hd.R * s); g.restore(); }
    if (c.cake && !ghost) {   /* the cake stands on a tray over the driver, on four thin legs */
      const [rx, ry] = rack(V), legs = V.kind === 'bike' ? [[-.2, .42], [.22, .42]] : [[-.36, .5], [.36, .5]]; for (const [lx, d] of legs) { line(at(rx + lx, ry), at(rx + lx * 1.05, ry - d), .07, '#23262C'); line(at(rx + lx, ry), at(rx + lx * 1.05, ry - d), .035, '#AEB6C0'); }
      g.save(); g.translate(X(c.p[0]), Y(c.p[1])); g.rotate(-c.a); g.translate(rx * s, -ry * s); g.fillStyle = '#23262C'; g.beginPath(); g.ellipse(0, .015 * s, .63 * s, .075 * s, 0, 0, 7); g.fill(); g.fillStyle = '#D5DBE3'; g.beginPath(); g.ellipse(0, -.005 * s, .6 * s, .05 * s, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(-.24 * s, -.02 * s, .2 * s, .012 * s, 0, 0, 7); g.fill();
      let off = 0, up = .03; for (const l of c.cake) { off += l.x; const L = HillCars.layer(l.i, s, k), sq = 1 + l.y; g.save(); g.translate(off * s, -up * s); g.rotate(clamp(l.x * .35, -.2, .2)); g.scale(1 - l.y * .6, sq); g.drawImage(L.c, -L.w * s / 2, -(L.h - .03) * s, L.w * s, L.h * s); g.restore(); up += HillCars.CAKEH * sq; } g.restore(); }
    const b = HillCars.body(V, Cl, s, k); g.save(); g.translate(X(c.p[0]), Y(c.p[1])); g.rotate(-c.a); g.drawImage(b.c, -b.ox * s, -b.oy * s, b.w * s, b.h * s); g.restore();
    const wheelAt = (q, ang) => { g.save(); g.translate(X(q[0]), Y(q[1])); g.rotate(ang || 0); g.drawImage(wl.c, -wl.R * s, -wl.R * s, wl.R * s * 2, wl.R * s * 2); g.restore(); };
    if (V.kind === 'rover') { const m = [(q0[0] + q1[0]) / 2 + Sn * .02, (q0[1] + q1[1]) / 2]; line(at(0, V.mounts[0][1]), m, .08, '#3C4048'); wheelAt(m, c.wh[0].ang); }
    if (V.link === 'track') { const mq = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2 - .04], r = V.rw * 1.12; wheelAt(mq, c.wh[0].ang); wheelAt(q0, c.wh[0].ang); wheelAt(q1, c.wh[1].ang); const ang = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
      g.save(); g.lineJoin = 'round'; for (const [wd, col, dash] of [[.2, '#1A1C21', null], [.12, '#3C4048', [.16 * s, .12 * s]]]) { g.strokeStyle = col; g.lineWidth = wd * s; if (dash) { g.setLineDash(dash); g.lineDashOffset = c.wh[0].ang * V.rw * s; } g.beginPath(); g.moveTo(X(q0[0] + nx * r), Y(q0[1] + ny * r)); g.lineTo(X(q1[0] + nx * r), Y(q1[1] + ny * r)); g.arc(X(q1[0]), Y(q1[1]), r * s, -ang - Math.PI / 2, -ang + Math.PI / 2); g.lineTo(X(q0[0] - nx * r), Y(q0[1] - ny * r)); g.arc(X(q0[0]), Y(q0[1]), r * s, -ang + Math.PI / 2, -ang + Math.PI * 1.5); g.closePath(); g.stroke(); } g.setLineDash([]); g.restore(); }
    else { wheelAt(q0, c.wh[0].ang); wheelAt(q1, c.wh[1].ang); }
  }
  function gate(px, py, s, kind) {
    const H = 3.6 * s, w = 4.6 * s, fin = kind === 'fin', chk = kind === 'check' || kind === 'passed'; for (const dx of [-w / 2, w / 2]) { g.fillStyle = '#3B3F47'; g.fillRect(px + dx - .08 * s, py - H, .16 * s, H); g.fillStyle = '#9AA1AB'; g.fillRect(px + dx - .08 * s, py - H, .05 * s, H); }
    const bh = .55 * s, n = 12, cw = w / n; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { g.fillStyle = fin ? ((i + r) % 2 ? '#141414' : '#F6F6F2') : chk ? ((i + r) % 2 ? (kind === 'passed' ? '#5A7A8A' : '#2F8FD8') : '#F6F2E8') : ((i + r) % 2 ? '#F2A03A' : '#F6F2E8'); g.fillRect(px - w / 2 + i * cw, py - H + r * bh / 2, cw + .5, bh / 2 + .5); }
    g.strokeStyle = '#1A1A1A'; g.lineWidth = .04 * s; g.strokeRect(px - w / 2, py - H, w, bh);
    if (chk) { g.fillStyle = '#D8352A'; g.fillRect(px + w / 2 + .15 * s, py - .9 * s, .45 * s, .6 * s); g.fillStyle = '#2B2B2E'; g.fillRect(px + w / 2 + .25 * s, py - 1.05 * s, .2 * s, .15 * s); label(px, py - H - .45 * s, kind === 'passed' ? 'Checkpoint' : 'Checkpoint · fuel', '#F3F1EC', Math.max(11, .38 * s)); }
  }
  function bestPost(px, py, s, d) { g.fillStyle = '#E9E4DA'; g.fillRect(px - .05 * s, py - 2.6 * s, .1 * s, 2.6 * s); g.fillStyle = '#FFB23F'; g.beginPath(); g.moveTo(px + .05 * s, py - 2.6 * s); g.lineTo(px + 1.1 * s, py - 2.3 * s); g.lineTo(px + .05 * s, py - 2.0 * s); g.fill(); label(px + .2 * s, py - 3.0 * s, 'Best ' + num(d) + ' m', '#FFE58A', Math.max(11, .36 * s)); }
  function can(px, py, s) {
    const w = .52 * s, h = .66 * s; g.fillStyle = '#7A1712'; g.beginPath(); g.roundRect ? g.roundRect(px - w / 2, py - h / 2, w, h, .07 * s) : g.rect(px - w / 2, py - h / 2, w, h); g.fill();
    g.fillStyle = '#D8352A'; g.beginPath(); g.roundRect ? g.roundRect(px - w / 2, py - h / 2, w * .78, h * .94, .07 * s) : g.rect(px - w / 2, py - h / 2, w * .78, h * .94); g.fill();
    g.strokeStyle = '#8E1D16'; g.lineWidth = .045 * s; g.beginPath(); g.moveTo(px - w * .32, py - h * .3); g.lineTo(px + w * .2, py + h * .32); g.moveTo(px + w * .2, py - h * .3); g.lineTo(px - w * .32, py + h * .32); g.stroke();
    g.fillStyle = '#2B2B2E'; g.fillRect(px - w * .3, py - h * .66, w * .55, h * .16); g.fillStyle = '#C9C2B4'; g.fillRect(px + w * .1, py - h * .72, w * .22, h * .2);
  }
  function coin(px, py, s, spin, v) {   // 5: a small coin, 10: a big one, 25: a gem
    if (v >= 25) { const r = .38 * s, w = r * Math.max(.3, Math.abs(spin)); g.fillStyle = '#1C7F86'; g.beginPath(); g.moveTo(px, py - r); g.lineTo(px + w, py - r * .2); g.lineTo(px, py + r); g.lineTo(px - w, py - r * .2); g.fill(); g.fillStyle = '#5EE0D8'; g.beginPath(); g.moveTo(px, py - r); g.lineTo(px - w, py - r * .2); g.lineTo(px, py + r * .4); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(px - w * .45, py - r * .45, w * .25, r * .2); return; }
    const r = (v >= 5 ? .32 : .23) * s, rx = Math.max(r * .15, r * Math.abs(spin)); g.fillStyle = '#A8701A'; g.beginPath(); g.ellipse(px + r * .06, py, rx, r, 0, 0, 7); g.fill(); g.fillStyle = v >= 5 ? '#F4C542' : '#E8B638'; g.beginPath(); g.ellipse(px, py, rx * .9, r * .9, 0, 0, 7); g.fill();
    if (rx > r * .4) { g.fillStyle = '#FFE58A'; g.beginPath(); g.ellipse(px - rx * .25, py - r * .25, rx * .32, r * .32, 0, 0, 7); g.fill(); }
  }
  function label(px, py, t, col, size = 20) { g.font = `800 ${Math.round(size)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .22; g.strokeStyle = 'rgba(12,14,20,.85)'; g.strokeText(t, px, py); g.fillStyle = col; g.fillText(t, px, py); }
  /* each view's own dials: fuel and coins, how far (or the road to the flag with everybody on it), the pedals, the countdown */
  function hud(v, c, vi) {
    if (!on() || !S.T || S.clean) return; const I = U.ins, two = S.views.length > 1, top = two ? (v.rot ? 34 : vi === 0 && S.VH > S.VW ? 34 : I.t) + 10 : I.t + 66, left = (two && !v.rot && S.VW > S.VH && vi === 1 ? 0 : I.l) + 12, T = S.T, right = v.w - (two ? 12 : I.r + 12);
    const fw = Math.min(130, v.w * .3), fy = top, box = (x, y, w, h) => { g.fillStyle = 'rgba(14,16,22,.72)'; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, h / 2) : g.rect(x, y, w, h); g.fill(); };
    box(left, fy, fw + 40, 26); g.fillStyle = '#D8352A'; g.fillRect(left + 10, fy + 7, 11, 13); g.fillStyle = '#2B2B2E'; g.fillRect(left + 12, fy + 4, 6, 3);
    const f = c.fuel != null ? Math.min(1, c.fuel) : 1; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(left + 28, fy + 9, fw, 8); g.fillStyle = f < .22 && Math.sin(S.t * 10) > 0 ? '#FF5A4A' : f < .22 ? '#C9352A' : '#F4C542'; g.fillRect(left + 28, fy + 9, fw * f, 8);
    if (human(c)) { const cx = two ? left + fw + 46 : left, cy = two ? fy : fy + 32; box(cx, cy, 84, 26); coin(cx + 15, cy + 13, 26, 1, 10); g.font = '700 14px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#F3F1EC'; g.fillText(num(c.earn || 0), cx + 30, cy + 14); }
    g.textBaseline = 'middle';
    if (T.drive) { const d = dist(c), b = farBest(), sz = two ? 20 : 26; g.font = `800 ${sz}px system-ui,sans-serif`; g.textAlign = 'right'; g.lineJoin = 'round'; g.lineWidth = sz * .22; g.strokeStyle = 'rgba(12,14,20,.85)'; g.strokeText(num(d) + ' m', right, fy + 14); g.fillStyle = '#F3F1EC'; g.fillText(num(d) + ' m', right, fy + 14); g.font = '600 12px system-ui,sans-serif'; g.fillStyle = d > b && b ? '#FFE58A' : 'rgba(243,241,236,.85)'; g.fillText(U.free ? 'Longest without a crash ' + num(S.long) + ' m' : b ? (d > b ? 'New best!' : 'Best ' + num(b) + ' m') : S.W.name, right, fy + 38); }
    else { const pw = Math.min(v.w - 40, 420) * (two ? 1 : .8), px = (v.w - pw) / 2, py = fy + (two ? 44 : 78); g.fillStyle = 'rgba(14,16,22,.6)'; g.fillRect(px - 6, py - 6, pw + 12, 12); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(px, py - 1, pw, 2);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#111' : '#EEE'; g.fillRect(px + pw - 2, py - 6 + i * 2, 4, 2); }
      const dots = S.cars.concat(S.far ? [S.far] : []); if (S.ghost) { const gi = Math.min(S.ghost.g.length - 1, S.race / .25 | 0); dots.unshift({ ghost: 1, p: [X0 + (S.ghost.g[gi] || 0)] }); }
      for (const d of dots) { const u = clamp((d.p[0] - X0) / T.len, 0, 1), col = d.ghost ? '#DDE3EA' : K.paint(d.V || K.VEH[0], d.ci).b, x = px + u * pw, mine = d === c; g.fillStyle = 'rgba(10,10,14,.9)'; g.beginPath(); g.arc(x, py, mine ? 7 : 5.5, 0, 7); g.fill(); g.fillStyle = col; g.globalAlpha = d.ghost ? .6 : 1; g.beginPath(); g.arc(x, py, mine ? 5.5 : 4, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.font = '700 14px system-ui,sans-serif'; g.textAlign = 'right'; g.fillStyle = '#F3F1EC'; g.fillText(two ? `${dist(c)} m · ${tm(c.fin || S.race)}` : tm(c.fin || S.race), right, fy + 13); }
    if (c.cake || S.rock && S.phase === 'go' && !c.out) { const by = fy + (two ? T.drive ? 32 : 58 : 64), close = S.rock ? Math.max(0, c.p[0] - S.rock.x - S.rock.r - .9) : 0; box(left, by, 92, 28); g.textAlign = 'left'; g.font = '700 14px system-ui,sans-serif'; if (c.cake) { const L = HillCars.layer(4, 26, S.k); g.drawImage(L.c, left + 9, by + 2, 20, 20 * L.h / L.w); g.fillStyle = '#F3F1EC'; g.fillText(`${c.cake.length} of 5`, left + 36, by + 15); } else { A.boulder(g, { r: 1, x: 0, y: 0, a: S.rock.a }, S.pal, () => left + 17, () => by + 14, 10); g.fillStyle = close < 7 && Math.sin(S.t * 12) > -.2 ? '#FF7A5A' : '#F3F1EC'; g.fillText(num(close) + ' m', left + 34, by + 15); } }
    const pb = v.h - (two ? 14 : I.b + (U.up ? 72 : 16)), ph = Math.min(92, v.h * .14), pwd = ph * .62;
    for (const gas of [false, true]) { let held = false; for (const z of S.ptr.values()) if (z.v === vi && z.gas === gas) held = true; if (gas ? c.gas : c.brk) held = true; const x = gas ? v.w - (two ? 14 : I.r + 14) - pwd : (two ? 14 : I.l + 14); g.globalAlpha = held ? .92 : .5; g.fillStyle = 'rgba(14,16,22,.75)'; g.beginPath(); g.roundRect ? g.roundRect(x, pb - ph, pwd, ph, 10) : g.rect(x, pb - ph, pwd, ph); g.fill(); g.fillStyle = held ? '#FFB23F' : '#B7BEC8'; for (let i = 0; i < (gas ? 4 : 3); i++) g.fillRect(x + pwd * .22, pb - ph + ph * (.18 + i * (gas ? .17 : .22)), pwd * .56, ph * .08); g.font = '700 11px system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#F3F1EC'; g.fillText(gas ? 'GAS' : 'BRAKE', x + pwd / 2, pb - 9); g.globalAlpha = 1; }
    if (S.phase === 'count') { const n = Math.ceil(S.count); label(v.w / 2, v.h * .42, n > 3 ? '' : String(n), '#FFE58A', Math.min(v.w, v.h) * .22); }
    else if (S.phase === 'go' && S.race < .8) label(v.w / 2, v.h * .42, 'GO!', '#8CF08C', Math.min(v.w, v.h) * .2);
    if (c.fin && S.phase !== 'over') label(v.w / 2, v.h * .42, 'Finish! ' + tm(c.fin), '#FFE58A', 26); else if (c.fuel <= 0 && !c.fin && !c.crash && !c.out) label(v.w / 2, v.h * .42, 'Empty!', '#FF8A6A', 24); else if (c.out && S.phase !== 'over') label(v.w / 2, v.h * .42, c.why || 'Out of fuel', '#FF8A6A', 24);
    if (CHL[T.ci].wind && S.phase === 'go') { g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(243,241,236,.85)'; g.fillText((S.wind < 0 ? '← wind ' : 'wind → ') + Math.abs(S.wind).toFixed(1), left, fy + 72); }
  }
  function bar(force) {
    if (!on()) return; const two = S.cars.length === 2 && S.cars[1].kind === 'two'; if (two || S.sub === 'drive') { if (S.barTxt !== 'none') { S.barTxt = 'none'; U.bar(null); } return; }
    const cs = S.cars.concat(S.far ? [S.far] : []), sc = c => c.fin ? 1e6 - c.fin : c.kind === 'far' ? c.d : c.best - X0, topS = Math.max(...cs.map(sc)), rows = cs.map((c, i) => ({ name: c.kind === 'cpu' ? 'Computer' : c.kind === 'far' ? (U.who[U.guest ? 0 : 1] || {}).name || 'Friend' : 'You', big: c.fin ? tm(c.fin) : (c.kind === 'far' ? c.d : dist(c)) + ' m', small: c.cake && !c.out ? c.cake.length + (c.cake.length === 1 ? ' layer' : ' layers') : c.crash ? 'Bonk!' : c.out ? c.why || 'Out of fuel' : c.fin ? 'Finished' : c.kind === 'cpu' ? cap(U.level) + (S.sub === 'cup' ? ` · Cup ${S.cup.i + 1}/3` : '') : i === 0 ? `${num(c.earn || 0)} coins · ${cap(CHN[S.T ? S.T.ci : U.ch()])}` : '', on: cs.length > 1 && sc(c) === topS }));
    if (S.ghost) { const b = S.ghost; rows.push({ name: 'Your best', big: b.t ? tm(b.t) : b.d + ' m', small: 'The pale one', on: false }); }
    const txt = JSON.stringify(rows); if (force || txt !== S.barTxt) { S.barTxt = txt; U.bar(rows); }
  }

  /* ---------- the race between phones: the host sends the road (and its world), each sends where its car is ---------- */
  function state() { const T = S.T; return T ? { ch: U.challenge, md: U.run, who: names(), seed: T.seed, w: S.W.id, v: S.P.veh, ev: T.ev.map(e => [Math.round(e[0] * 10), e[1]]), phase: S.phase === 'over' ? 'over' : 'ready' } : { who: names(), phase: 'ready' }; }
  function join(m, i) { U.seat(m, i); if (!m.ev) return; S.farV = K.VEH.some(v => v.id === m.v) ? m.v : 'rattler'; S.P = K.load(); S.next = ''; road(U.ch(), K.WORLDS.some(w => w.id === m.w) ? m.w : 'country', false, m.seed | 0, m.ev.map(e => [clamp(+e[0], 0, 1e5) / 10, clamp(e[1] | 0, 0, 2)])); begin('two'); }
  function hear(m) {
    if (m.k === 'state' && U.guest && m.st) join(m.st, 1);
    else if (m.k === 'car' && S.far) { const F = S.far; F.tp = { x: +m.x || 0, y: +m.y || 0, a: +m.a || 0 }; F.fuel = clamp(+m.f, 0, 1); F.d = Math.max(F.d, +m.d | 0); F.fin = +m.fin || 0; F.out = m.out ? S.race || .01 : 0; F.crash = m.cr ? 1 : 0; if (F.cake) bake(F, clamp(m.ck | 0, 0, 5)); if (m.fl && !F.flat) F.flat = .001; if (m.v && K.VEH.some(v => v.id === m.v) && F.V.id !== m.v) F.V = K.veh(m.v); if (!F.seen) { F.p = [F.tp.x, F.tp.y]; F.a = F.tp.a; F.seen = 1; } }
  }

  /* ---------- each picture ---------- */
  function frame(dt, m, tint) {
    if (!U.layout()) return; song(m, dt);
    if (!on()) {   // nobody playing: the computer drives the song's road by itself behind the menu, in your world and your vehicle
      if (!S.T || !S.cars.length || S.cars[0].kind !== 'auto' || S.cars[0].fin || S.cars[0].out || S.cars[0].p[0] > S.T.len + 30) { S.P = K.load(); road(1, S.P.world, false); S.cars = [make('auto', 0)]; S.cams = []; S.fx = []; S.phase = 'auto'; }
      const a = S.cars[0]; a.fuel = 9; if (a.p[0] > (S.autoX || 0) + 1) { S.autoX = a.p[0]; S.autoT = 0; } else if ((S.autoT = (S.autoT || 0) + dt) > 8) { S.cars = []; S.autoX = 0; }
    }
    if (on() && U.open() && !U.net && S.phase !== 'over') { S.ptr.clear(); eng.off(); draw(dt, tint); return; }   /* the menu is up: the run waits */
    if (S.cars.length) { waveTick(m, dt); tick(dt); } draw(dt, tint); S.barT -= dt; if (S.barT <= 0) { S.barT = .25; bar(); }
  }
  S.sim = tick; S.begin = begin; S.A = A;   /* for the tests */
  return U.api({ frame, state, join, hear, T: S });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Hill;
