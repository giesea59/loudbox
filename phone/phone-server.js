// Loudbox on a phone: the only part of Loudbox that listens on the home network.
//
// control.js starts this as its own process while the Phone switch is on, and Deno holds it to very little:
// it can listen on one port and read the Music folder. It can't write files, run programs or go online, so
// there is no way from here to downloads, conversions or file management. server.js itself still listens on
// 127.0.0.1 only.
//
// Routes: the phone page itself (open to the home network, has nothing personal in it), POST /pair, and for
// paired phones only: /library, /song/<key>, /cover/<key> and /alive. Songs are asked for by their key in the
// library, never by a path.
// During a party also /party (a page of its own) and POST /party/join; friends who joined get one WebSocket,
// /party/ws, and covers. They see song names, vote, and send gestures. They can't play or download anything.
// A film a friend brings stays on their phone. The PC asks for a piece of it (films.js, "filmWant" on stdin), the friend's page
// gets a key that is good for that piece alone, and POST /party/film/<key> takes exactly that many bytes, from that friend, once.
// They go straight on through stdout: nothing of a film is kept here, looked into or written.
//
// It talks to control.js in JSON lines: instructions arrive on stdin, news goes out on stdout. When stdin
// closes (Loudbox closed), it stops.

const PORT = +Deno.args[0], PLAYER_DIR = Deno.args[1], HOST = Deno.args[2] === "127.0.0.1" ? "127.0.0.1" : "0.0.0.0";
const WIN = Deno.build.os === "windows", SEP = WIN ? "\\" : "/";
const MUSIC_DIR = PLAYER_DIR.replace(/[\\/][^\\/]+$/, "");
const COOKIE = "loudbox_phone";
const TRIES = 8, LOCK_MS = 30_000;   // wrong codes before the code changes, and the pause after that

