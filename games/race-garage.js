'use strict';
/* The garage of Street race: the money, the cars you own and what's in them, the evenings on the street, and Kit's workshop where all of it stands.
   The first half is plain data and sums and runs without a page (share/garage-hours.js plays a new driver's first evenings with it). The second half (RaceGarage.open) is the place itself.
   MONEY IS NEVER STORED. What's saved is what came in, counted for every window by itself, and what was paid for each thing you own. When two windows wrote, the higher count and the later choice win (stJoinG in
   index.html), so nothing is lost and nothing counts twice, however often they are joined. Play money, all of it: it comes from driving and from nowhere else. */
const RaceGarage = (() => {
/* ---- the cars. One line each: price (0: yours from the start), what it's like, the paint it comes in, laps: a lap alone and flat out with none to five steps of everything (share/garage-laps.js measures and prints them).
   A car whose files aren't there yet is simply not in the list ---- */
const CARS = {
  hatch: { price: 0, paint: 'ice', line: 'Small and light. It has turned before you finish asking.', laps: [51.61, 50.12, 48.78, 47.69, 46.78, 46.0] },
  saloon: { price: 0, paint: 'plum', line: 'Four doors, soft springs, and a back that likes to come round.', laps: [51.61, 50.22, 49.07, 48.11, 47.27, 46.52] },
  truck: { price: 0, paint: 'sun', line: 'Heavy and tall. Rain doesn’t bother it.', laps: [52.58, 50.96, 49.52, 48.19, 47.05, 46.09] },
  coupe: { price: 3500, paint: 'copper', line: 'Good at everything, and it forgives you.', laps: [50.99, 49.6, 48.47, 47.45, 46.58, 45.79] },
  muscle: { price: 5000, paint: 'cherry', line: 'More engine than it needs. Long slides, long straights.', laps: [51.5, 50.3, 49.3, 48.42, 47.63, 46.88] },
  wedge: { price: 9000, paint: 'ink', line: 'Low, sharp and quick. It tells you off in the rain.', laps: [50.33, 48.81, 47.48, 46.27, 45.25, 44.38] },
};
/* six kinds of parts, five steps each. cost: next to the others, by what a step is worth on the clock */
const PARTS = [['tires', 'Tires', 'More grip, most of all in the rain.', 1.35], ['power', 'Engine', 'Pulls harder, everywhere.', 1.1], ['turbo', 'Turbo', 'Waits a moment, then pushes.', 1.05], ['ride', 'Suspension', 'Answers sooner, leans less.', .85], ['weight', 'Weight', 'Lighter. Everything gets easier.', .8], ['brakes', 'Brakes', 'Stops shorter, so you can brake later.', .65]];
const STEP = [220, 420, 760, 1300, 2100], MAX = 5, price = (part, n) => Math.round(STEP[n - 1] * (PARTS.find(p => p[0] === part) || [0, 0, 0, 1])[3] / 10) * 10;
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
/** the car a rival brings to a race where the cars are worth this lap: a quick car stays half as much quicker as it is by nature. ease: what a driver holds back when even the bare car is too quick (or finds, when it can't get there) */
const fit = (kind, lap) => { const want = lap + .5 * (CARS[kind].laps[0] - 51.4), x = stepsFor(kind, want), n = Math.min(5, Math.max(0, x)), has = CARS[kind].laps, l = has[Math.floor(n)] + (has[Math.min(5, Math.floor(n) + 1)] - has[Math.floor(n)]) * (n % 1); return { up: even(+n.toFixed(2)), ease: Math.max(-.04, Math.min(.03, (l - want) / want * .8)) }; };
/* ---- what a race brings, for the lowest class on Normal ---- */
const PAY = { place: [420, 310, 235, 180, 140, 110], clean: 9, pass: 24, slide: 11, spotless: 90, best: 60, solo: 60 }, TOP = { clean: 24, pass: 10, slide: 20 }, HARD = { easy: .8, normal: 1, hard: 1.3 }, NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
/** r: { place (0: nobody else was there), lap: the worth of the cars, level, clean, pass, slide (points as the game says them), walls, best: your best lap in this car, share: less for a car above the evening's class }
    gives the lines of the bill, in the order they're counted: [[words, money], …] */
function bill(r) { const k = CLASSES[classOf(r.lap)][2] * (HARD[r.level] || 1) * (r.share || 1), out = [], add = (t, n) => { n = Math.round(n * k / 5) * 5; if (n > 0) out.push([t, n]); }, many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  if (r.place) add(`${NTH[r.place]} place`, PAY.place[r.place - 1]); else add('Two laps alone', PAY.solo);
  if (r.clean > 0) add(many(r.clean, 'clean corner', 'clean corners'), Math.min(TOP.clean, r.clean) * PAY.clean); if (r.pass > 0) add(many(r.pass, 'close pass', 'close passes'), Math.min(TOP.pass, r.pass) * PAY.pass);
  const s = Math.floor(r.slide / 100); if (s > 0) add('Slides', Math.min(TOP.slide, s) * PAY.slide); if (!r.walls) add('Not a scratch', r.place ? PAY.spotless : PAY.spotless / 3); if (r.best) add('Your best lap in this car', PAY.best); return out; }
/* ---- the evenings on the street. lap: what the cars are worth that evening. Every race: [what to do, whom it's about, the street]. beat: finish ahead of them; duel: just the two of you; win: ahead of everybody.
   paint, car: what's in it for you when the evening is done; line: one thing everybody in Vesper knows about them ---- */
const EVENINGS = [
  { id: 'kit', name: 'First night', line: 'Kit turns up in a yellow truck. Nobody has ever asked if that’s allowed.', lap: 51.6, cash: 300, paint: 'gearbox', races: [['beat', 'ines'], ['beat', 'oskar'], ['beat', 'teo'], ['beat', 'kit', 'rain'], ['duel', 'kit']] },
  { id: 'ines', name: 'One corner left', line: 'Ines is fourth the whole way round. Then there’s one corner left.', lap: 50.3, cash: 450, paint: 'tide', races: [['beat', 'kit'], ['beat', 'june', 'after'], ['beat', 'teo oskar'], ['beat', 'ines'], ['duel', 'ines'], ['win', 'ines']] },
  { id: 'teo', name: 'Sideways', line: 'Teo takes every corner sideways. He doesn’t have to.', lap: 49.5, cash: 650, paint: 'rust', races: [['beat', 'oskar'], ['beat', 'kit ines', 'rain'], ['beat', 'mara'], ['beat', 'teo'], ['duel', 'teo', 'after'], ['win', 'teo']] },
  { id: 'oskar', name: 'Pie night', line: 'Oskar stops for a pie in the middle of the race. He still comes in third.', lap: 48.7, cash: 900, paint: 'crust', races: [['beat', 'teo'], ['beat', 'june'], ['beat', 'ines kit', 'after'], ['beat', 'oskar'], ['duel', 'oskar', 'rain'], ['win', 'oskar']] },
  { id: 'june', name: 'High score', line: 'June’s initials are on every machine on the pier. She’d like them here too.', lap: 48.0, cash: 1200, paint: 'insert', races: [['beat', 'kit', 'rain'], ['beat', 'mara oskar'], ['beat', 'teo ines'], ['beat', 'june'], ['duel', 'june', 'after'], ['win', 'june']] },
  { id: 'mara', name: 'Between moves', line: 'Mara races at half past ten and plays chess at two. She sleeps between moves.', lap: 47.3, cash: 1600, paint: 'loft', races: [['beat', 'june'], ['beat', 'oskar teo', 'rain'], ['beat', 'june kit'], ['beat', 'mara'], ['duel', 'mara', 'after'], ['win', 'mara']] },
  { id: 'rafa', name: 'The milk race', line: 'Four in the morning. The cup is a milk bottle, and Rafa has come for it.', lap: 46.7, cash: 2500, paint: 'milk', car: ['wedge'], races: [['beat', 'kit ines', 'after'], ['beat', 'june teo'], ['beat', 'mara'], ['beat', 'rafa', 'rain'], ['win', 'mara'], ['duel', 'rafa']] },
];
const RACES = EVENINGS.flatMap((e, i) => e.races.map((r, j) => ({ id: `${e.id}${j + 1}`, e: i, j, go: r[0], who: r[1].split(' '), street: r[2] || 'dry', lap: e.lap, last: j === e.races.length - 1 })));
/** did it work out? places: { ines: 3, … }, mine: your place */
const beaten = (r, mine, places) => r.go === 'win' ? mine === 1 : r.who.every(k => !(places[k] < mine));
/** what a race of the evenings pays on top the first time */
const purse = r => Math.round(EVENINGS[r.e].cash * (r.last ? 1 : .35) / 10) * 10;
/* ---- the book: what is saved. d: a count for every window ({ in, out, races, wins }), only ever higher; t: choices and things, each with the time it was made as its last number ---- */
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null, num = (v, lo = 0, hi = 1e9) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo)), KEY = 'race-garage';
/** mem: { get(name), set(name, text) }; clock: the time in milliseconds */
function book(mem, clock = Date.now) {
  let win = ''; const own = () => { if (!win) { win = mem.get('race-window') || ''; if (!/^[a-z0-9]{8}$/.test(win)) { win = Array.from({ length: 8 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join(''); mem.set('race-window', win); } } return win; };
  const parse = s => { try { return obj(JSON.parse(s)); } catch (e) { return null; } };
  /** whatever is in there: only what makes sense is taken, and nothing that's unknown is thrown away */
  const tidy = g => { g = g || {}; g.v = g.v || 1; g.d = obj(g.d) || {}; g.t = obj(g.t) || {}; for (const w in g.d) { const q = g.d[w] = obj(g.d[w]) || {}; for (const k in q) q[k] = num(q[k]); } for (const k in g.t) if (!Array.isArray(g.t[k]) || !Number.isFinite(g.t[k].at(-1))) delete g.t[k]; return g; };
  const sum = (g, k) => { let n = 0; for (const w in g.d) n += g.d[w][k] || 0; return n; }, tag = (g, k) => g.t[k] || null;
  const has = (g, car) => { if (!CARS[car]) return false; const c = tag(g, 'car:' + car); return c ? c[0] >= 0 : !CARS[car].price; }, step = (g, car, p) => { const u = tag(g, `up:${car}:${p}`); return u ? [Math.floor(num(u[0], 0, MAX)), num(u[1]), Math.floor(num(u[2], 0, MAX))] : [0, 0, 0]; };
  /** what the steps in a car give back, from the top one down: all of what they cost until they were raced, then half. whole: all of them, or only the last */
  const back = ([n, paid, used], p, whole) => { let got = 0, off = 0; for (let i = n; i > 0 && (whole || i === n); i--) { const c = i > 1 ? Math.min(paid - off, price(p, i)) : paid - off; off += c; got += i > used ? c : c / 2; } return [Math.floor(got), off]; };
  /* parts of a car that isn't there any more (sold in one window, tuned in the other) cost nothing */
  const money = g => { let n = sum(g, 'in') - sum(g, 'out'); for (const k in g.t) if (k.startsWith('car:')) n -= Math.max(0, num(g.t[k][0], -1)); else if (k.startsWith('up:') && has(g, k.split(':')[1])) n -= num(g.t[k][1]); return Math.round(n); };
  /* two windows that both spent the same money: the newest things go back at what they cost, until it adds up */
  const settle = g => { for (let i = 0; i < 400 && money(g) < 0; i++) { let best = null; for (const k in g.t) { const e = g.t[k]; if ((k.startsWith('car:') ? e[0] > 0 : k.startsWith('up:') && e[1] > 0 && has(g, k.split(':')[1])) && (!best || e.at(-1) > g.t[best].at(-1))) best = k; } if (!best) break; const e = g.t[best], [, car, p] = best.split(':'); if (p) { const s = step(g, car, p), off = back(s, p)[1]; g.t[best] = [Math.max(0, s[0] - 1), s[0] > 1 ? s[1] - off : 0, Math.min(s[2], Math.max(0, s[0] - 1)), e.at(-1) + 1]; } else g.t[best] = [-1, 0, e.at(-1) + 1]; } return g; };
  const read = () => { const s = mem.get(KEY); const g = parse(s); if (s && !g) mem.set(KEY + '-broken', String(s).slice(0, 60000)); return settle(tidy(g)); };
  /** every change reads first and writes at once: two windows on one storage never work on an old copy */
  const change = f => { const g = read(); let top = 0; for (const k in g.t) top = Math.max(top, g.t[k].at(-1)); const at = Math.max(clock(), top + 1), put = (k, ...v) => { g.t[k] = [...v, at]; }, count = (k, n) => { const q = g.d[own()] = g.d[own()] || {}; q[k] = (q[k] || 0) + Math.max(0, Math.round(n)); }, r = f(g, put, count); if (r !== false) { mem.set(KEY, JSON.stringify(g)); if (B.saved) B.saved(); } return r !== false; };
  const B = {
    read, change, money: () => money(read()), saved: null,
    /** everything the garage shows: money, the cars, what's in them, what was won */
    all() { const g = read(), cars = {}; for (const k in CARS) { const up = {}, used = {}; for (const [p] of PARTS) { const s = step(g, k, p); up[p] = s[0]; used[p] = s[2]; } const c = tag(g, 'car:' + k), pa = tag(g, 'paint:' + k), se = tag(g, 'set:' + k), be = tag(g, 'best:' + k); cars[k] = { kind: k, own: has(g, k), paid: c ? Math.max(0, num(c[0])) : 0, driven: c ? !!c[1] : true, up, used, paint: pa ? String(pa[0]) : CARS[k].paint, set: se ? num(se[0], 0, 1) : .5, best: be ? num(be[0]) : 0 }; }
      const won = new Set(Object.keys(g.t).filter(k => k.startsWith('won:')).map(k => k.slice(4))), at = tag(g, 'now'), mine = Object.keys(cars).filter(k => cars[k].own), now = at && cars[at[0]] && cars[at[0]].own ? at[0] : mine.includes('hatch') ? 'hatch' : mine[0]; return { money: money(g), cars, now, won, races: sum(g, 'races'), wins: sum(g, 'wins'), paints: Object.keys(PAINTS).filter(p => won.has('paint-' + p)), next: RACES.find(r => !won.has(r.id)) || null }; },
    pick: car => change((g, put) => has(g, car) && (put('now', car), true)), paint: (car, p) => change((g, put) => has(g, car) && (put('paint:' + car, p), true)), set: (car, v) => change((g, put) => has(g, car) && (put('set:' + car, +num(v, 0, 1).toFixed(2)), true)),
    buyCar: car => change((g, put) => !has(g, car) && !!CARS[car] && money(g) >= CARS[car].price && (PARTS.forEach(([p]) => { if (tag(g, `up:${car}:${p}`)) put(`up:${car}:${p}`, 0, 0, 0); }), put('car:' + car, CARS[car].price, 0), put('now', car), true)),
    /** a car you never raced goes back for all of it, one you did for half; what's in it goes with it, by the same rule. The ones from the start stay */
    worth(car) { const g = read(), c = tag(g, 'car:' + car); if (!has(g, car) || !c || !(c[0] > 0)) return 0; let n = c[1] ? c[0] / 2 : c[0]; for (const [p] of PARTS) n += back(step(g, car, p), p, true)[0]; return Math.floor(n); },
    sellCar: car => { const n = B.worth(car); return n > 0 && change((g, put, count) => { let paid = tag(g, 'car:' + car)[0]; for (const [p] of PARTS) { const s = step(g, car, p); if (s[0]) { paid += s[1]; put(`up:${car}:${p}`, 0, 0, 0); } } put('car:' + car, -1, 0); count('out', paid - n); }); },
    price: (car, p) => { const n = step(read(), car, p)[0]; return n < MAX ? price(p, n + 1) : 0; },
    buy: (car, p) => change((g, put) => { const [n, paid, used] = step(g, car, p); if (!has(g, car) || n >= MAX || money(g) < price(p, n + 1)) return false; put(`up:${car}:${p}`, n + 1, paid + price(p, n + 1), used); }),
    /** what the last step gives back: all of it until it was raced, then half */
    refund: (car, p) => back(step(read(), car, p), p)[0],
    sell: (car, p) => change((g, put, count) => { const s = step(g, car, p); if (!s[0]) return false; const [n, all] = back(s, p); put(`up:${car}:${p}`, s[0] - 1, s[1] - all, Math.min(s[2], s[0] - 1)); count('out', all - n); }),
    /** a race is over: q: { car, money, won: [names], win, best: lap }. Whatever was in the car has been driven now */
    raced: q => change((g, put, count) => { count('in', q.money); count('races', 1); if (q.win) count('wins', 1); const c = tag(g, 'car:' + q.car); if (c && c[0] > 0 && !c[1]) put('car:' + q.car, c[0], 1); for (const [p] of PARTS) { const s = step(g, q.car, p); if (s[0] > s[2]) put(`up:${q.car}:${p}`, s[0], s[1], s[0]); } if (q.best) put('best:' + q.car, +q.best.toFixed(3)); for (const w of q.won || []) if (!tag(g, 'won:' + w)) put('won:' + w, 1); if (q.gift && !has(g, q.gift)) put('car:' + q.gift, 0, 0); }),
    /** somebody who drove before there was a garage keeps the car they had */
    keep: (car, paint) => change((g, put) => { if (tag(g, 'old')) return false; put('old', 1); if (!CARS[car]) return; if (!has(g, car)) put('car:' + car, 0, 1); put('now', car); if (paint) put('paint:' + car, paint); }),
  };
  return B; }
return { CARS, PARTS, PAINTS, CLASSES, EVENINGS, RACES, PAY, price, classOf, lapOf, fit, stepsFor, even, bill, beaten, purse, book, MAX, NTH };
})();
if (typeof module !== 'undefined') module.exports = RaceGarage;
