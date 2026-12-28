/* studio/media.js: films as coded pictures with their times, decoded one by one with WebCodecs, so that every picture asked for is the exact one.
   No page in here: the preview uses it and the worker that makes the finished file too.

   Film    what a file is and when each of its pictures is shown. Pictures are named by their place in the order they're shown in: 0, 1, 2 …
   Reel    one decoder that reads one film forward and jumps when it has to; hands over the pictures that were asked for
   Small   ten seconds of a film at a time as little pictures (made by the helper), for scrubbing and for films Edge can't decode
   Thumbs  the little pictures along the clips; Waves: how loud a file is along its clips */
const TICK = 240000, PIECE = 10 * TICK, H = { headers: { 'x-music-player': '1' } }, HALF = 60;
export const where = src => `at=${src.at}&id=${encodeURIComponent(src.id)}`;
export const urlOf = src => src.at === 'video' ? '/_videos/' + src.id.split('/').map(encodeURIComponent).join('/') + '?peek' : src.at === 'own' ? '/Player/edits/files/' + src.id : src.id.split('#')[0];
export const ask = async (path, body) => (await fetch('/api/studio/' + path, body === undefined ? H : { ...H, method: 'POST', body: JSON.stringify(body) })).json();

/* ---------- bytes ---------- */
/* The browser talks to the helper over six lines at most, and the music needs one or two of them: the editor never uses more than three at once.
   What's urgent goes first (0: the picture under the hand, 1: what plays next, 2: little pictures and waves). */
const line = { busy: 0, most: 3, q: [] };
function run() { while (line.busy < line.most && line.q.length) { let k = 0; for (let i = 1; i < line.q.length; i++) if (line.q[i].p < line.q[k].p) k = i; const j = line.q.splice(k, 1)[0]; if (j.dead?.()) { j.no(new Error('not needed')); continue; } line.busy++; fetch(j.url, j.o).then(async r => { if (!r.ok && r.status !== 206) throw new Error('answer ' + r.status); return j.stream ? r : r.arrayBuffer(); }).then(j.ok, j.no).finally(() => { line.busy--; run(); }); } }
export const get = (url, p = 1, o = {}, dead) => new Promise((ok, no) => { line.q.push({ url, p, o: { ...H, ...o, headers: { ...H.headers, ...o.headers } }, ok, no, dead }); run(); });
export const lines = n => { line.most = n; };
const PAGE = 1 << 20;
class Bytes {   // a file in pages of a megabyte, as many as fit into `most`
  constructor(url, size) { this.url = url; this.size = size; this.pages = new Map(); }
  page(n, p) { let x = this.pages.get(n); if (x) { this.pages.delete(n); this.pages.set(n, x); return x; } x = get(this.url, p, { cache: 'no-store', headers: { range: `bytes=${n * PAGE}-${Math.min(this.size, (n + 1) * PAGE) - 1}` } }).then(b => x.data = new Uint8Array(b)); x.catch(() => this.pages.delete(n)); this.pages.set(n, x); while (this.pages.size > 40) this.pages.delete(this.pages.keys().next().value); return x; }
  async read(off, len, p) {
    const a = Math.floor(off / PAGE), b = Math.floor((off + len - 1) / PAGE); if (a === b) { const g = this.page(a, p), d = g.data || await g; return d.subarray(off - a * PAGE, off - a * PAGE + len); }
    const all = await Promise.all(Array.from({ length: b - a + 1 }, (_, i) => this.page(a + i, p))), out = new Uint8Array(len); let o = 0; all.forEach((d, i) => { const x = i ? d : d.subarray(off - a * PAGE), n = Math.min(x.length, len - o); out.set(x.subarray(0, n), o); o += n; }); return out;
  }
  near(off, len) { for (let n = Math.floor(off / PAGE), z = Math.min(Math.floor((this.size - 1) / PAGE), Math.floor((off + len) / PAGE)); n <= z; n++) if (!this.pages.has(n)) { this.page(n, 1).catch(() => {}); return; } }
  has(off, len) { for (let n = Math.floor(off / PAGE), z = Math.floor((off + len - 1) / PAGE); n <= z; n++) if (!this.pages.get(n)?.data) return false; return true; }
}