const AUDIO = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", opus: "audio/ogg", ogg: "audio/ogg", flac: "audio/flac", wav: "audio/wav", webm: "audio/webm" };
const IMAGES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const PAGES = {   // everything anyone on the network can load without pairing
  "/": ["phone/index.html", "text/html; charset=utf-8"],
  "/app.js": ["phone/app.js", "text/javascript; charset=utf-8"],
  "/app.css": ["phone/app.css", "text/css; charset=utf-8"],
  "/manifest.webmanifest": ["phone/manifest.webmanifest", "application/manifest+json; charset=utf-8"],
  "/icon.png": ["icon.png", "image/png"],
};
const PARTY_PAGES = {
  "/party": ["phone/party.html", "text/html; charset=utf-8"],
  "/party.js": ["phone/party.js", "text/javascript; charset=utf-8"],
  "/party.css": ["phone/party.css", "text/css; charset=utf-8"],
  "/party-films.js": ["phone/party-films.js", "text/javascript; charset=utf-8"],
  "/party-films.css": ["phone/party-films.css", "text/css; charset=utf-8"],
  "/awake.mp4": ["phone/awake.mp4", "video/mp4"],
  "/lot.jpg": ["phone/lot.jpg", "image/jpeg"],
  "/lot-paint.webp": ["phone/lot-paint.webp", "image/webp"],
  "/lot-hazard.jpg": ["phone/lot-hazard.jpg", "image/jpeg"],
  "/lot-lights.jpg": ["phone/lot-lights.jpg", "image/jpeg"],
  "/pool.js": ["games/pool.js", "text/javascript; charset=utf-8"],
  "/pool-table.jpg": ["games/pool-table.jpg", "image/jpeg"],
  "/pool-glow.jpg": ["games/pool-glow.jpg", "image/jpeg"],
  "/parlor.js": ["games/parlor.js", "text/javascript; charset=utf-8"],
  "/bowling.js": ["games/bowling.js", "text/javascript; charset=utf-8"],
  "/bowling-base.jpg": ["games/bowling-base.jpg", "image/jpeg"],
  "/bowling-glow.jpg": ["games/bowling-glow.jpg", "image/jpeg"],
  "/bowling-mask.jpg": ["games/bowling-mask.jpg", "image/jpeg"],
  "/bowling-near.jpg": ["games/bowling-near.jpg", "image/jpeg"],
  "/darts.js": ["games/darts.js", "text/javascript; charset=utf-8"],
  "/darts-base.jpg": ["games/darts-base.jpg", "image/jpeg"],
  "/darts-glow.jpg": ["games/darts-glow.jpg", "image/jpeg"],
  "/darts-mask.jpg": ["games/darts-mask.jpg", "image/jpeg"],
  "/teams.js": ["games/teams.js", "text/javascript; charset=utf-8"],
  "/teams.webp": ["games/teams.webp", "image/webp"],
  "/hoops.js": ["games/hoops.js", "text/javascript; charset=utf-8"],
  "/hoops-base.jpg": ["games/hoops-base.jpg", "image/jpeg"],
  "/hoops-glow.jpg": ["games/hoops-glow.jpg", "image/jpeg"],
  "/hoops-mask.jpg": ["games/hoops-mask.jpg", "image/jpeg"],
  "/skee.js": ["games/skee.js", "text/javascript; charset=utf-8"],
  "/skee-base.jpg": ["games/skee-base.jpg", "image/jpeg"],
  "/skee-glow.jpg": ["games/skee-glow.jpg", "image/jpeg"],
  "/skee-mask.jpg": ["games/skee-mask.jpg", "image/jpeg"],
  "/skee-near.jpg": ["games/skee-near.jpg", "image/jpeg"],
};
const SAFE = {
  "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY",
  "cross-origin-resource-policy": "same-origin",
  "content-security-policy": "default-src 'self'; img-src 'self' data:; connect-src 'self' ws:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const extOf = (name) => (/\.([^.\\/]+)$/.exec(name)?.[1] || "").toLowerCase();
// news goes out at once; while a piece of a film is on its way, what comes after it waits its turn
const letters = new TextEncoder(), outbox = []; let sending = false;
function tell(msg) { const b = letters.encode(JSON.stringify(msg) + "\n"); if (sending) { outbox.push([b]); return; } for (let n = 0; n < b.length;) n += Deno.stdout.writeSync(b.subarray(n)); }
function pass(q, bytes) {   // resolves when it has gone through: until then no more is taken from the phone
  return new Promise((done) => { outbox.push([letters.encode(`{"type":"piece","q":"${q}","n":${bytes.length}}\n`)], [bytes, done]); if (!sending) send(); });
}
async function send() { sending = true; try { while (outbox.length) { const [b, done] = outbox.shift(); for (let n = 0; n < b.length;) n += await Deno.stdout.write(b.subarray(n)); done?.(); } } catch { Deno.exit(0); /* Loudbox closed */ } sending = false; }
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { ...SAFE, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const sha = async (text) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

// ---------- this computer's addresses at home ----------
const isHome = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function homeAddresses() {
  if (HOST === "127.0.0.1") return [HOST];
  // a real Wi-Fi or Ethernet connection first; the made-up networks of virtual machines and VPNs last
  const rank = (i) => (/vethernet|virtual|vmware|vbox|docker|wsl|hyper-v|tailscale|zerotier|vpn|^(br|tun|tap|utun|veth)/i.test(i.name) ? 10 : 0) +
    (i.address.startsWith("192.168.") ? 0 : i.address.startsWith("10.") ? 1 : 2);
  try {
    return Deno.networkInterfaces().filter((i) => i.family === "IPv4" && isHome(i.address)).sort((a, b) => rank(a) - rank(b)).map((i) => i.address);
  } catch { return []; }
}
let addresses = [];
function checkAddresses() {
  const now = homeAddresses();
  if (now.join() !== addresses.join()) { addresses = now; tell({ type: "addresses", addresses }); }
}

// ---------- pairing ----------
let devices = new Map();   // SHA-256 of a phone's token -> its id. The tokens themselves are only on the phones.
let pairing = null;        // { code, secret, wrong }, only while the PC shows the code
let lockedUntil = 0;
function newCode() {
  // 900000 fits a 32-bit number 4772 times; the few numbers past that are drawn again, so every code is as likely
  let n; do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 900_000 * 4772);
  pairing = { code: String(100_000 + n % 900_000), secret: randomHex(10), wrong: 0 };
  tell({ type: "code", code: pairing.code, secret: pairing.secret });
}
const tokenOf = (req) => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get("cookie") || "")?.[1];
async function deviceOf(req) {
  const token = tokenOf(req);
  return token ? devices.get(await sha(token)) : undefined;
}
const cookie = (token) => `${COOKIE}=${token}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Strict`;
function nameOf(ua) {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  const app = /^LoudboxApp \(([\w .-]{1,40})\)/.exec(ua);
  if (app) return `Loudbox app (${app[1].trim()})`;
  const m = /Android [\d.]+; ([^;)]+)/.exec(ua);
  if (m) return m[1].trim().length > 2 ? `Android (${m[1].trim().slice(0, 30)})` : "Android phone";
  return /Macintosh/.test(ua) ? "Mac or iPad" : /Windows/.test(ua) ? "Windows PC" : "Phone";
}
async function pair(req) {
  // JSON only: a web page elsewhere can't send that here without asking first, and it never gets a yes
  if (!/^application\/json/i.test(req.headers.get("content-type") || "")) return json({ error: "forbidden" }, 403);
  const text = await req.text();
  let body = {};
  try { body = JSON.parse(text.slice(0, 500)) || {}; } catch { /* counts as a wrong code */ }
  if (!pairing) return json({ ok: false, message: "Open Phone in Loudbox on your PC first. The code shows there." }, 403);
  if (Date.now() < lockedUntil) return json({ ok: false, message: "Too many wrong codes. Wait half a minute, then use the new code on your PC." }, 429);
  const secret = String(body.secret || ""), code = String(body.code || "").replace(/\D/g, "");
  if (!(secret ? secret === pairing.secret : code === pairing.code)) {
    if (secret) return json({ ok: false, message: "That QR code has been used or has changed. Type the code your PC shows now." }, 403);
    if (++pairing.wrong >= TRIES) { lockedUntil = Date.now() + LOCK_MS; newCode(); tell({ type: "log", text: "too many wrong codes, made a new one" }); }
    return json({ ok: false, message: "That isn’t the code your PC shows." }, 403);
  }
  const token = randomHex(32), device = { id: randomHex(6), hash: await sha(token), name: nameOf(req.headers.get("user-agent") || ""), added: Date.now() };
  devices.set(device.hash, device.id);
  tell({ type: "paired", device });
  newCode();   // each code pairs one phone
  return json({ ok: true }, 200, { "set-cookie": cookie(token) });
}

