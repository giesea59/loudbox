'use strict';
/* The drive-in's rain, from a real recording: "Rain on car roof" by Joseph Sardin (BigSoundBank.com, sound 1293, CC0), taken inside a car: town/drivein/rain-calm.opus and rain-drops.opus.
     node share/rain-sound/cut.js <the recording, any format> [folder for the wav files]
   Two circles are cut from it, one of even rain and one with big drops in it. Where a circle closes, its end and what came before its beginning go over into each other for two and a half seconds, equally strong all the
   way. They stay one channel: the player lets each run twice, half a round apart, one more to the left and one more to the right (rainSound in town/drivein.js): so it is wide, and nothing in it is made up.
   A file starts .25 s before the circle and ends .25 s after it: the player turns inside, where the codec has nothing to stumble over. */
const L = require('../race-sounds/lib.js'), fs = require('fs'), path = require('path'), R = 48000, OUT = process.argv[3] || path.join(require('os').tmpdir(), 'rain-sound'), TO = path.join(__dirname, '../../town/drivein/'); fs.mkdirSync(OUT, { recursive: true });
const raw = path.join(OUT, 'raw.wav'); L.ff('-i', process.argv[2], '-ac', '1', '-ar', String(R), '-af', 'highpass=f=70:p=2', '-c:a', 'pcm_s16le', raw); const d = L.read(raw).d, FADE = Math.round(2.5 * R), E = Math.round(.25 * R);
for (const [name, from, secs] of [['calm', 6, 45.5], ['drops', 57.5, 47.7]]) {
  const n = Math.round(secs * R), a = Math.round(from * R), o = new Float32Array(n); if (a - FADE < 0 || a + n > d.length) throw Error('the recording is too short for ' + name);
  for (let i = 0; i < n; i++) { const k = (i - (n - FADE)) / FADE; o[i] = k <= 0 ? d[a + i] : d[a + i] * Math.cos(k * Math.PI / 2) + d[a + i - n] * Math.sin(k * Math.PI / 2); }
  const g = Math.pow(10, -23 / 20) / L.rms(o), f = Float32Array.from({ length: n + 2 * E }, (_, i) => o[(i - E + n) % n] * g), w = path.join(OUT, name + '.wav'); let top = 0; for (const v of f) top = Math.max(top, Math.abs(v)); L.wav(w, f, R); L.ff('-i', w, '-c:a', 'libopus', '-b:a', '72k', '-vbr', 'on', path.join(TO, `rain-${name}.opus`)); console.log(name, 'seconds', secs, 'peak', top.toFixed(2), 'bytes', fs.statSync(path.join(TO, `rain-${name}.opus`)).size);
}
