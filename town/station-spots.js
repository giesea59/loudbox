'use strict';
/* station-spots.js: Vesper's police station as those see it who walk about in it, in its own metres (share/roam/station.py: x along the street, y into the house; 0, 0 is the middle of its door). The same kind of list as bar-spots.js.
   cells: [x0, y0, x1, y1] and the piece of `solid` that is its door: shut(i, true) puts it there, shut(i, false) takes it away */
const StationSpots = (() => {
const P = Math.PI, S = [], add = (id, kind, x, y, face, q = {}) => S.push({ id, kind, x, y, z: 0, face, ...q });
add('bunk1', 'chair', 4.62, 7.05, P, { high: .50 }); add('bunk2', 'chair', 4.62, 9.75, P, { high: .50 }); add('bench0', 'chair', -4.80, 1.6, 0, { high: .46 }); add('bench1', 'chair', -4.80, 2.5, 0, { high: .46 }); add('bench2', 'chair', -4.80, 3.3, 0, { high: .46 });
add('table0', 'chair', -2.50, 7.25, -P / 2, { high: .46 }); add('table1', 'chair', -2.70, 9.82, -P / 2, { high: .46 });
add('desk0', 'behind', -1.35, 5.45, -P / 2); add('desk1', 'behind', .35, 5.45, -P / 2); add('files', 'behind', -4.05, 8.4, P); add('radio', 'behind', -4.3, 10.05, P / 2); add('cup', 'behind', 2.15, 5.65, -P / 2); add('bars1', 'behind', 1.95, 6.35, 0); add('bars2', 'behind', 1.95, 9.05, 0); add('map', 'behind', -4.55, 6.25, P);
add('before', 'stand', -.35, 3.6, P / 2); add('before2', 'stand', .75, 3.55, P / 2); add('vend', 'stand', 3.95, 2.65, 0); add('door', 'door', 0, -.75, -P / 2); add('in', 'stand', 0, 1.4, P / 2);
const DOORS = [[2.70, 5.72, 2.80, 6.80, 3.3], [2.70, 8.42, 2.80, 9.50, 3.3]];
const solid = [[-3.62, 4.13, 1.58, 4.97, 1.35], [2.55, 4.50, 2.80, 4.72, 1.04], [-3.37, 6.13, -1.73, 6.97, .77], [-3.37, 8.63, -1.73, 9.47, .77], [-5.2, 7.35, -4.56, 9.92, 1.5], [-4.99, 10.44, -3.71, 11, 1.12], [-5.2, 1.0, -4.66, 3.8, .46], [4.60, 2.2, 5.2, 3.1, 1.8], [2.18, 4.88, 2.52, 5.22, 1.5],
  [2.70, 4.72, 2.80, 5.72, 3.3], [2.70, 6.80, 2.80, 8.42, 3.3], [2.70, 9.50, 2.80, 11, 3.3], [2.75, 5.44, 5.2, 5.61, 3.3], [2.75, 8.18, 5.2, 8.32, 3.3], [4.45, 6.1, 5.2, 8.18, .54], [4.45, 8.8, 5.2, 10.9, .54], [4.62, 5.6, 5.2, 6.05, .9], [4.62, 8.3, 5.2, 8.75, .9], ...DOORS];
const round = [[4.55, .85, .18, .62], [-4.75, 5.35, .20, 1.8], [-1.35, 8.65, .26, 1.6], [-1.45, 6.75, .17, .34], [-1.45, 9.35, .17, .34], [-2.5, 7.3, .24, .46], [-2.75, 9.85, .24, .46], [-1.0, 6.3, .24, .46]];
const rooms = [[-5.2, .35, 5.2, 11.0], [-1.0, -.95, 1.0, .95, 1], [-.33, 10.5, .73, 12.1, 1], [-30, -4.0, 30, -.36]];
const doors = [{ id: 'doorL', hinge: [-1.0, .16], w: 1.0, a: 0, both: true }, { id: 'doorR', hinge: [1.0, .16], w: 1.0, a: P, both: true }, { id: 'gate', hinge: [1.6, 4.6], w: .93, a: 0, both: true }, { id: 'back', hinge: [-.34, 11.13], w: 1.06, a: 0 }];
const cells = [[2.8, 5.6, 5.2, 8.2], [2.8, 8.3, 5.2, 10.9]], shut = (i, on) => { DOORS[i][4] = on ? 3.3 : 0; };
return { at: { at: [368.571, 15.805], turn: -1.6922, z: .105 }, spots: S, solid, round, rooms, doors, cells, shut, door: { x: 0, y: -.75 }, keys: [2.69, 5.46, 1.48], call: [-.15, 4.65, 1.28], bell: [.55, 4.27, 1.38], vend: [4.60, 2.65, 1.1], book: [-1.6, 4.65, 1.2], coffee: [-2.18, 8.81, .8], telly: [-4.35, 10.6, 1.0], dart: [0, 0, 0], juke: [4.6, 2.65, 1.2], pool: [99, 99, .8], stools: [] };
})();
if (typeof module !== 'undefined') module.exports = StationSpots;
