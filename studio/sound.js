/* studio/sound.js: the sound of a project. The preview plays it live, the finished file gets it from an OfflineAudioContext: both lay out the very same notes.
   Files come as samples from the helper, ten seconds at a time and a little more, and neighboring pieces are laid over each other for a hundredth of a second, so that
   no seam is heard. A note is one such piece as far as one clip needs it. */
import { TICK, sounds, loud, srcAt, used, moving, on, stop } from './model.js';
import { get, where } from './media.js';
export const RATE = 48000; const LEN = 10, X = .01, TAIL = .02;

/* ---------- pieces ---------- */
export class Pieces {
  constructor(most = 16) { this.all = new Map(); this.most = most; }
  async load(src, k, p = 1) {
    const id = `${src.at} ${src.id} ${k}`; let x = this.all.get(id); if (x) { this.all.delete(id); this.all.set(id, x); return x.ready; }
    x = { now: null, back: null }; x.ready = get(`/api/studio/sound?${where(src)}&from=${k * LEN * RATE}&len=${(LEN + TAIL) * RATE}`, p).then(b => { const s = new Int16Array(b), n = s.length >> 1, a = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }), l = a.getChannelData(0), r = a.getChannelData(1); for (let i = 0; i < n; i++) { l[i] = s[i * 2] / 32768; r[i] = s[i * 2 + 1] / 32768; } return x.now = a; }); x.ready.catch(() => { if (this.all.get(id) === x) this.all.delete(id); }); this.all.set(id, x);
    while (this.all.size > this.most) this.all.delete(this.all.keys().next().value); return x.ready;
  }
  drop(src) { for (const id of [...this.all.keys()]) if (id.startsWith(`${src.at} ${src.id} `)) this.all.delete(id); }
  now(src, k) { return this.all.get(`${src.at} ${src.id} ${k}`)?.now; }
}
const turned = new WeakMap(), reversed = a => { let b = turned.get(a); if (!b) { b = new AudioBuffer({ length: a.length, numberOfChannels: 2, sampleRate: RATE }); for (const c of [0, 1]) b.getChannelData(c).set(a.getChannelData(c).slice().reverse()); turned.set(a, b); } return b; };

