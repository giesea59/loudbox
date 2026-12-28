'use strict';
/* Rain, heard from inside a parked car: town/drivein/rain-*.opus. Nothing is recorded, everything is worked out.
     node share/rain-sound/make.js [folder for the wav files]
   Why it is made this way: a drop has no pitch of its own. It is a short push, and what one hears is the thing it hits. So all the drops fall on the SAME roof: one sheet of steel with felt under it, whose many
   closely spaced modes die away within a few hundredths of a second, struck at another place every time. (Give every drop its own tone and it plinks like a glockenspiel.)
     roof    dull thuds and patter right over one's head, most of them soft, few of them hard
     glass   the windscreen in front: shorter, brighter, fewer
     wash    the rain on the gravel outside, through closed windows: soft and low, from all sides
   Every layer is a circle (what rings over the end goes on at the start) and has a length of its own; the player lays them over each other and lets gusts go through (rainSound in town/drivein.js).
   A file starts .25 s before the circle and ends .25 s after it: the player turns inside, where the codec has nothing to stumble over. */
const L = require('../race-sounds/lib.js'), fs = require('fs'), path = require('path'), R = 48000, OUT = process.argv[2] || path.join(require('os').tmpdir(), 'rain-sound'), TO = path.join(__dirname, '../../town/drivein/'); fs.mkdirSync(OUT, { recursive: true });
let seed = 20261228; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.28318 * rnd()), some = (a, b) => a + (b - a) * rnd();
const LOOPS = { roof: 23.7, glass: 17.3, wash: 13.1 };

