'use strict';
/* The storm vehicles as data: what each of them is, how it drives, what can be bolted on, what color it wears, and the book in which all of that is kept. No picture and no page in here: it runs in Node, too.
   Who uses it: games/storm.js (StormRigs.now(keep) gives the vehicle that goes out: its drive numbers and what storm-truck.js is to load and to paint), games/storm-garage.js (the garage), games/race-garage.js keeps the book.
   A RIG IS ONE ENTRY OF RIGS, a part one line of PARTS; nothing else has to be written for a new one but its shape (scratch/rigs/*.py -> storm-<name>.bin). How: see the notes at RIGS and PARTS.
   TWO PURSES, NEVER MIXED. Racing pays money, and money buys racing parts (race-garage.js). Helping pays points, and points open rescue vehicles and their parts (this file). Both stand in the same saved book
   (localStorage loudbox-race-garage: { v, d: { window: { in, races, wins, help } }, t: { key: [values..., time] } }), so backups and two windows are joined by what index.html does already (stJoinG: the higher count of a window,
   the later choice), and a version that knows nothing of rigs carries their keys along untouched. The sum of money is never written down, and here neither is the sum of points: earned minus paid. */
var StormRigs = (() => {
/* ---- what a vehicle is ----
   name, line (one sentence, spoken), file: its shape; price: points (0: yours from the start); seats: how many can be taken along besides the two in front;
   good, bad: two or three words each, for the garage; sign: what stands on its side [big, place, small], plate: its number;
   paint: the colors it can wear, the first is how it comes; way: how two colors share it (WAYS);
   dirt: how much of the road is on it before its first day; eye: from the hood, [ahead of its middle, how high]; long, tall: how much farther back and higher the camera behind it stays; deck: how high its body is, for things that fall on it;
   swims, bridge, road: for the open land (deep water; too heavy for old wooden bridges; only on roads);
   drive: how it moves. Only what differs from the old truck (BASE below) has to be named. Everything a spring, a tire or the wind does is counted per kilo, so a heavier one needs no other springs */
const BASE = { M: 3200, FRONT: 1.42, REAR: 1.48, TURN: 1.72, CG: .75, KP: 1.9, KR: .55, SPR: 66.7 / 4, TYRE: 107, MU: .036, IN: .15, MOST: .235,   // kilos; axles from the middle; how hard to turn, how high its weight sits, how hard to tip forward and sideways; springs, tires, what a wheel weighs, how far a spring goes, its iron stop
  HALF: .835, GRIP_: 1, SOFT_: 1, PULL: 4.6, POWER: 62, STOP: 8.6, LOCK: .60, HAND: 2.9,   // half the track; tires on every ground, and how much soft ground holds it back; engine: metres a second more each second, and how that ends with speed; brakes; how far the front wheels turn, how quickly
  SIDE: 9.8, FACE: 3.0, LIFT: 1,   // what the wind finds: square metres from the side, from ahead, how much it lifts
  HULL: [2.0, .7, -.7, -1.9], ROUND_: .92, TAKES: 1 };   // where it is solid: balls along its middle, how big; how much of a blow it feels
const RIGS = {
  truck: { name: 'Unit 7', line: 'The old one-ton. It knows every storm by its first name.', file: 'storm-truck.bin', more: 'storm-truck-x.bin', price: 0, seats: 1, good: ['Quick', 'Radar', 'Fine off the road'], bad: ['Few seats'], sign: ['STORM WATCH', 'VESPER', 'ALL WEATHER   UNIT 7'], plate: '7-STORM', paint: 'pine', eye: [.55, 2.02], long: 0, tall: 0, deck: 1.9, dirt: { mud: .8, dust: .5 }, drive: {} },
  otter: { name: 'The Otter', line: 'Eight wheels, twelve tons, two propellers. Hail is a sound to it, nothing more.', file: 'storm-otter.bin', price: 90, seats: 10, good: ['Swims', 'Shrugs off hail', 'Ten seats'], bad: ['Slow to turn', 'Long to stop', 'Too heavy for old bridges'], sign: ['STORM RESCUE', 'VESPER', 'IT FLOATS   UNIT 12'], plate: '12-OTTER', paint: 'pine', eye: [1.75, 2.62], long: 2.6, tall: .75, size: [1.39, 3.46], deck: 2.12, dirt: { mud: .35, dust: .35 }, swims: true, bridge: true,
    drive: { M: 11800, FRONT: 1.65, REAR: 1.49, TURN: 3.9, CG: 1.02, KP: 3.7, KR: .82, SPR: 24, TYRE: 128, MU: .052, IN: .13, MOST: .21, HALF: 1.115, GRIP_: .93, SOFT_: .55, PULL: 2.7, POWER: 37, STOP: 6.1, LOCK: .46, HAND: 1.9, SIDE: 16.5, FACE: 5.6, LIFT: 1.6, HULL: [2.5, 1.0, -.7, -2.4], ROUND_: 1.24, TAKES: .34 } },
};
/* ---- what can be bolted on ----
   [ id, name, what it does (one sentence), steps: price of each, for: which rigs (absent: all), x: the piece of the shape that is then drawn, step by step ('x-' + this + step), wheel: true: it brings other wheels,
     does: what a step changes: { number of BASE: [factor, more] }, less: what it costs besides, said in two or three words ] */
const PARTS = [
  { id: 'springs', name: 'Springs', says: 'Longer, stronger, a second damper. It lands softer and leans less.', steps: [8, 16], does: { SPR: [1.10, 0], IN: [1.12, 0], MOST: [1.10, 0], KR: [1.05, 0], CG: [1, .03] }, less: 'Stands higher' },
  { id: 'tires', name: 'Tires', says: 'Coarse blocks and a ring that holds them on. Mud lets go of you sooner.', steps: [18], wheel: true, does: { GRIP_: [1.07, 0], SOFT_: [.80, 0], M: [1, 60] }, less: 'Heavier, louder' },
  { id: 'engine', name: 'Engine', says: 'More air, more water to cool it. It pulls when it counts.', steps: [10, 20, 35], x: 'breath', does: { PULL: [1.09, 0], POWER: [1.10, 0] }, less: 'Louder' },
  { id: 'brakes', name: 'Brakes', says: 'Bigger drums. It stops before the bridge does.', steps: [8, 16], does: { STOP: [1.10, 0] }, less: '' },
  { id: 'armor', name: 'Armor', says: 'First bars before the glass, then plates on the doors.', steps: [12, 24], x: 'armor', does: { TAKES: [.78, 0], M: [1.045, 0] }, less: 'Heavier' },
  { id: 'anchor', name: 'Anchors', says: 'Two spikes that go into the ground. The wind has to pull harder.', steps: [30], x: 'anchor', does: { LIFT: [.80, 0], SIDE: [.92, 0], M: [1, 160] }, less: 'Heavier' },
  { id: 'lamps', name: 'Lamps', says: 'A bar over the glass and one on every corner. Night gets shorter.', steps: [6], x: 'lamps', does: {}, less: '' },
];
/* ---- paint: a name, the color as light gives it back (linear) ---- */
const PAINT = { pine: ['Pine', [.050, .136, .112]], signal: ['Signal orange', [.62, .13, .012]], sand: ['Sand', [.42, .30, .155]], chalk: ['Chalk', [.60, .58, .52]], cobalt: ['Cobalt', [.022, .075, .235]], barn: ['Barn red', [.30, .022, .016]], wheat: ['Wheat', [.64, .37, .035]], slate: ['Slate', [.085, .105, .125]], plum: ['Plum', [.105, .022, .075]], mint: ['Mint', [.24, .46, .36]], coal: ['Coal', [.018, .019, .021]], sky: ['Sky', [.17, .36, .52]] };
const WAYS = { plain: 'One color', belt: 'Two halves', roof: 'Light roof', line: 'A line along it', bow: 'Two over the nose', bars: 'Slanted bars' };
const PLATES = ['7-STORM', '12-OTTER', 'EYE-WALL', 'NOT-YET', 'HOLD-ON', 'LOW-PRES', 'BRB-RAIN', 'ASK-CORA'];
/* the same few lines paint it in the storm and in the garage. o: the place on the vehicle (right, ahead, up), h: how high its belt runs, r: where its roof begins */
const COAT = `uniform vec3 rgA, rgB; uniform vec4 rgW;   // both colors; which way they share it, belt, roof, half its width
vec3 coat(vec3 o, vec3 n, float px){ int w = int(rgW.x + .5); float e = max(px, .0015), k = 0.; if (w == 1) k = smoothstep(e, -e, o.z - rgW.y); else if (w == 2) k = smoothstep(-e, e, o.z - rgW.z); else if (w == 3){ float z = o.z - rgW.y; k = smoothstep(.055 + e, .055 - e, abs(z - .02)) + smoothstep(.012 + e, .012 - e, abs(z - .105)); k *= smoothstep(.25, .45, abs(n.x)); } else if (w == 4){ float x = abs(o.x) - rgW.w*.27; k = smoothstep(rgW.w*.13 + e, rgW.w*.13 - e, abs(x))*smoothstep(.12, .3, n.z + max(abs(n.y) - .5, 0.)); } else if (w == 5){ float s = o.y + o.z*.8, f = abs(fract(s/.62) - .5)*.62; k = smoothstep(.155 + e, .155 - e, f)*smoothstep(e, -e, o.z - rgW.y)*smoothstep(.25, .45, abs(n.x) + abs(n.y)); } return mix(rgA, rgB, clamp(k, 0., 1.)); }`;
const SHAPE = { truck: { belt: 1.19, roof: 1.90, half: .80 }, otter: { belt: 1.44, roof: 2.085, half: 1.20 } };   // where paint changes

/* ---- the numbers of one that stands there with these parts ---- */
const drive = (id, up = {}) => { const d = { ...BASE, ...RIGS[id].drive }; for (const p of PARTS) for (let i = 0; i < Math.min(up[p.id] | 0, p.steps.length); i++) for (const k in p.does) d[k] = d[k] * p.does[k][0] + p.does[k][1]; d.HULL = d.HULL.slice(); return d; };
/** the pieces that are drawn: names of meshes in its file. Of plates and bars every step stays, of towers there's one */
const pieces = (id, up = {}) => { const o = []; for (const p of PARTS) if (p.x && up[p.id]) { if (p.x === 'breath') o.push('x-breath'); else if (p.steps.length > 1) for (let i = 1; i <= up[p.id]; i++) o.push(`x-${p.x}${i}`); else o.push('x-' + p.x); } return o; };
/* what one can compare in the garage: name, how to read it off, how it's written, which way is better */
const FACTS = [['pull', 'Quick', d => d.PULL * Math.min(1, d.POWER / 62 + .2), 1], ['turn', 'Turns', d => d.LOCK * d.HAND / Math.sqrt(d.TURN), 1], ['stop', 'Stops', d => d.STOP * d.GRIP_, 1], ['soft', 'Mud', d => d.GRIP_ / d.SOFT_, 1], ['hold', 'Stands in wind', d => d.M / (d.SIDE * Math.sqrt(d.LIFT * d.CG)), 1], ['tough', 'Takes a blow', d => 1 / d.TAKES, 1]];
const facts = (id, up) => { const d = drive(id, up); return Object.fromEntries(FACTS.map(([k, , f]) => [k, f(d)])); };
const ends = (() => { const o = {}; for (const id in RIGS) for (const full of [0, 9]) { const f = facts(id, Object.fromEntries(PARTS.map(p => [p.id, full]))); for (const k in f) { const q = o[k] = o[k] || [1e9, -1e9]; q[0] = Math.min(q[0], f[k]); q[1] = Math.max(q[1], f[k]); } } return o; })(), share = (k, v) => { const [a, b] = ends[k], l = Math.log; return Math.min(1, Math.max(.05, .10 + .90 * (l(v) - l(a)) / (l(b) - l(a) || 1))); };

/* ---- what helping is worth. life, warned, taken: the open land pays them as soon as there is somebody to help; film and near are what today's chase gives ---- */
const EARN = { life: 10, warned: 4, taken: 3, dodged: 1, film: 5, near: { 50: 1, 30: 2, 20: 4, 10: 8 } };   // film: every so many seconds within a hundred feet a point
/** a: { life, warned, taken, dodged (how many), film (seconds), passes (how near each one was, in feet), or feet (one alone) } -> [[what, points], ...] */
const thanks = a => { const L = [], n = (k, t) => { const v = Math.floor(a[k] || 0); if (v > 0) L.push([t(v), v * EARN[k]]); }; n('life', v => v === 1 ? 'One life' : v + ' lives'); n('warned', v => v === 1 ? 'A house warned' : v + ' houses warned'); n('taken', v => v === 1 ? 'One brought to shelter' : v + ' brought to shelter'); n('dodged', v => v + ' things dodged'); const f = Math.floor((a.film || 0) / EARN.film); if (f > 0) L.push([`${Math.round(a.film)} seconds of film`, f]); const T = Object.keys(EARN.near).map(Number).sort((x, y) => x - y), P = (a.passes || (a.feet != null ? [a.feet] : [])).map(f => T.find(m => f < m)).filter(Boolean); if (P.length) L.push([P.length > 1 ? `${P.length} close passes` : `Nearer than ${P[0]} feet`, P.reduce((s, m) => s + EARN.near[m], 0)]); return L; };

/* ---- the book. store: what RaceGarage.book gives ({ read(), change(f) }), or the plain keep of a page ({ get, set }): then the few lines below read and write the same text ---- */
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null, num = v => Number.isFinite(+v) ? Math.max(0, +v) : 0, K = { rig: id => 'rig:' + id, up: (id, p) => `rigup:${id}:${p}`, paint: id => 'rigpaint:' + id, plate: id => 'rigplate:' + id, scars: id => 'rigscars:' + id, now: 'rignow' };
/** the same book without the garage: for the chase, which doesn't load race-garage.js. Nothing in it is thrown away that isn't understood */
function pocket(keep) { const KEY = 'race-garage', get = k => { try { return keep.get(k); } catch (e) { return null; } }; let ram = null; const read = () => { let g = null; try { g = obj(JSON.parse(ram || get(KEY))); } catch (e) { /* unreadable: a new one */ } g = g || {}; g.v = g.v || 1; g.d = obj(g.d) || {}; g.t = obj(g.t) || {}; for (const k in g.t) if (!Array.isArray(g.t[k]) || !Number.isFinite(g.t[k].at(-1))) delete g.t[k]; return g; };
  return { read, change(f) { const g = read(); let top = 0; for (const k in g.t) top = Math.max(top, g.t[k].at(-1)); const at = Math.max(Date.now(), top + 1), put = (k, ...v) => { g.t[k] = [...v, at]; }, count = (k, n) => { let w = get('race-window'); if (!/^[a-z0-9]{8}$/.test(w || '') || !g.d[w]) { do w = Array.from({ length: 8 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join(''); while (g.d[w]); try { keep.set('race-window', w); } catch (e) { /* a private window */ } } const q = g.d[w] = obj(g.d[w]) || {}; q[k] = num(q[k]) + Math.max(0, Math.round(num(n))); }; if (f(g, put, count) === false) return false; const s = JSON.stringify(g); try { keep.set(KEY, s); } catch (e) { /* full, or a private window */ } ram = get(KEY) === s ? null : s; return true; } }; }
function book(store) { const S = store.read ? store : pocket(store), tag = (g, k) => Array.isArray(g.t[k]) ? g.t[k] : null;
  const has = (g, id) => !!RIGS[id] && (!RIGS[id].price || num((tag(g, K.rig(id)) || [])[0]) > 0), step = (g, id, p) => { const e = tag(g, K.up(id, p.id)); return e ? [Math.min(p.steps.length, Math.floor(num(e[0]))), num(e[1])] : [0, 0]; };
  /* also what was paid for one this version doesn't know (it came from a newer one) stays paid */
  const spent = g => { let n = 0; for (const k in g.t) if (k.startsWith('rig:')) n += num(g.t[k][0]); else if (k.startsWith('rigup:')) n += num(g.t[k][1]); return n; }, earned = g => { let n = 0; for (const w in g.d) n += num(obj(g.d[w]) && g.d[w].help); return n; }, points = g => Math.max(0, earned(g) - spent(g)), fits = (id, p) => !p.for || p.for.includes(id);
  const parse = (s, d) => { try { return obj(JSON.parse(s)) || d; } catch (e) { return d; } }, sane = s => { const c = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(+v) ? +v : 0)), l = (a, m, n) => (Array.isArray(a) ? a : []).slice(-m).filter(q => Array.isArray(q) && q.length === n && q.every(Number.isFinite)); return { mud: c(s.mud, 0, 1), dust: c(s.dust, 0, 1), hail: c(s.hail, 0, 1), fall: c(s.fall, 0, 1), hurt: c(s.hurt, 0, 1), hits: l(s.hits, 8, 8), stars: l(s.stars, 3, 4) }; };
  const one = (g, id) => { const up = {}; for (const p of PARTS) if (fits(id, p)) up[p.id] = step(g, id, p)[0]; const pt = tag(g, K.paint(id)) || [], pl = tag(g, K.plate(id)), sc = tag(g, K.scars(id)), R = RIGS[id]; return { id, own: has(g, id), up, a: PAINT[pt[0]] ? pt[0] : R.paint, b: PAINT[pt[1]] ? pt[1] : 'chalk', way: WAYS[pt[2]] ? pt[2] : 'plain', mine: !!PAINT[pt[0]], plate: pl && typeof pl[0] === 'string' && plateOf(pl[0]) || R.plate, scars: sane(sc && typeof sc[0] === 'string' ? parse(sc[0], R.dirt) : R.dirt) }; };
  const B = { store: S,
    all() { const g = S.read(), l = (tag(g, K.now) || [])[0], now = has(g, l) ? l : 'truck'; return { points: points(g), earned: earned(g), now, rigs: Object.fromEntries(Object.keys(RIGS).map(id => [id, one(g, id)])) }; },
    pick: id => S.change((g, put) => has(g, id) && (put(K.now, id), true)),
    /** a vehicle: paid once, stays */
    open: id => S.change((g, put) => { if (!RIGS[id] || has(g, id) || points(g) < RIGS[id].price) return false; put(K.rig(id), RIGS[id].price); put(K.now, id); }),
    price: (id, pid) => { const p = PARTS.find(q => q.id === pid), n = step(S.read(), id, p)[0]; return n < p.steps.length ? p.steps[n] : 0; },
    buy: (id, pid) => S.change((g, put) => { const p = PARTS.find(q => q.id === pid); if (!p || !has(g, id) || !fits(id, p)) return false; const [n, paid] = step(g, id, p); if (n >= p.steps.length || points(g) < p.steps[n]) return false; put(K.up(id, pid), n + 1, paid + p.steps[n]); }),
    /** off again: every point comes back. Nobody is to be sorry for having tried something */
    sell: (id, pid) => S.change((g, put) => { const p = PARTS.find(q => q.id === pid); if (!p) return false; const [n, paid] = step(g, id, p); if (!n) return false; put(K.up(id, pid), n - 1, Math.max(0, paid - p.steps[n - 1])); }),
    paint: (id, a, b, way) => S.change((g, put) => { const o = one(g, id); if (!has(g, id)) return false; put(K.paint(id), PAINT[a] ? a : o.a, PAINT[b] ? b : o.b, WAYS[way] ? way : o.way); }),
    plate: (id, s) => S.change((g, put) => has(g, id) && !!plateOf(s) && (put(K.plate(id), plateOf(s)), true)),
    /** how it came home: mud, dust, dents (place, size, direction, seed), cracks. mend: as new, wash: only the dirt goes */
    scars: (id, s) => S.change((g, put) => { if (!RIGS[id]) return false; const r = v => Math.round(v * 1000) / 1000, q = sane(s); q.hits = q.hits.map(h => h.map(r)); q.stars = q.stars.map(h => h.map(r)); for (const k of ['mud', 'dust', 'hail', 'fall', 'hurt']) q[k] = r(q[k]); put(K.scars(id), JSON.stringify(q)); }),
    mend: id => S.change((g, put) => { const s = one(g, id).scars; put(K.scars(id), JSON.stringify({ mud: s.mud, dust: s.dust })); }), wash: id => S.change((g, put) => { const s = one(g, id).scars; put(K.scars(id), JSON.stringify({ ...s, mud: .06, dust: .08 })); }),
    /** points for a day out: a as in thanks(). Gives back the lines */
    earn(a) { const L = thanks(a), n = L.reduce((s, l) => s + l[1], 0); if (n > 0) S.change((g, put, count) => { count('help', n); }); return L; } };
  return B; }
const plateOf = s => String(s || '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').trim().slice(0, 8).trim();
const WAY = Object.keys(WAYS);
/** what the shader wants to know of its paint */
const coatOf = q => { const s = SHAPE[q.id]; return { rgA: PAINT[q.a][1], rgB: PAINT[q.b][1], rgW: [WAY.indexOf(q.way), s.belt, s.roof, s.half] }; };
/** the vehicle that goes out now, with everything storm.js needs of it */
function now(keep) { const B = book(keep), a = B.all(), q = a.rigs[a.now], R = RIGS[a.now]; return { ...q, book: B, rig: R, drive: drive(a.now, q.up), file: R.file, more: R.more, show: pieces(a.now, q.up), wheelB: !!q.up.tires, coat: coatOf(q), sign: R.sign }; }
return { RIGS, PARTS, PAINT, WAYS, WAY, PLATES, BASE, COAT, SHAPE, FACTS, EARN, drive, pieces, facts, share, thanks, book, now, coatOf, plateOf };
})();
if (typeof module !== 'undefined') module.exports = StormRigs; else window.StormRigs = StormRigs;