/* ---------- films ---------- */
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export class Film {
  constructor(src, info, b) {
    this.src = src; this.info = info; this.key = info.key; this.w = info.w; this.h = info.h; this.turn = info.turn || 0; const n = this.n = new DataView(b).getUint32(0, true), pts = this.pts = new Float64Array(b, 8, n); this.off = new Float64Array(b, 8 + n * 8, n); this.size = new Uint32Array(b, 8 + n * 16, n); this.keys = new Uint8Array(b, 8 + n * 20, n);
    // the order they're shown in, and the way back
    let o = Int32Array.from({ length: n }, (_, i) => i); let sorted = true; for (let i = 1; i < n; i++) if (pts[i] < pts[i - 1]) { sorted = false; break; } if (!sorted) o = o.sort((a, b) => pts[a] - pts[b]); this.order = o; this.rank = new Int32Array(n); o.forEach((i, d) => this.rank[i] = d); this.times = Float64Array.from(o, i => pts[i]);
    this.ks = []; for (let i = 0; i < n; i++) if (this.keys[i]) this.ks.push(i); this.gone = new Set(); this.config = info.read ? { codec: info.read, codedWidth: info.cw, codedHeight: info.ch, colorSpace: info.color, ...(info.desc ? { description: unb64(info.desc) } : {}) } : null; this.bytes = this.config && new Bytes(urlOf(src), info.size); this.small = new Small(this, 'small'); this.full = new Small(this, 'full');
  }
  // the picture that's seen at a time of the film: the last one that has begun by then
  at(t) { const a = this.times; let lo = 0, hi = this.n - 1, r = 0; while (lo <= hi) { const m = lo + hi >> 1; if (a[m] <= t + 1) { r = m; lo = m + 1; } else hi = m - 1; } while (r > 0 && this.gone.has(r)) r--; return r; }
  // where a decoder has to begin so that picture d comes out: the last one before it, in the order they lie there, that stands by itself and isn't shown later than d
  keyFor(d) { const i = this.order[d], k = this.ks; let lo = 0, hi = k.length - 1, r = 0; while (lo <= hi) { const m = lo + hi >> 1; if (k[m] <= i) { r = m; lo = m + 1; } else hi = m - 1; } while (r > 0 && this.pts[k[r]] > this.times[d]) r--; return k[r] || 0; }
  // the coded picture i (in the order they lie there): what a decoder needs
  chunk(i, p) { return this.bytes.read(this.off[i], this.size[i], p); }
  ready(i) { return this.bytes.has(this.off[i], this.size[i]); }
  soon(i) { const j = Math.min(this.n - 1, i + 60); this.bytes.near(this.off[i], this.off[j] - this.off[i]); }
}
const films = new Map();
export function film(src) {   // each file is only looked at once. null: there's no picture in it, or it's gone
  const id = src.at + ' ' + src.id; let f = films.get(id); if (!f) { f = (async () => { const info = await ask('media?' + where(src)); if (!info.ok) throw new Error('gone'); if (!info.n) return null; const x = new Film(src, info, await get('/api/studio/index?' + where(src), 0)); if (x.config && !(await can(x.config))) x.config = null; return x; })(); f.catch(() => films.delete(id)); films.set(id, f); f.then(x => f.now = x, () => {}); } return f;
}
// what's known about a file is forgotten: it's another one now, or gone
export function drop(src) { const id = src.at + ' ' + src.id; films.delete(id); waves.delete(id); }
export const filmNow = src => films.get(src.at + ' ' + src.id)?.now;
const able = new Map(), can = async c => { const k = c.codec + (c.codedWidth * c.codedHeight > 2.2e6 ? 'L' : ''); if (!able.has(k)) able.set(k, typeof VideoDecoder === 'function' && VideoDecoder.isConfigSupported(c).then(r => r.supported, () => false)); return able.get(k); };