/* a plate: modes at bending-wave spacing (even in number per hertz), each with its own damping, and how strongly a place excites them. Gives the answer of the plate to one push at a place, left and right ear */
function plate({ from, to, n, ring, high, places, len, wide }) {
  const M = Array.from({ length: n }, (_, i) => { const u = (i + some(.1, .9)) / n; return { f: from * Math.pow(to / from, Math.pow(u, .82)), kx: 1 + rnd() * 7, ky: 1 + rnd() * 5, a: rnd() * 6.283, b: rnd() * 6.283, t: ring * Math.pow(from * 2 / (from * 2 + 0), 1) * some(.65, 1.35) }; });
  for (const m of M) m.t *= Math.pow(from * 2 / Math.max(from * 2, m.f), high);
  return Array.from({ length: places }, () => { const x = rnd(), y = rnd(), pan = x * 2 - 1, l = new Float32Array(len), r = new Float32Array(len); for (const m of M) { const g = Math.sin(m.kx * 3.1416 * x + .2) * Math.sin(m.ky * 3.1416 * y + .2) * Math.pow(from * 3 / Math.max(from * 3, m.f), .55), al = Math.cos(m.a) * .4 + 1 - pan * wide, ar = Math.cos(m.b) * .4 + 1 + pan * wide, w = 6.28318 * m.f / R, d = Math.exp(-1 / (m.t * R)); let e = g, ph = 0, ph2 = m.a * wide; for (let i = 0; i < len; i++) { const s = Math.sin(ph) * e; l[i] += s * al; r[i] += Math.sin(ph + ph2 * Math.min(1, i / 60)) * e * ar; ph += w; e *= d; if (e < 1e-5 && e > -1e-5) break; } } let top = 1e-9; for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); for (let i = 0; i < len; i++) { l[i] /= top; r[i] /= top; } return { l, r, pan }; });
}
/* the push of a drop: half a wave of its own size (big ones push longer and so sound duller), and the splash after it, a breath of noise */
function pushed(ir, ms, splash, cut) { const n = Math.max(2, Math.round(ms / 1000 * R)), h = Float32Array.from({ length: n }, (_, i) => Math.sin(Math.PI * (i + .5) / n)), sum = h.reduce((a, b) => a + b, 0), out = {}; for (const c of ['l', 'r']) { const x = ir[c], o = new Float32Array(x.length + n + 900); for (let i = 0; i < x.length; i++) { const v = x[i]; if (v) for (let k = 0; k < n; k++) o[i + k] += v * h[k] / sum; } let y = 0, z = 0; for (let i = 0; i < 900; i++) { y += (gauss() - y) * cut; z += (y - z) * cut * .22; o[i] += (y - z) * splash * Math.min(1, i / 14) * Math.exp(-i / (R * .0032)); } out[c] = o; } return out; }
const circle = secs => { const n = Math.round(secs * R); return { n, l: new Float64Array(n), r: new Float64Array(n) }; };
const drop = (C, at, S, a) => { const n = C.n; for (const c of ['l', 'r']) { const o = C[c], s = S[c]; for (let i = 0; i < s.length; i++) o[(at + i) % n] += s[i] * a; } };
/* second-order filters, run twice round the circle so that its end fits its beginning */
function biquad(type, f, q, db = 0) { const w = 2 * Math.PI * f / R, c = Math.cos(w), al = Math.sin(w) / 2 / q, A = Math.pow(10, db / 40); let b, a; if (type === 'lp') { b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else if (type === 'hp') { b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else { b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; } return [b.map(v => v / a[0]), a.map(v => v / a[0])]; }
function round(d, ...F) { for (const [b, a] of F) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < d.length; i++) { const x = pass ? KEEP[i] : (KEEP[i] = d[i]), y = b[0] * x + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (pass) d[i] = y; } } return d; } const KEEP = new Float64Array(R * 30);
/* the small upholstered room: a few hundredths of a second, dull, different in each ear */
function cabin(C, wet) { const n = Math.round(R * .055), K = ['l', 'r'].map(() => { let y = 0; return Float32Array.from({ length: n }, (_, i) => { y += (gauss() - y) * .16; return i < R * .0025 ? 0 : y * Math.exp(-i / (R * .013)); }); }); K.forEach(k => { const e = Math.sqrt(k.reduce((a, v) => a + v * v, 0)); for (let i = 0; i < n; i++) k[i] /= e; }); ['l', 'r'].forEach((c, j) => { const d = C[c], o = Float64Array.from(d), m = 2 * 262144, N = Math.pow(2, Math.ceil(Math.log2(C.n + n * 2))), re = new Float64Array(N), im = new Float64Array(N), kr = new Float64Array(N), ki = new Float64Array(N); for (let i = 0; i < C.n + n; i++) re[i] = d[(i - n + C.n) % C.n]; for (let i = 0; i < n; i++) kr[i] = K[j][i]; L.fft(re, im); L.fft(kr, ki); for (let i = 0; i < N; i++) { const a = re[i] * kr[i] - im[i] * ki[i], b = re[i] * ki[i] + im[i] * kr[i]; re[i] = a; im[i] = -b; } L.fft(re, im); for (let i = 0; i < C.n; i++) d[i] = o[i] + wet * re[i + n] / N; }); return C; }
const norm = (C, db) => { let s = 0; for (const c of ['l', 'r']) for (const v of C[c]) s += v * v; const k = Math.pow(10, db / 20) / Math.sqrt(s / C.n / 2); for (const c of ['l', 'r']) for (let i = 0; i < C.n; i++) C[c][i] *= k; return C; };

