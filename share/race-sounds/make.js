'use strict';
/* The sounds of Street race, from nothing to games/race-snd-*.mp3. Nothing is recorded: every sound is worked out.
     node share/race-sounds/make.js                 the engines of the race and everything else (some minutes)
     node share/race-sounds/make.js twelve,road     only these
   It needs ffmpeg (or FFMPEG=path to it) for the mp3. WORKERS=2 leaves more of the computer to others.
   A new engine: a line in recipes.js (cylinders, bore, stroke, firing order, valves, pipes, silencers, turbo or not), make it, look at it with  node share/race-sounds/qa.js <id>  (how strong the strongest single
   line is, how many half orders are near it, how much lies above 2.5 kHz, all along the revs), and name it in games/race-sound.js: CAR (which car has it) and KIND (how it breathes and spits); or write
   sound: '<id>' into the car's spec. sim.js is the engine itself, mic.js the ear behind the car, gurgle.js the late fires on the overrun, bake.js the long pull and roll it is cut from, fx.js tires, wind and walls,
   pack.js the file. The bank with the loose pieces is in the temp folder, race-sounds. */
const cp = require('child_process'), path = require('path'), go = (f, ...a) => { const r = cp.spawnSync(process.execPath, [path.join(__dirname, f), ...a], { stdio: 'inherit', windowsHide: true }); if (r.status) process.exit(r.status); }, want = (process.argv[2] || 'six,four,eight,flat,ten,diesel,oldfour,slow8,three,bike,truck8,vee6,diesel5,road').split(','), engines = want.filter(n => n !== 'road'); if (want.includes('road')) go('fx.js'); if (engines.length) go('bake.js', engines.join()); go('pack.js', want.join());