/* ---------- notes ---------- */
// What sounds between a and b (seconds of the timeline), piece by piece: { id, s, src, k, a, b: from when to when, u: where in the piece it begins, sp: how fast, back }
export function notes(p, a, b) {
  const out = []; for (const s of sounds(p)) {
    const t0 = s.a / TICK, t1 = s.b / TICK; if (t1 <= a || t0 >= b) continue; const c = s.c, m = p.media[c.media], sp = c.speed || 1, src = m.src, u = t => srcAt(c, t * TICK - c.at) / TICK, T = x => (c.at + (c.back ? c.from + used(c) - x * TICK : x * TICK - c.from) / sp) / TICK, lo = Math.max(0, Math.min(u(t0), u(t1))), hi = Math.min(m.dur / TICK, Math.max(u(t0), u(t1)));
    for (let k = Math.floor(lo / LEN); k * LEN < hi; k++) { const x = Math.max(lo, k * LEN), y = Math.min(hi, (k + 1) * LEN + X); if (y - x < 1e-4 || x > lo && x >= hi) continue; const ta = c.back ? T(y) : T(x), tb = c.back ? T(x) : T(y); if (tb <= a || ta >= b) continue; out.push({ id: `${c.id} ${k}`, s, src, k, a: ta, b: tb, x, y, sp, back: c.back, T, lo, hi }); }
  } return out;
}
// lays one note into a context: the timeline's second t0 is the context's second c0. from: not before this second of the timeline
export function lay(ctx, to, n, buf, t0, c0, from) {
  const a = Math.max(n.a, from), b = n.b; if (b - a < .001) return null; const q = new AudioBufferSourceNode(ctx, { buffer: n.back ? reversed(buf) : buf, playbackRate: n.sp }), g = new GainNode(ctx), when = t => c0 + (t - t0), base = n.k * LEN, posAt = t => n.back ? buf.duration - (n.y - (t - n.a) * n.sp - base) : n.x + (t - n.a) * n.sp - base;
  // how loud: the clip's own volume, its keyframes, fades and transitions; and at the seams the two pieces take turns
  const seam = x => { let w = 1; if (n.k > 0 && base > n.lo) w = Math.min(w, Math.max(0, (x - base) / X)); const e = base + LEN; if (e < n.hi) w = Math.min(w, Math.max(0, 1 - (x - e) / X)); return w; }, srcT = t => n.back ? n.y - (t - n.a) * n.sp : n.x + (t - n.a) * n.sp, vol = t => loud(n.s, t * TICK);
  const still = !moving(n.s.c.p.vol) && !(n.s.in && a < n.s.in[1] / TICK) && !(n.s.out && b > n.s.out[0] / TICK); if (still) g.gain.value = vol(a); else { const cnt = Math.max(2, Math.ceil((b - a) * 200)), curve = new Float32Array(cnt); for (let i = 0; i < cnt; i++) curve[i] = vol(a + (b - a) * i / (cnt - 1)); g.gain.setValueCurveAtTime(curve, Math.max(0, when(a)), b - a); }
  const marks = [n.T(base), n.T(base + X), n.T(base + LEN), n.T(base + LEN + X)].filter(t => t > a + 1e-5 && t < b - 1e-5).sort((x, y) => x - y); let e = g; if (marks.length || seam(srcT(a)) < 1 || seam(srcT(b)) < 1) { e = new GainNode(ctx); g.connect(e); e.gain.setValueAtTime(seam(srcT(a)), Math.max(0, when(a))); for (const t of marks) e.gain.linearRampToValueAtTime(seam(srcT(t)), when(t)); e.gain.linearRampToValueAtTime(seam(srcT(b)), when(b)); }
  q.connect(g); e.connect(to); q.start(Math.max(0, when(a)), Math.max(0, posAt(a)), (b - a) * n.sp); q.onended = () => { q.disconnect(); g.disconnect(); if (e !== g) e.disconnect(); }; return q;
}

