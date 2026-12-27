/* studio/pics.js: finds the pictures a moment of the project needs and keeps them on the graphics card. The preview (play.js) and the worker that makes the
   finished file (out-worker.js) both work with it; no page in here.
   Films: a Reel for every clip that is seen or will be soon; still pictures and words: once each. */
import { layers, srcAt, frame, moving } from './model.js';
import { film, filmNow, Reel, urlOf } from './media.js';
import { draw as drawWords, there } from './text.js';
export class Pics {
  constructor(painter, o = {}) { this.pt = painter; this.most = o.most || 4.2e8; this.big = o.big || 0; this.news = o.news || (() => {}); this.failed = o.failed || (() => {}); this.films = new Map(); this.reels = new Map(); this.still = new Map(); this.words = new Map(); this.n = 0; this.bytes = 0; this.reads = o.reads || 8; }
  // the pictures of a film that are here: by kind ('film', 'small', 'full') and number
  shelf(F) { let s = this.films.get(F.key); if (!s) this.films.set(F.key, s = { film: new Map(), small: new Map(), full: new Map() }); return s; }
  has(F, kind, d) { return this.shelf(F)[kind].has(d); }
  keep(F, kind, d, f) {
    const s = this.shelf(F)[kind]; if (s.has(d) || this.pt.gone) { f.close(); return; } const w = f.displayWidth, h = f.displayHeight; let x = null; try { x = this.pt.take(f, w, h, { turn: F.turn, dw: F.w, dh: F.h, most: this.big }); } catch (e) { this.failed(e); } f.close(); if (!x) return; x.at = ++this.n; x.d = d; x.s = s; s.set(d, x); this.bytes += x.bytes; if (this.bytes > this.most) this.sweep();
  }
  sweep() { const all = []; for (const s of this.films.values()) for (const k in s) for (const x of s[k].values()) if (!x.held) all.push(x); all.sort((a, b) => a.at - b.at); for (const x of all) { if (this.bytes < this.most * .8) break; x.s.delete(x.d); this.bytes -= x.bytes; this.pt.free(x); } }
  // the best picture there is for picture d of a film: the very one from the best kind, else the nearest one (rough: that isn't it)
  best(F, d, kinds) { const s = this.shelf(F); for (const k of kinds) { const x = s[k].get(d); if (x) { x.at = ++this.n; return { x, kind: k }; } } let b = null, bd = 1e9; for (const k in s) for (const x of s[k].values()) { const e = Math.abs(x.d - d); if (e < bd) { bd = e; b = x; } } if (b) b.at = ++this.n; return b ? { x: b, rough: bd } : null; }
  reel(id, F, kind) {
    const key = id + ' ' + kind; let r = this.reels.get(key); if (r && r.film !== F) { r.close(); r = null; } if (!r) { r = new Reel(F, kind, (d, f, asked) => this.came(r, d, f, asked)); r.id = id; r.failed = e => { if (/answer 404/.test(e?.message)) F.away = true; this.news(); }; this.reels.set(key, r); while (this.reels.size > this.reads) { let o = null; for (const [k, x] of this.reels) if (x !== r && (!o || x.used < o[1].used)) o = [k, x]; o[1].close(); this.reels.delete(o[0]); } } return r;
  }
  came(r, d, f, asked) { if (!f) { this.news(); return; } if (asked || d > r.hi || r.kind === 'small') { this.keep(r.film, r.kind, d, f); this.news(); } else f.close(); }
  tidy(ms) { const now = performance.now(); for (const [k, r] of this.reels) if (now - r.used > ms) { r.close(); this.reels.delete(k); } }
  // a still picture: undefined while it loads, null if it can't be shown
  photo(p, m) {
    const id = m.src.at + ' ' + m.src.id; if (this.still.has(id)) return this.still.get(id); this.still.set(id, undefined);
    (async () => { const b = await (await fetch(urlOf(m.src))).blob(); let i = await createImageBitmap(b, { imageOrientation: 'from-image', premultiplyAlpha: 'premultiply' }); if (Math.max(i.width, i.height) > 4096) { const s = 4096 / Math.max(i.width, i.height), j = await createImageBitmap(i, { resizeWidth: Math.round(i.width * s), resizeHeight: Math.round(i.height * s), resizeQuality: 'high' }); i.close(); i = j; } const x = this.pt.take(i, i.width, i.height, { alpha: true, dw: m.w || i.width, dh: m.h || i.height, held: true }); x.held = true; i.close(); this.still.set(id, x); })().catch(() => this.still.set(id, null)).finally(() => this.news()); return undefined;
  }
  // words, drawn for the size they're shown at
  text(c, H) {
    const s = c.p.scale, k = Math.max(1, Math.min(4, Math.ceil((moving(s) ? Math.max(...s.k.map(x => x[1])) : s ?? 1) * 2) / 2)), id = c.id, sig = H + '|' + k; let x = this.words.get(id); if (x && x.of === c.text && x.sig === sig) { x.at = ++this.n; return x; } if (x) this.pt.free(x); const r = drawWords(c.text, H, k); x = this.pt.take(r.cv, r.cv.width, r.cv.height, { alpha: true, dw: r.w, dh: r.h, own: true }); x.of = c.text; x.sig = sig; x.held = true; x.at = ++this.n; this.words.set(id, x);
    if (this.words.size > 40) { let o = null; for (const [i, y] of this.words) if (!o || y.at < o[1].at) o = [i, y]; this.pt.free(o[1]); this.words.delete(o[0]); } return x;
  }
  /* The layers of picture n with their textures. pick(F, d, clip): which kinds of picture will do, best first. say: { rough: some layer isn't the right picture yet,
     why, need: [[layer, film, d], …] for the ones that are missing }. A layer whose film isn't known yet (or is gone) stays empty. */
  at(p, n, pick, say) {
    const one = l => { const c = l.c; if (c.kind === 'text') { l.x = this.text(c, this.pt.H); l.x.fade = there(c, l.d); return; } const m = p.media[c.media]; if (!m || m.lost || m.gone) { say.lost = m; if (m) say.away?.add(m.name); return; } if (c.kind === 'picture') { l.x = this.photo(p, m); if (l.x === undefined) { say.rough = true; say.why ||= 'load'; } return; }
      const F = filmNow(m.src); if (F === undefined) { say.rough = true; say.why ||= 'look'; film(m.src).then(() => this.news(), e => { if (e.message === 'gone') Object.defineProperty(m, 'gone', { value: true, configurable: true }); /* (only known here: it isn't saved) */ setTimeout(this.news, e.message === 'gone' ? 0 : 700); }); return; } if (!F) return; if (F.away) { say.lost = m; say.away?.add(m.name); return; } const d = F.at(l.st), kinds = pick(F, d, c), b = this.best(F, d, kinds); l.F = F; l.pic = d; if (b) { l.x = b.x; l.kind = b.kind; } if (!b || b.rough !== undefined) { say.rough = true; say.need.push([l, F, d]); } };
    const list = layers(p, n); for (const l of list) if (l.join) { one(l.a); one(l.b); } else one(l); return list;
  }
  /* Which pictures of which clips are needed over the next `many` pictures of the project, at most `each` a clip: Map clip → { F, c, ds: [numbers], first: how many pictures from now } */
  ahead(p, n, many, each) {
    const out = new Map(), one = (l, i) => { if (l.c.kind !== 'video') return; const m = p.media[l.c.media], F = m && !m.lost && filmNow(m.src); if (!F) { if (F === undefined && m) film(m.src).catch(() => {}); return; } let o = out.get(l.c.id); if (!o) out.set(l.c.id, o = { F, c: l.c, ds: [], first: i }); const d = F.at(l.st); if (o.ds.length < each && !o.ds.includes(d)) o.ds.push(d); };
    for (let i = 0; i < many; i++) for (const l of layers(p, n + i)) if (l.join) { one(l.a, i); one(l.b, i); } else one(l, i); return out;
  }
  close() { for (const r of this.reels.values()) r.close(); this.reels.clear(); this.films.clear(); this.still.clear(); this.words.clear(); }
}