// ---------- the library ----------
// library.js has the songs. The player window on the PC sends the titles and artist names as it shows them
// (cleaned up, with your own fixes) and your imported playlists; likes come from state.json. Read only.
let songs = new Map(), libStamp = "", names = new Map(), lists = [], shared = 0;
const stamp = (file) => { try { const s = Deno.statSync(file); return `${s.mtime?.getTime()}.${s.size}`; } catch { return "0"; } };
const inPlayer = (name) => `${PLAYER_DIR}${SEP}${name}`;
function loadSongs() {
  const now = stamp(inPlayer("library.js"));
  if (now === libStamp) return;
  let tracks;
  try {
    const text = Deno.readTextFileSync(inPlayer("library.js"));
    tracks = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)).tracks;
  } catch { if (songs.size) return; tracks = []; }   // being rewritten right now: keep the last good one, look again next time
  libStamp = now;
  songs = new Map();
  for (const t of Array.isArray(tracks) ? tracks : []) if (t && t.f) songs.set(String(t.id || t.f), t);
}
function likes() {
  for (const f of ["state.json", "state.previous.json"]) try { return Object.entries(JSON.parse(JSON.parse(Deno.readTextFileSync(inPlayer(f)))["musicPlayer.v1"]).likes || {}).filter((x) => x[1]).map((x) => x[0]); } catch { /* broken by a hard stop, or not there: the copy before it */ }
  return [];
}
// The app copies songs to keep them, so it also hears how big each file is and how loud the song was recorded
let sizes = new Map(), sizesOf = "";
function sizeOf(key, t) {
  if (sizesOf !== libStamp) { sizes = new Map(); sizesOf = libStamp; }
  if (!sizes.has(key)) { const path = songPath(t); let n = 0; try { if (path) n = Deno.statSync(path).size; } catch { /* moved away */ } sizes.set(key, n); }
  return sizes.get(key);
}
// the playlist links "Update library" keeps downloaded (playlists.txt), so that the app can keep them up to date without the PC; with the
// videos the PC has already downloaded from each (its .archive.txt), which the phone has as copies and so doesn't download again
function had(folder) {
  if (!/^[^\\/:*?"<>|\0]+$/.test(folder) || /^\.+$/.test(folder.trim())) return [];
  try { return Deno.readTextFileSync(MUSIC_DIR + SEP + folder + SEP + ".archive.txt").split(/\r?\n/).map((l) => /^(\w+) ([\w-]{6,64})$/.exec(l.trim())).filter(Boolean).map((m) => m[1] + " " + m[2]).slice(0, 20000); } catch { return []; }
}
function links() {
  try { return Deno.readTextFileSync(inPlayer("playlists.txt")).split(/\r?\n/).map((l) => /^\s*([^#|][^|]*?)\s*\|\s*(https?:\/\/\S+)\s*$/.exec(l)).filter(Boolean).slice(0, 200).map((m) => ({ name: m[1], url: m[2], have: had(m[1]) })); } catch { return []; }
}
function library(req) {
  loadSongs();
  const app = new URL(req.url).searchParams.get("app") === "1";
  const tag = `"${app ? "app-" + stamp(inPlayer("playlists.txt")) + "-" : ""}${libStamp}-${stamp(inPlayer("state.json"))}-${shared}"`;
  const token = tokenOf(req), headers = { etag: tag, "cache-control": "private, no-cache", "set-cookie": cookie(token) };   // each visit renews the pairing
  if ((req.headers.get("if-none-match") || "").replace(/^W\//, "") === tag) return new Response(null, { status: 304, headers: { ...SAFE, ...headers } });
  const tracks = [];
  for (const [key, t] of songs) {
    const n = names.get(key) || [];
    tracks.push({ k: key, t: n[0] || t.t || "Untitled", a: n[1] || t.a || "Unknown artist", al: n[2] || (t.al !== t.p && t.al) || "", p: t.p || "Music",
      n: t.n ?? null, d: t.d || 0, c: t.c ? 1 : 0, col: /^#[0-9a-f]{6}$/i.test(t.col) ? t.col : "", at: t.added || 0, x: extOf(t.f),
      ...(app ? { s: sizeOf(key, t), lu: typeof t.lu === "number" ? t.lu : undefined } : {}) });
  }
  return json({ tracks, likes: likes(), lists, ...(app ? { links: links() } : {}) }, 200, headers);
}
// Where a song or cover is on disk: only from the library, and only an audio file in the Music folder
// (outside the Player folder) or a picture in Player\covers.
function songPath(t) {
  let parts;
  try { parts = decodeURIComponent(t.f).split("/"); } catch { return null; }
  if (parts.shift() !== ".." || !parts.length || !AUDIO[extOf(t.f)]) return null;
  if (parts.some((s) => !s || s === "." || s === ".." || /[\0\\]/.test(s) || (WIN && s.includes(":")))) return null;
  if (parts[0].toLowerCase() === PLAYER_DIR.split(/[\\/]/).pop().toLowerCase()) return null;
  return MUSIC_DIR + SEP + parts.join(SEP);
}
const coverPath = (t) => { const m = /^covers\/([^\\/:\0]+)$/.exec(t.c || ""); return m && IMAGES[extOf(m[1])] ? inPlayer(`covers${SEP}${m[1]}`) : null; };

async function sendFile(req, path, type, device, maxAge) {
  let file, size;
  try { file = await Deno.open(path); size = (await file.stat()).size; } catch { file?.close(); return json({ error: "not found" }, 404); }
  const headers = { ...SAFE, "content-type": type, "accept-ranges": "bytes", "cache-control": `private, max-age=${maxAge}` };
  let start = 0, end = size - 1, status = 200;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); } else start = Math.max(0, size - +m[2]);
    if (start >= size || start > end) { file.close(); return new Response(null, { status: 416, headers: { ...SAFE, "content-range": `bytes */${size}` } }); }
    status = 206; headers["content-range"] = `bytes ${start}-${end}/${size}`;
  }
  let left = end - start + 1;
  headers["content-length"] = String(left);
  if (req.method === "HEAD" || !left) { file.close(); return new Response(null, { status, headers }); }
  if (start) await file.seek(start, Deno.SeekMode.Start);
  return new Response(new ReadableStream({
    async pull(ctl) {
      try {
        // a phone you remove on the PC stops here, even halfway through a song
        if (device && ![...devices.values()].includes(device)) throw new Error("removed");
        const buf = new Uint8Array(Math.min(65_536, left)), n = await file.read(buf);
        if (!n) throw new Error("the file got shorter");
        left -= n; ctl.enqueue(buf.subarray(0, n));
        if (!left) { file.close(); ctl.close(); }
      } catch (e) { try { file.close(); } catch { /* closed */ } ctl.error(e); }
    },
    cancel() { try { file.close(); } catch { /* closed */ } },
  }), { status, headers });
}

// ---------- the party ----------
// While it's on, whoever has the party's code can join from the same network. Friends exist only in memory: when the
// party ends, they're forgotten. What they send goes to the player window, which decides what happens.
const GUEST = "loudbox_guest", MAX_GUESTS = 40;
const COLORS = ["#FF7A90", "#7FE3FF", "#FFD166", "#9BE564", "#C792FF", "#FF9F5A", "#5FE0C0", "#FF7AE0", "#8FA8FF", "#F4F06A"];
let party = null;   // { secret, code, wrong, until, guests: Map(hash of the token -> guest), state, view }
const guestName = (v) => String(v || "").replace(/[\p{C}<>]/gu, "").replace(/\s+/g, " ").trim().slice(0, 18);
const people = () => party ? [...party.guests.values()].map((g) => ({ id: g.id, name: g.name, color: g.color, paint: g.paint || g.color, here: g.socks.size > 0 })) : [];
const crowd = () => tell({ type: "crowd", guests: people() });
const guestToken = (req) => new RegExp(`(?:^|;\\s*)${GUEST}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get("cookie") || "")?.[1];
async function guestOf(req) { const t = party && guestToken(req); return t ? party.guests.get(await sha(t)) : undefined; }
function partySet(m) {
  if (!m.on) { if (party) for (const g of party.guests.values()) for (const w of g.socks) { say(w, { t: "bye", why: "The party is over." }); try { w.close(); } catch { /* closed */ } } party = null; return; }
  if (!party) party = { secret: m.secret, code: m.code, wrong: 0, until: 0, guests: new Map(), state: null, view: "", films: new Map(), wants: new Map(), shelf: [], pics: new Map() };
}
const say = (w, m) => { try { if (w.readyState === 1) w.send(JSON.stringify(m)); } catch { /* gone */ } };
function stateFor(g) {   // the same for everyone, except what they voted for themselves
  const s = party.state; if (!s) return { t: "state", wait: true };
  return { t: "state", ...s, list: (s.list || []).map(({ ids, byId, ...x }) => ({ ...x, mine: (ids || []).includes(g.id), own: byId === g.id })), pool: s.pool ? { wait: !!s.pool.wait, mine: s.pool.who === g.id, busy: !!s.pool.who, game: s.pool.game, play: s.pool.play } : null, film: s.film ? { ...s.film, asks: (s.film.asks || []).length, mine: (s.film.asks || []).includes(g.id) } : null, skip: s.skip ? { n: s.skip.n, need: s.skip.need, mine: (s.skip.ids || []).includes(g.id) } : null, here: people().filter((p) => p.here).length };
}
function shout(m) { if (party) for (const g of party.guests.values()) for (const w of g.socks) say(w, m || stateFor(g)); }
async function join(req) {
  if (!/^application\/json/i.test(req.headers.get("content-type") || "")) return json({ error: "forbidden" }, 403);
  let body = {}; try { body = JSON.parse((await req.text()).slice(0, 500)) || {}; } catch { /* counts as a wrong code */ }
  if (!party) return json({ ok: false, message: "There’s no party right now." }, 403);
  const old = await guestOf(req); if (old) { if (body.name) { old.name = guestName(body.name) || old.name; crowd(); } return json({ ok: true }); }
  if (Date.now() < party.until) return json({ ok: false, message: "Too many wrong codes. Wait half a minute." }, 429);
  const secret = String(body.secret || ""), code = String(body.code || "").replace(/\D/g, "");
  if (!(secret ? secret === party.secret : code === party.code)) { if (++party.wrong >= TRIES) { party.wrong = 0; party.until = Date.now() + LOCK_MS; } return json({ ok: false, message: secret ? "That party is over. Scan the code on the screen again." : "That isn’t the code on the screen." }, 403); }
  if (party.guests.size >= MAX_GUESTS) return json({ ok: false, message: "The party is full." }, 403);
  const name = guestName(body.name); if (!name) return json({ ok: false, message: "What should the others call you?" }, 400);
  const token = randomHex(32), used = new Set([...party.guests.values()].map((g) => g.color)); party.guests.set(await sha(token), { id: randomHex(4), name, color: COLORS.find((c) => !used.has(c)) || COLORS[party.guests.size % COLORS.length], socks: new Set(), at: {}, count: 0 });
  crowd(); return json({ ok: true }, 200, { "set-cookie": `${GUEST}=${token}; Path=/; HttpOnly; SameSite=Strict` });
}
// ---------- films friends bring ----------
const FILMS = { each: 3, all: 12, least: 10_000, most: 100e9 }, FILM_EXT = /\.(mp4|m4v|mov|3gp|webm|mkv|avi|divx|wmv|asf|flv|mpg|mpeg|vob|ts|m2ts|mts|ogv)$/i;
const mine = (g) => [...party.films.values()].filter((f) => f.g === g), whoOf = (g) => ({ id: g.id, name: g.name, color: g.paint || g.color });
function shelfFor(g) {   // your own films with everything there is to know, those of others once they're let in
  return { t: "films", list: party.shelf.filter((f) => f.by?.id === g.id || f.state === "ready").map(({ votes, by, ...f }) => {
    const x = { id: f.id, title: f.title, by: by.name, color: by.color, dur: f.dur, on: f.on, here: f.here, stuck: f.stuck, pic: f.pic, state: f.state, n: votes.length, mine: votes.includes(g.id), own: by.id === g.id };
    return x.own ? { ...x, size: f.size, why: f.why, needs: f.needs, slow: f.slow, rate: f.rate, lost: f.lost, keep: f.keep, other: !!party.films.get(f.id)?.other } : x;
  }) };
}
function shelfOut(g, w) { for (const x of w ? [w] : g.socks) say(x, shelfFor(g)); }
function filmSays(g, w, m) {
  const f = party.films.get(String(m.id)), own = f && f.g === g;
  if (m.do === "bring") {
    const name = String(m.name || "").slice(0, 260), size = Math.floor(Number(m.size)), no = (why) => say(w, { t: "film", do: "no", ref: String(m.ref).slice(0, 20), why });
    if (!FILM_EXT.test(name)) return no("Loudbox doesn’t know that kind of file."); if (!(size >= FILMS.least)) return no("That file is empty."); if (size > FILMS.most) return no("That file is too big.");
    const old = mine(g).find((x) => x.name === name && x.size === size); if (old && old.w === w) return no("That one is here already.");
    if (old) { old.w = w; old.other = false; say(w, { t: "film", do: "is", ref: String(m.ref).slice(0, 20), id: old.id }); return tell({ type: "film", do: "back", id: old.id, by: whoOf(g), again: true }); }   // the page was loaded anew, the file picked again
    if (mine(g).length >= FILMS.each) return no(`You have ${FILMS.each} films here already. Take one back first.`); if (party.films.size >= FILMS.all) return no("There are enough films for tonight.");
    const id = randomHex(6), k = m.kind && typeof m.kind === "object" ? m.kind : {}; party.films.set(id, { id, g, w, name, size, other: false }); say(w, { t: "film", do: "is", ref: String(m.ref).slice(0, 20), id });
    tell({ type: "film", do: "bring", id, by: whoOf(g), name, size, kind: { c: k.c, v: k.v, a: k.a, d: k.d, w: k.w, h: k.h, pix: k.pix, subs: k.subs, locked: !!k.locked } });
  } else if (m.do === "back") { if (own) { const again = !!m.again; f.w = w; f.other = false; tell({ type: "film", do: "back", id: f.id, by: whoOf(g), again }); } else say(w, { t: "film", do: "off", id: String(m.id).slice(0, 12) }); }
  else if (m.do === "lost") { if (own) { f.w = null; tell({ type: "film", do: "lost", id: f.id }); } }
  else if (m.do === "off") { if (own) tell({ type: "film", do: "off", id: f.id, by: whoOf(g) }); }
  else if (m.do === "vote") { if (f) tell({ type: "film", do: "vote", id: f.id, on: !!m.on, by: whoOf(g) }); }
}
// a phone that fell asleep doesn't say goodbye: its line looks fine for most of a minute. No word for twelve seconds although a piece is waited for: it counts as away until it's heard again
setInterval(() => { if (party) for (const f of party.films.values()) if (f.w && !f.w.nap && Date.now() - (f.w.heard || 0) > 12_000 && [...party.wants.values()].some((x) => x.w === f.w)) { f.w.nap = true; for (const y of party.films.values()) if (y.w === f.w) tell({ type: "film", do: "gone", id: y.id }); } }, 3000);
function heard(g, w) { w.heard = Date.now(); if (!w.nap) return; w.nap = false; for (const f of party.films.values()) if (f.w === w) tell({ type: "film", do: "back", id: f.id, by: whoOf(g) }); }
function filmStop(q) { const x = party?.wants.get(q); if (!x) return; party.wants.delete(q); x.dead = true; x.rd?.cancel().catch(() => {}); if (x.w) say(x.w, { t: "stop", q }); }
async function filmPiece(req, q) {
  const g = await guestOf(req); if (!g) return json({ error: "not in the party" }, 401);
  const x = party.wants.get(q); if (!x || x.g !== g || x.rd) return json({ error: "not asked for" }, 410);
  if (req.headers.get("origin") !== `http://${req.headers.get("host")}` || req.headers.get("content-type") !== "application/octet-stream" || +(req.headers.get("content-length") ?? -1) !== x.n || !req.body) return json({ error: "not that" }, 400);
  let left = x.n; const rd = x.rd = req.body.getReader();
  try {
    while (left > 0) { const { value, done } = await rd.read(); if (x.dead) return json({ error: "not needed any more" }, 410); if (done || value.length > left) break; left -= value.length; heard(g, x.w); await pass(q, value); }
  } catch { /* the phone went away halfway */ }
  if (party?.wants.get(q) === x) party.wants.delete(q); if (left) rd.cancel().catch(() => {});
  return left ? json({ error: "cut off" }, 400) : json({ ok: true });
}
const unit = (v) => Math.max(0, Math.min(1, Number(v) || 0));
function guestSays(g, w, m) {
  const now = Date.now(), soon = (k, ms) => { if (now - (g.at[k] || 0) < ms) return true; g.at[k] = now; return false; }, act = (x) => tell({ type: "guest", id: g.id, name: g.name, color: g.color, ...x });
  if (m.t === "hi") { if (!soon("hi", 400)) say(w, { t: "hi" }); }   // is the line alive? A phone that slept may think so for minutes
  else if (m.t === "film") { if (m.do === "back" || m.do === "lost" || !soon("film", 120)) filmSays(g, w, m); }
  else if (m.t === "car") {   // any: they haven't chosen, so it's one of these that nobody has yet, and it stays theirs
    const hex = (p) => /^#[0-9a-f]{6}$/i.test(p); if (!hex(m.paint) || soon("car", 200)) return; const any = Array.isArray(m.any) && m.any.slice(0, 16).filter(hex), used = new Set([...party.guests.values()].filter((x) => x !== g && x.paint).map((x) => x.paint.toLowerCase()));
    g.paint = !any ? m.paint : g.paint || [m.paint, ...any].find((p) => !used.has(p.toLowerCase())) || m.paint; if (any) say(w, { t: "paint", paint: g.paint }); crowd(); shelfOut(g);
  }
  else if (m.t === "sig") { const k = String(m.k); if (/^(horn|lights|hazard|pause)$/.test(k) && !soon("sig-" + k, k === "horn" ? 650 : k === "pause" ? 1500 : 250)) tell({ type: "guest", ...whoOf(g), do: "sig", k, on: !!m.on }); }
  else if (m.t === "aim") { if (!soon("aim", 70)) act({ do: "aim", x: unit(m.x), y: unit(m.y), on: !!m.on }); }
  else if (m.t === "fire") {
    if (soon("fire", 1100)) return; let last = 0;
    const pts = (Array.isArray(m.pts) ? m.pts : []).slice(0, 60).map((p) => Array.isArray(p) ? [unit(p[0]), unit(p[1]), last = Math.max(last, Math.min(1800, Math.round(Number(p[2]) || 0)))] : null).filter(Boolean); if (pts.length) act({ do: "fire", pts });
  } else if (m.t === "vote") { if (!soon("vote", 220) && songs.has(String(m.k))) act({ do: "vote", k: String(m.k), on: !!m.on }); }
  else if (m.t === "skip") { if (!soon("skip", 500)) act({ do: "skip", on: !!m.on }); }
  else if (m.t === "pool" && m.m && typeof m.m === "object") {   // the other player of a game: pool, bowling or darts
    const k = String(m.m.k); if (!/^(join|shot|aim|end)$/.test(k) || (k === "aim" && soon("pool", 60)) || (k !== "aim" && soon("pool-" + k, 250))) return; const n = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0)), s = m.m.s || {}, c = m.m.st?.b?.[0];
    act(k === "aim" ? { do: "pool", k, a: n(m.m.a, -9, 9), p: n(m.m.p, 0, 1), x: n(m.m.x, -1, 1), y: n(m.m.y, -1, 1) } : k === "shot" ? { do: "pool", k, s: { a: n(s.a, -9, 9), p: n(s.p, 0, 1), sx: n(s.sx, -1, 1), sy: n(s.sy, -1, 1) }, st: Array.isArray(c) ? { b: [[n(c[0], -1, 1), n(c[1], -1, 1)]] } : null } : { do: "pool", k });
  } else if (m.t === "name") { const n = guestName(m.name); if (n && !soon("name", 1500)) { g.name = n; say(w, { t: "me", id: g.id, name: g.name, color: g.color }); crowd(); } }
  else if (m.t === "find") {
    if (soon("find", 90)) return; loadSongs(); const plain = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, ""), words = plain(String(m.q || "").slice(0, 60)).split(/\s+/).filter(Boolean), out = [];
    for (const [k, t] of songs) { const n = names.get(k) || [], title = n[0] || t.t || "Untitled", artist = n[1] || t.a || ""; const hay = plain(`${title} ${artist}`); if (words.every((x) => hay.includes(x))) out.push({ k, t: title, a: artist, c: t.c ? 1 : 0, s: words.length ? hay.indexOf(words[0]) : Math.random() }); if (words.length && out.length > 400) break; }
    say(w, { t: "found", n: m.n, list: out.sort((a, b) => a.s - b.s).slice(0, 40).map(({ s: _, ...x }) => x) });
  }
}
function filmsGone(w) { if (party) for (const f of party.films.values()) if (f.w === w) { f.w = null; tell({ type: "film", do: "gone", id: f.id }); } }
async function partySocket(req) {
  const g = await guestOf(req); if (!g) return json({ error: "not in the party" }, 401);
  if (req.headers.get("origin") !== `http://${req.headers.get("host")}`) return json({ error: "forbidden" }, 403);
  if (g.socks.size > 3) { const [first] = g.socks; g.socks.delete(first); filmsGone(first); try { first.close(); } catch { /* closed */ } }   // a phone that comes and goes leaves dead lines behind: the oldest makes room
  const { socket: w, response } = Deno.upgradeWebSocket(req, { idleTimeout: 40 });
  w.onopen = () => { w.heard = Date.now(); g.socks.add(w); say(w, { t: "me", id: g.id, name: g.name, color: g.color }); say(w, stateFor(g)); if (party) { for (const [id, jpg] of party.pics) say(w, { t: "pic", id, jpg }); shelfOut(g, w); } if (party?.view) say(w, { t: "view", jpg: party.view }); crowd(); shout(); };
  w.onmessage = (e) => { if (typeof e.data !== "string" || e.data.length > 6000 || !party || ![...party.guests.values()].includes(g)) return; let m; try { m = JSON.parse(e.data); } catch { return; } heard(g, w); if (m && typeof m === "object") guestSays(g, w, m); };
  w.onclose = w.onerror = () => { filmsGone(w); if (!g.socks.delete(w)) return; tell({ type: "guest", id: g.id, name: g.name, color: g.color, do: "aim", on: false, x: 0, y: 0 }); if (party) { crowd(); shout(); } };
  return response;
}

// ---------- requests ----------
const arrived = new Map();   // who opened a page here, so the PC can say "a phone got through"
async function handler(req, info) {
  const from = info.remoteAddr.hostname, host = req.headers.get("host");
  // only this computer and others on a home network, and only under this computer's own address (not some website's name for it)
  if (!isHome(from) && from !== "127.0.0.1") return json({ error: "forbidden" }, 403);
  if (![...addresses, "127.0.0.1"].some((a) => host === `${a}:${PORT}`)) return json({ error: "forbidden" }, 403);
  const origin = req.headers.get("origin");
  if (origin && origin !== `http://${host}`) return json({ error: "forbidden" }, 403);
  const site = req.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return json({ error: "forbidden" }, 403);

  const url = new URL(req.url), path = url.pathname;
  if (path === "/pair" && req.method === "POST") return await pair(req);
  if (path === "/who") {   // the app asks this before it shows its key: only the PC that paired it knows the key's hash
    const d = url.searchParams.get("d") || "", n = url.searchParams.get("n") || "", hash = /^[0-9a-f]{12}$/.test(d) && /^[0-9a-f]{32}$/.test(n) ? [...devices.keys()].find((h) => h.startsWith(d)) : "";
    return hash ? new Response(await sha(n + hash), { headers: { ...SAFE, "content-type": "text/plain", "cache-control": "no-store" } }) : json({ error: "not found" }, 404);
  }
  if (path === "/party/join" && req.method === "POST") return await join(req);
  const piece = /^\/party\/film\/([0-9a-f]{24})$/.exec(path); if (piece && req.method === "POST") return party ? await filmPiece(req, piece[1]) : json({ error: "no party" }, 404);
  if (path === "/party/ws") return party ? await partySocket(req) : json({ error: "no party" }, 404);
  if (req.method !== "GET" && req.method !== "HEAD") return json({ error: "not allowed" }, 405);
  const page = (Object.hasOwn(PAGES, path) && PAGES[path]) || (Object.hasOwn(PARTY_PAGES, path) && PARTY_PAGES[path]);
  if ((path === "/" || path === "/party") && from !== "127.0.0.1" && Date.now() - (arrived.get(from) || 0) > 5000) { arrived.set(from, Date.now()); tell({ type: "arrived", ip: from, name: nameOf(req.headers.get("user-agent") || "") }); }
  if (path === "/app") return new Response(null, { status: 302, headers: { ...SAFE, location: "/Loudbox.apk" } });
  if (path === "/app.json") {   // which version that is, for the app to find its own updates
    try { return new Response(Deno.readTextFileSync(inPlayer(`phone${SEP}Loudbox.json`)), { headers: { ...SAFE, "content-type": "application/json", "cache-control": "no-store" } }); } catch { return new Response("{}", { status: 404, headers: SAFE }); }
  }
  if (path === "/Loudbox.apk") {   // the Android app, if it's here: the same file for everyone, nothing personal in it
    const r = await sendFile(req, inPlayer(`phone${SEP}Loudbox.apk`), "application/vnd.android.package-archive", null, 0);
    if (r.ok) r.headers.set("content-disposition", 'attachment; filename="Loudbox.apk"');
    return r;
  }
  if (page) {
    try { return new Response(await Deno.readFile(inPlayer(page[0].replaceAll("/", SEP))), { headers: { ...SAFE, "content-type": page[1], "cache-control": "no-cache" } }); }
    catch { return json({ error: "not found" }, 404); }
  }

  const device = await deviceOf(req), cover = /^\/cover\//.test(path);
  if (!device && !(cover && await guestOf(req))) return json({ error: "not paired" }, 401);
  if (path === "/library") { tell({ type: "seen", id: device }); return library(req); }
  if (path === "/alive") { tell({ type: "seen", id: device, hold: url.searchParams.get("playing") === "1" ? 600 : 60 }); return json({ ok: true }); }
  const m = /^\/(song|cover)\/([^/]+)$/.exec(path);
  if (!m) return json({ error: "not found" }, 404);
  if (!songs.size) loadSongs();
  let key; try { key = decodeURIComponent(m[2]); } catch { /* not a key */ }
  const t = songs.get(key), song = m[1] === "song", file = t && (song ? songPath(t) : coverPath(t));
  if (!file) return json({ error: "not found" }, 404);
  // a locked phone may not get to say it's still playing, so each song counts for its own length and a bit
  if (song && req.method === "GET" && !url.searchParams.has("wait")) tell({ type: "seen", id: device, hold: Math.min(5400, Math.round(+t.d || 0) + 600) });
  return await sendFile(req, file, song ? AUDIO[extOf(t.f)] : IMAGES[extOf(t.c)], device, song ? 3600 : 604_800);
}

// ---------- start ----------
checkAddresses();
setInterval(checkAddresses, 10_000);
try {
  Deno.serve({
    port: PORT, hostname: HOST, onListen: () => tell({ type: "ready" }),
    onError: (e) => { tell({ type: "log", text: `request failed: ${e?.message || e}` }); return json({ error: "server error" }, 500); },
  }, handler);
} catch (e) { tell({ type: "failed", inUse: e instanceof Deno.errors.AddrInUse, text: String(e?.message || e) }); Deno.exit(1); }

let buf = "";
for await (const chunk of Deno.stdin.readable.pipeThrough(new TextDecoderStream())) {
  buf += chunk;
  const lines = buf.split("\n"); buf = lines.pop();
  for (const line of lines) {
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.type === "devices") devices = new Map(m.devices.map((d) => [d.hash, d.id]));
    else if (m.type === "pairing") { if (!m.on) pairing = null; else if (!pairing) newCode(); }
    else if (m.type === "party") partySet(m);
    else if (m.type === "partyState") { if (party) { party.state = m.state; shout(); } }
    else if (m.type === "partyView") { if (party) { party.view = String(m.jpg || ""); shout({ t: "view", jpg: party.view }); } }
    else if (m.type === "partyPool") { if (party) for (const g of party.guests.values()) if (g.id === m.to) for (const w of g.socks) say(w, { t: "pool", m: m.m }); }
    else if (m.type === "kick") { if (party) for (const [h, g] of party.guests) if (g.id === m.id) { for (const f of mine(g)) tell({ type: "film", do: "off", id: f.id, by: whoOf(g) }); for (const w of g.socks) { say(w, { t: "bye", why: "You were taken off the party." }); try { w.close(); } catch { /* closed */ } } party.guests.delete(h); crowd(); } }
    else if (m.type === "filmWant") { const f = party?.films.get(m.id); if (f?.w?.readyState === 1) { party.wants.set(m.q, { g: f.g, w: f.w, n: m.b - m.a, rd: null, dead: false }); say(f.w, { t: "want", id: f.id, q: m.q, a: m.a, b: m.b }); } }
    else if (m.type === "filmStop") filmStop(m.q);
    else if (m.type === "films") { if (party) { party.shelf = m.list; for (const g of party.guests.values()) shelfOut(g); } }
    else if (m.type === "filmPic") { if (party) { party.pics.set(m.id, m.jpg); for (const g of party.guests.values()) for (const w of g.socks) say(w, { t: "pic", id: m.id, jpg: m.jpg }); } }
    else if (m.type === "filmOther") { const f = party?.films.get(m.id); if (f) { f.other = true; if (f.w) say(f.w, { t: "film", do: "other", id: f.id }); f.w = null; shelfOut(f.g); } }
    else if (m.type === "filmDrop") { if (party) { const f = party.films.get(m.id); party.films.delete(m.id); party.pics.delete(m.id); if (f?.w) say(f.w, { t: "film", do: "off", id: m.id }); } }
    else if (m.type === "shared") { names = new Map(m.names.map(([k, ...rest]) => [k, rest])); lists = m.lists; shared++; }
  }
}
Deno.exit(0);
