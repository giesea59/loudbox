/* studio/out.js: making the finished file. First the sound as one piece, then the pictures (out-worker.js), then the helper closes the file. */
import { TICK, frame, end, sounds, on } from './model.js';
import { ask } from './media.js';
import { mix, Pieces, RATE, beatsNow } from './sound.js';
export const SIZES = [['720p', 720], ['1080p', 1080], ['1440p', 1440], ['4K', 2160]], QUALITY = { small: { name: 'Small file', crf: 24, bits: .055 }, good: { name: 'Good', crf: 19, bits: .11 }, best: { name: 'Best', crf: 15, bits: .2 } };
export const sizeOf = (p, side) => { const k = side / Math.min(p.w, p.h); return [Math.round(p.w * k / 4) * 4, Math.round(p.h * k / 2) * 2]; };
export const guess = (p, side, q) => { const [w, h] = sizeOf(p, side), s = end(p) / TICK, fps = p.rate[0] / p.rate[1]; return s * (w * h * Math.pow(fps, .75) * 2.2 * QUALITY[q].bits / 8 * Math.pow(1080 / side, .35) + (sounds(p).length ? 32000 : 0)); };
export class Making {
  // o: { project, name, side, quality }, news(state): state { part: 'sound' | 'pictures' | 'file' | 'done' | 'stopped' | 'bad', share, left: seconds, name, message }
  constructor(o, news) { this.o = o; this.news = s => { this.state = { ...this.state, ...s }; news(this.state); }; this.state = { part: 'sound', share: 0, left: 0, name: '' }; this.go().catch(e => this.fail(e.message)); }
  async post(path, body) { const r = await fetch('/api/studio/' + path, { method: 'POST', headers: { 'x-music-player': '1' }, body }), j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.message || 'The video couldn’t be made.'); return j; }
  async fail(m) { if (this.over) return; this.over = true; this.worker?.terminate(); if (this.job) ask('out/stop', { job: this.job }).catch(() => {}); this.news(this.stopping ? { part: 'stopped' } : { part: 'bad', message: /fetch|network/i.test(m) ? 'Loudbox’s helper stopped answering.' : m }); }
  async go() {
    const { project: p, name, side, quality } = this.o, lost = new Set(Object.values(p.clips).map(c => p.media[c.media]).filter(m => m?.lost).map(m => m.name)), [w, h] = sizeOf(p, side), f = frame(p), N = Math.max(1, Math.ceil(end(p) / f - .01)), secs = N * f / TICK, b = await this.post('out/begin', JSON.stringify({ name, w, h, rate: p.rate, crf: QUALITY[quality].crf, speed: this.o.speed })); this.job = b.job; this.news({ name: b.name }); this.t0 = performance.now(); if (this.stopping) throw new Error('');
    if (sounds(p).length) { const pieces = new Pieces(6); for (let t = 0; t < secs - 1e-6; t += 20) { const s = await mix(p, t, Math.min(secs, t + 20), pieces, lost); if (this.stopping) throw new Error(''); await this.post('out/sound?job=' + this.job, s.buffer); this.news({ share: Math.min(1, (t + 20) / secs) * .04 }); } }
    const maps = {}; for (const id in p.media) { const m = p.media[id], x = m.song && beatsNow(m.src); if (x) maps[m.src.at + ' ' + m.src.id] = x; }
    this.news({ part: 'pictures' }); const r = await new Promise((ok, no) => { const wk = this.worker = new Worker(new URL('./out-worker.js', import.meta.url), { type: 'module' }); wk.onerror = e => no(new Error(e.message || 'The video couldn’t be made.')); wk.onmessage = e => { const d = e.data; if (d.bad) no(new Error(d.bad)); else if (d.stopped) no(new Error('')); else if (d.done) ok(d); else { const k = d.n / d.N, rate = d.n / Math.max(.3, d.secs); this.rate = rate; this.news({ share: .04 + k * .94, left: d.secs > 1.5 ? (d.N - d.n) / rate + 1 : 0, n: d.n, N: d.N }); } }; wk.postMessage({ p, job: this.job, W: w, H: h, maps }); }); this.worker.terminate();
    this.news({ part: 'file', share: .985, left: 1 }); const e = await this.post('out/end', JSON.stringify({ job: this.job })); this.over = true; this.took = (performance.now() - this.t0) / 1000; this.news({ part: 'done', share: 1, left: 0, name: e.name, id: e.id, size: e.size, pictures: e.pictures, took: this.took, lost: [...new Set([...lost, ...r.lost])] });
  }
  stop() { if (this.over) return; this.stopping = true; this.worker?.postMessage({ stop: true }); setTimeout(() => this.fail(''), 400); }
}
export const reveal = name => ask('out/show', { name });