/* ---------- live ---------- */
export class Mixer {
  constructor(store, volume) { this.store = store; this.volume = volume; this.pieces = new Pieces(18); this.live = null; this.ctx = null; this.peak = [0, 0]; }
  drop(src) { this.pieces.drop(src); }
  open() { if (this.ctx) return this.ctx; const c = this.ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }), m = this.master = new GainNode(c, { gain: this.volume() }), sp = new ChannelSplitterNode(c, { numberOfOutputs: 2 }); this.sum = new GainNode(c); this.sum.connect(m); m.connect(c.destination); this.sum.connect(sp); this.an = [0, 1].map(i => { const a = new AnalyserNode(c, { fftSize: 1024 }); sp.connect(a, i); return a; }); this.buf = new Float32Array(1024); return c; }
  // loads what is heard in the first moments from t (seconds) on, so that it begins at once
  ready(t, secs = 1.5) { return Promise.all(notes(this.store.now, t, t + secs).map(n => this.pieces.load(n.src, n.k, 0).catch(() => {}))); }
  async start(t) {
    const c = this.open(); if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 400))]); this.stop(); this.master.gain.value = this.volume(); const bus = new GainNode(c, { gain: 0 }); bus.connect(this.sum); const c0 = c.currentTime + .06; bus.gain.setValueAtTime(0, c.currentTime); bus.gain.setValueAtTime(0, c0 - .004); bus.gain.linearRampToValueAtTime(1, c0);
    this.live = { bus, t0: t, c0, done: new Set(), p: this.store.now, timer: setInterval(() => this.more(), 200) }; this.more(); return this.live;
  }
  more() { const l = this.live; if (!l) return; const now = l.t0 + this.ctx.currentTime - l.c0; for (const n of notes(l.p, now, now + 2.2)) { if (l.done.has(n.id)) continue; const b = this.pieces.now(n.src, n.k); if (b) { l.done.add(n.id); lay(this.ctx, l.bus, n, b, l.t0, l.c0, Math.max(l.t0, now + .012)); } else this.pieces.load(n.src, n.k, 0).then(() => { if (this.live === l) this.more(); }, () => {}); } for (const n of notes(l.p, now + 2.2, now + 12)) if (!this.pieces.now(n.src, n.k)) { this.pieces.load(n.src, n.k, 1).catch(() => {}); break; } }
  // something was changed while it plays: from a moment later on the new project is heard, the old one goes out under it
  changed() { const l = this.live, p = this.store.now; if (!l || l.p === p) return; const c = this.ctx, at = c.currentTime + .03, old = l.bus, bus = new GainNode(c, { gain: 0 }); bus.connect(this.sum); old.gain.cancelScheduledValues(0); old.gain.setValueAtTime(1, at); old.gain.linearRampToValueAtTime(0, at + .02); bus.gain.setValueAtTime(0, at); bus.gain.linearRampToValueAtTime(1, at + .02); setTimeout(() => old.disconnect(), 200); l.bus = bus; l.p = p; l.done = new Set(); this.more(); }
  // which second of the timeline is being heard
  time() { const l = this.live, c = this.ctx; return l.t0 + c.currentTime - l.c0 - Math.min(.4, c.outputLatency || c.baseLatency || 0); }
  stop() { const l = this.live; if (!l) return; this.live = null; clearInterval(l.timer); const c = this.ctx, b = l.bus; b.gain.cancelScheduledValues(0); b.gain.setValueAtTime(b.gain.value, c.currentTime); b.gain.linearRampToValueAtTime(0, c.currentTime + .012); setTimeout(() => b.disconnect(), 60); }
  // a short bit of sound under the hand while scrubbing
  blip(t) { const c = this.open(); if (this.live || c.state !== 'running' && (c.resume(), true)) return; const at = c.currentTime + .01, bus = new GainNode(c, { gain: 0 }); let any = false; for (const n of notes(this.store.now, t, t + .06)) { const b = this.pieces.now(n.src, n.k); if (b) { any = true; lay(c, bus, n, b, t, at, t); } else this.pieces.load(n.src, n.k, 1).catch(() => {}); } if (!any) return; bus.connect(this.sum); bus.gain.setValueAtTime(0, at); bus.gain.linearRampToValueAtTime(.9, at + .008); bus.gain.setValueAtTime(.9, at + .045); bus.gain.linearRampToValueAtTime(0, at + .06); setTimeout(() => bus.disconnect(), 160); }
  levels() { if (!this.live) return this.peak = this.peak.map(x => x * .85 < .001 ? 0 : x * .85); this.an.forEach((a, i) => { a.getFloatTimeDomainData(this.buf); let m = 0; for (const v of this.buf) { const w = Math.abs(v); if (w > m) m = w; } this.peak[i] = Math.max(m, this.peak[i] * .9); }); return this.peak; }
  close() { this.stop(); this.pieces.all.clear(); const c = this.ctx; this.ctx = null; if (c) c.close().catch(() => {}); }
}

/* ---------- for the finished file ---------- */
// The sound from a to b (seconds) as samples: left, right, left, right … It's worked out a stretch at a time, so an evening fits into the memory
// A file that went away meanwhile is silent, and its name goes to lost
export async function mix(p, a, b, pieces, lost) {
  const len = Math.round((b - a) * RATE), ctx = new OfflineAudioContext(2, len, RATE); for (const n of notes(p, a, b)) { let buf; try { buf = await pieces.load(n.src, n.k, 1); } catch (e) { if (!lost || !/answer 404/.test(e.message)) throw e; lost.add(p.media[n.s.c.media].name); continue; } lay(ctx, ctx.destination, n, buf, a, 0, a); } const r = await ctx.startRendering(), L = r.getChannelData(0), R = r.getChannelData(1), out = new Float32Array(len * 2); for (let i = 0; i < len; i++) { out[i * 2] = L[i]; out[i * 2 + 1] = R[i]; } return out;
}

/* ---------- the song's beats ---------- */
/* Worked out by the player's own beat map (buildBeatMap in index.html, given here as text), in a worker, from the same samples that are heard. bars: which beats open one:
   where the kicks are strongest and so that the drops open a bar (as the cut to the music does it). */
