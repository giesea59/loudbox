'use strict';
/* Bass Hills, the parts the other pieces share: the vehicles, the worlds, the upgrades, the missions, what you've earned (kept on
   this device), and small helpers. Load order: hill-kit, hill-road, hill-cars, hill-art, hill-garage, hill. */
const HillKit = (() => {
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const shade = (h, t) => rgb(t > 0 ? mixC(hex(h), [255, 255, 255], t) : mixC(hex(h), [0, 0, 0], -t));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const tm = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const keep = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* a private window */ } } };

/* ---------- the vehicles. Every one is a body on two sprung wheels; what changes is how heavy, how strong, how springy, how grippy.
   F: the push of the engine at the road (all wheels together); share: how much of it the back wheel gets; air: how fast it turns in
   the air; lift: how much the gas lifts the nose on the road; head: [x, y, r] where the driver's head is (hit it and the run is over);
   hull: points of the body that slide on the road; box: the picture's extent [x0, x1, y0, y1]; link: what joins body and wheels ---------- */
const VEH = [
  { id: 'rattler', name: 'Rattler', kind: 'buggy', note: 'A light buggy with a roll cage. Good at everything, great at nothing.', price: 0, col: '#F26B1D', m: 1, I: .62, mw: .12, rw: .44, mounts: [[-.84, -.2], [.88, -.2]], L0: .36, ks: 70, cd: 8, travel: .26, F: 16.4, share: .55, vmax: 25, grip: 1.2, air: 6.2, lift: 1.5, tank: 1, head: [-.18, .86, .19], hull: [[-1.25, -.3], [1.18, -.3], [1.4, .1], [-1.32, .36], [1.0, .36], [-.45, 1.06], [.24, 1.06]], box: [-1.55, 1.55, -.42, 1.18], link: 'shock' },
  { id: 'hornet', name: 'Hornet', kind: 'bike', note: 'A dirt bike. Quick off the line and in the air; it flips if you let it.', price: 1200, col: '#E8C21C', m: .5, I: .2, mw: .07, rw: .36, mounts: [[-.68, -.02], [.7, -.02]], L0: .3, ks: 36, cd: 4, travel: .24, F: 9.4, share: 1, vmax: 27, grip: 1.15, air: 10.5, lift: 2.6, tank: .8, head: [.12, 1.32, .16], hull: [[-.55, .05], [.6, .05], [0, .6], [-.35, .55]], box: [-1.05, 1.15, -.25, 1.55], link: 'bike' },
  { id: 'ox', name: 'Ox', kind: 'pickup', note: 'A farm pickup. Heavy and steady, with a big tank; slow to turn over, slow to turn back.', price: 2500, col: '#3E7CC9', m: 1.7, I: 1.4, mw: .14, rw: .46, mounts: [[-1.2, -.28], [1.25, -.28]], L0: .32, ks: 125, cd: 15, travel: .22, F: 22, share: .5, vmax: 22, grip: 1.12, air: 3.6, lift: .8, tank: 1.5, head: [.44, .72, .17], hull: [[-1.8, -.32], [1.75, -.32], [1.9, .2], [-1.85, .38], [.62, .98], [-.3, .98]], box: [-1.95, 1.98, -.5, 1.05], link: 'none' },
  { id: 'hightop', name: 'Hightop', kind: 'monster', note: 'A monster truck: wheels as tall as you, a long soft fall, and it climbs anything.', price: 5000, col: '#2FA84F', m: 1.5, I: 1.3, mw: .25, rw: .78, mounts: [[-1.1, -.12], [1.15, -.12]], L0: .62, ks: 50, cd: 9, travel: .5, F: 24, share: .5, vmax: 24, grip: 1.25, air: 4.8, lift: 1, tank: 1.1, head: [.5, 1.0, .17], hull: [[-1.5, -.2], [1.55, -.2], [1.6, .45], [-1.5, .5], [.7, 1.42], [-.3, 1.42]], box: [-1.7, 1.75, -.45, 1.55], link: 'arm' },
  { id: 'frost', name: 'Frostline', kind: 'snowcat', note: 'A snow cat on tracks. It holds on to snow and ice like nothing else, but it isn’t fast.', price: 7500, col: '#D93A3A', m: 1.8, I: 1.6, mw: .18, rw: .42, mounts: [[-1.0, -.3], [1.05, -.3]], L0: .24, ks: 150, cd: 20, travel: .16, F: 25, share: .5, vmax: 17.5, grip: 1.42, ice: 1, air: 3.2, lift: .6, tank: 1.6, head: [.72, .86, .17], hull: [[-1.55, -.38], [1.55, -.38], [1.7, .3], [-1.55, .5], [.85, 1.3], [-.45, 1.3]], box: [-1.75, 1.85, -.8, 1.4], link: 'track' },
  { id: 'crab', name: 'Crater Crab', kind: 'rover', note: 'A six-wheel rover with little thrusters: hold the gas in the air to float. Made for the moon.', price: 11000, col: '#E6E6E0', m: .9, I: .75, mw: .1, rw: .38, mounts: [[-1.02, -.22], [1.02, -.22]], L0: .42, ks: 50, cd: 6, travel: .3, F: 13, share: .5, vmax: 24, grip: 1.18, air: 7, lift: 1, tank: 1.2, thrust: 1, head: [-.12, .98, .2], hull: [[-1.35, -.28], [1.35, -.28], [1.4, .25], [-1.4, .25], [.4, 1.25], [-.6, 1.25]], box: [-1.6, 1.6, -.45, 1.45], link: 'arm' },
];
/* upgrades: six steps each, the price rising; what a step does is in tuned() */
const UPG = [{ k: 'engine', name: 'Engine', what: 'More push and a higher top speed' }, { k: 'susp', name: 'Suspension', what: 'Softer landings, steadier in the air' }, { k: 'grip', name: 'Tires', what: 'More grip on every surface' }, { k: 'tank', name: 'Fuel tank', what: 'A tank that lasts longer' }];
const UPMAX = 6, STEP = [1, 1.7, 2.8, 4.3, 6.4, 9.2];
const upCost = (v, lv) => lv >= UPMAX ? 0 : Math.round((80 + v.price * .06) * STEP[lv] / 10) * 10;
function tuned(v, up) {   // a vehicle with its upgrades on
  const u = up || {}, e = u.engine | 0, s = u.susp | 0, g = u.grip | 0, t = u.tank | 0;
  return Object.assign({}, v, { F: v.F * (1 + .11 * e), vmax: v.vmax * (1 + .035 * e), cd: v.cd * (1 + .09 * s), travel: v.travel + .025 * s, air: v.air * (1 + .045 * s), grip: v.grip * (1 + .07 * g), tank: v.tank * (1 + .14 * t), lv: { e, s, g, t } });
}

