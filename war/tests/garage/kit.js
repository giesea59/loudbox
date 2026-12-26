'use strict';
// kit.js: the street, the driving and the garage without a page. const { D, R, G, race } = require('./kit')
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const GAMES = process.env.GAMES || path.join(__dirname, '../../Music/Player/games');
const src = n => fs.readFileSync(path.join(GAMES, n), 'utf8');
const get = (n, name) => vm.runInThisContext(`(function(module){${src(n)}\nreturn ${name};})`, { filename: n })({});
const bin = n => { let b = fs.readFileSync(path.join(GAMES, n)); if (b[0] === 31 && b[1] === 139) b = zlib.gunzipSync(b); const len = b.readUInt32LE(4); return JSON.parse(b.subarray(8, 8 + len).toString('utf8')); };
const RaceTown = get('race-town.js', 'RaceTown'), RaceDrive = get('race-drive.js', 'RaceDrive'), G = get('race-garage.js', 'RaceGarage');
const R = RaceTown.path(bin('race-town.bin').data), D = RaceDrive(R);
// what race.js says about levels, challenge and the six (taken out of its text, so that nothing is written down twice)
const t = src('race.js').replace(/\r/g, ''), cut = (a, b) => { const i = t.indexOf(a); return t.slice(i, t.indexOf(b, i) + b.length); };
const race = vm.runInThisContext(`(() => { ${cut('const CHL =', '.94 };').replace(/};\s*$/, '};')} ${cut('const RIVALS =', '} };')} return { CHL, LEVEL, RIVALS }; })()`);
// dice that can be started at a number: the same numbers again for the same seed
const dice = seed => { let s = (seed * 2654435761 >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
module.exports = { D, R, G, race, dice, GAMES, src, bin };
