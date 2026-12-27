/* Skins: the door for AI agents (deno, loaded by server.js when it is first asked for something about skins).
   An agent on this computer (Claude Code, Codex, …) runs `loudbox` (loudbox.js), and that talks to this. It is shut until somebody turns it on in Customize → Skins.
   Through it an agent can read what is playing and put a look on, nothing else: no files of yours, no settings, no code. Every skin is taken apart by check.js,
   when it comes in and again each time it is read. Kept skins live in Player/skins/<id>/, and skins.json there knows which song wears which. */
import "./check.js";
const { skin: check, HERE, clip } = globalThis.SkinCheck, ID = /^[0-9a-f]{12}$/;
export const LOOKS = [   // the pictures an agent gets of its skin
  { name: "1-wide", w: 1600, h: 900, at: .37, loud: 1, says: "a loud moment at 1600 x 900" },
  { name: "2-paused", w: 1600, h: 900, at: .82, loud: 0, says: "paused near the end" },
  { name: "3-small", w: 1000, h: 620, at: .15, loud: .5, says: "a small window, 1000 x 620" },
  { name: "4-half", w: 860, h: 940, at: .55, loud: .6, says: "half a screen, 860 x 940" },
  { name: "5-calm", w: 1280, h: 800, at: .5, loud: 0, calm: 1, says: "reduced motion, 1280 x 800" },
  { name: "6-other-song", w: 1280, h: 720, at: .2, loud: .6, other: 1, says: "worn by another song: a very long title, no cover, no words" },
];

