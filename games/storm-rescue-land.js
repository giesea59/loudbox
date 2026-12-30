'use strict';
/* Storm Chasers, the rescue: places, roads, vehicles, missions and words. Only data: a new town, road or mission is written here and nowhere else (games/storm-rescue.js has the rules).
   Metres from Vesper's tower, x right (east), y ahead (north), as in rooms/storm-way.js: its road into the city begins at (-870, -2515), and so does ours. All places, people and the service are made up. */
globalThis.StormRescueLand = globalThis.StormRescueLand || (() => {
/* our own service. The name is the one the vehicles already wear (games/storm-rigs.js, sign); to rename it, this line is enough here */
const SERVICE = { name: 'Vesper Storm Rescue', short: 'Storm Rescue', hero: 'Eli Maddox', pilot: 'Wren', radio: 'Cora', badge: 'a lamp over a door, its light a wide cone', colors: ['pine', 'chalk'] };

/* places where people live. n: houses; per: people in one at most; tr, br: shares of trailers and brick, the rest is wood; cel: with a cellar; car: with a car; lot: metres from house to house; slow: old people need longer; far: how many can't leave by themselves;
   hall: a room that holds a storm, for so many; siren; city: part of Vesper (many people in a house, five streets instead of one, hardly anybody hears a horn, but everybody has a radio on) */
const PLACES = [
  { id: 'sutter', name: 'Sutter', x: -1300, y: -3500, n: 38, tr: .70, br: .02, cel: .12, car: .80, lot: 22, far: 4 },
  { id: 'harlow', name: 'Harlow', x: -2100, y: -2950, n: 46, tr: .05, br: .35, cel: .72, car: .90, lot: 24, far: 4, siren: 1, hall: ['the school', 90] },
  { id: 'oaks', name: 'Two Oaks', x: -1800, y: -4200, n: 26, tr: .05, br: .10, cel: .80, car: .55, lot: 30, far: 6, slow: 1.7, hall: ['the church cellar', 40] },
  { id: 'marlin', name: 'Marlin', x: -2900, y: -4700, n: 30, tr: .25, br: .15, cel: .30, car: .90, lot: 26, far: 1, siren: 1 },
  { id: 'bluff', name: 'Pine Bluff', x: -3000, y: -3800, n: 32, tr: .15, br: .10, cel: .62, car: .85, lot: 26, far: 4, hall: ['the grain hall', 70] },
  { id: 'spring', name: 'Cold Spring', x: -1400, y: -5000, n: 20, tr: .10, br: .20, cel: .75, car: .85, lot: 40, far: 3, low: .5 },
  { id: 'flats', name: 'The Flats', x: -1250, y: -1850, n: 40, tr: .30, br: .05, cel: .12, car: .60, lot: 20, far: 4, low: .35, city: 1, small: 1 },
  { id: 'crown', name: 'Crown Street', at: 'on', x: -340, y: -1250, n: 35, city: 1, per: 22, cel: .70, car: .55, lot: 62, far: 2, low: .1, siren: 1, hall: ['the arena', 420] },
  { id: 'old', name: 'Old Town', x: -520, y: -640, n: 35, city: 1, per: 17, cel: .50, car: .45, lot: 60, far: 4, siren: 1, slow: 1.25, hall: ['the guild hall', 160] },
];
/* where roads meet, and where one is out of it (out: 1) */
const NODES = [...PLACES.map(p => ({ id: p.id, x: p.x, y: p.y })),
  { id: 'cross', name: 'the crossing', x: -1300, y: -2650 }, { id: 'bridge', name: 'the iron bridge', x: -785, y: -2409 }, { id: 'gate', name: 'the arch', x: -405, y: -1910 },
  { id: 'west', name: 'the west road', x: -4300, y: -3500, out: 1 }, { id: 'south', name: 'the south road', x: -2200, y: -5900, out: 1 }, { id: 'north', name: 'the north road', x: -900, y: 700, out: 1 }, { id: 'hills', name: 'the hill road', x: -2900, y: -1100, out: 1 }, { id: 'east', name: 'the harbor road', x: 1100, y: -1000, out: 1 }];
/* roads: [from, to, kind, low]. low: so much water (metres on the river's gauge) and nobody drives through any more; wood: an old wooden bridge on it: it may give way, and is never strong enough for a heavy vehicle.
   Without all low and wooden ones every place can still be reached, and so it can with any single one shut (tested). flats to old: a second bridge over the river, north of the iron one: the land has to get it */
const ROADS = [['sutter', 'cross', 'paved'], ['cross', 'harlow', 'paved'], ['cross', 'flats', 'paved'], ['cross', 'bridge', 'paved'], ['bridge', 'gate', 'main'], ['gate', 'crown', 'main'], ['crown', 'old', 'main'], ['old', 'north', 'main'], ['crown', 'east', 'main'], ['flats', 'bridge', 'gravel', 1.1], ['flats', 'hills', 'gravel'],
  ['harlow', 'bluff', 'paved'], ['harlow', 'hills', 'gravel'], ['bluff', 'west', 'paved'], ['harlow', 'sutter', 'wood'], ['sutter', 'oaks', 'paved'], ['oaks', 'marlin', 'paved'], ['oaks', 'spring', 'paved', .8], ['oaks', 'harlow', 'gravel'], ['marlin', 'west', 'gravel'], ['marlin', 'bluff', 'gravel', 1.4], ['spring', 'south', 'paved'], ['marlin', 'south', 'gravel'], ['marlin', 'spring', 'gravel'], ['flats', 'old', 'paved']];
/* single farms beside the roads: they hear no siren */
const FARMS = [[-1520, -3050], [-1050, -3180], [-2450, -3420], [-1560, -3900], [-2350, -4380], [-3350, -4250], [-1720, -4780], [-1700, -2250], [-2480, -2300], [-3600, -3560]];

/* what one can take along. seats: for people; v: metres a second on a good road; soft: how much of that is left on gravel; swims; heavy: no wooden bridge; winch: how quickly it clears a road; tough: how much of a blow gets through. seats of the truck: one in the cab, three on the bed */
const RIGS = { truck: { seats: 4, v: 27, soft: .8, ford: .3, winch: 1, tough: 1 }, otter: { seats: 10, v: 20, soft: .95, ford: 9, swims: true, heavy: true, winch: 1.6, tough: .34 } };

/* ---- missions. T: the last second (nothing goes on after it); radar: how far ahead it is seen, in seconds before it touches down;
   storms: [{ at: touches down, kind, from: [x, y], v: metres a second, ways: [[how likely, places it goes through ...]], wrong: how often the forecast at first bets on another way }]
   buses, base; dark; rain: how fast the river rises (metres a minute) from which second; bridge: when the wooden one gives way; crowd: [place, so many guests in its hall's quarter]; power: 0: no current from the beginning; closed: roads that are shut from the start [road, what lies there]
   marks: three shares of those who would not have come home: from the test (storm-rescue-test.js), a plain plan, a good one, a very good one */
const MISSIONS = [
  { id: 'first', name: 'First Light', T: 420, first: true, line: 'Sutter has its windows lit, the Flats have their fair, and behind them the sky turns.', crowd: ['flats', 80], buses: 1, base: 'cross', flights: 1, marks: [0.38, 0.54, 0.76],
    storms: [{ at: 40, kind: 'cone', from: [-2350, -4300], v: 12.5, wrong: .35, ways: [[.6, 'sutter', 'flats', 'crown'], [.2, 'sutter', 'harlow', 'bluff'], [.2, 'harlow', 'flats', 'crown']] }] },
  { id: 'fork', name: 'Two Feet', T: 480, line: 'Two tornadoes tonight. One heads for the towns, one for the city.', buses: 2, base: 'cross', flights: 1, marks: [0.3, 0.44, 0.6],
    storms: [{ at: 60, kind: 'cone', from: [-3400, -2900], v: 12.5, wrong: .4, ways: [[.6, 'flats', 'crown', 'old'], [.4, 'harlow', 'flats', 'crown']] }, { at: 95, kind: 'cone', from: [-3900, -4900], v: 12.5, wrong: .4, ways: [[.35, 'marlin', 'oaks', 'sutter'], [.35, 'bluff', 'harlow'], [.3, 'marlin', 'spring']] }] },
  { id: 'river', name: 'High Water', T: 540, line: 'All the rain of this week is in the river. The low roads go first.', buses: 2, base: 'cross', flights: 2, rain: [.20, 30], marks: [0.37, 0.5, 0.7],
    storms: [{ at: 130, kind: 'rope', from: [-2600, -5600], v: 12.5, wrong: .4, ways: [[.5, 'spring', 'sutter', 'flats', 'crown'], [.5, 'marlin', 'oaks', 'sutter']] }, { at: 170, kind: 'rope', from: [-3900, -2000], v: 12, wrong: .4, ways: [[.4, 'flats', 'crown', 'old'], [.6, 'bluff', 'harlow', 'sutter']] }] },
  { id: 'bridge', name: 'The Wooden Bridge', T: 540, line: 'Trees across the roads since the first gust. Bring a winch.', buses: 2, base: 'harlow', flights: 1, bridge: 150, closed: [['cross', 'sutter', 'tree'], ['harlow', 'bluff', 'wreck'], ['gate', 'crown', 'tree'], ['oaks', 'marlin', 'wires']], marks: [.15, .3, .45],
    storms: [{ at: 80, kind: 'cone', from: [-4500, -4400], v: 13, wrong: .4, ways: [[.35, 'bluff', 'harlow', 'flats', 'crown'], [.35, 'marlin', 'oaks', 'sutter'], [.3, 'bluff', 'sutter', 'crown', 'old']] }] },
  { id: 'arena', name: 'Full House', T: 600, line: 'Eleven hundred people sing in the arena\u2019s quarter and hear nothing else. Outside the towns are going to bed.', buses: 3, base: 'gate', flights: 1, crowd: ['crown', 520], marks: [0.38, 0.54, 0.67],
    storms: [{ at: 70, kind: 'cone', from: [-4400, -3000], v: 12, wrong: .45, ways: [[.4, 'harlow', 'flats', 'crown'], [.35, 'harlow', 'sutter', 'spring'], [.25, 'bluff', 'harlow', 'old']] }, { at: 230, kind: 'cone', from: [-2300, -5300], v: 14, wrong: .4, ways: [[.5, 'oaks', 'sutter', 'crown'], [.5, 'spring', 'sutter', 'flats']] }] },
  { id: 'dark', name: 'Lights Out', T: 600, line: 'No current from the river to the hills. No siren will help you. People have candles, and a radio with a battery.', buses: 2, base: 'cross', flights: 1, dark: true, power: 0, marks: [0.33, 0.55, 0.73],
    storms: [{ at: 90, kind: 'wedge', from: [-4300, -4300], v: 12.5, wrong: .45, ways: [[.4, 'bluff', 'harlow', 'flats', 'old'], [.35, 'marlin', 'oaks', 'sutter', 'crown'], [.25, 'bluff', 'harlow', 'sutter']] }] },
  { id: 'long', name: 'The Long Night', T: 720, line: 'Three of them, one behind the other, and the river is up. Nobody can be everywhere.', buses: 3, base: 'cross', flights: 2, dark: true, rain: [.12, 120], bridge: 260, marks: [0.3, 0.4, 0.55],
    storms: [{ at: 60, kind: 'cone', from: [-3900, -5200], v: 12.5, wrong: .4, ways: [[.5, 'marlin', 'bluff'], [.5, 'marlin', 'oaks', 'spring']] }, { at: 210, kind: 'wedge', from: [-4300, -3100], v: 13, wrong: .45, ways: [[.55, 'harlow', 'flats', 'crown', 'old'], [.45, 'harlow', 'sutter']] }, { at: 360, kind: 'cone', from: [-2500, -5200], v: 14, wrong: .4, ways: [[.5, 'oaks', 'sutter', 'flats'], [.5, 'spring', 'sutter', 'crown']] }] },
];
/** the eighth door: every date has its own evening, the same for everybody on that day */
const evening = date => { let s = Math.imul(date ^ 0x51ab, 0x2c1b3c6d) >>> 0; const r = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0; return (s ^ s >>> 14) >>> 0; }, b = MISSIONS[1 + r() % (MISSIONS.length - 1)], w = r() % 3; return { ...b, id: 'today', of: b.id, name: 'Tonight', dark: b.dark || r() % 3 === 0, buses: 1 + (b.buses + r()) % 3, base: ['cross', 'harlow', 'gate'][r() % 3], rain: b.rain || (w === 0 ? [.14, 60] : undefined), bridge: b.bridge || (w === 1 ? 180 : undefined) }; };

/* ---- words. Never a wall of text: one short line at a time, on the radio. {p}, {q}: a place, {@p}: in or on it, {n}, {n people}, {n lights}: a number. No line says who is hurt, none says "your fault" */
const WORDS = {
  cora: ['This is The 11:40. Eli Maddox is out there tonight. If he blows his horn, listen to him.', 'You have Cora on The 11:40. Eli Maddox is on the road. If he stops at your door, go with him.'],
  siren: ['The siren {@p} is up.'], turn: ['It is turning. It looks at {p} now.'], forecast: ['Radar says {p}. Radar has been wrong before.'], down: ['It is on the ground.'], gone: ['That one is gone.'],
  tree: ['A tree is down between {p} and {q}.'], wires: ['Wires on the road between {p} and {q}.'], wreck: ['Two cars are stuck between {p} and {q}.'], water: ['The low road from {p} to {q} is under water.'], bridge: ['The wooden bridge is gone.'], clear: ['The road is open again, {p} to {q}.'],
  car: ['A car has stopped between {p} and {q}. Its light is on.'], carAt: ['A car has stopped at {p}. Its light is on.'],
  bus: ['The bus is on its way to {p}.'], busNo: ['The bus can\u2019t get through to {p}. It looks for another way.'], busBack: ['{n people} safe. The bus is free again.'], hall: ['{hall} {@p} is open.'], full: ['{hall} {@p} is full.'],
  wren: ['Wren here. Coming to {p}.'], wind: ['Too much wind over {p}. I wait outside.'], fuel: ['I need fuel. One minute.'], wrenDone: ['Tank is empty. I\u2019m done for tonight.'], wrenHas: ['I have {n}. Going home with them.'],
  up: ['{n people} on the truck.'], off: ['{n people} safe {@p}.'], lights: ['{n lights} {@p}.'], after: ['It is over. Somebody still waits {@p}.'],
};
/* how it ends. Chosen by what one did, never by luck alone; every ending goes on to the next evening. [title, text, text if on the other side nobody is missing] */
const ENDS = {
  both: ['Both sides of the river', 'More than half of them are home, in the towns and in the city. Eli leaves the porch lamp on for the others.'],
  city: ['The city sleeps', 'In Vesper most of the lamps are on. Out in the towns they need hands tomorrow, and Eli has two.', 'In Vesper most of the lamps are on, and in the towns, too.'],
  towns: ['Out in the towns', 'Out in the towns they wave when the truck goes by. In the city they are still counting windows, and they ask for hands tomorrow.', 'Out in the towns they wave when the truck goes by. In the city the lamps are on, too.'],
  some: ['A hard evening', 'It was more than one truck can carry. Still, some doors open tonight because somebody knocked.'],
  watch: ['The storm was faster', 'It was too fast tonight. Tomorrow there is another sky.'],
  worse: ['The wrong road', 'That road looked better than it was. It happens to the best. The next call will be a better one.'],
  quiet: ['It went by', 'All that wind, and everybody is home. The best evenings make the shortest stories.'],
};
return { SERVICE, PLACES, NODES, ROADS, FARMS, RIGS, MISSIONS, evening, WORDS, ENDS };
})();
if (typeof module !== 'undefined') module.exports = globalThis.StormRescueLand;