/* ---------- small pieces ---------- */
// The same questions as a film answers, for the pieces of it that are there. A piece has the same pictures at the same times.
class Small {
  constructor(film, kind) { this.film = film; this.kind = kind; this.have = new Set(); this.none = new Set(); this.data = new Map(); this.loading = new Map(); }
  piece(d) { return Math.max(0, Math.floor((this.film.times[d] + HALF) / PIECE)); }
  is(d) { return this.have.has(this.piece(d)); }
  load(k) {
    let x = this.data.get(k); if (x) { this.data.delete(k); this.data.set(k, x); return x; } let l = this.loading.get(k); if (l) return l;
    l = get(`/api/studio/piece?${where(this.film.src)}&k=${k}&kind=${this.kind}`, 0).then(b => { const v = new DataView(b), hl = v.getUint32(0, true); if (!hl) { this.none.add(k); throw new Error('empty'); } const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), at = 4 + hl, n = h.n, pts = new Float64Array(b, at, n), size = new Uint32Array(b, at + n * 8, n), keys = new Uint8Array(b, at + n * 12, n), off = new Float64Array(n), F = this.film; let o = at + n * 13; for (let i = 0; i < n; i++) { off[i] = o; o += size[i]; }
      const x = { n, off, size, keys, b, config: { codec: h.codec, codedWidth: h.w, codedHeight: h.h, colorSpace: h.color, description: unb64(h.desc), optimizeForLatency: true }, d: Int32Array.from(pts, t => { let q = F.at(t + 30); if (q > 0 && Math.abs(F.times[q - 1] - t) < Math.abs(F.times[q] - t)) q--; return q; }) }; this.data.set(k, x); let sum = 0; for (const y of this.data.values()) sum += y.b.byteLength; while (sum > 9e7 && this.data.size > 2) { const f = this.data.keys().next().value; sum -= this.data.get(f).b.byteLength; this.data.delete(f); } return x; }).finally(() => this.loading.delete(k)); l.catch(() => { this.have.delete(k); }); this.loading.set(k, l); return l;
  }
}
/* Tells the helper which pieces are wanted, the most urgent first, for as long as something is missing. list() gives [film, piece, 'small' | 'full'] */
export class Wants {
  constructor(list, news) { this.list = list; this.news = news; this.timer = 0; this.missing = 0; this.again = false; }
  look(ms = 60) { if (this.timer && ms > 200) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.go(), ms); }
  async go() {
    if (this.busy) { this.again = true; return; } this.timer = 0; const all = this.list().filter(([f, k, kind]) => !f[kind].have.has(k) && !f[kind].none.has(k)).slice(0, 200); this.missing = all.length; if (!all.length) return; this.busy = true;
    try { const r = await ask('want', { list: all.map(([f, k, kind]) => [f.src.at, f.src.id, k, kind]) }); let n = 0; r.ready.forEach((x, i) => { const [f, k, kind] = all[i]; if (x === 1) { f[kind].have.add(k); n++; } else if (x === -1) f[kind].none.add(k); }); this.missing = all.length - n; if (n) this.news(); } catch (e) { /* the helper is busy: again in a moment */ }
    this.busy = false; if (this.again || this.missing) { this.again = false; if (!this.stopped) this.timer = setTimeout(() => this.go(), 350); }
  }
  stop() { this.stopped = true; clearTimeout(this.timer); ask('bye', {}).catch(() => {}); }
}

/* ---------- one decoder ---------- */
/* need(d, ahead): picture d as soon as possible, and the next ones up to d + ahead soon. Every picture that comes out goes to give(d, frame, asked), which has
   to close it. A picture that never comes out (some films hold ones that aren't meant to be seen) is given as null: the one before it stands in for it.
   kind: 'film' (the original), 'small' or 'full' (pieces). */
