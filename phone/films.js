// Films friends bring along: they stay on the phone, and the PC asks for the piece it needs next.
//
// Runs in the helper, loaded by control.js at the first film. The way a piece takes: the video player here wants bytes a to b
// (serve, only at 127.0.0.1), the phone is asked for them through phone-server.js, sends exactly those, and they come in through
// piece(). Some 25 seconds of the film are kept ahead in memory, a little behind, nothing on disk. "Keep it" is the one
// thing that writes: a copy into Videos\From friends, only when the owner of this PC says so.
//
// Whatever comes from the phones, or from the process that talks to them, is looked at again here: names, sizes, who, how much.

const MB = 1 << 20, CH = MB;                        // a film is asked for in pieces of 1 MB
const AHEAD = [24, 96], BEHIND = 6, SPARE = 26;     // MB kept ahead (25 seconds' worth, between these two), behind, and for the film's index
const FLY = 4, QUIET = 6000;                        // pieces on their way at the same time; after that long without a byte a piece is asked for again
export const LIMITS = { each: 3, all: 12, least: 10_000, most: 100e9, dots: 36e6 };   // dots: 8K and a little more
const EXT = /\.(mp4|m4v|mov|3gp|webm|mkv|avi|divx|wmv|asf|flv|mpg|mpeg|vob|ts|m2ts|mts|ogv)$/i;
const TYPE = { webm: "video/webm", mkv: "video/x-matroska", mov: "video/quicktime", ogv: "video/ogg" };
const PLAIN = new Set(["mp4", "m4v", "mov", "webm"]), PICTURE = new Set(["h264", "vp8", "vp9", "av1"]), SOUND = new Set(["aac", "mp3", "opus", "vorbis", "flac"]);

export function cleanFilmName(v) {
  let n = String(v || "").normalize("NFC").replace(/[\p{C}<>:"/\\|?*]/gu, " ").replace(/\s+/g, " ").replace(/^[. ]+/, "").trim();
  const ext = EXT.exec(n)?.[0]; if (!ext) return "";
  n = n.slice(0, -ext.length).trim().slice(0, 120).replace(/[. ]+$/, "") || "Film";
  return (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n) ? `Film ${n}` : n) + ext.toLowerCase();
}
// what kind of file the first bytes say it is ("" = no film): the name alone can say anything
export function filmKind(b) {
  const is = (at, s) => [...s].every((c, i) => b[at + i] === c.charCodeAt(0));
  if (is(4, "ftyp") || is(4, "moov") || is(4, "mdat") || is(4, "wide") || is(4, "free") || is(4, "skip")) return "mp4";
  if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) return "mkv";
  if (is(0, "RIFF") && is(8, "AVI")) return "avi";
  if (b[0] === 0x30 && b[1] === 0x26 && b[2] === 0xB2 && b[3] === 0x75) return "wmv";
  if (is(0, "FLV")) return "flv";
  if (is(0, "OggS")) return "ogv";
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && (b[3] === 0xBA || b[3] === 0xB3)) return "mpg";
  if (b[0] === 0x47 && b[188] === 0x47 && b[376] === 0x47) return "ts";
  if (b[4] === 0x47 && b[196] === 0x47 && b[388] === 0x47) return "ts";
  return "";
}