export function skinDoor({ playerDir, sep: SEP, origin, port, send, windows, browser, resolve, log, win }) {
  const DIR = `${playerDir}${SEP}skins`, BOOK = `${DIR}${SEP}skins.json`, exists = (p) => { try { Deno.statSync(p); return true; } catch { return false; } };
  let book = { on: false, wear: true, songs: {}, list: {} };
  try { const j = JSON.parse(Deno.readTextFileSync(BOOK)); if (j && typeof j === "object") book = { on: !!j.on, wear: j.wear !== false, songs: j.songs && typeof j.songs === "object" ? j.songs : {}, list: j.list && typeof j.list === "object" ? j.list : {} }; } catch { /* the first time */ }
  const keep = () => { Deno.mkdirSync(DIR, { recursive: true }); Deno.writeTextFileSync(`${BOOK}.tmp`, JSON.stringify(book, null, 1)); Deno.renameSync(`${BOOK}.tmp`, BOOK); };
  const say = (o) => send(`skin ${JSON.stringify(o)}`);

  /* ---------- the command itself: a small file beside Loudbox, there only while the door is open ---------- */
  const CMD = `${playerDir}${SEP}${win ? "loudbox.cmd" : "loudbox"}`, GUIDE = `${playerDir}${SEP}rooms${SEP}skins${SEP}SKINS.md`;
  function command(on) {
    try {
      if (!on) { try { Deno.removeSync(CMD); } catch { /* wasn't there */ } return; }
      const deno = Deno.execPath(), cli = `${playerDir}${SEP}rooms${SEP}skins${SEP}loudbox.js`, p = `run --quiet --no-config --no-lock --no-prompt --allow-read --allow-write --allow-net=127.0.0.1:${port}`;
      Deno.writeTextFileSync(CMD, win ? `@echo off\r\nrem Loudbox's commands for AI agents. Made by Loudbox when you turned them on (Customize, Skins), gone when you turn them off.\r\nset "MUSIC_PLAYER_PORT=${port}"\r\nset DENO_NO_UPDATE_CHECK=1\r\n"${deno}" ${p} --allow-env=MUSIC_PLAYER_PORT "%~dp0rooms\\skins\\loudbox.js" %*\r\n`
        : `#!/bin/sh\n# Loudbox's commands for AI agents. Made by Loudbox when you turned them on (Customize, Skins), gone when you turn them off.\nDENO_NO_UPDATE_CHECK=1 MUSIC_PLAYER_PORT=${port} exec '${deno.replaceAll("'", "'\\''")}' ${p} --allow-env=MUSIC_PLAYER_PORT '${cli.replaceAll("'", "'\\''")}' "$@"\n`);
      if (!win) Deno.chmodSync(CMD, 0o755);
    } catch (e) { log(`skins: the command couldn't be written: ${e.message}`); }
  }
  if (book.on && !exists(CMD)) command(true);

  /* ---------- reading and keeping skins ---------- */
  const readDir = (d) => { const f = {}; for (const e of Deno.readDirSync(d)) if (e.isFile && e.name !== "from.json") f[e.name] = Deno.readFileSync(`${d}${SEP}${e.name}`); return f; };
  const seen = new Map();   // id -> the checked skin (what's in the folder can change: checked again when it does)
  function one(dir, id, base) {
    const at = (() => { try { return [...Deno.readDirSync(dir)].map((e) => e.name + (Deno.statSync(`${dir}${SEP}${e.name}`).mtime?.getTime() || 0)).sort().join(); } catch { return null; } })(); if (at === null) return null;
    const was = seen.get(id); if (was && was.at === at) return was.skin; const r = check(readDir(dir)), skin = r.ok ? { ...r.skin, id, base } : null; if (!r.ok) log(`skins: ${id} is no longer fit to wear: ${r.bad[0]}`); seen.set(id, { at, skin }); if (seen.size > 40) seen.delete(seen.keys().next().value); return skin;
  }
  const skinOf = (id) => ID.test(id || "") ? one(`${DIR}${SEP}${id}`, id, `${origin}/Player/skins/${id}/`) : null;
  const filesOf = (body) => { const f = {}; let n = 0; for (const [k, v] of Object.entries(body.files && typeof body.files === "object" ? body.files : {})) { if (++n > 40) break; if (typeof v === "string" && /^[A-Za-z0-9][\w.-]{0,80}$/.test(k)) f[k] = Uint8Array.from(atob(v), (c) => c.charCodeAt(0)); } return f; };
  const write = (dir, files) => { try { Deno.removeSync(dir, { recursive: true }); } catch { /* new */ } Deno.mkdirSync(dir, { recursive: true }); for (const [k, v] of Object.entries(files)) Deno.writeFileSync(`${dir}${SEP}${k}`, v); };
  async function idOf(files) { const all = []; for (const k of Object.keys(files).sort()) { all.push(new TextEncoder().encode(`${k}\n${files[k].length}\n`), files[k]); } const b = new Uint8Array(await new Blob(all).arrayBuffer()), h = new Uint8Array(await crypto.subtle.digest("SHA-256", b)); return Array.from(h.slice(0, 6), (x) => x.toString(16).padStart(2, "0")).join(""); }
  const forget = (id) => { if (!ID.test(id || "")) return false; const had = !!book.list[id]; delete book.list[id]; for (const k in book.songs) if (book.songs[k] === id) delete book.songs[k]; try { Deno.removeSync(`${DIR}${SEP}${id}`, { recursive: true }); } catch { /* gone */ } seen.delete(id); return had; };

  /* ---------- asking the player's window ---------- */
  const asked = new Map(); let askN = 0;
  function ask(what, more = {}, ms = 6000) {
    if (!windows()) return Promise.resolve({ ok: false, message: "Loudbox isn't open. Ask the person to open it." });
    const id = `${Date.now().toString(36)}${(++askN).toString(36)}`;
    return new Promise((done) => { const t = setTimeout(() => { asked.delete(id); done({ ok: false, message: "Loudbox's window didn't answer. It may be busy opening: try again in a moment." }); }, ms); asked.set(id, (r) => { clearTimeout(t); asked.delete(id); done(r); }); say({ ask: id, do: what, ...more }); });
  }

  /* ---------- pictures of a skin: Edge or Chrome draws view.html without a window ---------- */
  let looking = Promise.resolve(); const stage = new Map(), reports = new Map(), LOOK = `${DIR}${SEP}.look`;
  async function shoot(app, token, shot, k) {
    const name = `${token}-${k}`, png = `${LOOK}${SEP}${name}.png`, prof = `${LOOK}${SEP}browser-${k % 2}`; reports.delete(name);
    const p = new Deno.Command(app, { args: ["--headless=new", "--hide-scrollbars", "--mute-audio", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--force-device-scale-factor=1", "--force-color-profile=srgb", "--virtual-time-budget=4500", `--user-data-dir=${prof}`, `--window-size=${shot.w + 40},${shot.h + 200}`, `--screenshot=${png}`, `${origin}/Player/rooms/skins/view.html?look=${token}&shot=${k}`], stdin: "null", stdout: "null", stderr: "null" }).spawn();
    const cut = setTimeout(() => { try { p.kill(); } catch { /* it just ended */ } }, 30_000); await p.status; clearTimeout(cut);
    let bytes; try { bytes = Deno.readFileSync(png); Deno.removeSync(png); } catch { return { name: shot.name, says: shot.says, notes: ["the picture didn't come out"] }; }
    const im = cropped(await readPng(bytes), shot.w, shot.h), rep = reports.get(name) || { notes: ["the skin didn't finish loading"], texts: [] }; reports.delete(name); const notes = [...rep.notes, ...readable(im, rep.texts || [])];
    return { name: shot.name, says: shot.says, w: im.w, h: im.h, notes, png: b64(await writePng(im)) };
  }
  async function look(files, song, only, sec) {
    const app = browser(); if (!app) return { ok: false, message: "There is no Edge or Chrome here to make pictures with. Put the skin on (loudbox skin) and ask the person how it looks." };
    const token = crypto.randomUUID().replaceAll("-", "").slice(0, 16), dir = `${LOOK}${SEP}${token}`; write(dir, files); const skin = one(dir, token, `${origin}/Player/skins/.look/${token}/`), shots = Number.isFinite(sec) && sec >= 0 ? [{ name: `at-${Math.floor(sec / 60)}-${String(Math.floor(sec % 60)).padStart(2, "0")}`, w: 1600, h: 900, sec, loud: .8, says: `the song at ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}` }] : [...LOOKS, ...[...new Map((skin?.moments || []).map((m) => [m.name, m])).values()].slice(0, 6).map((m) => ({ name: `7-${m.name}`, w: 1600, h: 900, sec: m.from + Math.min(3, (m.to - m.from) / 2), loud: .8, says: `the moment “${m.name}”` }))].filter((s) => !only || s.name.includes(only));
    stage.set(token, { skin, song, shots }); const out = [];
    try { for (let k = 0; k < shots.length; k += 2) out.push(...await Promise.all([k, k + 1].filter((i) => shots[i]).map((i) => shoot(app, token, shots[i], i)))); } catch (e) { return { ok: false, message: `The pictures couldn't be made: ${e.message}` }; } finally { stage.delete(token); seen.delete(token); try { Deno.removeSync(dir, { recursive: true }); } catch { /* next time */ } }
    return { ok: true, looks: out };
  }

  /* ---------- what the page asks (it always may), and what an agent asks (only while the door is open) ---------- */
  const state = () => ({ ok: true, on: book.on, wear: book.wear, songs: book.songs, list: book.list, command: CMD, guide: GUIDE });
  async function page(path, body, url) {
    if (path === "/api/skins") {
      if (body.on != null) { book.on = !!body.on; command(book.on); keep(); } if (body.wear != null) { book.wear = !!body.wear; keep(); } if (body.forget) { forget(body.forget); keep(); say({ do: "changed" }); }
      if (typeof body.song === "string" && body.song.length < 2000) { if (ID.test(body.id || "") && book.list[body.id]) book.songs[body.song] = body.id; else delete book.songs[body.song]; keep(); } return state(); }
    if (path === "/api/skins/one") { const s = skinOf(url.searchParams.get("id")); return s ? { ok: true, skin: s } : { ok: false }; }
    if (path === "/api/skins/answer") { const f = asked.get(String(body.ask || "")); if (f && body.data && typeof body.data === "object") f(body.data); return { ok: !!f }; }
    if (path === "/api/skins/stage") { const s = stage.get(url.searchParams.get("look") || ""); return s ? { ok: true, ...s } : { ok: false }; }
    if (path === "/api/skins/seen") { const n = String(body.name || ""); if (/^[0-9a-f]{16}-\d{1,2}$/.test(n) && stage.has(n.slice(0, 16))) { reports.set(n, { notes: (Array.isArray(body.notes) ? body.notes : []).map((x) => clip(x, 200)).slice(0, 30), texts: Array.isArray(body.texts) ? body.texts.slice(0, 60) : [] }); return { ok: true }; } return { ok: false }; }
    return null;
  }
  async function agent(path, body) {
    if (!book.on) return { ok: false, off: true, message: "The commands are turned off. Only the person can turn them on: in Loudbox, Customize, Skins." };
    if (path === "/api/agent/now") { const r = await ask("now", { q: clip(body.q, 200) }); if (r.ok && r.song && r.song.coverUrl) { try { const u = new URL(r.song.coverUrl, `${origin}/Player/`), f = u.origin === origin ? resolve(u.pathname) : null; if (f && exists(f)) r.song.cover = f; } catch { /* no file of its own */ } } if (r.song) delete r.song.coverUrl; if (r.ok) r.wears = book.list[book.songs[r.song?.key]]?.name || ""; return r; }
    if (path === "/api/agent/skin" || path === "/api/agent/look") {
      let files; try { files = filesOf(body); } catch { return { ok: false, message: "The files couldn't be read." }; } const r = check(files); if (!r.ok) return { ok: false, bad: r.bad, warn: r.warn };
      const now = await ask("now", { q: clip(body.q, 200), short: path.endsWith("skin") }); if (!now.ok) { if (path.endsWith("skin") || body.q) return { ...now, warn: r.warn }; }
      if (path.endsWith("look")) return { ...await (looking = looking.catch(() => {}).then(() => look(files, now.ok ? now.song : null, clip(body.only, 40), body.sec == null ? NaN : +body.sec))), warn: r.warn };
      const id = await idOf(files), key = now.song.key; if (!book.list[id]) write(`${DIR}${SEP}${id}`, files);
      const old = !body.try && book.songs[key]; book.list[id] = { name: r.skin.name, idea: r.skin.idea, by: r.skin.by, song: { title: now.song.title, artist: now.song.artist }, made: Date.now(), ...(body.try ? { tried: true } : {}) }; if (!body.try) book.songs[key] = id;
      for (const [k, s] of Object.entries(book.list)) if (k !== id && (s.tried || k === old && s.name === r.skin.name) && !(s.tried && Object.values(book.songs).includes(k))) forget(k);   // yesterday's tries, and the last version of this very skin
      keep(); const on = await ask("on", { id, key, try: !!body.try }, 9000); return { ...on, warn: r.warn, id, name: r.skin.name, title: now.song.title, wear: book.wear }; }
    if (path === "/api/agent/off") { if (body.id === "all" || ID.test(body.id || "")) { /* forgetting is another command */ } return await ask("off"); }
    if (path === "/api/agent/skins") return { ok: true, wear: book.wear, skins: Object.entries(book.list).map(([id, s]) => ({ id, ...s, songs: Object.values(book.songs).filter((x) => x === id).length })) };
    if (path === "/api/agent/forget") { const ok = forget(String(body.id || "")); if (ok) { keep(); say({ do: "changed" }); } return { ok, message: ok ? "" : "There is no such skin. `loudbox skins` lists them." }; }
    return null;
  }
  return { page, agent, on: () => book.on };
}

/* ---------- pictures, by hand: enough PNG to cut one to size and to look at the ground behind the words ---------- */
const pipe = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
export async function readPng(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length); let i = 8, w = 0, h = 0, type = 0; const parts = []; while (i < b.length) { const n = v.getUint32(i), t = String.fromCharCode(...b.slice(i + 4, i + 8)); if (t === "IHDR") { w = v.getUint32(i + 8); h = v.getUint32(i + 12); type = b[i + 17]; if (b[i + 16] !== 8 || b[i + 20]) throw new Error("a PNG of another kind"); } else if (t === "IDAT") parts.push(b.slice(i + 8, i + 8 + n)); else if (t === "IEND") break; i += n + 12; }
  const c = { 0: 1, 2: 3, 4: 2, 6: 4 }[type]; if (!c) throw new Error("a PNG of another kind"); const d = await pipe(new Uint8Array(await new Blob(parts).arrayBuffer()), new DecompressionStream("deflate")), st = w * c, px = new Uint8Array(w * h * 3); let up = new Uint8Array(st), at = 0;
  for (let y = 0; y < h; y++) { const f = d[at++], row = d.slice(at, at + st); at += st; for (let x = 0; x < st; x++) { const a = x >= c ? row[x - c] : 0, u = up[x], q = x >= c ? up[x - c] : 0; row[x] = row[x] + (f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (() => { const p = a + u - q, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - q); return pa <= pb && pa <= pc ? a : pb <= pc ? u : q; })() : 0); } up = row; for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) px[(y * w + x) * 3 + k] = row[x * c + (c < 3 ? 0 : k)]; }
  return { w, h, px };
}
export function cropped(im, w, h) { w = Math.min(w, im.w); h = Math.min(h, im.h); const px = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) px.set(im.px.subarray(y * im.w * 3, (y * im.w + w) * 3), y * w * 3); return { w, h, px }; }
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
export async function writePng(im) {
  const raw = new Uint8Array((im.w * 3 + 1) * im.h); for (let y = 0; y < im.h; y++) { const o = y * (im.w * 3 + 1), r = im.px.subarray(y * im.w * 3, (y + 1) * im.w * 3), u = y ? im.px.subarray((y - 1) * im.w * 3, y * im.w * 3) : null; raw[o] = u ? 2 : 0; for (let x = 0; x < r.length; x++) raw[o + 1 + x] = u ? r[x] - u[x] : r[x]; }
  const chunk = (t, d) => { const b = new Uint8Array(d.length + 12), v = new DataView(b.buffer); v.setUint32(0, d.length); b.set([...t].map((c) => c.charCodeAt(0)), 4); b.set(d, 8); let c = 0xffffffff; for (let i = 4; i < d.length + 8; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); v.setUint32(d.length + 8, (c ^ 0xffffffff) >>> 0); return b; }, head = new Uint8Array(13), hv = new DataView(head.buffer); hv.setUint32(0, im.w); hv.setUint32(4, im.h); head[8] = 8; head[9] = 2;
  return new Uint8Array(await new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", await pipe(raw, new CompressionStream("deflate"))), chunk("IEND", new Uint8Array(0))]).arrayBuffer());
}
export function b64(b) { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
/** Can the words be read on what lies behind them? Looks at the picture itself: the text's color against the ground around the letters, at its worst places. */
export function readable(im, texts) {
  const lum = (r, g, b) => { const f = (v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }, out = [], told = new Set();
  for (const t of texts) { const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(String(t.color || "")); if (!m || (m[4] != null && +m[4] < .9) || told.has(t.what)) continue; const c = [+m[1], +m[2], +m[3]], l0 = lum(...c), x0 = Math.max(0, t.x | 0), y0 = Math.max(0, t.y | 0), x1 = Math.min(im.w, (t.x + t.w) | 0), y1 = Math.min(im.h, (t.y + t.h) | 0), step = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 6000))), rs = []; let ink = 0, all = 0;
    for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) { const i = (y * im.w + x) * 3, d = Math.abs(im.px[i] - c[0]) + Math.abs(im.px[i + 1] - c[1]) + Math.abs(im.px[i + 2] - c[2]); all++; if (d < 40) { ink++; continue; } const l = lum(im.px[i], im.px[i + 1], im.px[i + 2]); rs.push((Math.max(l, l0) + .05) / (Math.min(l, l0) + .05)); }
    if (all < 40 || !(+t.size > 0)) continue; if (ink / all < .01) { told.add(t.what); out.push(`${t.what}: its color hardly shows in the picture. Is something lying over it, or is it blended away?`); continue; } if (ink / all > .75) { told.add(t.what); out.push(`${t.what} has nearly the color of its ground`); continue; }
    rs.sort((a, b) => a - b); const r = rs[Math.floor(rs.length * .3)], need = +t.size >= 26 ? 2.6 : 4; if (r < need) { told.add(t.what); out.push(`${t.what} is hard to read: contrast ${r.toFixed(1)}, it needs ${need} at ${Math.round(t.size)} px`); } }
  return out;
}