function roof() {
  const C = circle(LOOPS.roof), P = plate({ from: 128, to: 4200, n: 190, ring: .0125, high: .42, places: 48, len: 3600, wide: .55 }), size = [[.35, .20, .50], [.6, .15, .40], [1.0, .10, .30], [1.6, .07, .22]], S = P.map(p => size.map(([ms, sp, cut]) => pushed(p, ms, sp, cut)));
  // the fine rain: very many, each hardly heard: together they are the patter's bed
  for (let i = 0, n = LOOPS.roof * 420; i < n; i++) drop(C, rnd() * C.n | 0, S[rnd() * 48 | 0][rnd() < .6 ? 0 : 1], .034 * Math.exp(gauss() * .55));
  // the drops one hears singly: strength spread as it is in real rain, big ones rare and dull
  for (let i = 0, n = LOOPS.roof * 46; i < n; i++) { const a = .17 * Math.exp(gauss() * .72), k = a < .16 ? 0 : a < .30 ? 1 : a < .52 ? 2 : 3; drop(C, rnd() * C.n | 0, S[rnd() * 48 | 0][k], Math.min(a, .95)); }
  // what gathers on the edge and on the tree beside it falls in fat drops, now and then two in a row
  for (let i = 0, n = LOOPS.roof * .55; i < n; i++) { const at = rnd() * C.n | 0, p = S[rnd() * 48 | 0]; drop(C, at, p[3], some(.55, 1)); if (rnd() < .3) drop(C, (at + R * some(.09, .22) | 0) % C.n, p[2], some(.25, .5)); }
  for (const c of ['l', 'r']) round(C[c], biquad('hp', 105, .7), biquad('pk', 420, .7, 2), biquad('lp', 3000, .55)); return norm(cabin(C, .34), -24);
}
function glass() {
  const C = circle(LOOPS.glass), P = plate({ from: 340, to: 6200, n: 110, ring: .0062, high: .45, places: 30, len: 1800, wide: .4 }), size = [[.22, .16, .75], [.45, .12, .62], [.8, .08, .5]], S = P.map(p => size.map(([ms, sp, cut]) => pushed(p, ms, sp, cut)));
  for (let i = 0, n = LOOPS.glass * 60; i < n; i++) drop(C, rnd() * C.n | 0, S[rnd() * 30 | 0][rnd() < .5 ? 0 : 1], .07 * Math.exp(gauss() * .5));
  for (let i = 0, n = LOOPS.glass * 9; i < n; i++) { const a = .20 * Math.exp(gauss() * .65); drop(C, rnd() * C.n | 0, S[rnd() * 30 | 0][a < .2 ? 0 : a < .45 ? 1 : 2], Math.min(a, .42)); }
  for (const c of ['l', 'r']) round(C[c], biquad('hp', 260, .7), biquad('lp', 5200, .6)); return norm(cabin(C, .26), -24);
}
function wash() {
  const C = circle(LOOPS.wash), both = Float64Array.from({ length: C.n }, gauss); for (const c of ['l', 'r']) for (let i = 0; i < C.n; i++) C[c][i] = both[i] * .55 + gauss() * .84;
  // slow swells of the rain itself, whole numbers of them in the circle
  for (const c of ['l', 'r']) { const d = C[c], a = [3, 5, 8].map(k => [k, rnd() * 6.283]); round(d, biquad('hp', 130, .6), biquad('lp', 900, .5), biquad('lp', 2600, .5)); for (let i = 0; i < C.n; i++) { let g = 1; for (const [k, p] of a) g += .07 * Math.sin(6.28318 * k * i / C.n + p); d[i] *= g; } }
  return norm(C, -24);
}
const files = {}; for (const [name, f] of Object.entries({ roof, glass, wash })) { const t = Date.now(), C = f(), e = Math.round(R * .25), ch = ['l', 'r'].map(c => Float32Array.from({ length: C.n + 2 * e }, (_, i) => C[c][(i - e + C.n) % C.n])); let top = 0; for (const c of ch) for (const v of c) top = Math.max(top, Math.abs(v)); if (top > .98) for (const c of ch) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] * 1.0); const w = path.join(OUT, name + '.wav'); L.wav(w, ch, R); L.ff('-i', w, '-c:a', 'libopus', '-b:a', name === 'wash' ? '48k' : '80k', '-vbr', 'on', path.join(TO, `rain-${name}.opus`)); files[name] = [C.n / R, +top.toFixed(2), fs.statSync(path.join(TO, `rain-${name}.opus`)).size]; console.log(name, 'seconds', C.n / R, 'peak', top.toFixed(2), 'bytes', files[name][2], 'took', Date.now() - t, 'ms'); }