const maps = new Map(); let mapper = null, mapN = 0; const mapWait = new Map();
export function beats(src, build) {
  const id = src.at + ' ' + src.id; let m = maps.get(id); if (m) return m; m = (async () => {
    const pcm = new Int16Array(await get(`/api/studio/sound?${where(src)}&from=0&len=0&rate=22050&ch=1`, 2)), SR = 22050, oc = new OfflineAudioContext(3, Math.max(SR, pcm.length), SR), b = oc.createBuffer(1, Math.max(1, pcm.length), SR), d = b.getChannelData(0); for (let i = 0; i < pcm.length; i++) d[i] = pcm[i] / 32768; const s = oc.createBufferSource(), merge = oc.createChannelMerger(3); s.buffer = b; [['lowpass', 120, .7], ['bandpass', 1800, .8], ['highpass', 7000, .7]].forEach(([type, f, q], ch) => { const x = oc.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; s.connect(x); x.connect(merge, 0, ch); }); merge.connect(oc.destination); s.start(); const r = await oc.startRendering(), ch = [0, 1, 2].map(c => r.getChannelData(c).slice());
    mapper ||= (() => { const w = new Worker(URL.createObjectURL(new Blob([`const build = ${build};onmessage = e => { const { id, ch, SR } = e.data; let m = null; try { m = build(ch, SR); } catch (x) {} postMessage({ id, m }); };`], { type: 'text/javascript' }))); w.onmessage = e => { mapWait.get(e.data.id)?.(e.data.m); mapWait.delete(e.data.id); }; return w; })(); const n = ++mapN, map = await new Promise(ok => { mapWait.set(n, ok); mapper.postMessage({ id: n, ch, SR }, ch.map(c => c.buffer)); }); if (!map || !(map.beats.length > 3)) return null;
    const B = map.beats, near = t => { let k = 0; for (let i = 1; i < B.length; i++) if (Math.abs(B[i] - t) < Math.abs(B[k] - t)) k = i; return k; }, per = (B[B.length - 1] - B[0]) / (B.length - 1); for (const x of map.drops) { const i = near(x); if (Math.abs(B[i] - x) < per * .6) B[i] = x; } const kick = t => { let v = 0; map.kicks.forEach((k, i) => { if (Math.abs(k - t) < .06) v = Math.max(v, map.kstr[i]); }); return v; }, sc = [0, 0, 0, 0]; B.forEach((t, i) => sc[i & 3] += kick(t)); for (const x of map.drops) sc[near(x) & 3] += B.length / 40 + 2; const phase = sc.indexOf(Math.max(...sc)); return { ...map, bars: B.filter((_, i) => (i & 3) === phase), phase };
  })(); m.catch(() => maps.delete(id)); maps.set(id, m); m.then(x => m.now = x, () => {}); return m;
}
export const forgetBeats = src => maps.delete(src.at + ' ' + src.id);
export const beatsNow = src => maps.get(src.at + ' ' + src.id)?.now;
export function forget() { mapper?.terminate(); mapper = null; maps.clear(); mapWait.clear(); }
// what the song does at tick t of the timeline, 0 to 1 each: for effects that follow the music. of(src) gives a song's beat map
export function music(p, t, of = beatsNow) {
  for (const tr of p.tracks) { if (tr.kind !== 'sound' || tr.mute) continue; for (const c of on(p, tr.id)) { if (t < c.at || t >= stop(c) || !p.media[c.media]?.song) continue; const m = of(p.media[c.media].src); if (!m) continue; const s = srcAt(c, t - c.at) / TICK, last = (a, str, fall) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const k = lo + hi >> 1; if (a[k] <= s) { r = k; lo = k + 1; } else hi = k - 1; } return r < 0 ? 0 : Math.exp(-(s - a[r]) / fall) * (str ? Math.min(1, .45 + str[r] * .18) : 1); }, i = Math.min(m.n - 1, Math.max(0, Math.floor(s / m.hopS))); return { kick: last(m.kicks, m.kstr, .11), snare: last(m.snares, m.sstr, .12), bass: m.bassLv[i] || 0, loud: m.loud[i] || 0, drop: last(m.drops, null, .9) }; } } return null;
}
