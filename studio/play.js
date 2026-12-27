/* studio/play.js: the preview. Standing still it shows the exact picture of the project; under the hand it takes the small pieces and follows; playing, the sound is
   the clock and the pictures of the next moments are always ready. */
import { TICK, frame, frameAt, end, layers, at, stop } from './model.js';
import { Painter } from './draw.js';
import { Pics } from './pics.js';
import { filmNow, film } from './media.js';
import { music, beatsNow } from './sound.js';
export class Show {
  // news: { time(t), state(), wait(why or ''), lost(m) }
  constructor(canvas, store, mixer, news) {
    this.cv = canvas; this.store = store; this.mixer = mixer; this.news = news; this.t = 0; this.n = -1; this.rate = 0; this.look = null; this.dirty = true; this.hand = false; this.waitT = 0; this.stats = { shown: 0, late: 0, exact: 0 }; this.lateWhy = {}; this.make(); this.raf = requestAnimationFrame(this.tick = now => { if (this.closed) return; this.raf = requestAnimationFrame(this.tick); this.step(now); });
  }
  make() { this.pt = new Painter(this.cv, () => { this.pics.close(); this.news.wait('The graphics stopped for a moment.'); setTimeout(() => { if (this.closed) return; const cv = this.cv.cloneNode(false); this.cv.replaceWith(cv); this.cv = cv; try { this.make(); this.news.canvas?.(cv); this.redo(); } catch (e) { this.news.wait('This computer’s graphics can’t show the picture right now.'); } }, 600); }); this.pics = new Pics(this.pt, { news: () => { this.dirty = true; }, big: 2048, reads: 8 }); this.fit(this.box?.[0] || 960, this.box?.[1] || 540); }
  // the canvas is as large as its place on the screen, in the project's shape
  fit(w, h) { this.box = [w, h]; const p = this.store.now, s = Math.min(w / p.w, h / p.h, 1.5), W = Math.max(16, Math.round(p.w * s / 2) * 2), H = Math.max(16, Math.round(p.h * s / 2) * 2); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.pt.size(W, H); this.dirty = true; }
  redo() { this.dirty = true; this.n = -1; }
  // another project on the same canvas (a source that's looked at, and back again)
  use(store, t) { this.store = this.mixer.store = store; this.look = null; this.t = t; this.list = []; this.pics.tidy(0); this.redo(); this.news.time(t); }
  // another moment than the playhead's, for as long as an end of a clip is being pulled. null: back to the playhead
  glance(t) { if (this.rate) return; const n = t === null ? null : Math.max(0, t); if (n === this.look) return; this.look = n; this.hand = n !== null; this.dirty = true; }
  get frame() { return frame(this.store.now); }
  seek(t, hand = false) { const e = end(this.store.now), f = this.frame; t = Math.max(0, Math.min(t, Math.max(0, e))); this.hand = hand; if (this.rate) { const r = this.rate; this.t = t; this.go(r); return; } const n = frameAt(this.store.now, t); if (t !== this.t) { this.t = t; this.news.time(t); } if (n !== this.n) { this.dirty = true; if (hand) this.mixer.blip(n * f / TICK); } }
  rest() { if (this.hand) { this.hand = false; this.dirty = true; } }
  // which kinds of picture will do right now
  kinds = (F, d, c) => { const own = F.config ? ['film'] : F.full.is(d) || this.pics.has(F, 'full', d) ? ['full', 'small'] : ['small']; return this.rate || this.hand ? ['film', 'full', 'small'] : own; };
  // which kind to ask for
  choose(F, d, c) { if (this.rate) return this.pics.reels.has(c.id + ' small') || !F.config || c.back || (c.speed || 1) > 2.5 || F.info.cw * F.info.ch > 2.3e6 || this.many > 2 ? F.small.is(d) || !F.config ? 'small' : 'film' : 'film'; if (this.hand) return F.small.is(d) || !F.config ? 'small' : 'film'; return F.config ? 'film' : F.full.is(d) ? 'full' : 'small'; }

