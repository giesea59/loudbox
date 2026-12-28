'use strict';
/* Rain, heard from inside a parked car: town/drivein/rain-*.opus. Nothing is recorded, everything is worked out.
     node share/rain-sound/make.js [folder for the wav files]
   Why it is made this way: nothing in it may ring. A tone for every drop plinks like a glockenspiel; one roof with its own resonances, struck again and again, sounds like marbles on a tin (both were tried, 28 Dec
   2026, and both were heard at once). So a drop is a soft puff: noise that was never the same before, dull when the drop is big, a little brighter when it is small, gone within a hundredth of a second. No echo either:
   a short room of noise puts a comb over everything, and that is metal again.
     roof    very many soft pats right over one's head, close together, few of them stronger
     glass   the windscreen in front: shorter, a little brighter, quiet
     wash    the rain outside, through closed windows: the bed everything lies in
   Every layer is a circle (what rings over the end goes on at the start) and has a length of its own; the player lays them over each other and lets gusts go through (rainSound in town/drivein.js).
   A file starts .25 s before the circle and ends .25 s after it: the player turns inside, where the codec has nothing to stumble over. */
const L = require('../race-sounds/lib.js'), fs = require('fs'), path = require('path'), R = 48000, OUT = process.argv[2] || path.join(require('os').tmpdir(), 'rain-sound'), TO = path.join(__dirname, '../../town/drivein/'); fs.mkdirSync(OUT, { recursive: true });
let seed = 20261228; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.28318 * rnd()), some = (a, b) => a + (b - a) * rnd(), mix = (a, b, k) => a + (b - a) * k;
const LOOPS = { roof: 23.7, glass: 17.3, wash: 13.1 };

/* a drop: noise under a soft hill. ms: how long it takes to rise, tau: how fast it is gone (ms), cut: how dull (Hz), body: the push of it, one slow wave without a tone; pan -1 .. 1 */
function puff(C, at, a, { ms, tau, cut, body, pan }) {
  const n = Math.round(R * (ms + tau * 7) / 1000), up = ms / 1000 * R, d = tau / 1000 * R, k = 1 - Math.exp(-6.28318 * cut / R), gl = Math.sqrt(.5 - pan * .36), gr = Math.sqrt(.5 + pan * .36), late = Math.round(pan * 11), len = R * .0042 * some(.8, 1.3); let y1 = 0, y2 = 0, y3 = 0, q = 0;
  for (let i = 0; i < n; i++) { y1 += (gauss() - y1) * k; y2 += (y1 - y2) * k; y3 += (y2 - y3) * k; q += (y3 - q) * .012; const e = i < up ? .5 - .5 * Math.cos(Math.PI * i / up) : Math.exp(-(i - up) / d), v = a * ((y3 - q) * e / Math.sqrt(k) * 1.9 + (i < len ? body * Math.sin(Math.PI * i / len) ** 2 * Math.cos(Math.PI * i / len) : 0)); C.l[(at + i + Math.max(0, late)) % C.n] += v * gl; C.r[(at + i + Math.max(0, -late)) % C.n] += v * gr; }
}
const circle = secs => { const n = Math.round(secs * R); return { n, l: new Float64Array(n), r: new Float64Array(n) }; };
/* second-order filters, run twice round the circle so that its end fits its beginning */
function biquad(type, f, q, db = 0) { const w = 2 * Math.PI * f / R, c = Math.cos(w), al = Math.sin(w) / 2 / q, A = Math.pow(10, db / 40); let b, a; if (type === 'lp') { b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else if (type === 'hp') { b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else { b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; } return [b.map(v => v / a[0]), a.map(v => v / a[0])]; }
function round(d, ...F) { for (const [b, a] of F) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < d.length; i++) { const x = pass ? KEEP[i] : (KEEP[i] = d[i]), y = b[0] * x + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (pass) d[i] = y; } } return d; } const KEEP = new Float64Array(R * 30);
const norm = (C, db) => { let s = 0; for (const c of ['l', 'r']) for (const v of C[c]) s += v * v; const k = Math.pow(10, db / 20) / Math.sqrt(s / C.n / 2); for (const c of ['l', 'r']) for (let i = 0; i < C.n; i++) C[c][i] *= k; return C; };

