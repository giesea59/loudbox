'use strict';
/* bar-spots.js: The Last Round as those see it who walk about in it, in its own metres (share/roam/bar.py: x along the street, y into the house, z up; 0, 0 is the middle of its door).
   spots: where one can sit, stand, play; face: which way one looks there (0 = +x). solid: what nobody walks through [x0, y0, x1, y1, height]; round: [x, y, radius, height]; open: the floor */
const BarSpots = (() => {
const P = Math.PI, S = [], add = (id, kind, x, y, face, q = {}) => S.push({ id, kind, x, y, z: 0, face, ...q });
for (let i = 0; i < 7; i++) add('stool' + i, 'stool', -2.13, 4.15 + i * (6.2 / 6), P, { seat: i, high: .80 });
for (let i = 0; i < 3; i++) { const y = 3.09 + 1.98 * i; for (const s of [-1, 1]) for (const [k, x] of [[0, 5.88], [1, 5.28]]) add(`booth${i}${s < 0 ? 'a' : 'b'}${k}`, 'booth', x, y + s * .70, s < 0 ? P / 2 : -P / 2, { booth: i, high: .46 }); }
[[1.205, 4.802, 0], [1.601, 3.86, 0], [2.279, 4.835, 0], [2.437, 8.012, 1], [1.257, 7.723, 1], [2.108, 6.888, 1]].forEach(([x, y, t], i) => { const T = [[1.75, 4.55], [1.95, 7.55]][t]; add('chair' + i, 'chair', x, y, Math.atan2(T[1] - y, T[0] - x), { table: t, high: .45 }); });
[[.389, 6.744, 0], [-.552, 5.920, 0], [-.351, 8.630, 1], [.634, 8.092, 1], [.477, 9.311, 1], [-2.522, 1.095, 2], [-3.262, 2.179, 2]].forEach(([x, y, t], i) => { const T = [[.05, 6.15], [.25, 8.70], [-3.0, 1.62]][t]; add('chair' + (8 + i), 'chair', x, y, Math.atan2(T[1] - y, T[0] - x), { table: 3 + t, high: .45 }); });
for (const [i, a] of [.6, 2.5, 4.9].entries()) add('high' + i, 'lean', .55 + .60 * Math.cos(a), 10.95 + .60 * Math.sin(a), a + P);
add('behind0', 'behind', -3.66, 7.1, 0); add('behind1', 'behind', -3.66, 4.7, 0); add('behind2', 'behind', -3.66, 9.6, 0); add('till', 'till', -3.86, 6.4, P);
add('pool0', 'pool', 1.35, 12.9, 0); add('pool1', 'pool', 3.4, 11.72, P / 2); add('pool2', 'watch', 4.9, 12.2, P * .8); add('pool3', 'watch', 4.2, 14.2, -P * .7);
add('darts0', 'darts', -2.2, 13.95, P / 2); add('darts1', 'darts', -1.25, 13.4, P * .6); add('barrel0', 'barrel', -2.88, 12.38, P * .92); add('barrel1', 'barrel', -3.20, 13.16, -P * .62); add('barrel2', 'barrel', -3.28, 11.93, P * .62); add('cabinet', 'cabinet', -3.45, 14.05, P); add('juke', 'juke', 5.0, 9.35, 0); add('phone', 'phone', .92, 17.45, 0); add('bell', 'bell', -2.35, 3.2, P * .8);
add('loo1', 'loo', .5, 17.55, P); add('loo2', 'loo', 1.1, 18.75, 0); add('door', 'door', 0, -.75, -P / 2); add('back', 'back', .8, 19.55, P / 2);
add('smoke0', 'smoke', -2.0, -.55, -P * .4, { out: true }); add('smoke1', 'smoke', -2.85, -.62, -P * .1, { out: true }); add('smoke2', 'smoke', 2.2, -.55, -P * .6, { out: true });
[[.35, 2.6, P * .4], [-.9, 5.0, 0], [-1.05, 7.55, P * .1], [.95, 5.75, P * .9], [3.55, 9.0, -P * .3], [1.45, 9.25, P * .6], [4.45, 10.2, P * .75], [-1.0, 9.1, P], [2.9, 2.0, P * .8], [-.75, 11.0, P * .5], [2.4, 10.4, P * .6], [-2.0, 2.2, 0], [.55, 15.4, -P / 2]].forEach(([x, y, f], i) => add('stand' + i, 'stand', x, y, f));
add('post0', 'lean', 3.55, 9.72, P); add('post1', 'lean', -.95, 9.72, 0); add('window0', 'window', -1.75, .85, -P / 2); add('window1', 'window', 3.0, .85, -P / 2); add('fight', 'fight', -.7, 10.6, 0);
const solid = [[-4.7, .3, -4.22, 11.1, 2.3], [-3.24, 3.2, -2.62, 11.0, 1.12], [-3.95, 3.2, -2.62, 3.92, 1.12], [1.80, 12.20, 4.20, 13.60, .85], [5.46, 8.88, 6.3, 9.82, 1.55], [-4.7, 13.68, -3.85, 14.42, 1.9], [-4.5, .8, -4.0, 1.3, 1.8],
  ...[0, 1, 2, 3].map(i => { const y = 2.10 + 1.98 * i; return [4.88, y - .07, 6.3, y + .07, 1.35]; }), ...[0, 1, 2].flatMap(i => { const y = 3.09 + 1.98 * i; return [[5.0, y - .94, 6.3, y - .50, .47], [5.0, y + .50, 6.3, y + .94, .47], [5.03, y - .31, 6.3, y + .31, .77]]; })];
const round = [[1.75, 4.55, .38, .75], [1.95, 7.55, .38, .75], [4.75, 1.35, .38, .75], [.05, 6.15, .38, .75], [.25, 8.70, .38, .75], [-3.0, 1.62, .38, .75], [.55, 10.95, .35, 1.10], [4.0, 9.69, .13, 3.6], [-1.35, 9.69, .13, 3.6], [-3.55, 12.55, .385, .95], ...S.filter(s => s.kind === 'stool').map(s => [s.x, s.y, .19, .78]), ...S.filter(s => s.kind === 'chair').map(s => [s.x, s.y, .20, .46, 'chair']), [4.5224, 1.8690, .20, .46, 'chair'], [4.4597, .8699, .20, .46, 'chair']];
/* rooms: the bar, the passage; doorways join them */
const rooms = [[-4.7, .35, 6.3, 16.4], [.15, 15.8, 1.45, 19.55, 1], [-.90, -.95, .90, .95, 1], [-30, -4.6, 30, -.36]];
const doors = [{ id: 'doorL', hinge: [-.9, .16], w: .9, a: 0, both: true }, { id: 'doorR', hinge: [.9, .16], w: .9, a: Math.PI, both: true }, { id: 'back', hinge: [.30, 19.85], w: 1.0, a: 0 }];
return { spots: S, solid, round, rooms, doors, door: { x: 0, y: -.75 }, pool: [3.0, 12.9, .8], dart: [-2.2, 16.3265, 1.73], bell: [-2.98, 3.52, 1.43], juke: [5.64, 9.35, 1.2], cabinet: [-3.95, 14.05, 1.2], telly: [-4.3, 11.75, 2.5], stools: S.filter(s => s.kind === 'stool').map(s => [s.x, s.y, .76]) };
})();
if (typeof module !== 'undefined') module.exports = BarSpots;