export class Reel {
  constructor(film, kind, give) { Object.assign(this, { film, kind, give, lo: 0, hi: -1, dec: null, now: null, k: 0, from: 0, next: -1, out: -1, run: 0, pump: null, left: new Set(), soft: false, used: 0, fresh: true, fixed: null, wake: null }); }
  get src() { return this.film[this.kind]; }
  can(d) { return this.kind === 'film' ? !!this.film.config : this.src.is(d); }
  need(d, ahead = 0, skip) {
    this.used = performance.now(); const F = this.film, hi = Math.min(F.n - 1, d + ahead); this.lo = d; this.hi = hi; this.left.clear(); for (let i = d; i <= hi; i++) if (!F.gone.has(i) && !(skip && skip(i))) this.left.add(i); if (!this.left.size) return;
    // does it come out if we just go on (it isn't out yet, and this run began early enough for it)? Else the decoder jumps to the nearest place where it can begin
    const first = Math.min(...this.left), at = this.place(first); if (this.next < 0 || at.k !== this.k && at.k !== this.k + 1 || at.k === this.k && (at.key > this.next || at.key < this.from) || first <= this.out) { this.run++; this.k = at.k; this.next = this.from = at.key; this.out = -1; this.fresh = true; this.fixed = null; this.pump = null; if (this.dec && this.dec.state === 'configured' && this.dec.decodeQueueSize > 12) this.dec.reset(); } this.go();
  }
  // where picture d lies: k the piece (0 for an original), and the place there where one has to begin
  place(d) { if (this.kind === 'film') return { k: 0, key: this.film.keyFor(d) }; const k = this.src.piece(d), p = this.src.data.get(k); return { k, key: p ? this.begin(p, d) : 0 }; }
  begin(p, d) { let i = 0; while (i < p.n - 1 && p.d[i + 1] <= d) i++; while (i > 0 && !p.keys[i]) i--; return i; }
  setup(config) {
    if (this.dec && this.dec.state === 'configured' && this.now === config.description && this.now) return; if (!this.dec || this.dec.state === 'closed') { const dec = this.dec = new VideoDecoder({ output: f => this.came(dec, f), error: e => { if (dec === this.dec) this.fell(e); } }); dec.ondequeue = () => { const w = this.wake; this.wake = null; if (w) w(); }; } else if (this.dec.state === 'configured' && !this.now) return;
    this.dec.configure({ ...config, ...(this.soft ? { hardwareAcceleration: 'prefer-software' } : {}) }); this.now = config.description || null; this.fresh = true;
  }
  came(dec, f) {
    const run = Math.floor(f.timestamp / 1e8), d = f.timestamp - run * 1e8; if (dec !== this.dec || run !== this.run % 1e6) { f.close(); return; }
    for (const x of this.left) if (x < d && x > this.out) this.skipped(x); this.out = d; const asked = this.left.delete(d); if (d >= this.lo || asked) this.give(d, f, asked); else f.close();
  }
  skipped(x) { this.left.delete(x); this.film.gone.add(x); this.give(x, null, true); }
  fell(e) {   // this decoder can't: once more without the graphics card, then the pieces have to do
    this.dec = null; this.next = -1; this.out = -1; this.pump = null; this.run++; if (this.soft) { if (this.kind === 'film') this.film.config = null; else this.src.have.delete(this.k); this.failed?.(e); return; }
    this.soft = true; const left = this.left; this.left = new Set(); setTimeout(() => { if (!this.closed && left.size) this.need(this.lo, this.hi - this.lo, i => !left.has(i)); }, 0);
  }
  go() { if (!this.pump && !this.closed) { const p = this.pump = this.feed(this.run).catch(e => { if (!this.closed && !/not needed|empty/.test(e.message)) this.failed?.(e); }).finally(() => { if (this.pump === p) this.pump = null; }); } }
  /* Everything that's needed went in: what still sticks in the decoder comes out now, and what hasn't come by then isn't there. While that lasts, something else may be
     asked for: that begins anew afterwards. (A decoder wants a picture that stands by itself after this: noted before the wait, another jump may begin during it.) */
  async rest(run, mine) { const was = [...this.left].filter(mine); this.fresh = true; if (this.dec?.state === 'configured') await this.dec.flush().catch(() => {}); if (run !== this.run || this.closed) return; for (const x of was) if (this.left.has(x)) this.skipped(x); this.next = -1; if (this.left.size) { const l = new Set(this.left); this.need(this.lo, this.hi - this.lo, i => !l.has(i)); } }
  async feed(run) {
    const F = this.film, film = this.kind === 'film', tag = (run % 1e6) * 1e8, same = () => run === this.run && !this.closed; let extra = 0;
    while (same() && this.left.size) {
      let p = null, n = F.n; if (!film) { p = this.src.data.get(this.k) || await this.src.load(this.k); if (!same()) return; n = p.n; if (this.fixed !== p) { if (this.fresh && this.left.size) { const q = this.begin(p, Math.min(...this.left)); if (this.next < q) this.next = q; this.from = this.next; } this.fixed = p; } }
      if (this.next >= n) {   // the end: of the film, or of a piece, then it goes on in the next one
        if (!film && Math.max(...this.left) > p.d[n - 1]) { if (!this.src.have.has(this.k + 1)) return this.rest(run, x => x <= p.d[n - 1]); this.k++; this.next = this.from = 0; this.fixed = null; this.fresh = false; continue; } return this.rest(run, () => true);
      }
      // as far as the last picture that's needed, and then a little further, until the decoder lets go of it
      const d = film ? F.rank[this.next] : p.d[this.next], past = d > this.hi; if (past && ++extra > 40) return this.rest(run, () => true); if (!past) extra = 0;
      if (this.dec && this.dec.decodeQueueSize > (past ? 1 : 10)) { await new Promise(r => { this.wake = r; setTimeout(r, 50); }); continue; }
      let data; if (film) { data = await F.chunk(this.next, this.lo > d ? 0 : 1); if (!same()) return; F.soon(this.next); } else data = new Uint8Array(p.b, p.off[this.next], p.size[this.next]);
      this.setup(film ? F.config : p.config); const key = (film ? F.keys : p.keys)[this.next]; if (this.fresh && !key) { this.next++; continue; } this.fresh = false;
      this.dec.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: tag + d, duration: 1, data })); this.next++;
    }
  }
  close() { this.closed = true; this.run++; this.left.clear(); if (this.dec && this.dec.state !== 'closed') this.dec.close(); this.dec = null; const w = this.wake; this.wake = null; if (w) w(); }
}