function roof() {
  const C = circle(LOOPS.roof), place = () => rnd() * C.n | 0;
  for (let i = 0, n = LOOPS.roof * 520; i < n; i++) puff(C, place(), .10 * Math.exp(gauss() * .5), { ms: some(.8, 1.6), tau: some(3, 6), cut: some(700, 1500), body: .3, pan: some(-1, 1) });   // the fine rain: together they are a patter without single drops
  for (let i = 0, n = LOOPS.roof * 85; i < n; i++) { const big = rnd() ** 2; puff(C, place(), Math.min(.36, .165 * Math.exp(gauss() * .38) * (1 + big * .5)), { ms: some(1.4, 2.6) + big, tau: some(4, 7) + big * 5, cut: mix(1100, 420, big) * some(.8, 1.25), body: .4 + big * .4, pan: some(-1, 1) }); }   // the ones one hears singly
  for (let i = 0, n = LOOPS.roof * .5; i < n; i++) puff(C, place(), some(.26, .40), { ms: some(2.6, 4), tau: some(9, 14), cut: some(300, 460), body: 1.1, pan: some(-.8, .8) });   // now and then a fat one from the tree
  for (const c of ['l', 'r']) round(C[c], biquad('hp', 90, .6), biquad('lp', 2600, .5)); return norm(C, -24);
}
function glass() {
  const C = circle(LOOPS.glass), place = () => rnd() * C.n | 0;
  for (let i = 0, n = LOOPS.glass * 260; i < n; i++) puff(C, place(), .10 * Math.exp(gauss() * .45), { ms: some(.4, .9), tau: some(1.4, 3), cut: some(1700, 3400), body: 0, pan: some(-.8, .8) });
  for (let i = 0, n = LOOPS.glass * 26; i < n; i++) puff(C, place(), .155 * Math.exp(gauss() * .32), { ms: some(.8, 1.5), tau: some(2, 4), cut: some(1200, 2400), body: .15, pan: some(-.8, .8) });
  for (const c of ['l', 'r']) round(C[c], biquad('hp', 320, .6), biquad('lp', 4200, .5)); return norm(C, -24);
}
function wash() {
  const C = circle(LOOPS.wash), both = Float64Array.from({ length: C.n }, gauss); for (const c of ['l', 'r']) for (let i = 0; i < C.n; i++) C[c][i] = both[i] * .55 + gauss() * .84;
  // a dull part and, far under it, the breath of the open air; slow swells of the rain itself, whole numbers of them in the circle
  for (const c of ['l', 'r']) { const d = C[c], hi = Float64Array.from(d), a = [3, 5, 8].map(k => [k, rnd() * 6.283]); round(d, biquad('hp', 120, .5), biquad('lp', 620, .5)); round(hi, biquad('hp', 900, .5), biquad('lp', 2900, .5)); for (let i = 0; i < C.n; i++) { let g = 1; for (const [k, p] of a) g += .06 * Math.sin(6.28318 * k * i / C.n + p); d[i] = (d[i] + hi[i] * .15) * g; } }
  return norm(C, -24);
}
const files = {}; for (const [name, f] of Object.entries({ roof, glass, wash })) { const t = Date.now(), C = f(), e = Math.round(R * .25), ch = ['l', 'r'].map(c => Float32Array.from({ length: C.n + 2 * e }, (_, i) => C[c][(i - e + C.n) % C.n])); let top = 0; for (const c of ch) for (const v of c) top = Math.max(top, Math.abs(v)); if (top > .98) for (const c of ch) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] * 1.0); const w = path.join(OUT, name + '.wav'); L.wav(w, ch, R); L.ff('-i', w, '-c:a', 'libopus', '-b:a', name === 'wash' ? '48k' : '80k', '-vbr', 'on', path.join(TO, `rain-${name}.opus`)); files[name] = [C.n / R, +top.toFixed(2), fs.statSync(path.join(TO, `rain-${name}.opus`)).size]; console.log(name, 'seconds', C.n / R, 'peak', top.toFixed(2), 'bytes', files[name][2], 'took', Date.now() - t, 'ms'); }
