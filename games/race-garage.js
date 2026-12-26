'use strict';
/* The garage of Street race: the money, the cars you own and what's in them, the evenings on the street, and Kit's workshop where all of it stands.
   The first half is plain data and sums and runs without a page (that's how a new driver's first hours were worked out before anybody drove them). The second half (RaceGarage.open) is the place itself.
   MONEY IS NEVER STORED. What's saved is what came in, counted for every window by itself, and what was paid for each thing you own. When two windows wrote, the higher count and the later choice win (stJoinG in
   index.html), so nothing is lost and nothing counts twice, however often they are joined. Play money, all of it: it comes from driving and from nowhere else. */
const RaceGarage = (() => {
/* ---- the cars. One line each: price (0: yours from the start), what it's like, the paint it comes in, laps: a lap alone and flat out with none to five steps of everything (share/garage-laps.js measures and prints them).
   shy: how much the others hold back for whoever drives it.
   A car whose files aren't there yet is simply not in the list ---- */
const CARS = {
  hatch: { price: 0, paint: 'ice', line: 'Small and light. It has turned before you finish asking.', shy: .021, laps: [51.61, 50.12, 48.78, 47.69, 46.78, 46.0] },
  saloon: { price: 0, paint: 'plum', line: 'Four doors, soft springs, and a back that likes to come round.', shy: -.003, laps: [51.61, 50.22, 49.07, 48.11, 47.27, 46.52] },
  truck: { price: 0, paint: 'sun', line: 'Heavy and tall. Rain doesn’t bother it.', shy: -.006, laps: [52.58, 50.96, 49.52, 48.19, 47.05, 46.09] },
  coupe: { price: 3500, paint: 'copper', line: 'Good at everything, and it forgives you.', shy: -.003, laps: [50.99, 49.6, 48.47, 47.45, 46.58, 45.79] },
  muscle: { price: 5000, paint: 'cherry', line: 'More engine than it needs. Long slides, long straights.', shy: -.004, laps: [51.5, 50.3, 49.3, 48.42, 47.63, 46.88] },
  wedge: { price: 9000, paint: 'ink', line: 'Low, sharp and quick. It tells you off in the rain.', shy: -.019, laps: [50.33, 48.81, 47.48, 46.27, 45.25, 44.38] },
};
/* six kinds of parts, five steps each. cost: next to the others, by what a step is worth on the clock */
const PARTS = [['tires', 'Tires', 'More grip, most of all in the rain.', 1.35], ['power', 'Engine', 'Pulls harder, everywhere.', 1.1], ['turbo', 'Turbo', 'Waits a moment, then pushes.', 1.05], ['ride', 'Suspension', 'Answers sooner, leans less.', .85], ['weight', 'Weight', 'Lighter. Everything gets easier.', .8], ['brakes', 'Brakes', 'Stops shorter, so you can brake later.', .65]];
const STEP = [300, 700, 1100, 1700, 2500], MAX = 5, price = (part, n) => Math.round(STEP[n - 1] * (PARTS.find(p => p[0] === part) || [0, 0, 0, 1])[3] / 10) * 10;
/* paints to win besides the nine there are: name, the color, the dark trim, the second color (see COLORS in race-cars.js) */
const PAINTS = { gearbox: ['Gearbox gray', [.20, .21, .20], [.02, .02, .022], [.72, .34, .02]], tide: ['Low tide', [.02, .17, .16], [.02, .02, .022], [.60, .58, .50]], rust: ['Rust', [.24, .055, .018], [.02, .02, .022], [.42, .38, .32]], crust: ['Pie crust', [.52, .30, .11], [.03, .02, .015], [.30, .015, .03]], insert: ['Insert coin', [.62, .05, .20], [.02, .02, .022], [.05, .34, .42]], loft: ['Loft light', [.56, .47, .20], [.02, .02, .022], [.03, .03, .035]], milk: ['Milk', [.78, .76, .70], [.03, .03, .03], [.10, .20, .42]] };
/* ---- the worth of a car is a lap: driven alone by a computer driver who makes no mistakes, on a dry street, in seconds. Classes are cut out of that number and out of nothing else ---- */
const CLASSES = [['E', 99, 1], ['D', 50.25, 1.3], ['C', 49.0, 1.7], ['B', 47.8, 2.2], ['A', 46.6, 2.8], ['S', 45.4, 3.5]];
const classOf = lap => { let i = 0; while (i < CLASSES.length - 1 && lap < CLASSES[i + 1][1]) i++; return i; };
const even = n => Object.fromEntries(PARTS.map(p => [p[0], n]));
/** a measured lap, in small bites: for (const it = lapOf(D, …); !(r = it.next()).done;); r.value is the time. 6,000 steps, about 20 ms on a computer */
function* lapOf(D, kind, up, set) { const c = D.car(kind, { help: .8, up, set }); D.car.put(c, 0, 0, 30); c.who = { on: 1, lane: 0, want: 0, oops: 0, next: 1e9, pace: 1, nerve: .8, slips: 0, style: 0 }; let t = 0, n = 0, last = 0; for (let i = 0; i < 26000; i++) { D.step([c], 1 / 120 + 1e-9, (q, dt) => D.drive(q, [q], dt)); t += 1 / 120; c.hits.length = 0; if (c.far >= D.L * (n + 1)) { const now = t - (c.far - D.L * (n + 1)) / Math.max(1, c.speed); if (++n > 1) return now - last; last = now; } if (i % 150 === 149) yield 0; } return 99; }
/** how much must be in this car (0 to 5 steps of everything) for that lap; below 0 or above 5 when it can't be */
const stepsFor = (kind, lap) => { const l = CARS[kind].laps; if (lap >= l[0]) return (l[0] - lap) / 1.5; for (let i = 0; i < 5; i++) if (lap >= l[i + 1]) return i + (l[i] - lap) / (l[i] - l[i + 1]); return 5 + (l[5] - lap) / .8; };
/** the car a rival brings to a race where the cars are worth this lap: a quick car stays half as much quicker as it is by nature. ease: below 0 the driver holds back because even the bare car is too quick, above 0 it's what they find when the car can't get there (two hundredths of pace are one of lap) */
const fit = (kind, lap) => { const want = lap + .5 * (CARS[kind].laps[0] - 51.4), x = stepsFor(kind, want), n = Math.min(5, Math.max(0, x)), has = CARS[kind].laps, l = has[Math.floor(n)] + (has[Math.min(5, Math.floor(n) + 1)] - has[Math.floor(n)]) * (n % 1); return { up: even(+n.toFixed(2)), ease: Math.max(-.08, Math.min(.05, (l - want) / want * 2)) }; };
/* ---- what a race brings, for the lowest class on Normal ---- */
const PAY = { place: [210, 160, 125, 100, 80, 65], clean: 5, pass: 14, slide: 9, spotless: 45, best: 30, solo: 40 }, TOP = { clean: 24, pass: 10, slide: 20 }, HARD = { easy: .8, normal: 1, hard: 1.3 }, NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
/** r: { place (0: nobody else was there), of (how many drove), laps, lap: the worth of the cars, level, clean, pass, slide (points as the game says them), walls, best: your best lap in this car, share: less for a car above the evening's class }
    gives the lines of the bill, in the order they're counted: [[words, money], …] */
function bill(r) { const k = CLASSES[classOf(r.lap)][2] * (HARD[r.level] || 1) * (r.share || 1), out = [], long = (r.laps || 2) / 2, add = (t, n) => { n = Math.round(n * k / 5) * 5; if (n > 0) out.push([t, n]); }, many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  if (r.of === 2) add(r.place === 1 ? 'You were first' : 'You were second', PAY.place[r.place === 1 ? 0 : 3] * long); else if (r.place) add(`${NTH[r.place]} place`, PAY.place[r.place - 1] * long); else add('Alone against the clock', PAY.solo);
  if (r.clean > 0) add(many(r.clean, 'clean corner', 'clean corners'), Math.min(TOP.clean, r.clean) * PAY.clean); if (r.pass > 0) add(many(r.pass, 'close pass', 'close passes'), Math.min(TOP.pass, r.pass) * PAY.pass);
  const s = Math.floor(r.slide / 1000); if (s > 0) add('Slides', Math.min(TOP.slide, s) * PAY.slide); if (!r.walls) add('Not a scratch', (r.place ? PAY.spotless : PAY.spotless / 3) * long); if (r.best) add('Your best lap in this car', PAY.best); return out; }
/* ---- the evenings on the street. lap: what the cars are worth that evening. Every race in a few words: what to do (beat: finish ahead of them; duel: just the two of you; win: ahead of everybody; slide: points for going
   sideways, whatever the place), whom it's about, the street if it isn't dry (after the rain, rain), x1 or x3: laps if it isn't two, clean: without touching a wall, or the points.
   paint, car: what's in it for you when the evening is done (the first of the cars there is); line: one thing everybody in Vesper knows about them ---- */
const EVENINGS = [
  { id: 'kit', name: 'First night', line: 'Kit turns up in a yellow truck. Nobody has ever asked if that’s allowed.', lap: 51.6, cash: 120, paint: 'gearbox', races: ['beat ines', 'beat oskar', 'beat teo x1', 'beat ines oskar', 'beat kit rain', 'beat teo clean', 'duel june', 'duel kit', 'beat kit oskar x3'] },
  { id: 'ines', name: 'One corner left', line: 'Ines is fourth the whole way round. Then there’s one corner left.', lap: 50.1, cash: 170, paint: 'tide', races: ['beat kit', 'beat june x1', 'beat teo oskar', 'beat ines after', 'duel oskar', 'beat june kit rain', 'beat ines clean', 'duel ines x3', 'win ines'] },
  { id: 'teo', name: 'Sideways', line: 'Teo takes every corner sideways. He doesn’t have to.', lap: 49.1, cash: 240, paint: 'rust', races: ['beat kit ines', 'slide teo 5000', 'beat mara', 'beat teo rain', 'duel june x1', 'slide teo 9000 after', 'beat teo mara', 'duel teo x3', 'win teo'] },
  { id: 'oskar', name: 'Pie night', line: 'Oskar stops for a pie in the middle of the race. He still comes in third.', lap: 48.3, cash: 320, paint: 'crust', races: ['beat teo', 'beat june ines', 'beat kit rain x3', 'beat mara x1', 'beat oskar clean', 'duel ines after', 'beat oskar june', 'duel oskar', 'win oskar x3'] },
  { id: 'june', name: 'High score', line: 'June’s initials are on every machine on the pier. She’d like them here too.', lap: 47.6, cash: 410, paint: 'insert', races: ['beat oskar', 'beat mara kit', 'slide june 10000', 'beat june x1', 'beat teo ines rain', 'duel mara', 'beat june clean', 'duel june after', 'win june'] },
  { id: 'mara', name: 'Between moves', line: 'Mara races at half past ten and plays chess at two. She sleeps between moves.', lap: 47.0, cash: 520, paint: 'loft', races: ['beat june', 'beat oskar teo', 'beat mara x1', 'beat june kit rain', 'duel oskar clean', 'beat mara after', 'win june x1', 'duel mara x3', 'win mara'] },
  { id: 'rafa', name: 'The milk race', line: 'Four in the morning. The cup is a milk bottle, and Rafa has come for it.', lap: 46.5, cash: 700, paint: 'milk', car: ['wedge'], races: ['beat kit ines', 'beat june teo after', 'beat rafa x1', 'duel mara rain', 'beat mara june x3', 'beat rafa clean', 'win oskar after', 'win rafa x3', 'duel rafa'] },
];
const NAMES = ['mara', 'teo', 'ines', 'kit', 'oskar', 'june', 'rafa'], RACES = EVENINGS.flatMap((e, i) => e.races.map((r, j) => { const w = r.split(' '); return { id: e.id + (j + 1), e: i, j, go: w[0], who: w.filter(q => NAMES.includes(q)), street: w.includes('rain') ? 'rain' : w.includes('after') ? 'after' : 'dry', laps: +(w.find(q => /^x\d$/.test(q)) || 'x2').slice(1), clean: w.includes('clean'), points: +w.find(q => /^\d+$/.test(q)) || 0, lap: e.lap, last: j === e.races.length - 1 }; }));
/** did it work out? got: { place, places: { ines: 3, … }, walls, slide } */
const beaten = (r, got) => (!r.clean || !got.walls) && (r.go === 'slide' ? got.slide >= r.points : r.go === 'win' ? got.place === 1 : r.who.every(k => !(got.places[k] < got.place)));
/** what a race of the evenings pays on top, the first time */
const purse = r => Math.round(EVENINGS[r.e].cash * (r.last ? 2.5 : 1) / 10) * 10;
/* Rafa turns up last. The others are the six of race.js */
const RAFA = { name: 'Rafa', car: 'wedge', color: 'night', helm: [.10, .12, .34], pace: .020, nerve: .8, slips: .3, style: 0, door: .9, late: .008 };
/* a person finds less of a quick car than a computer driver does: so the others hold back more, the quicker the cars are, and a little for a car that's harder to use to the end (measured with a model person, keys only
   on or off and 200 ms late). And nobody has the same evening twice: FORM */
const HOLD = lap => .014 + .0042 * Math.max(0, 51.6 - lap), FORM = .03;
/** who else is on the street. mine: the cars of the people driving ([{ car, lap }], lap: what each is worth), job: one of RACES or null for a race of its own, six: RIVALS of race.js, n: how many. On the evenings the cars are worth what the evening says; whoever turns up in much more than that finds the others not far behind.
    The one it's about has something to prove, most of all on their own evening. lost: how often you tried this one already: from the third time on they all let go a little, so nobody is stuck for good.
    Every one comes in a car that fits: with parts in it, and a driver who holds back a little when the car can't */
function field(mine, job, six, n = 5, lost = 0) { const all = { ...six, rafa: RAFA }, own = mine.reduce((s, m) => s + m.lap, 0) / mine.length, lap = job ? Math.min(job.lap, own + .25) : own, must = job ? job.who : [], rest = Object.keys(six).filter(k => !must.includes(k)), free = rest.filter(k => !mine.some(m => m.car === six[k].car)); if (job && job.go === 'duel') n = 1;
  const ids = [...must, ...[...free].sort(() => Math.random() - .5), ...rest.filter(k => !free.includes(k))].slice(0, n); return ids.map(id => { const q = all[id], f = fit(q.car, lap); return { ...q, id, up: f.up, pace: q.pace + f.ease - HOLD(lap) + (must.includes(id) ? id === EVENINGS[job.e].id ? .022 : .014 : 0) - (job ? Math.min(.036, Math.max(0, lost - 1) * .007) : 0) - mine.reduce((s, m) => s + (CARS[m.car].shy || 0), 0) / mine.length + (Math.random() - .5) * FORM }; }); }
/* ---- the book: what is saved. d: what came in, a count for every window ({ in, races, wins }), only ever higher; t: choices and things, each with the time it was made as its last number:
   car:<kind> [what was paid (-1: not yours), raced?, lost by selling, time], up:<kind>:<part> [steps, what was paid for them, how many of them were raced, lost by selling, time], now, paint:, set:, best:, won: ----
   What a sale costs stands with the thing that was sold: so when two windows did different things with it, one of the two stories counts, and that one adds up */
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null, num = (v, lo = 0, hi = 1e9) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo)), KEY = 'race-garage';
/** mem: { get(name), set(name, text) }; clock: the time in milliseconds */
function book(mem, clock = Date.now) {
  let win = '', ram = null; const get = k => { try { return mem.get(k); } catch (e) { return null; } };
  /* a window's count has a name of its own. A window that finds no count under its name takes a new one: it may have been a whole garage once that only the helper still knows, and counting it again from nothing would hide what comes in now */
  const own = g => { const ok = s => /^[a-z0-9]{8}$/.test(s || ''); win = get('race-window') || win; if (!ok(win) || !g.d[win]) { do win = Array.from({ length: 8 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join(''); while (g.d[win]); mem.set('race-window', win); } return win; };
  const parse = s => { try { return obj(JSON.parse(s)); } catch (e) { return null; } };
  /** whatever is in there: only what makes sense is taken, and nothing that's unknown is thrown away */
  const tidy = g => { g = g || {}; g.v = g.v || 1; g.d = obj(g.d) || {}; g.t = obj(g.t) || {}; for (const w in g.d) { const q = g.d[w] = obj(g.d[w]) || {}; for (const k in q) q[k] = num(q[k]); } for (const k in g.t) { const e = g.t[k]; if (!Array.isArray(e) || !Number.isFinite(e.at(-1)) || k.startsWith('car:') && e.length < 4 || k.startsWith('up:') && e.length < 5) delete g.t[k]; } return g; };
  const sum = (g, k) => { let n = 0; for (const w in g.d) n += g.d[w][k] || 0; return n; }, tag = (g, k) => g.t[k] || null;
  /* also of a car this version doesn't know (it came from a newer one): what was paid for it stays paid */
  const has = (g, car) => { const c = tag(g, 'car:' + car); return c ? c[0] >= 0 : !!CARS[car] && !CARS[car].price; }, step = (g, car, p) => { const u = tag(g, `up:${car}:${p}`); return u ? [Math.floor(num(u[0], 0, MAX)), num(u[1]), Math.floor(num(u[2], 0, MAX)), num(u[3])] : [0, 0, 0, 0]; }, gone = (g, car) => { const c = tag(g, 'car:' + car); return c ? num(c[2]) : 0; };
  /** what the steps in a car give back, from the top one down: all of what they cost until they were raced, then half. whole: all of them, or only the last */
  const back = ([n, paid, used], p, whole) => { let got = 0, off = 0; for (let i = n; i > 0 && (whole || i === n); i--) { const c = i > 1 ? Math.min(paid - off, price(p, i)) : paid - off; off += c; got += i > used ? c : c / 2; } return [Math.floor(got), off]; };
  /* parts of a car that isn't there any more (sold in one window, tuned in the other) cost nothing */
  const money = g => { let n = sum(g, 'in'); for (const k in g.t) { const e = g.t[k]; if (k.startsWith('car:')) n -= Math.max(0, num(e[0], -1)) + num(e[2]); else if (k.startsWith('up:')) n -= (has(g, k.split(':')[1]) ? num(e[1]) : 0) + num(e[3]); } return Math.round(n); };
  /* two windows that both spent the same money: the newest things go back at what they cost, until it adds up */
  const settle = g => { for (let i = 0; i < 400 && money(g) < 0; i++) { let best = null; for (const k in g.t) { const e = g.t[k]; if ((k.startsWith('car:') ? e[0] > 0 : k.startsWith('up:') && e[1] > 0 && has(g, k.split(':')[1])) && (!best || e.at(-1) > g.t[best].at(-1))) best = k; } if (!best) break; const e = g.t[best], [, car, p] = best.split(':'); if (p) { const s = step(g, car, p), off = back(s, p)[1], n = Math.max(0, s[0] - 1); g.t[best] = [n, n ? s[1] - off : 0, Math.min(s[2], n), s[3], e.at(-1) + 1]; } else g.t[best] = [-1, 0, num(e[2]), e.at(-1) + 1]; } return g; };
  const read = () => { const s = get(KEY) || ram, g = parse(s); if (s && !g) { try { mem.set(KEY + '-broken', String(s).slice(0, 60000)); } catch (e) { /* no room for it */ } } return settle(tidy(g)); };
  /** every change reads first and writes at once: two windows on one storage never work on an old copy */
  const change = f => { const g = read(); let top = 0; for (const k in g.t) top = Math.max(top, g.t[k].at(-1)); const at = Math.max(clock(), top + 1), put = (k, ...v) => { g.t[k] = [...v, at]; }, count = (k, n) => { const id = own(g), q = g.d[id] = g.d[id] || {}; q[k] = (q[k] || 0) + Math.max(0, Math.round(num(n))); }, r = f(g, put, count); if (r !== false) { const s = JSON.stringify(g); mem.set(KEY, s); ram = get(KEY) === s ? null : s; /* a private window keeps it as long as it's open */ if (B.saved) B.saved(); } return r !== false; };
  const strip = (g, put, car) => { for (const [p] of PARTS) { const s = step(g, car, p); if (tag(g, `up:${car}:${p}`)) put(`up:${car}:${p}`, 0, 0, 0, s[3]); } };
  const B = {
    read, change, money: () => money(read()), saved: null,
    /** everything the garage shows: money, the cars, what's in them, what was won */
    all() { const g = read(), cars = {}; for (const k in CARS) { const up = {}, used = {}, spent = {}; for (const [p] of PARTS) { const s = step(g, k, p); up[p] = s[0]; spent[p] = s[1]; used[p] = s[2]; } const c = tag(g, 'car:' + k), pa = tag(g, 'paint:' + k), se = tag(g, 'set:' + k), be = tag(g, 'best:' + k); cars[k] = { kind: k, own: has(g, k), paid: c ? Math.max(0, num(c[0])) : 0, driven: c ? !!c[1] : true, up, used, spent, paint: pa ? String(pa[0]) : CARS[k].paint, set: se ? num(se[0], 0, 1) : .5, best: be ? num(be[0]) : 0 }; }
      const won = new Set(Object.keys(g.t).filter(k => k.startsWith('won:')).map(k => k.slice(4))), at = tag(g, 'now'), mine = Object.keys(cars).filter(k => cars[k].own), now = at && cars[at[0]] && cars[at[0]].own ? at[0] : mine.includes('hatch') ? 'hatch' : mine[0]; return { money: money(g), cars, now, won, races: sum(g, 'races'), wins: sum(g, 'wins'), paints: Object.keys(PAINTS).filter(p => won.has('paint-' + p)), next: RACES.find(r => !won.has(r.id)) || null, tries: id => num((tag(g, 'try:' + id) || [0])[0]) }; },
    pick: car => change((g, put) => !!CARS[car] && has(g, car) && (put('now', car), true)), paint: (car, p) => change((g, put) => has(g, car) && (put('paint:' + car, p), true)), set: (car, v) => change((g, put) => has(g, car) && (put('set:' + car, +num(v, 0, 1).toFixed(2)), true)),
    buyCar: car => change((g, put) => !!CARS[car] && !has(g, car) && money(g) >= CARS[car].price && (strip(g, put, car), put('car:' + car, CARS[car].price, 0, gone(g, car)), put('now', car), true)),
    /** a car you never raced goes back for all of it, one you did for half; what's in it goes with it, by the same rule. The ones from the start, and the ones you won, stay */
    worth(car) { const g = read(), c = tag(g, 'car:' + car); if (!CARS[car] || !has(g, car) || !c || !(c[0] > 0)) return 0; let n = c[1] ? c[0] / 2 : c[0]; for (const [p] of PARTS) n += back(step(g, car, p), p, true)[0]; return Math.floor(n); },
    sellCar: car => { const n = B.worth(car); return n > 0 && change((g, put) => { let paid = tag(g, 'car:' + car)[0]; for (const [p] of PARTS) paid += step(g, car, p)[1]; const lost = gone(g, car) + paid - n; strip(g, put, car); put('car:' + car, -1, 0, lost); }); },
    price: (car, p) => { const n = step(read(), car, p)[0]; return n < MAX ? price(p, n + 1) : 0; },
    buy: (car, p) => change((g, put) => { const [n, paid, used, lost] = step(g, car, p); if (!CARS[car] || !has(g, car) || n >= MAX || money(g) < price(p, n + 1)) return false; put(`up:${car}:${p}`, n + 1, paid + price(p, n + 1), used, lost); }),
    /** what the last step gives back: all of it until it was raced, then half */
    refund: (car, p) => back(step(read(), car, p), p)[0],
    sell: (car, p) => change((g, put) => { const s = step(g, car, p); if (!has(g, car) || !s[0]) return false; const [n, all] = back(s, p); put(`up:${car}:${p}`, s[0] - 1, s[1] - all, Math.min(s[2], s[0] - 1), s[3] + all - n); }),
    /** a race is over: q: { car, money, won: [names], win, best: lap, gift: a car, tried: a race that didn't work out }. Whatever was in the car has been driven now. A gift you own already gives back what you paid for it */
    raced: q => change((g, put, count) => { count('in', q.money); count('races', 1); if (q.win) count('wins', 1); const c = tag(g, 'car:' + q.car); if (c && c[0] > 0 && !c[1]) put('car:' + q.car, c[0], 1, num(c[2])); for (const [p] of PARTS) { const s = step(g, q.car, p); if (s[0] > s[2]) put(`up:${q.car}:${p}`, s[0], s[1], s[0], s[3]); } if (q.best) put('best:' + q.car, +q.best.toFixed(3)); if (q.tried) put('try:' + q.tried, num((tag(g, 'try:' + q.tried) || [0])[0]) + 1); for (const w of q.won || []) if (!tag(g, 'won:' + w)) put('won:' + w, 1); if (q.gift && CARS[q.gift]) { const h = tag(g, 'car:' + q.gift), mine = has(g, q.gift); if (!mine) strip(g, put, q.gift); if (!mine || h && h[0] > 0) put('car:' + q.gift, 0, mine ? h[1] : 0, gone(g, q.gift)); } }),
    /** somebody who drove before there was a garage keeps the car they had */
    keep: (car, paint) => change((g, put) => { if (tag(g, 'old')) return false; put('old', 1); if (!CARS[car]) return; if (!has(g, car)) put('car:' + car, 0, 1, 0); put('now', car); if (paint) put('paint:' + car, paint); }),
  };
  return B; }
return { CARS, PARTS, PAINTS, CLASSES, EVENINGS, RACES, PAY, price, classOf, lapOf, fit, field, stepsFor, even, bill, beaten, purse, book, MAX, NTH };
})();
if (typeof module !== 'undefined') module.exports = RaceGarage;