export function filmShelf({ sep, videosDir, origin, log, toPhones, changed, lookAt, poster, free }) {
  const films = new Map(), dir = `${videosDir}${sep}From friends`;   // key -> film
  let copies = null, plays = new Set(), asks = new Map(), told = "";   // asks: the piece's key -> { f, i, at }
  const now = () => performance.now(), hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
  const byId = (id) => [...films.values()].find((f) => f.id === id), len = (f, i) => Math.min(CH, f.size - i * CH), at = (pos) => Math.floor(pos / CH);
  try { for (const e of Deno.readDirSync(dir)) if (/^\.loudbox-[0-9a-f]{16}\.part$/.test(e.name)) Deno.removeSync(`${dir}${sep}${e.name}`); } catch { /* never kept one */ }   // copies a crash cut off

  // ---------- what the phones say ----------
  // (only words and numbers become words and numbers: String() and Number() throw on some objects, and the film would hang between here and the phone)
  const text = (v) => typeof v === "string" ? v : typeof v === "number" ? String(v) : "", word = (v, n = 12) => text(v).replace(/[^\w. -]/g, "").slice(0, n), num = (v, hi) => Math.max(0, Math.min(hi, (typeof v === "string" || typeof v === "number") && Number(v) || 0));
  async function news(m) {
    if (m.do === "bring") {
      const name = cleanFilmName(text(m.name)), size = Math.floor(num(m.size, 1e15)), id = text(m.id), by = { id: text(m.by?.id), name: text(m.by?.name).slice(0, 18), color: /^#[0-9a-f]{6}$/i.test(text(m.by?.color)) ? m.by.color : "#FFFFFF" };
      if (!name || !(size >= LIMITS.least && size <= LIMITS.most) || !/^[0-9a-f]{12}$/.test(id) || byId(id) || films.size >= LIMITS.all || [...films.values()].filter((f) => f.by.id === by.id).length >= LIMITS.each) return toPhones({ type: "filmDrop", id });
      const k = m.kind || {}, sum = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${name}|${size}`)));
      let key = Array.from(sum.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join(""); if (films.has(key)) key = hex(8);   // the same film from the same phone another evening has the same key: the player remembers where you were
      const f = { key, id, by, name, title: titleOf(name), ext: name.split(".").pop(), size, last: at(size - 1), state: "asked", here: true, at: Date.now(), votes: new Set(), why: "",
        kind: { c: word(k.c), v: word(k.v), a: word(k.a), d: num(k.d, 172800), w: num(k.w, 16384) | 0, h: num(k.h, 16384) | 0, pix: word(k.pix), subs: num(k.subs, 200) | 0, locked: !!k.locked },
        ch: new Map(), held: 0, copy: 0, readers: new Set(), pins: new Set(), rate: 0, got: 0, line: 0, busyB: 0, busyT: 0, info: null, pic: "", keep: null, path: "" };
      films.set(key, f); log(`film: one was brought (${f.ext}, ${(size / 1e9).toFixed(2)} GB)`); say();
    } else if (m.do === "back") {   // the phone is here again, with the file in its hand
      const f = byId(String(m.id)); if (!f || (f.by.id !== String(m.by?.id))) return; f.lost = false; land(f); if (m.again && f.ch.get(0)?.n) return prove(f); f.here = true; if (f.retry) letIn(f); plan(f); say();
    } else if (m.do === "gone") { const f = byId(String(m.id)); if (f) { f.here = false; land(f); say(); } }
    else if (m.do === "lost") { const f = byId(String(m.id)); if (f) { f.here = false; f.lost = true; land(f); say(); } }
    else if (m.do === "off") { const f = byId(String(m.id)); if (f && f.by.id === String(m.by?.id)) drop(f, "taken back"); }
    else if (m.do === "vote") { const f = byId(String(m.id)), g = String(m.by?.id); if (f && f.state === "ready") { if (m.on) f.votes.add(g); else f.votes.delete(g); say(); } }
  }
  const titleOf = (name) => { const t = name.replace(EXT, ""); return (/\s/.test(t) ? t.replace(/(?<=\p{L})[._]+(?=[\p{L}\p{N}])|(?<=\p{N})[._]+(?=\p{L})/gu, " ") : t.replace(/[._]+/g, " ")).trim() || t; };
  // What it takes to show it here, from what the phone read in its own file ("" = as it is). The real look comes once it's let in.
  function needs(f) {
    const k = f.kind; if (k.locked) return "locked"; if (!k.v) return f.ext === "webm" ? "" : PLAIN.has(f.ext) || f.ext === "mkv" ? "?" : "transcode";
    const v = PICTURE.has(k.v) || (k.v === "hevc" && plays.has(/10/.test(k.pix) ? "hevc10" : "hevc")), a = !k.a || SOUND.has(k.a) || plays.has(k.a);
    return v && a ? (PLAIN.has(f.ext) && k.c !== "mkv" || f.ext === "webm" ? "" : "remux") : v ? "audio" : "transcode";
  }

  // ---------- pieces ----------
  const lead = (f) => { let b = null; for (const r of f.readers) if (!r.low && (!b || r.at > b.at)) b = r; return b; };
  const dur = (f) => f.info?.dur || f.kind.d || 0, need = (f) => dur(f) ? f.size / dur(f) : 0;   // bytes a second the film runs at
  const ahead = (f) => Math.max(AHEAD[0], Math.min(AHEAD[1], Math.ceil(need(f) * 25 / MB)));
  const left = (f) => { const l = lead(f); if (f.here || !l || !need(f)) return 0; let i = at(l.pos), n = 0; for (;; i++) { const c = f.ch.get(i); if (!c) break; n += c.n - (i === at(l.pos) ? l.pos - i * CH : 0); if (c.n < len(f, i)) break; } return Math.max(0, Math.floor(n / need(f))); };   // seconds of the film that are here although the phone is away
  const inHand = (f, i) => { const c = f.ch.get(i); return !!c && c.n === len(f, i); };
  const wanted = (f, i) => { const l = lead(f); for (const r of f.readers) { const p = at(r.pos); if (i >= p && i <= p + (r === l ? ahead(f) : 6)) return true; } return false; };
  function plan(f) {
    if (!f.here || f.dead || f.path || f.state === "asked" || f.state === "bad") return;
    let out = 0, fly = 0; for (const [q, a] of asks) if (a.f === f && !a.proof) { if (!wanted(f, a.i)) { asks.delete(q); toPhones({ type: "filmStop", q }); } else { fly++; out += len(f, a.i) - (f.ch.get(a.i)?.n || 0); } }
    // as much under way as comes in in a third of a second: enough to keep the line busy, little enough that a jump in the film answers at once
    const room = Math.max(768 << 10, (f.rate || 4 * MB) * .33), busy = new Set([...asks.values()].filter((a) => a.f === f).map((a) => a.i));
    const ask = (i) => {
      if (i < 0 || i > f.last || busy.has(i) || inHand(f, i)) return true; if (fly >= FLY || (fly && out >= room)) return false;
      let c = f.ch.get(i); if (!c) { c = { b: new Uint8Array(len(f, i)), n: 0 }; f.ch.set(i, c); f.held += c.b.length; }
      const q = hex(12), a = i * CH + c.n, b = i * CH + len(f, i); asks.set(q, { f, i, at: now() }); if (!fly) f.line = now(); busy.add(i); fly++; out += b - a; toPhones({ type: "filmWant", id: f.id, q, a, b }); return true;
    };
    const rs = [...f.readers].sort((a, b) => (a.low ? 1 : 0) - (b.low ? 1 : 0) || b.at - a.at), l = lead(f);
    for (const r of rs) if (r.wake && !ask(at(r.pos))) return;   // somebody waits for this one
    if (l) for (let i = at(l.pos), n = i + ahead(f); i <= n; i++) if (!ask(i)) return;
    for (const r of rs) if (r !== l) for (let i = at(r.pos), n = i + (r.low ? 6 : 1); i <= n; i++) if (!ask(i)) return;
  }
  function piece(q, bytes) {
    const a = asks.get(q); if (!a) return; const { f, i } = a, c = f.ch.get(i), L = len(f, i), t = now(); if (!c) return; if (a.proof) return proof(q, a, bytes);
    const b = bytes.subarray(0, L - c.n); c.b.set(b, c.n); c.n += b.length; a.at = t; f.got += b.length; f.busyB += b.length; f.busyT += Math.min(1500, t - f.line); f.line = t;   // (how fast the Wi-Fi is: only while something is under way)
    if (c.n === L) { asks.delete(q); trim(f); }
    for (const r of f.readers) if (r.wake && at(r.pos) === i) { const w = r.wake; r.wake = null; w(); }
    plan(f);
  }
  // the phone's page was loaded anew and the file picked again: its first bytes have to be the ones that are here, or the film would go on as another one
  function prove(f) { const q = hex(12), n = Math.min(65_536, f.ch.get(0).n); asks.set(q, { f, i: 0, at: now(), proof: n, seen: 0 }); toPhones({ type: "filmWant", id: f.id, q, a: 0, b: n }); }
  function proof(q, a, bytes) {
    const { f } = a, c = f.ch.get(0).b; let same = true; for (let k = 0; k < bytes.length && a.seen + k < a.proof; k++) if (bytes[k] !== c[a.seen + k]) { same = false; break; } a.seen += bytes.length; a.at = now();
    if (!same) { asks.delete(q); toPhones({ type: "filmStop", q }); toPhones({ type: "filmOther", id: f.id }); return; } if (a.seen >= a.proof) { asks.delete(q); f.here = true; if (f.retry) letIn(f); plan(f); say(); }
  }
  function land(f) { for (const [q, a] of asks) if (a.f === f) { asks.delete(q); toPhones({ type: "filmStop", q }); } }
  // what may go from memory: the farthest from where the film is. The film's index (its first and last pieces) stays while it's shown converted, ffmpeg reads it at every jump
  function trim(f) {
    const l = lead(f), p = l ? at(l.pos) : 0, cap = (l ? ahead(f) + BEHIND + SPARE : f.readers.size ? 12 : 3) * MB; if (f.held <= cap) return;
    const far = [...f.ch.keys()].filter((i) => i && !wanted(f, i) && !(l && i < p && i >= p - BEHIND)).sort((a, b) => (f.pins.has(a) ? 1 : 0) - (f.pins.has(b) ? 1 : 0) || Math.abs(b - p) - Math.abs(a - p));
    for (const i of far) { if (f.held <= cap) break; if ([...asks.values()].some((a) => a.f === f && a.i === i)) continue; f.held -= f.ch.get(i).b.length; f.ch.delete(i); f.pins.delete(i); }
  }
  setInterval(() => {
    let news = false; const t = now();
    for (const [q, a] of asks) if (t - a.at > QUIET) { asks.delete(q); toPhones({ type: "filmStop", q }); if (a.proof) prove(a.f); }   // got stuck on the way: asked for again, from where it stopped
    for (const f of films.values()) {
      if (f.busyT > 400) { const r = f.busyB / f.busyT * 1000; f.rate = f.rate ? f.rate * .75 + r * .25 : r; f.busyB = f.busyT = 0; } if (!f.readers.size) trim(f);
      const w = [...f.readers].find((r) => r.wake && !r.low), was = f.stuck; f.stuck = !!w && t - w.since > 2500; if (was !== f.stuck) news = true; const q = f.stuck && t - f.line > 4000; if (q !== !!f.quiet) { f.quiet = q; news = true; } if (f.readers.size) plan(f);
    }
    if (news || [...films.values()].some((f) => f.keep && f.keep.state === "on") || Date.now() - last > 2000 && [...films.values()].some((f) => f.readers.size)) say();
  }, 500);

  // ---------- reading ----------
  // one place in the film that is being read: waits as long as the phone is away, and stops when the film is taken off
  function reader(f, pos, end, low) { const r = { pos, end, low: !!low, at: now(), wake: null, since: 0 }; f.readers.add(r); return r; }
  async function take(f, r, most = 262_144) {
    for (;;) {
      if (f.dead || r.over) throw new Error("the film was taken off");
      if (f.path) {   // it has been kept meanwhile: from the disk, the phone isn't needed any more
        r.at = now(); r.file ||= await Deno.open(f.path); await r.file.seek(r.pos, Deno.SeekMode.Start); const b = new Uint8Array(Math.min(most, r.end - r.pos)), n = await r.file.read(b); if (!n) throw new Error("the file got shorter"); r.pos += n; return b.subarray(0, n);
      }
      const i = at(r.pos), off = r.pos - i * CH, c = f.ch.get(i); r.at = now();
      if (c && c.n > off) { const part = c.b.subarray(off, Math.min(c.n, off + most, off + r.end - r.pos)); r.pos += part.length; if (f.state === "look" && !r.low) f.pins.add(i); plan(f); return part; }
      r.since = now(); const p = new Promise((ok) => { r.wake = ok; }); plan(f); await p;
    }
  }
  function serve(req, f) {
    const headers = { "content-type": TYPE[f.ext] || "video/mp4", "accept-ranges": "bytes", "cache-control": "no-store", "x-content-type-options": "nosniff" }, size = f.size;
    if (req.method === "HEAD") return new Response(null, { headers: { ...headers, "content-length": String(size) } });
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || ""); let a = 0, b = size - 1, status = 200;
    if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(+m[2], b); } else a = Math.max(0, size - +m[2]); if (a >= size || a > b) return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${size}` } }); status = 206; headers["content-range"] = `bytes ${a}-${b}/${size}`; }
    headers["content-length"] = String(b - a + 1); const r = reader(f, a, b + 1), end = () => { r.over = true; try { r.file?.close(); } catch { /* closed */ } r.file = null; f.readers.delete(r); const w = r.wake; r.wake = null; w?.(); plan(f); };
    return new Response(new ReadableStream({
      async pull(ctl) { try { ctl.enqueue(await take(f, r)); if (r.pos >= r.end) { end(); ctl.close(); } } catch (e) { const had = r.over; end(); if (!had) ctl.error(e); } },
      cancel: end,
    }, { highWaterMark: 0 }), { status, headers });
  }

  // ---------- let in, kept, sent home ----------
  const url = (f) => `${origin}/_film/${f.key}/film.${f.ext}`;
  async function letIn(f) {
    if (f.state !== "asked" && f.state !== "bad") return; f.state = "look"; f.why = ""; f.retry = false; say(); const bad = (why) => { if (f.dead) return; f.state = "bad"; f.why = why; land(f); f.ch.clear(); f.held = 0; say(); };
    const r = reader(f, 0, Math.min(f.size, 4096)); let head = new Uint8Array(0); try { while (head.length < Math.min(f.size, 1024)) { const p = await take(f, r), n = new Uint8Array(head.length + p.length); n.set(head); n.set(p, head.length); head = n; } } catch { return; } finally { f.readers.delete(r); }
    f.real = filmKind(head); if (!f.real) return bad("That file isn’t a film, whatever its name says.");
    const info = await lookAt(f.key, url(f), f.ext).catch(() => null); if (f.dead) return;
    if (!info || !info.vcodec) { f.retry = !f.here; return bad(f.here ? "This PC can’t read that file. It may be damaged or copy-protected." : "The phone went away before the PC could look at it. It goes on when the phone is back."); }
    if (!(info.w * info.h > 0) || info.w * info.h > LIMITS.dots) return bad("This PC can’t read its pictures. They’re larger than 8K, or the file is damaged.");   // (ffprobe gives no size for pictures it isn't allowed to open)
    f.info = info; f.kind = { ...f.kind, v: info.vcodec, a: info.acodec, d: info.dur, w: info.w, h: info.h, subs: info.subs.length + info.isubs }; f.state = "ready"; say();
    poster(url(f), info.dur).then((p) => { if (p && !f.dead && p.length < 40_000) { f.pic = p; toPhones({ type: "filmPic", id: f.id, jpg: p }); say(); } }, () => {}).finally(() => trim(f));
  }
  async function keep(f) {
    if (f.keep && f.keep.state !== "bad" || f.state !== "ready") return; const k = f.keep = { state: "on", n: 0, why: "" }; say();
    // one after the other: what the copies that are under way still have to write is as good as gone
    let next; const before = copies; copies = new Promise((ok) => { next = ok; }); await before; const got = await free(videosDir).catch(() => 0), room = Math.max(0, got - [...films.values()].reduce((n, x) => x.keep?.sure && x.keep.state === "on" ? n + x.size - x.keep.n : n, 0)); k.sure = room >= f.size + 2e9; next();
    if (k.state !== "on") { f.keep = null; return say(); } if (!k.sure) { k.state = "bad"; k.why = got ? `There isn’t enough room: ${(room / 1e9).toFixed(0)} GB are free on the disk${room < got ? " beside the other copies" : ""}.` : "Loudbox couldn’t see how much room is on the disk."; return say(); }
    const tmp = `${dir}${sep}.loudbox-${f.key}.part`; let file; const r = reader(f, 0, f.size, true);
    try {
      Deno.mkdirSync(dir, { recursive: true }); file = await Deno.open(tmp, { write: true, create: true, truncate: true });
      while (r.pos < f.size) { if (k.state !== "on") throw new Error("stopped"); let b = await take(f, r, CH); k.n = r.pos; while (b.length) b = b.subarray(await file.write(b)); }
      file.close(); file = null; const dot = f.name.lastIndexOf("."); let to = f.name; for (let i = 2; there(`${dir}${sep}${to}`); i++) to = `${f.name.slice(0, dot)} (${i})${f.name.slice(dot)}`;
      Deno.renameSync(tmp, `${dir}${sep}${to}`); k.state = "done"; f.path = `${dir}${sep}${to}`; land(f); f.ch.clear(); f.held = 0; for (const x of f.readers) { const w = x.wake; x.wake = null; w?.(); } log("film: one was kept");
    } catch (e) { if (k.state === "on") { k.state = "bad"; k.why = f.dead ? "It was taken back." : "It couldn’t be saved."; if (!f.dead) log(`film: not kept: ${e?.message || e}`); } else f.keep = null; try { file?.close(); } catch { /* closed */ } try { Deno.removeSync(tmp); } catch { /* not there */ } }
    f.readers.delete(r); say();
  }
  const there = (p) => { try { Deno.statSync(p); return true; } catch { return false; } };
  function drop(f, why, no) { f.dead = true; land(f); films.delete(f.key); for (const r of f.readers) { const w = r.wake; r.wake = null; w?.(); } f.ch.clear(); f.held = 0; if (f.keep?.state === "on") f.keep.state = "off"; toPhones({ type: "filmDrop", id: f.id, ...(no ? { no } : {}) }); log(`film: one is off the list (${why})`); say(); }

  // ---------- telling ----------
  let last = 0, sayT = 0;
  const list = () => [...films.values()].map((f) => ({ key: f.key, id: f.id, by: f.by, name: f.name, title: f.title, size: f.size, ext: f.ext, state: f.state, why: f.why, here: f.here || !!f.path, lost: !!f.lost && !f.here, stuck: f.stuck && !f.path || false, quiet: f.quiet && !f.path || false, on: !!f.on, dur: Math.round(dur(f)), w: f.kind.w, h: f.kind.h, v: f.kind.v, a: f.kind.a, subs: f.kind.subs,
    needs: f.state === "ready" ? f.info.needs || "" : needs(f), rate: Math.round(f.rate / 1e5) * 1e5, need: Math.round(need(f)), slow: slow(f), left: left(f), votes: [...f.votes], pic: !!f.pic, url: `/_film/${f.key}/${encodeURIComponent(f.name)}`, keep: f.keep && { state: f.keep.state, part: f.keep.n / f.size, why: f.keep.why } }));
  const slow = (f) => !f.path && f.got > 12 * MB && f.rate > 0 && need(f) > 0 && f.rate < need(f) * 1.1;
  function say() {   // to the player's windows and to the phones, at most a few times a second
    if (sayT) return; sayT = setTimeout(() => { sayT = 0; last = Date.now(); const l = list(), s = JSON.stringify(l); if (s === told) return; told = s; changed(l); toPhones({ type: "films", list: l.map(({ url: _u, key: _k, name: _n, need: _d, left: _l, ...x }) => x) }); }, Math.max(20, 250 - (Date.now() - last)));
  }
  return {
    news, piece, list,
    find: (key) => films.get(key), serve, url,
    memory: () => [...films.values()].reduce((n, f) => n + f.held, 0),
    people(ids) { for (const f of films.values()) for (const g of f.votes) if (!ids.has(g)) f.votes.delete(g); },
    clear() { for (const f of [...films.values()]) drop(f, "the party is over"); },
    cut() { for (const f of films.values()) { f.here = false; land(f); } say(); },   // the process that talks to the phones stopped: they come back by themselves when it's up again
    again() { told = ""; for (const f of films.values()) if (f.pic) toPhones({ type: "filmPic", id: f.id, jpg: f.pic }); say(); },
    async act(b) {
      if (typeof b.plays === "string") plays = new Set(b.plays.split(",").filter((x) => ["hevc", "hevc10", "ac3", "eac3"].includes(x)));
      const f = films.get(String(b.key || "")); if (b.do === "plays") { say(); return; } if (!f) return;
      if (b.do === "in") letIn(f).catch((e) => log(`film: ${e?.stack || e}`)); else if (b.do === "no") drop(f, "not let in", f.state === "asked"); else if (b.do === "keep") keep(f); else if (b.do === "unkeep") { if (f.keep?.state === "on") { f.keep.state = "off"; for (const r of f.readers) if (r.low) { r.over = true; const w = r.wake; r.wake = null; w?.(); } } }
      else if (b.do === "on") { for (const x of films.values()) x.on = x === f; f.votes.clear(); say(); } else if (b.do === "off") { f.on = false; say(); }
    },
  };
}