/* ---------- little pictures ---------- */
/* Along a clip stand pictures that need no other to be decoded: the ones of the small pieces where there are some (eight apart), else the film's own.
   They're kept on a few large canvases. Nothing is decoded while hold is on (while something plays). */
const CW = 128, CH = 72, COLS = 16, ROWS = 28;
export class Thumbs {
  constructor(news) { this.news = news; this.sheets = []; this.by = new Map(); this.q = new Map(); this.busy = false; this.hold = false; this.n = 0; }
  // { cv, x, y, w, h } of the picture nearest before t, or the best there is by now
  get(F, t) {
    let m = this.by.get(F.key); if (!m) this.by.set(F.key, m = { all: new Map(), ts: [] }); const d = F.at(t), sm = F.small, k = sm.piece(d); let id = null, want = null; if (sm.have.has(k)) { const g = F.times[d] - k * PIECE, slot = Math.floor(g / (TICK / 4)); id = 's' + k + ':' + slot; want = { F, id, k, d }; } else if (F.config) { const i = F.keyFor(d); id = 'f' + i; want = { F, id, i, d: F.rank[i] }; }
    const x = id && m.all.get(id); if (x) { x.at = ++this.n; return x; } if (want && !this.q.has(F.key + id)) this.q.set(F.key + id, want); if (want) this.go(); let best = null; const T = F.times[d]; for (const y of m.all.values()) if (!best || Math.abs(y.t - T) < Math.abs(best.t - T)) best = y; if (best) best.at = ++this.n; return best;
  }
  spot() { for (const s of this.sheets) if (s.n < COLS * ROWS) return [s, s.n++]; if (this.sheets.length < 5) { const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(CW * COLS, CH * ROWS) : document.createElement('canvas'); cv.width = CW * COLS; cv.height = CH * ROWS; const s = { cv, g: cv.getContext('2d'), n: 1 }; this.sheets.push(s); return [s, 0]; } let old = null, where = null; for (const m of this.by.values()) for (const [id, x] of m.all) if (!old || x.at < old.at) { old = x; where = [m, id]; } where[0].all.delete(where[1]); return [old.s, old.i]; }
  put(F, id, t, f) { const [s, i] = this.spot(), x = i % COLS * CW, y = Math.floor(i / COLS) * CH, a = F.w / F.h, w = Math.min(CW, CH * a), h = Math.min(CH, w / a), g = s.g; g.save(); g.clearRect(x, y, CW, CH); g.translate(x + w / 2, y + h / 2); g.rotate(F.turn * Math.PI / 2); if (F.turn & 1) g.drawImage(f, -h / 2, -w / 2, h, w); else g.drawImage(f, -w / 2, -h / 2, w, h); g.restore(); this.by.get(F.key).all.set(id, { cv: s.cv, s, i, x, y, w, h, t, at: ++this.n }); }
  async go() {
    if (this.busy || this.hold || this.closed || !this.q.size) return; this.busy = true; await 0;
    try { while (this.q.size && !this.hold && !this.closed) { const all = [...this.q.values()].reverse(), one = all[0], some = all.filter(x => x.F === one.F && x.k === one.k).slice(0, 10); for (const x of some) this.q.delete(x.F.key + x.id); while (this.q.size > 400) this.q.delete(this.q.keys().next().value); await this.batch(some); this.news(); } } catch (e) { /* these stay away; the clip shows its color */ } this.busy = false; if (this.q.size && !this.hold && !this.closed) setTimeout(() => this.go(), 200);
  }
  async batch(l) {
    const F = l[0].F, small = l[0].k !== undefined, p = small ? await F.small.load(l[0].k) : null, conf = small ? p.config : F.config; if (!conf || this.closed) return; const by = new Map(); let bad = false;
    const dec = new VideoDecoder({ output: f => { const x = by.get(f.timestamp); if (x && !this.closed) for (const y of x) this.put(F, y.id, F.times[y.show], f); f.close(); }, error: () => { bad = true; } }); dec.configure(conf); const jobs = [];
    for (const x of l) { let i = x.i, show = x.d; if (small) { i = 0; while (i < p.n - 1 && p.d[i + 1] <= x.d) i++; while (i > 0 && !p.keys[i]) i--; show = p.d[i]; } x.show = show; if (by.has(show)) by.get(show).push(x); else { by.set(show, [x]); jobs.push([i, show]); } } jobs.sort((a, b) => a[0] - b[0]);
    for (const [i, show] of jobs) { const data = small ? new Uint8Array(p.b, p.off[i], p.size[i]) : await F.chunk(i, 2); if (bad) break; dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: show, data })); } if (!bad) await dec.flush().catch(() => {}); if (dec.state !== 'closed') dec.close(); if (bad && !small) F.noKeys = true;
  }
  close() { this.closed = true; this.sheets = []; this.by.clear(); this.q.clear(); }
}