/* ---------- the worlds: what the ground does (gravity, grip, how much the sand holds you back), the shape of the land, and what the
   song's beats become there ---------- */
const WORLDS = [
  { id: 'country', name: 'Green Hills', note: 'Rolling farmland, creeks with bridges, logs across the road.', price: 0, g: 13.5, grip: 1, roll: 0, hill: 1, steep: 1, tod: true },
  { id: 'canyon', name: 'Red Canyon', note: 'Mesas and sand. The sand drags at your wheels; the drops are steep.', price: 1800, need: ['country', 800], g: 13.5, grip: .9, roll: .22, hill: 1.12, steep: 1.05, tod: true, cliffs: .5 },
  { id: 'peaks', name: 'Frost Peaks', note: 'Snow and frozen ponds: slippery everywhere, long ski jumps.', price: 3500, need: ['canyon', 1000], g: 13.5, grip: .6, roll: .04, hill: 1.2, steep: 1, tod: true },
  { id: 'city', name: 'Night Highway', note: 'Rooftops after dark: ramps, and gaps between the buildings.', price: 5500, need: ['peaks', 1200], g: 13.5, grip: 1.1, roll: 0, hill: .32, steep: .7, gaps: 1 },
  { id: 'cave', name: 'Crystal Cave', note: 'A low rock ceiling: keep your head down over the jumps.', price: 8000, need: ['city', 1200], g: 13.5, grip: 1, roll: .02, hill: .8, steep: .9, ceil: 1 },
  { id: 'moon', name: 'Moon Base', note: 'A third of the gravity, craters everywhere, Earth over the horizon.', price: 12000, need: ['cave', 1500], g: 4.6, grip: .88, roll: 0, hill: 1.15, steep: 1, crater: 1 },
];
/* the missions: three a world, counted on a Drive; k is what the run kept count of */
const MIS = {
  country: [['flipB', 2, 'Do 2 back flips in one run', 150], ['dist', 500, 'Reach 500 m', 200], ['wheelie', 3, 'Hold a wheelie for 3 seconds', 250]],
  canyon: [['dry', 700, 'Reach 700 m without a fuel can', 300], ['air', 3, 'Stay in the air for 3 seconds', 300], ['coins', 150, 'Pick up 150 coins in one run', 350]],
  peaks: [['flipF', 1, 'Do a front flip', 300], ['dist', 900, 'Reach 900 m', 500], ['close', 3, 'Land 3 close calls in one run', 400]],
  city: [['gaps', 5, 'Clear 5 gaps in one run', 450], ['flips', 3, 'Do 3 flips in one run', 500], ['dist', 1200, 'Reach 1,200 m', 600]],
  cave: [['dist', 800, 'Reach 800 m', 600], ['wheelie', 5, 'Hold a wheelie for 5 seconds', 700], ['coins', 200, 'Pick up 200 coins in one run', 700]],
  moon: [['flips', 5, 'Do 5 flips in one run', 800], ['air', 6, 'Stay in the air for 6 seconds', 800], ['dist', 1500, 'Reach 1,500 m', 1000]],
};

