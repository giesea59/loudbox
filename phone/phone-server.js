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
//
// It talks to control.js in JSON lines: instructions arrive on stdin, news goes out on stdout. When stdin
// closes (Loudbox closed), it stops.

const PORT = +Deno.args[0], PLAYER_DIR = Deno.args[1];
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
  "/parlor.js": ["games/parlor.js", "text/javascript; charset=utf-8"],
  "/teams.js": ["games/teams.js", "text/javascript; charset=utf-8"],
  "/teams.webp": ["games/teams.webp", "image/webp"],
  "/people.js": ["games/people.js", "text/javascript; charset=utf-8"],
  "/people.bin": ["games/people.bin", "application/octet-stream"],
  "/ice.bin": ["games/ice.bin", "application/octet-stream"],
  "/metal.js": ["games/metal.js", "text/javascript; charset=utf-8"],
  "/sparring.js": ["games/sparring.js", "text/javascript; charset=utf-8"],
};
for (const who of ["cast", "barnaby", "brick", "dot", "finn", "mayor", "volt", "zara"]) PARTY_PAGES[`/dunk-${who}.webp`] = [`games/dunk-${who}.webp`, "image/webp"];   // who sits over the tank
// The games a friend can play on their phone (the same ones as in party.js), and the pictures of each. Every program and picture is
// listed here by its whole name and gets one address of its own above; nothing is looked up from what a guest asks for.
const PARTY_GAMES = {
  pool: "table glow", bowling: "base glow mask near", darts: "base glow mask", hoops: "base glow mask", skee: "base glow mask near",
  archery: "base glow mask near0 near1 near2 near3",
  axe: "base glow mask near nearbig neon-base neon-glow neon-mask neon-near neon-nearbig",
  boxing: "heavy-base heavy-glow machine-base machine-glow speed-base speed-glow",
  claw: "base glow mask near refl diner-base diner-glow diner-mask diner-near diner-refl sea-base sea-glow sea-mask sea-near sea-refl space-base space-glow space-mask space-near space-refl spooky-base spooky-glow spooky-mask spooky-near spooky-refl",
  cornhole: "base glow mask near", curling: "base glow mask near",
  derby: "bat-base bat-glow bat-mask field-base field-glow field-mask",
  discgolf: "1-base 1-glow 1-near 2-base 2-glow 2-near 3-base 3-glow 3-near 4-base 4-glow 4-near 5-base 5-glow 5-near 6-base 6-glow 6-near",
  dunk: "base glow mask",
  foosball: "bar-base bar-glow bar-lit0 bar-lit1 cafe-base cafe-glow cafe-lit0 cafe-lit1 neon-base neon-glow neon-lit0 neon-lit1",
  hill: "", horseshoes: "base glow near booth-base booth-glow", penalty: "base glow mask",
  pinball: "base glow lit mask near cove-base cove-glow cove-lit cove-mask cove-near horizon-base horizon-glow horizon-lit horizon-mask horizon-near",
  plinko: "base glow mask near", pusher: "base glow mask near refl pier-base pier-glow pier-mask pier-near pier-refl",
  range: "field-base field-glow field-mask tee-base tee-glow tee-mask", shootout: "base glow goal mask near",
  shuffle: "base glow mask near beach-base beach-glow beach-mask beach-near club-base club-glow club-mask club-near library-base library-glow library-mask library-near lodge-base lodge-glow lodge-mask lodge-near",
  striker: "base glow lit mask", tennis: "clay-base clay-glow grass-base grass-glow hard-base hard-glow",
};
const PARTY_PARTS = { hill: ["hill-kit", "hill-road", "hill-cars", "hill-art", "hill-garage"], pinball: ["pinball-horizon", "pinball-cove"] };   // games of more than one file
for (const [id, pics] of Object.entries(PARTY_GAMES)) {
  for (const f of [id, ...(PARTY_PARTS[id] || [])]) PARTY_PAGES[`/${f}.js`] = [`games/${f}.js`, "text/javascript; charset=utf-8"];
  for (const n of pics.split(" ").filter(Boolean)) PARTY_PAGES[`/${id}-${n}.jpg`] = [`games/${id}-${n}.jpg`, "image/jpeg"];
}
const SAFE = {
  "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY",
  "cross-origin-resource-policy": "same-origin",
  "content-security-policy": "default-src 'self'; img-src 'self' data:; connect-src 'self' ws:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const extOf = (name) => (/\.([^.\\/]+)$/.exec(name)?.[1] || "").toLowerCase();
const tell = (msg) => Deno.stdout.writeSync(new TextEncoder().encode(JSON.stringify(msg) + "\n"));
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { ...SAFE, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const sha = async (text) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

// ---------- this computer's addresses at home ----------
const isHome = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function homeAddresses() {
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
  try { return Object.entries(JSON.parse(JSON.parse(Deno.readTextFileSync(inPlayer("state.json")))["musicPlayer.v1"]).likes || {}).filter((x) => x[1]).map((x) => x[0]); } catch { return []; }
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
const people = () => party ? [...party.guests.values()].map((g) => ({ id: g.id, name: g.name, color: g.color, here: g.socks.size > 0 })) : [];
const crowd = () => tell({ type: "crowd", guests: people() });
const guestToken = (req) => new RegExp(`(?:^|;\\s*)${GUEST}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get("cookie") || "")?.[1];
async function guestOf(req) { const t = party && guestToken(req); return t ? party.guests.get(await sha(t)) : undefined; }
function partySet(m) {
  if (!m.on) { if (party) for (const g of party.guests.values()) for (const w of g.socks) { say(w, { t: "bye", why: "The party is over." }); try { w.close(); } catch { /* closed */ } } party = null; return; }
  if (!party) party = { secret: m.secret, code: m.code, wrong: 0, until: 0, guests: new Map(), state: null, view: "" };
}
const say = (w, m) => { try { if (w.readyState === 1) w.send(JSON.stringify(m)); } catch { /* gone */ } };
function stateFor(g) {   // the same for everyone, except what they voted for themselves
  const s = party.state; if (!s) return { t: "state", wait: true };
  return { t: "state", ...s, list: (s.list || []).map(({ ids, byId, ...x }) => ({ ...x, mine: (ids || []).includes(g.id), own: byId === g.id })), pool: s.pool ? { wait: !!s.pool.wait, mine: s.pool.who === g.id, busy: !!s.pool.who, game: s.pool.game, play: s.pool.play } : null, skip: s.skip ? { n: s.skip.n, need: s.skip.need, mine: (s.skip.ids || []).includes(g.id) } : null, here: people().filter((p) => p.here).length };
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
const unit = (v) => Math.max(0, Math.min(1, Number(v) || 0));
// What a friend's phone may say in each game. A message is made anew from these: only the fields named here, numbers held to a range,
// words from a list. So whatever a stranger's phone sends, the player window only ever gets something the game could have sent.
const num = (lo, hi) => (v) => Math.max(lo, Math.min(hi, Number(v) || 0)), whole = (lo, hi) => (v) => Math.trunc(num(lo, hi)(v)), flag = (v) => !!v;
const word = (...list) => (v) => list.includes(v) ? v : list[0], maybe = (f) => (v) => v == null ? null : f(v);
const opt = (f) => (v) => v == null ? undefined : f(v), many = (max, f) => (v) => (Array.isArray(v) ? v : []).slice(0, max).map((x) => f(x)), row = (...f) => (v) => f.map((g, i) => g(Array.isArray(v) ? v[i] : 0));
const box = (shape) => (v) => Object.fromEntries(Object.entries(shape).map(([k, f]) => [k, f(v && typeof v === "object" ? v[k] : undefined)]));
const three = (lo, hi) => row(num(lo, hi), num(lo, hi), num(lo, hi)), flag01 = (v) => v ? 1 : 0, turn = whole(0, 9999), seed = whole(0, 2147483647), side = num(-1, 1);
const light = (v) => typeof v === "string" && /^[a-zA-Z]{1,12}\d?$/.test(v) ? v : "";   // the name of a lamp on the pinball table
const GUEST_SAYS = {
  pool: { aim: box({ a: num(-9, 9), p: num(0, 1), x: side, y: side }), shot: box({ s: box({ a: num(-9, 9), p: num(0, 1), sx: side, sy: side }), st: maybe(box({ b: many(1, (v) => Array.isArray(v) ? [side(v[0]), side(v[1]), ...(v[2] ? [num(.02, .07)(v[2])] : [])] : 0) })) }) },
  bowling: { shot: box({ s: box({ a: num(-9, 9), p: num(0, 1), sx: side, sy: side }) }) },
  darts: { shot: box({ s: box({ a: num(-9, 9), p: num(0, 1), sx: side, sy: side }) }) },
  hoops: { shot: box({ s: box({ i: whole(0, 9), x: side, y: num(0, 4) }) }), score: box({ n: whole(0, 999), m: whole(0, 999), i: whole(0, 1) }), hspot: box({ sp: whole(0, 4), sw: flag }), hres: box({ ok: flag }) },
  skee: { shot: box({ s: box({ x0: side, vx: side, v0: num(0, 12) }) }) },
  archery: { hit: box({ r: box({ i: whole(0, 4), u: num(-4, 4), v: num(-4, 4), t: num(.2, 2), pts: whole(0, 10), x: flag, off: flag, beat: flag, hit: opt(word("", "snack", "hat", "head", "body", "arm", "leg")), lx: opt(num(-2, 2)), lz: opt(num(0, 4)) }) }) },
  axe: { hit: box({ r: box({ x: num(-1.4, 1.4), z: num(-1.1, 1.2), n: num(.3, 3), d: num(0, 10), L: num(1, 8), stick: whole(0, 2), pts: whole(0, 7), kill: flag, call: flag, off: flag, ring: whole(0, 5), T: num(.15, 1) }) }) },
  boxing: { fist: box({ h: whole(0, 1), high: flag, big: flag }), mv: box({ d: word("l", "r", "d") }), hit: box({ h: whole(0, 1), p: word("speed", "jab", "cross", "lh", "rh", "up"), q: whole(0, 2) }), done: box({ pts: whole(0, 20000) }), punch: box({ pts: whole(0, 999), beat: flag }) },
  claw: { claw: box({ x: side, y: side }), drop: box({ d: box({ x: side, y: side, vx: num(-3, 3), vy: num(-3, 3), ox: side, oy: side, ovx: num(-9, 9), ovy: num(-9, 9), seed, gold: flag }) }),
    rest: box({ heap: many(60, row(whole(0, 99), num(0, .2), num(-2, 2), num(-2, 2), num(0, 3), side, side, side, side, flag)), won: many(60, whole(0, 99)) }),
    see: box({ c: row(side, side, side, side, num(0, 2), num(0, 2), whole(-1, 99), flag01, whole(-1, 2)), b: many(60, row(whole(0, 99), whole(0, 99), num(-2, 2), num(-2, 2), num(-2, 3), side, side, side, side, flag01, num(0, .2), num(0, 1))), t: whole(0, 999), l: whole(0, 99999) }) },
  cornhole: { shot: box({ s: box({ x0: side, aim: num(-1.6, 1.6), L: num(0, 30), spin: num(-20, 20) }) }) },
  curling: { throw: box({ r: box({ v: num(3, 8), xt: num(-2.6, 2.6), s: side }) }), sw: box({ v: num(0, 1.3) }), rest: box({ st: many(16, row(num(-3, 3), num(-1, 27), whole(0, 1), whole(0, 1))) }) },
  derby: { pitch: box({ p: box({ k: whole(0, 3), s: num(15, 50), T: row(num(-.8, .8), num(.1, 1.6)), br: row(num(-.6, .6), num(-.6, .8)), tf: num(.3, 1.3), bonus: flag, lead: num(.6, 4) }), n: turn }),
    res: box({ out: box({ h: maybe(box({ v: num(0, 70), la: num(-40, 85), phi: num(-120, 120) })), miss: flag, e: side, d: num(-.6, .6) }), n: turn }) },
  discgolf: { throw: box({ p: box({ a: num(-9, 9), v: num(1, 30), bank: num(-.8, .8), d: whole(0, 2), w: row(num(-12, 12), num(-12, 12)), seed }) }) },
  dunk: { throw: box({ s: box({ v: three(-60, 60), g: num(.2, 20), w: num(-20, 20), r: num(.01, 1) }) }), res: box({ r: box({ hit: flag, bull: flag, near: flag, held: flag, pts: whole(0, 200), dbl: flag }) }) },
  foosball: { in: box({ s: row(side, side, side, side) }), kick: box({ r: whole(0, 3), w: num(0, 75), y: num(-2, 2), p: flag, lift: flag }) },
  hill: { car: box({ x: num(-999, 1e6), y: num(-9999, 9999), a: num(-999, 999), f: num(0, 1), d: whole(0, 1e6), fin: num(0, 9999), out: flag, cr: flag, v: word("rattler", "hornet", "ox", "hightop", "frost", "crab"), ck: whole(0, 5), fl: flag }) },
  horseshoes: { shot: box({ s: box({ x0: side, aim: num(-1.6, 1.6), L: num(0, 40), turn: num(-4, 4), flip: flag }) }) },
  penalty: { shot: box({ s: box({ x: num(-6, 6), z: num(.11, 4), v: num(8, 34), c: num(-8, 8), w: num(-6, 6) }), n: turn }), dive: box({ d: box({ x: num(-4, 4), z: num(0, 2.6), rel: maybe(num(-3, 2)) }), n: turn }) },
  pinball: { pos: box({ b: many(5, three(-1, 2)), c: maybe(row(side, num(-1, 2))), f: row(whole(0, 1), whole(0, 1)), t: many(12, flag), q: (v) => typeof v === "string" && /^[01]{1,80}$/.test(v) ? v : 0, w: whole(0, 99), h: maybe(row(...Array(8).fill(num(-9, 99)))), s: num(0, 1e9), d: flag, l: many(16, light) }), ball: box({ i: whole(0, 1), score: num(0, 1e9), ball: whole(0, 9) }) },
  plinko: { drop: box({ i: whole(0, 1), x: side, seed }), got: box({ i: whole(0, 1), pts: whole(-100, 300), x: whole(1, 3) }) },
  pusher: { aim: box({ x: side }), drop: box({ x: side }), rest: box({ cab: box({ b: many(380, row(whole(0, 99), side, side, num(0, 3), num(-999, 999))), ph: num(0, 1), t: num(0, 1e6), w: num(0, 20), d: num(0, 20) }), tot: row(whole(0, 99999), whole(0, 99999), whole(0, 99999)) }) },
  range: { shot: box({ shot: box({ v: num(0, 90), la: num(-10, 70), d: num(-30, 30), tilt: num(-1.5, 1.5), spin: num(0, 12000), c: whole(0, 2) }), q: word("pure", "thin", "fat", "top", "chunk"), e: num(0, 1), drop: flag, n: turn }), res: box({ v: num(0, 9999), p: row(num(-70, 70), num(-10, 400)), n: turn }) },
  shootout: { sk: box({ x: num(-6, 6), y: num(-30, 2), w: num(0, 1), n: turn }), shot: box({ s: box({ x: num(-4, 4), z: num(0, 3), v: num(5, 40), kind: word("wrist", "slap"), p0: three(-30, 8) }), n: turn }), gk: box({ x: num(-1.6, 1.6), bf: whole(0, 1), n: turn }),
    poke: box({ to: row(num(-8, 8), num(-30, 2)), n: turn }), poked: box({ n: turn }), res: box({ r: word("s", "g", "p", "o", "w", "k", "t"), held: flag, n: turn }) },
  shuffle: { throw: box({ r: box({ v: num(.3, 6), xt: num(-.5, .5) }) }), rest: box({ st: many(16, row(side, num(-.3, 9), whole(0, 1))) }) },
  striker: { hit: box({ r: box({ x: side, tx: side, k: num(0, 1.12), pts: whole(0, 135), bell: flag, beat: flag }) }) },
  tennis: { pos: box({ x: num(-9, 9), y: num(-7, 30) }), hit: box({ p: three(-30, 40), v: three(-80, 80), w: three(-600, 600), kind: word("drive", "top", "slice", "lob", "drop", "smash", "volley", "serve"), serve: flag, n: turn }),
    pt: box({ w: whole(0, 1), n: turn, why: word("", "Net", "Out", "Short", "Ace!", "Double fault", "Missed") }), fault: box({ n: turn, why: word("Fault", "Net") }) },
};
const SAY_MOST = 16_000;   // the longest thing a guest's phone has to say: where every coin and prize of a machine lies
function guestSays(g, w, m) {
  const now = Date.now(), soon = (k, ms) => { if (now - (g.at[k] || 0) < ms) return true; g.at[k] = now; return false; }, act = (x) => tell({ type: "guest", id: g.id, name: g.name, color: g.color, ...x });
  if (m.t === "aim") { if (!soon("aim", 70)) act({ do: "aim", x: unit(m.x), y: unit(m.y), on: !!m.on }); }
  else if (m.t === "fire") {
    if (soon("fire", 1100)) return; let last = 0;
    const pts = (Array.isArray(m.pts) ? m.pts : []).slice(0, 60).map((p) => Array.isArray(p) ? [unit(p[0]), unit(p[1]), last = Math.max(last, Math.min(1800, Math.round(Number(p[2]) || 0)))] : null).filter(Boolean); if (pts.length) act({ do: "fire", pts });
  } else if (m.t === "vote") { if (!soon("vote", 220) && songs.has(String(m.k))) act({ do: "vote", k: String(m.k), on: !!m.on }); }
  else if (m.t === "skip") { if (!soon("skip", 500)) act({ do: "skip", on: !!m.on }); }
  else if (m.t === "pool" && m.m && typeof m.m === "object") {   // the other player of a game
    const k = String(m.m.k); if (k === "join" || k === "end") { if (!soon("pool-" + k, 250)) act({ do: "pool", k }); return; }
    // everything else only from the one friend who's playing, only what that game knows (GUEST_SAYS), and not faster than anyone plays
    const p = party.state?.pool, says = p && p.who === g.id && Object.hasOwn(GUEST_SAYS, p.game) ? GUEST_SAYS[p.game] : null; if (!says || !Object.hasOwn(says, k)) return;
    g.left = Math.min(120, (g.left ?? 120) + (now - (g.at.play || now)) * .05); g.at.play = now; if (g.left < 1) return; g.left--;
    act({ do: "pool", k, ...says[k](m.m) });
  } else if (m.t === "name") { const n = guestName(m.name); if (n && !soon("name", 1500)) { g.name = n; say(w, { t: "me", id: g.id, name: g.name, color: g.color }); crowd(); } }
  else if (m.t === "find") {
    if (soon("find", 90)) return; loadSongs(); const plain = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, ""), words = plain(String(m.q || "").slice(0, 60)).split(/\s+/).filter(Boolean), out = [];
    for (const [k, t] of songs) { const n = names.get(k) || [], title = n[0] || t.t || "Untitled", artist = n[1] || t.a || ""; const hay = plain(`${title} ${artist}`); if (words.every((x) => hay.includes(x))) out.push({ k, t: title, a: artist, c: t.c ? 1 : 0, s: words.length ? hay.indexOf(words[0]) : Math.random() }); if (words.length && out.length > 400) break; }
    say(w, { t: "found", n: m.n, list: out.sort((a, b) => a.s - b.s).slice(0, 40).map(({ s: _, ...x }) => x) });
  }
}
async function partySocket(req) {
  const g = await guestOf(req); if (!g) return json({ error: "not in the party" }, 401);
  if (req.headers.get("origin") !== `http://${req.headers.get("host")}` || g.socks.size > 3) return json({ error: "forbidden" }, 403);
  const { socket: w, response } = Deno.upgradeWebSocket(req, { idleTimeout: 40 });
  w.onopen = () => { g.socks.add(w); say(w, { t: "me", id: g.id, name: g.name, color: g.color }); say(w, stateFor(g)); if (party?.view) say(w, { t: "view", jpg: party.view }); crowd(); shout(); };
  w.onmessage = (e) => { if (typeof e.data !== "string" || e.data.length > SAY_MOST || !party || ![...party.guests.values()].includes(g)) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === "object") guestSays(g, w, m); };
  w.onclose = w.onerror = () => { if (!g.socks.delete(w)) return; tell({ type: "guest", id: g.id, name: g.name, color: g.color, do: "aim", on: false, x: 0, y: 0 }); if (party) { crowd(); shout(); } };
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
    port: PORT, hostname: "0.0.0.0", onListen: () => tell({ type: "ready" }),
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
    else if (m.type === "kick") { if (party) for (const [h, g] of party.guests) if (g.id === m.id) { for (const w of g.socks) { say(w, { t: "bye", why: "You were taken off the party." }); try { w.close(); } catch { /* closed */ } } party.guests.delete(h); crowd(); } }
    else if (m.type === "shared") { names = new Map(m.names.map(([k, ...rest]) => [k, rest])); lists = m.lists; shared++; }
  }
}
Deno.exit(0);