/* ---------- waves ---------- */
/* How loud a file is, a hundred times a second, and the same coarser and coarser, for any zoom. of(src, news) begins to fetch it when it's first asked for */
const waves = new Map();
export function wave(src, news) {
  const id = src.at + ' ' + src.id; let w = waves.get(id); if (w) return w; w = { n: 0, top: [new Uint8Array(4096)], mid: [new Uint8Array(4096)], done: false }; waves.set(id, w);
  // one after the other over a line of its own: a long film's comes in over many seconds, and is drawn as far as it's known
  listening = listening.then(async () => { const r = await fetch('/api/studio/wave?' + where(src), H); if (!r.ok) throw new Error('no sound'); const rd = r.body.getReader(); let half = null, said = 0; for (;;) { const { value, done } = await rd.read(); if (done) break; let b = value; if (half !== null) { b = new Uint8Array(value.length + 1); b[0] = half; b.set(value, 1); half = null; } if (b.length & 1) { half = b[b.length - 1]; b = b.subarray(0, b.length - 1); } add(w, b); if (performance.now() - said > 700) { said = performance.now(); levels(w); news(); } } w.done = true; levels(w); news(); }).catch(() => { w.done = w.none = true; news(); }); return w;
}
let listening = Promise.resolve();
function add(w, b) { const n = b.length >> 1; if (w.n + n > w.top[0].length) for (const k of ['top', 'mid']) { const x = new Uint8Array(Math.max(w.top[0].length * 2, w.n + n)); x.set(w[k][0]); w[k][0] = x; } for (let i = 0; i < n; i++) { w.top[0][w.n] = b[i * 2]; w.mid[0][w.n++] = b[i * 2 + 1]; } }
function levels(w) { for (let l = 1, n = w.n; n > 64; l++) { const a = w.top[l - 1], b = w.mid[l - 1], m = Math.ceil(n / 2), x = new Uint8Array(m), y = new Uint8Array(m); for (let i = 0; i < m; i++) { const j = Math.min(n - 1, i * 2 + 1); x[i] = Math.max(a[i * 2], a[j]); y[i] = b[i * 2] + b[j] >> 1; } w.top[l] = x; w.mid[l] = y; n = m; } }