  async play(rate = 1) { if (this.rate) { if (rate === this.rate) return; } const p = this.store.now; if (!end(p)) return; if (rate > 0 && this.t >= end(p) - this.frame * 1.5) this.t = 0; this.hand = false; this.news.starting?.(); await this.go(rate); }
  async go(rate) {
    const id = this.run = (this.run || 0) + 1; this.mixer.stop(); this.clock = null; this.rate = rate; this.news.state(); const t = this.t / TICK, t0 = performance.now(); this.dirty = true;
    // it begins when the first pictures and the first sound are here, or after a second without them
    this.upcoming(frameAt(this.store.now, this.t)); await Promise.race([Promise.all([rate === 1 ? this.mixer.ready(t) : 0, this.firsts()]), new Promise(r => setTimeout(r, 1200))]); if (id !== this.run || this.closed) return; if (rate === 1) { await this.mixer.start(t); if (id !== this.run) { this.mixer.stop(); return; } } this.clock = { t, at: performance.now() + (rate === 1 ? 60 : 0), off: null, seen: performance.now() }; this.began = performance.now() - t0;
  }
  async firsts() { for (let i = 0; i < 60; i++) { const say = { need: [] }; this.pics.at(this.store.now, frameAt(this.store.now, this.t), this.kinds, say); if (!say.rough) return; await new Promise(r => setTimeout(r, 16)); } }
  pause() { if (!this.rate) return; this.run++; this.rate = 0; this.mixer.stop(); this.clock = null; const f = this.frame; this.t = Math.round(Math.round(frameAt(this.store.now, this.t) * f)); this.n = -1; this.dirty = true; this.news.state(); this.news.time(this.t); }
  // the clock while it plays: the sound's, smoothed (it only moves in little jumps); without a running sound the computer's own
  now(ms) {
    const c = this.clock; if (!c) return this.t / TICK; const own = c.t + Math.max(0, ms - c.at) / 1000 * this.rate; if (this.rate !== 1 || !this.mixer.live) return own; const heard = this.mixer.time(); if (heard !== c.last) { c.last = heard; c.seen = ms; } if (ms - c.seen > 400) return c.off === null ? own : own + c.off; const e = heard - own; c.off = c.off === null || Math.abs(e - c.off) > .08 ? e : c.off + (e - c.off) * .06; return Math.max(c.t, own + c.off);
  }
  changed() { this.dirty = true; if (this.rate === 1) this.mixer.changed(); const e = end(this.store.now); if (!this.rate && this.t > e) { this.t = e; this.news.time(this.t); } const s = this.box; if (s && Math.abs(this.cv.width / this.cv.height - this.store.now.w / this.store.now.h) > .004) this.fit(...s); }
  step(ms) {
    const p = this.store.now, e = end(p); if (this.rate && this.clock) { const t = Math.round(this.now(ms) * TICK); if (this.rate > 0 ? t >= e : t <= 0) { this.t = this.rate > 0 ? Math.max(0, e - 1) : 0; this.pause(); this.news.ended?.(); } else { this.t = Math.max(0, t); this.news.time(this.t); } }
    const n = Math.min(frameAt(p, this.look ?? this.t), Math.max(0, Math.ceil(e / this.frame - .01) - 1)), fresh = n !== this.n; if (this.rate && fresh) this.upcoming(n); if (!fresh && !this.dirty) return; this.dirty = false; if (fresh && this.rate && this.n >= 0 && this.clock && Math.abs(n - this.n) > 1 && this.rate === 1) this.stats.skipped = (this.stats.skipped || 0) + Math.abs(n - this.n) - 1; this.n = n;
    const say = { rough: false, need: [] }, list = this.pics.at(p, n, this.kinds, say); this.paint(list, n, p); this.list = list; this.news.drawn?.();
    if (this.rate) { if (fresh && this.clock) { this.stats.shown++; if (say.rough) { this.stats.late++; } } if (say.rough) this.dirty = true; }
    else if (say.rough) this.fetch(say); this.said(say); this.exact = !say.rough;
  }
  paint(list, n, p) { const t = (n + .5) * frame(p), m = this.follows(p) ? music(p, t) : null; this.pt.paint(list, n, m); this.pt.show(n); }
  follows(p) { for (const id in p.clips) for (const f of p.clips[id].fx) if (f.follow) return true; return false; }
  // standing still, or under the hand: what's missing for this very picture
  fetch(say) { say.need.forEach(([l, F, d], i) => { const kind = this.choose(F, d, l.c); if (kind !== 'film' && !F[kind].is(d)) { this.news.want?.(); return; } if (this.pics.has(F, kind, d)) return; this.pics.reel('still' + i, F, kind).need(d, 0); }); this.pics.tidy(4000); }
  // playing: the next pictures of everything that's seen now, and the first ones of what comes within a second and a half
  upcoming(n) {
    const p = this.store.now, many = Math.round(1.5 * TICK / frame(p)); if (this.rate < 0) { this.fetchBack(n); return; } const all = this.pics.ahead(p, n, this.rate > 1 ? many / 2 | 0 : many, 7); let live = 0; for (const o of all.values()) if (!o.first) live++; this.many = live; const list = [...all.values()].sort((a, b) => a.first - b.first).slice(0, 6);
    for (const o of list) { const kind = this.choose(o.F, o.ds[0], o.c); if (kind !== 'film' && !o.F[kind].is(o.ds[0])) { this.news.want?.(); continue; } const s = this.pics.shelf(o.F)[kind], lo = Math.min(...o.ds), hi = Math.max(...o.ds), want = new Set(o.ds); this.pics.reel(o.c.id, o.F, kind).need(lo, hi - lo, d => !want.has(d) || s.has(d)); } this.pics.tidy(1500);
  }
  fetchBack(n) { const p = this.store.now, all = new Map(); for (let i = 0; i < 10; i++) for (const l of layers(p, Math.max(0, n - i))) for (const x of l.join ? [l.a, l.b] : [l]) { const F = x.c.kind === 'video' && filmNow(p.media[x.c.media]?.src); if (!F) continue; let o = all.get(x.c.id); if (!o) all.set(x.c.id, o = { F, c: x.c, ds: new Set() }); o.ds.add(F.at(x.st)); } for (const o of all.values()) { const lo = Math.min(...o.ds), hi = Math.max(...o.ds), kind = this.choose(o.F, lo, o.c); if (kind !== 'film' && !o.F[kind].is(lo)) { this.news.want?.(); continue; } const s = this.pics.shelf(o.F)[kind]; this.pics.reel(o.c.id, o.F, kind).need(lo, hi - lo, d => !o.ds.has(d) || s.has(d)); } }
  // waiting is said, after a moment
  said(say) { const why = say.rough && !this.rate ? say.why === 'look' ? 'Looking at the film…' : say.need.some(([, F, d]) => !F.config && !F.small.is(d)) ? 'Getting this film ready…' : 'Loading the picture…' : ''; if (!why) { clearTimeout(this.waitT); this.waitT = 0; this.news.wait(''); } else if (!this.waitT) this.waitT = setTimeout(() => { this.waitT = 0; if (!this.closed && !this.exact) this.news.wait(why); }, 350); if (say.lost) this.news.lost?.(say.lost); }
  // a small picture of the project for the list of edits
  still(w = 320) { const p = this.store.now, h = Math.round(w * p.h / p.w), c = document.createElement('canvas'); c.width = w; c.height = h; this.pt.paint(this.list || [], Math.max(0, this.n), null); this.pt.show(0); c.getContext('2d').drawImage(this.cv, 0, 0, w, h); this.dirty = true; return c.toDataURL('image/jpeg', .72); }
  // the picture that's shown, as numbers (for the tests)
  peek() { const g = this.pt.g, w = this.cv.width, h = this.cv.height, b = new Uint8Array(w * h * 4); this.paint(this.pics.at(this.store.now, this.n, this.kinds, { need: [] }), this.n, this.store.now); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); return { w, h, b }; }
  close() { this.closed = true; cancelAnimationFrame(this.raf); clearTimeout(this.waitT); this.mixer.stop(); this.pics.close(); this.pt.close(); }
}