/* ---------- what you've earned, on this device ---------- */
const SAVE = 'loudbox-hill-save';
function load() {
  let p = null; try { p = JSON.parse(keep.get(SAVE) || 'null'); } catch (e) { p = null; }
  p = p && typeof p === 'object' ? p : {}; const o = { coins: clamp(+p.coins || 0, 0, 1e8) | 0, veh: VEH.some(v => v.id === p.veh) ? p.veh : 'rattler', world: WORLDS.some(w => w.id === p.world) ? p.world : 'country', own: {}, up: {}, worlds: {}, best: {}, done: {}, total: +p.total || 0 };
  for (const v of VEH) { o.own[v.id] = !v.price || !!(p.own && p.own[v.id]); const u = p.up && p.up[v.id] || {}; o.up[v.id] = {}; for (const x of UPG) o.up[v.id][x.k] = clamp(u[x.k] | 0, 0, UPMAX); }
  for (const w of WORLDS) { o.worlds[w.id] = !w.price || !!(p.worlds && p.worlds[w.id]); o.best[w.id] = clamp(+(p.best && p.best[w.id]) || 0, 0, 1e6); (MIS[w.id] || []).forEach((m, i) => { const k = w.id + i; o.done[k] = !!(p.done && p.done[k]); }); }
  if (!o.own[o.veh]) o.veh = 'rattler'; if (!o.worlds[o.world]) o.world = 'country'; return o;
}
const save = p => keep.set(SAVE, JSON.stringify(p));
/* a world opens when you reach far enough in the one before it, or when you pay for it; this opens the ones you have reached */
const reach = p => { let n = []; for (const w of WORLDS) if (!p.worlds[w.id] && w.need && p.best[w.need[0]] >= w.need[1]) { p.worlds[w.id] = true; n.push(w); } return n; };
const veh = id => VEH.find(v => v.id === id) || VEH[0], world = id => WORLDS.find(w => w.id === id) || WORLDS[0];
const BODY = [null, { b: '#14A6A0', s: '#D8FFF6', h: '#FFD23F' }, { b: '#7B4FD6', s: '#E7DBFF', h: '#C9CED6' }];   /* player 2 and the computer wear their own colors */
const paint = (v, ci) => BODY[ci] || { b: v.col, s: '#FFF1DC', h: '#F4F4F2' };
return { clamp, mix, rng, sm, hex, rgb, mixC, shade, mk, tm, num, keep, VEH, UPG, UPMAX, upCost, tuned, WORLDS, MIS, load, save, reach, veh, world, paint };
})();
if (typeof module !== 'undefined') module.exports = HillKit;
