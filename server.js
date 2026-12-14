// Loudbox helper.
// Serves the player, your Music folder and your Videos folder (under /_videos/) to this
// computer only (127.0.0.1), and runs downloads, video conversions and library updates when
// the player asks. Started by the "Loudbox" shortcut; it closes itself about a minute
// after the last player window is closed.
//
//   deno run --allow-net=127.0.0.1:43117 --allow-read --allow-write=<Music folder>,<Videos folder> --allow-run --allow-env server.js [--open] [--stay]
// Runs on Windows, macOS and Linux. Windows-only extras (volume-button skips, the taskbar identity) are skipped elsewhere.
//   --open  open the player window (if the helper is already running, just open the window)
//   --stay  don't close when the player window is closed (for testing)
//   --videos=<folder>  the Videos folder, when it isn't next to the Music folder (the installer sets it)
// MUSIC_PLAYER_PORT changes the port, for testing a second copy (allow-net must match).

const WIN = Deno.build.os === "windows", MAC = Deno.build.os === "darwin";
const SEP = WIN ? "\\" : "/", EXE = WIN ? ".exe" : "";
const HOME = Deno.env.get(WIN ? "USERPROFILE" : "HOME") || "";
const PORT = +(Deno.env.get("MUSIC_PLAYER_PORT") || 43117);
const HOST = "127.0.0.1";
const ORIGIN = `http://${HOST}:${PORT}`;
const PLAYER_DIR = import.meta.dirname;
const MUSIC_DIR = PLAYER_DIR.replace(/[\\/][^\\/]+$/, "");
const VIDEOS_ARG = Deno.args.find((a) => a.startsWith("--videos="));
const VIDEOS_DIR = VIDEOS_ARG ? VIDEOS_ARG.slice(9).replace(/[\\/]+$/, "") : MUSIC_DIR.replace(/[\\/][^\\/]+$/, "") + SEP + (MAC ? "Movies" : "Videos");
const VIDEO_URL = "/_videos/";
// yt-dlp, ffmpeg, ffprobe and deno: the player's own tools folder (made by the installer), else the
// ytdlp-tools folder in Downloads, else whatever is on PATH.
const TOOL_DIRS = [`${PLAYER_DIR}${SEP}tools`, `${HOME}${SEP}Downloads${SEP}ytdlp-tools`];
const TOOLKIT = TOOL_DIRS.find((d) => exists(`${d}${SEP}yt-dlp${EXE}`)) || TOOL_DIRS[0];
const EDGE_PATHS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
];
const IDLE_EXIT_MS = 75_000;
const args = new Set(Deno.args);

const TYPES = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8", txt: "text/plain; charset=utf-8", svg: "image/svg+xml",
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", ico: "image/x-icon",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", opus: "audio/ogg", ogg: "audio/ogg",
  flac: "audio/flac", wav: "audio/wav",
  // .mov is nearly always MP4 inside; labelled as MP4, Edge plays it
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", webm: "video/webm", mkv: "video/x-matroska",
  vtt: "text/vtt; charset=utf-8", srt: "text/plain; charset=utf-8",
  woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf",
};

function exists(p) { try { Deno.statSync(p); return true; } catch { return false; } }
function tool(name) {
  name = name.replace(/\.exe$/, "") + EXE;   // callers name the Windows file; elsewhere it has no .exe
  const p = `${TOOLKIT}${SEP}${name}`;
  return exists(p) ? p : name; // fall back to PATH
}

// Returns once Edge's launcher has handed the window over (at most 8 s). A copy of the helper that
// only opens a window and then exits must wait for this: exiting right away under the headless
// console took the half-started launcher down with it, so the shortcut opened nothing.
const MAC_BROWSERS = ["Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium", "Vivaldi"]
  .flatMap((n) => [`/Applications/${n}.app/Contents/MacOS/${n}`, `${HOME}/Applications/${n}.app/Contents/MacOS/${n}`]);
const LINUX_BROWSERS = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable", "brave-browser", "vivaldi"];
function onPath(name) {
  for (const dir of (Deno.env.get("PATH") || "").split(":")) if (dir && exists(`${dir}/${name}`)) return `${dir}/${name}`;
  return null;
}
function appBrowser() {
  if (WIN) return EDGE_PATHS.find(exists);
  if (MAC) return MAC_BROWSERS.find(exists);
  for (const n of LINUX_BROWSERS) { const p = onPath(n); if (p) return p; }
  return null;
}
async function openWindow() {
  const app = appBrowser();
  const url = `${ORIGIN}/Player/`;
  const quiet = { stdin: "null", stdout: "null", stderr: "null" };
  const cmd = app
    ? new Deno.Command(app, { args: [`--app=${url}`, "--window-size=1280,820"], ...quiet })
    : WIN ? new Deno.Command("cmd.exe", { args: ["/c", "start", "", url], ...quiet })
    : new Deno.Command(MAC ? "open" : "xdg-open", { args: [url], ...quiet });
  const child = cmd.spawn();
  await Promise.race([child.status, new Promise((r) => setTimeout(r, 8000))]);
}

async function alreadyRunning() {
  try {
    const r = await fetch(`${ORIGIN}/api/ping`, { headers: { "x-music-player": "1" }, signal: AbortSignal.timeout(1000) });
    await r.body?.cancel();
    return r.ok;
  } catch { return false; }
}

// ---------- static files ----------
function resolvePath(urlPath, base = MUSIC_DIR) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (p.includes("\0") || p.includes("\\") || (WIN && p.includes(":"))) return null;
  const parts = p.split("/").filter(Boolean);
  if (parts.some((s) => s === ".." || s === ".")) return null;
  return base + SEP + parts.join(SEP);
}

async function serveFile(req, path, allowIndex = true) {
  let info;
  try { info = await Deno.stat(path); } catch { return new Response("Not found", { status: 404 }); }
  if (info.isDirectory) {
    if (!allowIndex) return new Response("Not found", { status: 404 });
    const index = path.replace(/[\\/]$/, "") + SEP + "index.html";
    if (!exists(index)) return new Response("Not found", { status: 404 });
    if (!new URL(req.url).pathname.endsWith("/")) return Response.redirect(`${ORIGIN}${new URL(req.url).pathname}/`, 302);
    path = index; info = await Deno.stat(path);
  }
  const type = TYPES[path.split(".").pop().toLowerCase()] || "application/octet-stream";
  const size = info.size;
  const headers = { "content-type": type, "accept-ranges": "bytes", "cache-control": "no-cache", "x-content-type-options": "nosniff" };
  if (req.method === "HEAD") return new Response(null, { headers: { ...headers, "content-length": String(size) } });
  const range = req.headers.get("range");
  const file = await Deno.open(path);
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let start = m && m[1] ? +m[1] : 0;
    let end = m && m[2] ? +m[2] : size - 1;
    if (m && !m[1] && m[2]) { start = Math.max(0, size - +m[2]); end = size - 1; }
    if (start >= size || start > end) { file.close(); return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } }); }
    end = Math.min(end, size - 1);
    await file.seek(start, Deno.SeekMode.Start);
    let remaining = end - start + 1;
    const body = file.readable.pipeThrough(new TransformStream({
      transform(chunk, ctl) {
        if (remaining <= 0) return;
        const c = chunk.subarray(0, remaining);
        remaining -= c.length;
        ctl.enqueue(c);
        if (remaining <= 0) ctl.terminate();
      },
    }));
    return new Response(body, { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) } });
  }
  return new Response(file.readable, { headers: { ...headers, "content-length": String(size) } });
}

// ---------- log ----------
const LOG_FILE = `${PLAYER_DIR}${SEP}helper.log`;
function log(msg) {
  try { Deno.writeTextFileSync(LOG_FILE, `${new Date().toISOString()} ${msg}\n`, { append: true }); } catch { /* can't log */ }
}

// ---------- keeping the helper open while a player window is ----------
// Each player window holds GET /api/alive open. The helper writes to it every 15 s, so a
// closed window is noticed within seconds, and a sleeping or throttled window still counts.
// The same connection carries volume-button skips to the window ("key next" / "key prev").
let aliveConns = 0;
const aliveSinks = new Map();   // window id -> push(line)
function aliveStream(id) {
  const enc = new TextEncoder();
  let timer = 0, open = true;
  const close = () => {
    if (!open) return;
    open = false; clearInterval(timer); aliveConns--; lastPing = Date.now();
    aliveSinks.delete(id); armedWindows.delete(id); syncVolumeKeys();
  };
  return new Response(new ReadableStream({
    start(ctl) {
      aliveConns++;
      aliveSinks.set(id, (line) => { try { ctl.enqueue(enc.encode(line + "\n")); } catch { close(); } });
      ctl.enqueue(enc.encode("ok\n"));
      // a file opened with Loudbox before this window was ready
      for (const o of pendingOpen.splice(0)) ctl.enqueue(enc.encode(`open ${JSON.stringify(o)}\n`));
      timer = setInterval(() => { try { ctl.enqueue(enc.encode(".\n")); } catch { close(); } }, 15_000);
    },
    cancel: close,
  }), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

// ---------- files opened with Loudbox ----------
// "Open with → Loudbox" on a video anywhere on this computer (Downloads, a USB drive): Loudbox.exe sends
// the path here. Only files opened this way are served, under /_open/<id>/<name>, and the newest player
// window is told to play it (or the next window to open, if none is open yet).
const OPEN_EXTS = ["mp4", "m4v", "mov", "webm", "mkv", "ogv"];
const opened = new Map();   // id -> path
let pendingOpen = [];
async function openFile(p) {
  p = String(p || "");
  const ext = p.split(".").pop().toLowerCase();
  if (!OPEN_EXTS.includes(ext)) return { ok: false, message: "Loudbox opens video files (MP4, MOV, WebM, MKV)." };
  let info;
  try { info = await Deno.stat(p); } catch { return { ok: false, message: "That file isn't there anymore." }; }
  if (!info.isFile) return { ok: false, message: "That isn't a file." };
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p.toLowerCase()));
  const id = Array.from(new Uint8Array(h).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  opened.set(id, p);
  const name = p.split(/[\\/]/).pop();
  const o = { id: "open:" + id, url: `/_open/${id}/${encodeURIComponent(name)}`, name, size: info.size, added: Math.floor((info.mtime?.getTime() || Date.now()) / 1000) };
  const sinks = [...aliveSinks.values()];
  if (sinks.length) sinks[sinks.length - 1](`open ${JSON.stringify(o)}`);
  else { pendingOpen.push(o); pendingOpen = pendingOpen.slice(-1); }
  return { ok: true, sent: sinks.length > 0 };
}

// ---------- volume buttons ----------
// volume-keys.ps1 watches the Windows volume. Headphone volume buttons only change that volume,
// so a quick double press is the one way to see them. It reports a double press only while a
// window is "armed" (music or a video playing, and the setting on), and then puts the volume back.
const armedWindows = new Set();
let volKeys = null, volKeysArmed = null, volKeysFails = 0;
function startVolumeKeys() {
  if (volKeys || Deno.build.os !== "windows" || volKeysFails >= 3) return;
  try {
    const child = new Deno.Command("powershell.exe", {
      args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", `${PLAYER_DIR}${SEP}volume-keys.ps1`],
      stdin: "piped", stdout: "piped", stderr: "piped",
    }).spawn();
    volKeys = { child, stdin: child.stdin.getWriter() };
    volKeysArmed = null;
    const started = Date.now();
    pump(child.stdout, (line) => {
      const what = line.trim();
      if (what !== "next" && what !== "prev") return;
      for (const id of armedWindows) aliveSinks.get(id)?.(`key ${what}`);
    }).catch(() => {});
    let err = "";
    pump(child.stderr, (line) => { if (err.length < 500) err += line + " "; }).catch(() => {});
    child.status.then((s) => {
      volKeys = null;
      if (s.code !== 0 && !shuttingDown) log(`volume buttons stopped (${s.code}): ${err.trim()}`);
      // ran for a while = a fluke, so start it again; keeps failing at once = give up
      volKeysFails = Date.now() - started > 60_000 ? 0 : volKeysFails + 1;
      if (armedWindows.size) setTimeout(syncVolumeKeys, 2000);
    });
  } catch (e) {
    volKeysFails++;
    log(`couldn't watch the volume buttons: ${e?.message || e}`);
  }
}
let shuttingDown = false;
function syncVolumeKeys() {
  const want = armedWindows.size > 0;
  if (want) startVolumeKeys();
  if (!volKeys || volKeysArmed === want) return;
  volKeysArmed = want;
  volKeys.stdin.write(new TextEncoder().encode(want ? "1\n" : "0\n")).catch(() => {});
}
globalThis.addEventListener("unload", () => { shuttingDown = true; try { volKeys?.child.kill(); } catch { /* gone */ } try { awake?.kill(); } catch { /* gone */ } });

// ---------- keeping the screen on ----------
// The player asks for this while music plays with its controls hidden (or whenever music plays, if that is the
// setting) and its window isn't allowed to ask the system itself. A small child process tells the system the
// display is in use for as long as it runs. It can't outlive the helper: on Windows and Linux it ends when its
// input closes, on a Mac it watches the helper's process. The player asks again every half minute; if it
// stops asking (closed, crashed, music paused), the hold lapses by itself.
let awake = null, awakeUntil = 0, awakeTimer = 0, awakeFails = 0;
function awakeOff() {
  awakeUntil = 0;
  if (awakeTimer) { clearInterval(awakeTimer); awakeTimer = 0; }
  const a = awake; awake = null;
  if (a) { try { a.kill(); } catch { /* gone */ } }
}
function awakeOn() {
  awakeUntil = Date.now() + 75_000;
  if (!awakeTimer) awakeTimer = setInterval(() => { if (Date.now() > awakeUntil) awakeOff(); }, 5000);
  if (awake) return true;
  if (awakeFails >= 3) return false;
  try {
    const quiet = { stdin: "piped", stdout: "null", stderr: "null" }, started = Date.now();
    // 2147483650 = "continuous" + "display required"; then wait until the input closes
    const ps = "$t = Add-Type -PassThru -Name Awake -Namespace Loudbox -MemberDefinition '[DllImport(\"kernel32.dll\")] public static extern uint SetThreadExecutionState(uint f);'; [void]$t::SetThreadExecutionState(2147483650); [void][Console]::In.ReadLine()";
    const utf16 = new Uint8Array(ps.length * 2); for (let i = 0; i < ps.length; i++) { utf16[i * 2] = ps.charCodeAt(i) & 255; utf16[i * 2 + 1] = ps.charCodeAt(i) >> 8; }
    const child = WIN ? new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-EncodedCommand", btoa(String.fromCharCode(...utf16))], ...quiet }).spawn()
      : MAC ? new Deno.Command("caffeinate", { args: ["-d", "-w", String(Deno.pid)], ...quiet }).spawn()
      : new Deno.Command("systemd-inhibit", { args: ["--what=idle", "--who=Loudbox", "--why=Music is playing", "cat"], ...quiet }).spawn();
    awake = child;
    child.status.then(() => {
      if (awake !== child) return;   // let go on purpose
      awake = null; awakeFails = Date.now() - started > 20_000 ? 0 : awakeFails + 1;
      if (awakeFails >= 3 && !shuttingDown) log("couldn't keep the screen on: the system turned the request down");
    }).catch(() => {});
    return true;
  } catch (e) {
    awakeFails++;
    log(`couldn't keep the screen on: ${e?.message || e}`);
    return false;
  }
}

// ---------- jobs (one at a time) ----------
let job = null;
let lastPing = Date.now();

function jobView() {
  if (!job) return null;
  const { proc, ...rest } = job;
  return { ...rest, lines: job.lines.slice(-40) };
}

async function pump(stream, onLine) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    const parts = buf.split(/\r\n|\n|\r/);
    buf = parts.pop();
    for (const line of parts) if (line.trim()) onLine(line);
  }
  if (buf.trim()) onLine(buf);
}

// The toolkit goes first on PATH so yt-dlp finds deno and ffmpeg even if the user PATH changes.
function childEnv() {
  return { PATH: `${TOOLKIT}${WIN ? ";" : ":"}${Deno.env.get("PATH") || ""}`, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
}

async function run(cmd, cmdArgs, onLine) {
  const child = new Deno.Command(cmd, {
    args: cmdArgs, stdout: "piped", stderr: "piped", stdin: "null", env: childEnv(),
  }).spawn();
  job.proc = child;
  await Promise.all([pump(child.stdout, onLine), pump(child.stderr, onLine)]);
  const status = await child.status;
  job.proc = null;
  return status.code;
}

function logLine(line) {
  job.lines.push(line);
  if (job.lines.length > 400) job.lines.splice(0, job.lines.length - 400);
}

function ytdlpLine(line) {
  if (line.startsWith("NOW\t")) {
    const [, idx, total, title] = line.split("\t");
    job.current = title; job.percent = 0;
    if (idx && total && idx !== "NA" && total !== "NA") { job.index = +idx; job.total = +total; }
    return;
  }
  if (line.startsWith("PCT")) { const m = /([\d.]+)%/.exec(line); if (m) job.percent = +m[1]; return; }
  if (line.startsWith("ADDED\t")) { job.added.push(line.slice(6)); return; }
  if (/^ERROR:/.test(line)) { job.skipped++; job.lastError = line; logLine(line); return; }
  if (/has already been recorded in the archive/.test(line)) { job.alreadyHad++; return; }
  logLine(line);
}

async function rebuildLibrary(withDownloads) {
  job.step = withDownloads ? "Checking playlists and updating the library" : "Updating the library";
  const onLine = (line) => {
    const m = /^\s+\+ (.+)$/.exec(line);
    if (m) { job.added.push(m[1]); return; }
    logLine(line);
  };
  if (WIN && Deno.env.get("LOUDBOX_SCAN") !== "js") {   // LOUDBOX_SCAN=js tries the macOS/Linux scanner on Windows
    const psArgs = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", `${PLAYER_DIR}${SEP}build-library.ps1`];
    if (!withDownloads) psArgs.push("-SkipDownloads");
    return await run("powershell.exe", psArgs, onLine);
  }
  const a = ["run", "--no-prompt", "--allow-read", `--allow-write=${MUSIC_DIR}`, "--allow-run", "--allow-env", "--allow-net=i.ytimg.com", `${PLAYER_DIR}${SEP}scan-library.js`];
  if (!withDownloads) a.push("--skip-downloads");
  return await run(Deno.execPath(), a, onLine);
}

function startJob(kind, label, work) {
  job = {
    id: crypto.randomUUID(), kind, label, state: "running", step: "", current: "", percent: 0,
    index: 0, total: 0, added: [], skipped: 0, alreadyHad: 0, lastError: "", lines: [], message: "",
    started: Date.now(), proc: null, cancelled: false,
  };
  const me = job;
  work(me).then((msg) => {
    if (me.cancelled) { me.state = "cancelled"; me.message = "Stopped. Songs that finished downloading were kept."; }
    else { me.state = "done"; me.message = msg; }
  }).catch((err) => {
    me.state = me.cancelled ? "cancelled" : "failed";
    me.message = me.cancelled ? "Stopped. Songs that finished downloading were kept." : `Something went wrong: ${err.message}`;
  }).finally(() => { me.proc = null; me.finished = Date.now(); });
  return me;
}

function cleanFolderName(name) {
  const s = String(name || "").replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 80);
  if (!s || s.startsWith(".") || s.toLowerCase() === "player") return null;
  return s;
}

function isPlaylistUrl(u) {
  try { const url = new URL(u); return url.searchParams.has("list") && !url.searchParams.has("v") && !/youtu\.be$/.test(url.hostname); }
  catch { return false; }
}

// yt-dlp's output is UTF-8 here, but its error messages can come out in the Windows code page.
function decode(bytes) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return new TextDecoder("windows-1252").decode(bytes); }
}

// Turns a yt-dlp error line into something a person can act on.
function friendly(errLine) {
  const e = String(errLine || "").replace(/^ERROR:\s*(\[[^\]]+\]\s*)?/, "").replace(/^[\w-]{11}:\s*/, "");
  if (!e) return "Couldn't read that link. Check it, and check that you're online.";
  if (/not a bot/i.test(e)) return "YouTube asked to confirm you're not a bot. Wait a minute, then try again.";
  if (/confirm your age|age.restricted|inappropriate for some users/i.test(e)) return "YouTube only plays this one for signed-in adults, so it can't be downloaded.";
  if (/drm/i.test(e)) return "This one is copy-protected (DRM), so it can't be downloaded. Streaming services like Netflix work this way.";
  if (/requires? (an? )?(account|login|sign)|log ?in to|members.only|premium members/i.test(e)) return "This one needs a signed-in account to watch, so it can't be downloaded.";
  if (/private video|video unavailable|not available|has been removed|does not exist/i.test(e)) return "That video isn't available on YouTube anymore.";
  if (/unsupported url|is not a valid url/i.test(e)) return "That link isn't a YouTube song or playlist.";
  if (/getaddrinfo|unable to download webpage|timed out|failed to resolve|connection|network/i.test(e)) return "Couldn't reach YouTube. Check that you're online.";
  const short = e.replace(/\s*(Use --cookies|See https?:|Also see https?:).*$/i, "").trim();
  return `YouTube said: ${short.length > 160 ? short.slice(0, 157) + "..." : short}`;
}

// A YouTube link to one video inside a playlist (watch?v=...&list=...) means that one video.
function isSingleVideoUrl(u) {
  try { const url = new URL(u); return url.searchParams.has("v") || /(^|\.)youtu\.be$/.test(url.hostname); }
  catch { return false; }
}

// Works for YouTube and the other sites yt-dlp knows: a playlist has a playlist title.
function lookupOnce(url) {
  const a = ["--flat-playlist", "-I", "1", "--no-warnings", "--print", "%(playlist_title|)s\t%(playlist_count|)s\t%(title|)s\t%(artist,uploader,channel|)s"];
  if (isSingleVideoUrl(url)) a.push("--no-playlist");
  a.push("--", url);
  const child = new Deno.Command(tool("yt-dlp.exe"), { args: a, stdout: "piped", stderr: "piped", stdin: "null", env: childEnv() }).spawn();
  const timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, 40_000);
  return child.output().finally(() => clearTimeout(timer));
}

async function lookup(url) {
  let out, text = "", err = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    out = await lookupOnce(url);
    // keep leading tabs: an empty first column means "not a playlist"
    text = decode(out.stdout).split(/\r?\n/).find((l) => l.trim()) || "";
    if (out.success && text) break;
    err = decode(out.stderr).split(/\r?\n/).find((l) => l.startsWith("ERROR:")) || "";
    if (!/not a bot/i.test(err)) break; // YouTube's bot check often passes on a second try
  }
  if (!out.success || !text) return { ok: false, message: friendly(err) };
  const [listTitle, count, title, who] = text.split("\t");
  return listTitle
    ? { ok: true, kind: "playlist", title: listTitle, count: +count || null }
    : { ok: true, kind: "song", title: title || "Untitled", artist: who || "" };
}

// kind "music": MP3s into Music\<folder>, then the music library is rebuilt.
// kind "video": MP4s into Videos\<folder> (folder "" = the Videos folder itself), with
// English subtitles as .vtt files when the site has them.
// Videos come in the sharpest version up to `height` (720 to 2160), in any picture format Edge plays.
// yt-dlp's own "-t mp4" preset sorts by codec before resolution, so it always took the H.264 stream:
// on YouTube that stops at 1080p, and its 1080p looks softer than the VP9 or AV1 one at the same size.
// Now resolution comes first and the codec (`codec`, the one this PC decodes best) only breaks ties.
const DL_HEIGHTS = new Set([720, 1080, 1440, 2160]), DL_CODECS = new Set(["av01", "vp9", "h264"]);
function videoFormatArgs(height, codec) {
  const h = DL_HEIGHTS.has(+height) ? +height : 1080, c = DL_CODECS.has(codec) ? codec : "h264";
  // lang: the original audio track first; hdr:sdr: plain pictures, as HDR ones look washed out on most screens
  return ["--merge-output-format", "mp4", "--remux-video", "mp4", "-S", `lang,res:${h},fps,hdr:sdr,vcodec:${c},acodec:aac`];
}
function download(url, folder, sync, playlist, kind, quality = {}) {
  const video = kind === "video";
  const dest = folder ? `${video ? VIDEOS_DIR : MUSIC_DIR}${SEP}${folder}` : (video ? VIDEOS_DIR : null);
  if (!dest) return null;
  const where = folder || "Videos";
  const archive = video
    ? `${PLAYER_DIR}${SEP}video-archives${SEP}${folder ? folder.replace(/[^\w -]/g, "_") : "_main"}.txt`
    : `${dest}${SEP}.archive.txt`;
  const label = `${playlist ? "Downloading the playlist" : "Downloading"} into ${where}`;
  return startJob(video ? "video" : "download", label, async () => {
    job.step = "Downloading";
    Deno.mkdirSync(dest, { recursive: true });
    if (video) Deno.mkdirSync(`${PLAYER_DIR}${SEP}video-archives`, { recursive: true });
    const a = video
      ? [...videoFormatArgs(quality.height, quality.codec), "--embed-metadata", "--embed-thumbnail", "--write-subs", "--sub-langs", "en.*,-live_chat", "--convert-subs", "vtt"]
      : ["-t", "mp3", "--embed-metadata", "--parse-metadata", `%(album|${folder})s:%(meta_album)s`];
    a.push(
      "--no-simulate", "--no-warnings", "--newline", "--progress",
      "--progress-template", "download:PCT %(progress._percent_str)s",
      "--print", "before_dl:NOW\t%(playlist_index|NA)s\t%(n_entries|NA)s\t%(title)s",
      "--print", "after_move:ADDED\t%(title)s",
      "--download-archive", archive,
      "-o", `${dest}${SEP}%(playlist_index&{:03d} - |)s%(title)s.%(ext)s`,
    );
    if (!playlist) a.push("--no-playlist");
    a.push("--", url);
    await run(tool("yt-dlp.exe"), a, ytdlpLine);
    if (job.cancelled) {
      // the half-downloaded files yt-dlp leaves behind when it's stopped (only ones from this download)
      try {
        for (const e of Deno.readDirSync(dest)) {
          if (!e.isFile || !/\.(part|ytdl)$|\.part-Frag\d+$|\.f\d+\.\w+$|\.temp\.\w+$/i.test(e.name)) continue;
          const p = `${dest}${SEP}${e.name}`;
          try { if ((Deno.statSync(p).mtime?.getTime() || 0) >= job.started - 5000) Deno.removeSync(p); } catch { /* in use */ }
        }
      } catch { /* folder gone */ }
      return "";
    }
    if (video) {
      job.current = ""; job.percent = 0; job.step = "Making thumbnails";
      await scanVideos();
      const n = job.added.length;
      if (!playlist && !n && job.skipped) return `Couldn't download it. ${friendly(job.lastError)}`;
      const parts = [n ? `Added ${n} ${n === 1 ? "video" : "videos"} to ${where}.` : (job.alreadyHad ? `You already have ${job.alreadyHad === 1 ? "this video" : "these videos"} in ${where}.` : "No videos were added.")];
      if (job.skipped) parts.push(`${job.skipped} couldn't be downloaded (removed or blocked).`);
      return parts.join(" ");
    }
    if (sync && playlist) {
      const listFile = `${PLAYER_DIR}${SEP}playlists.txt`;
      const current = exists(listFile) ? Deno.readTextFileSync(listFile) : "";
      if (!current.includes(url)) Deno.writeTextFileSync(listFile, (current.endsWith("\n") || !current ? current : current + "\n") + `${folder} | ${url}\n`);
    }
    job.current = ""; job.percent = 0;
    await rebuildLibrary(false);
    const n = job.added.length;
    if (!playlist && !n && job.skipped) return `Couldn't download it. ${friendly(job.lastError)}`;
    const parts = [n ? `Added ${n} ${n === 1 ? "song" : "songs"} to ${folder}.` : (job.alreadyHad ? `You already have ${job.alreadyHad === 1 ? "this song" : "these songs"} in ${folder}.` : "No songs were added.")];
    if (job.skipped) parts.push(`${job.skipped} couldn't be downloaded (removed or blocked on YouTube).`);
    if (sync && playlist) parts.push("The Update library button will keep checking this playlist for new songs.");
    return parts.join(" ");
  });
}

function update() {
  return startJob("update", "Updating your library", async () => {
    await rebuildLibrary(true);
    const n = job.added.length;
    return n ? `Added ${n} new ${n === 1 ? "song" : "songs"}.` : "Your library is up to date. No new songs in your playlists.";
  });
}

// ---------- videos ----------
// The Videos folder is scanned when the player asks. ffprobe results are cached in
// video-cache.json (by path, size and date), and each video gets a small picture in vthumbs\.
const VIDEO_EXT = new Set(["mp4", "m4v", "webm", "mov", "mkv", "avi", "wmv", "flv", "mpg", "mpeg", "ts", "m2ts", "mts", "3gp", "ogv"]);
const PLAY_EXT = new Set(["mp4", "m4v", "webm", "mov"]); // containers Edge opens
const OK_VIDEO = new Set(["h264", "vp8", "vp9", "av1"]); // picture formats Edge decodes on any PC
const OK_AUDIO = new Set(["aac", "mp3", "opus", "vorbis", "flac"]);
const TEXT_SUBS = new Set(["subrip", "ass", "ssa", "webvtt", "mov_text", "text"]);
const VCACHE_FILE = `${PLAYER_DIR}${SEP}video-cache.json`;
const THUMB_DIR = `${PLAYER_DIR}${SEP}vthumbs`;
let vcache = null, scanning = null;

// Other folders shown in the Videos tab (Downloads, say). You choose them in the player; the list is kept in
// video-folders.json. Their videos get ids like "@1a2b3c4d/clip.mp4", and only videos and subtitle files are
// served from them. The helper may write only inside Music and Videos, so nothing in these folders is ever
// changed: a converted copy goes to Videos\Converted instead of next to the original.
const VFOLDERS_FILE = `${PLAYER_DIR}${SEP}video-folders.json`;
const EXTRA_DEPTH = 2, EXTRA_MAX = 12, CONVERTED = "Converted";
const EXTRA_ID = /^@([0-9a-f]{8})\/(.+)$/;
let vfolders = null;
function extraFolders() {
  if (!vfolders) {
    try { const j = JSON.parse(Deno.readTextFileSync(VFOLDERS_FILE)); vfolders = Array.isArray(j) ? j.filter((x) => x && /^[0-9a-f]{8}$/.test(x.id) && typeof x.path === "string" && x.path) : []; }
    catch { vfolders = []; }
  }
  return vfolders;
}
function saveExtraFolders() { Deno.writeTextFileSync(VFOLDERS_FILE, JSON.stringify(vfolders)); }
const baseName = (p) => p.split(/[\\/]/).filter(Boolean).pop() || p;
const samePath = (a, b) => WIN || MAC ? a.toLowerCase() === b.toLowerCase() : a === b;
const insidePath = (child, parent) => { const p = parent.replace(/[\\/]+$/, "") + SEP; return samePath(child.slice(0, p.length), p); };
function isDir(p) { try { return Deno.statSync(p).isDirectory; } catch { return false; } }
function extraFolderList() {
  const have = extraFolders();
  const suggest = ["Downloads", "Desktop"].map((n) => `${HOME}${SEP}${n}`)
    .filter((p) => HOME && isDir(p) && !samePath(p, VIDEOS_DIR) && !have.some((x) => samePath(x.path, p)))
    .map((p) => ({ path: p, name: baseName(p) }));
  return { ok: true, main: VIDEOS_DIR, folders: have.map((x) => ({ id: x.id, path: x.path, name: baseName(x.path), missing: !isDir(x.path) })), suggest };
}
async function addExtraFolder(raw) {
  let p = String(raw || "").trim().replace(/^"(.*)"$/, "$1").trim();
  if (p.length > 3) p = p.replace(/[\\/]+$/, "");
  if (WIN) p = p.replaceAll("/", "\\");
  if (!p || p.includes("\0") || !(WIN ? /^[a-z]:\\|^\\\\/i.test(p) : p.startsWith("/"))) return { ok: false, message: WIN ? "Type the folder's full path, like C:\\Users\\you\\Downloads." : "Type the folder's full path, like /home/you/Downloads." };
  if (!isDir(p)) return { ok: false, message: "That folder doesn't exist." };
  try { p = Deno.realPathSync(p); } catch { /* keep it as typed */ }
  const have = extraFolders();
  if (samePath(p, VIDEOS_DIR) || insidePath(p, VIDEOS_DIR)) return { ok: false, message: "That folder is already shown: it's in your Videos folder." };
  if (insidePath(VIDEOS_DIR, p)) return { ok: false, message: "Your Videos folder is inside that one, so its videos would show twice. Pick a folder next to it instead." };
  if (have.some((x) => samePath(x.path, p))) return { ok: false, message: "That folder is already on the list." };
  if (have.length >= EXTRA_MAX) return { ok: false, message: `That's the most folders the Videos tab can show (${EXTRA_MAX}). Remove one first.` };
  const bytes = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(WIN || MAC ? p.toLowerCase() : p));
  have.push({ id: [...new Uint8Array(bytes)].slice(0, 4).map((b) => b.toString(16).padStart(2, "0")).join(""), path: p });
  try { saveExtraFolders(); } catch (e) { have.pop(); log(`video folders: ${e}`); return { ok: false, message: "Couldn't save the list of folders." }; }
  return { ...extraFolderList(), added: baseName(p) };
}
// The system's own "choose a folder" window. Resolves to a path, "" (cancelled) or null (no such window here).
let picking = false;
async function pickFolder() {
  if (picking) return "";
  picking = true;
  try {
    const title = "Choose a folder of videos for Loudbox";
    let cmd, a;
    if (WIN) {
      const ps = "[Console]::OutputEncoding = [Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = '" + title + "'; $d.ShowNewFolderButton = $false; $o = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }; if ($d.ShowDialog($o) -eq 'OK') { [Console]::Out.Write($d.SelectedPath) }";
      const utf16 = new Uint8Array(ps.length * 2); for (let i = 0; i < ps.length; i++) { utf16[i * 2] = ps.charCodeAt(i) & 255; utf16[i * 2 + 1] = ps.charCodeAt(i) >> 8; }
      cmd = "powershell.exe"; a = ["-NoProfile", "-STA", "-EncodedCommand", btoa(String.fromCharCode(...utf16))];
    } else if (MAC) { cmd = "osascript"; a = ["-e", `POSIX path of (choose folder with prompt "${title}")`]; }
    else { cmd = "zenity"; a = ["--file-selection", "--directory", `--title=${title}`]; }
    const r = await new Deno.Command(cmd, { args: a, stdin: "null", stdout: "piped", stderr: "null" }).output();
    return decode(r.stdout).trim();
  } catch { return null; }
  finally { picking = false; }
}

const extOf = (name) => (/\.([^.\\/]+)$/.exec(name)?.[1] || "").toLowerCase();
const encodeRel = (rel) => rel.split("/").map(encodeURIComponent).join("/");

function videoPath(rel) {
  rel = String(rel || "");
  if (!rel || rel.includes("\\") || (WIN && rel.includes(":")) || rel.includes("\0") || rel.startsWith("/")) return null;
  if (rel.split("/").some((s) => !s || s === "." || s === "..")) return null;
  let root = VIDEOS_DIR;
  const m = EXTRA_ID.exec(rel);
  if (m) { const x = extraFolders().find((x) => x.id === m[1]); if (!x) return null; root = x.path; rel = m[2]; }
  return `${root}${SEP}${rel.replaceAll("/", SEP)}`;
}

// Formats only some PCs play (HEVC, which TV episodes often come in, and Dolby sound): the player asks Edge
// and passes on the ones it can play ("hevc", "hevc10", "ac3", "eac3"). Such a file then plays as it is, or
// is only repackaged, instead of having its picture re-encoded.
let extraPlays = new Set();
function setExtraPlays(list) {
  if (typeof list !== "string") return;
  extraPlays = new Set(list.split(",").filter((x) => ["hevc", "hevc10", "ac3", "eac3"].includes(x)));
}
const bitDepth = (pix) => +(/p(\d\d)(?:le|be)$/.exec(pix || "")?.[1] || 8);

// What it takes to make a video playable: nothing, repackaging, new sound, or a new picture.
function needsFor(ext, vcodec, acodec, pix) {
  const vOk = OK_VIDEO.has(vcodec) || (vcodec === "hevc" && extraPlays.has(bitDepth(pix) > 8 ? "hevc10" : "hevc"));
  const aOk = !acodec || OK_AUDIO.has(acodec) || extraPlays.has(acodec);
  if (PLAY_EXT.has(ext) && vOk && aOk) return null;
  if (vOk && aOk) return "remux";
  if (vOk) return "audio";
  return "transcode";
}

function walkVideos(dir, rel, out, subs, depth, max = 5) {
  let entries;
  try { entries = [...Deno.readDirSync(dir)]; } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory) { if (depth < max && !(e.name[0] === "@" && !rel)) walkVideos(`${dir}${SEP}${e.name}`, r, out, subs, depth + 1, max); continue; }
    if (!e.isFile) continue;
    const ext = extOf(e.name);
    if (ext === "vtt" || ext === "srt") { (subs[rel] ||= []).push(e.name); continue; }
    // skip yt-dlp's and our own unfinished files
    if (VIDEO_EXT.has(ext) && !/\.(converting|temp)\.\w+$|\.f\d+\.\w+$/i.test(e.name)) out.push(r);
  }
}

async function probeVideo(path) {
  const out = await new Deno.Command(tool("ffprobe.exe"), {
    args: ["-v", "error", "-show_entries",
      "format=duration:format_tags=title:stream=index,codec_type,codec_name,width,height,pix_fmt,color_transfer:stream_tags=language,title:stream_disposition=attached_pic",
      "-of", "json", path],
    stdout: "piped", stderr: "null", stdin: "null",
  }).output();
  let j = {};
  try { j = JSON.parse(decode(out.stdout) || "{}"); } catch { /* unreadable */ }
  const streams = j.streams || [];
  const v = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const cover = streams.find((s) => s.codec_type === "video" && s.disposition?.attached_pic);
  const a = streams.find((s) => s.codec_type === "audio");
  return {
    dur: +j.format?.duration || 0, title: j.format?.tags?.title || j.format?.tags?.TITLE || "",
    w: v?.width || 0, h: v?.height || 0, vcodec: v?.codec_name || "", acodec: a?.codec_name || "",
    pix: v?.pix_fmt || "", trc: v?.color_transfer || "",
    cover: cover ? cover.index : null,
    subs: streams.filter((s) => s.codec_type === "subtitle" && TEXT_SUBS.has(s.codec_name))
      .map((s) => ({ index: s.index, lang: s.tags?.language || "", title: s.tags?.title || "" })),
  };
}

async function makeThumb(path, info, name) {
  Deno.mkdirSync(THUMB_DIR, { recursive: true });
  const out = `${THUMB_DIR}${SEP}${name}`;
  const at = Math.min(60, (info.dur || 0) * 0.1).toFixed(2);
  const a = info.cover != null
    ? ["-v", "error", "-y", "-i", path, "-map", `0:${info.cover}`, "-frames:v", "1", "-vf", "scale=480:-2", out]
    : ["-v", "error", "-y", "-ss", at, "-i", path, "-frames:v", "1", "-vf", "scale=480:-2", out];
  const r = await new Deno.Command(tool("ffmpeg.exe"), { args: a, stdout: "null", stderr: "null", stdin: "null" }).output();
  return r.success && exists(out) ? name : "";
}

async function thumbName(rel, c) {
  const bytes = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(`${rel}|${c.size}|${c.mtime}`));
  return [...new Uint8Array(bytes)].slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("") + ".jpg";
}

async function eachLimited(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const it = items[i++]; try { await fn(it); } catch (e) { log(`video scan: ${e?.stack || e}`); } }
  }));
}

function subLabel(code) {
  if (!code) return "Subtitles";
  try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code.split(/[-_]/)[0]) || code; } catch { return code; }
}

function scanVideos() {
  if (scanning) return scanning;
  scanning = (async () => {
    if (!vcache) { try { vcache = JSON.parse(Deno.readTextFileSync(VCACHE_FILE)); } catch { vcache = {}; } }
    const rels = [], subs = {};
    walkVideos(VIDEOS_DIR, "", rels, subs, 0);
    const labels = {};   // "@id" -> the folder's name, as the Videos tab shows it
    for (const x of extraFolders()) { labels[`@${x.id}`] = baseName(x.path); walkVideos(x.path, `@${x.id}`, rels, subs, 0, EXTRA_DEPTH); }
    const todo = [], items = [];
    for (const rel of rels) {
      let st;
      try { st = Deno.statSync(videoPath(rel)); } catch { continue; }
      const mtime = st.mtime?.getTime() || 0;
      let c = vcache[rel];
      if (!c || c.size !== st.size || c.mtime !== mtime) { c = vcache[rel] = { size: st.size, mtime, added: st.birthtime?.getTime() || mtime, fresh: true }; }
      else if (c.vcodec && c.pix == null) c.fresh = true;   // probed before 1.7: look again for the bit depth (the thumbnail stays)
      if (c.fresh || c.thumb == null) todo.push([rel, c]);
      items.push([rel, c]);
    }
    await eachLimited(todo, 4, async ([rel, c]) => {
      if (c.fresh) { Object.assign(c, await probeVideo(videoPath(rel))); delete c.fresh; }
      if (c.thumb == null) c.thumb = c.vcodec || c.cover != null ? await makeThumb(videoPath(rel), c, await thumbName(rel, c)) : "";
    });
    const live = new Set(rels);
    let removed = 0;
    for (const k of Object.keys(vcache)) {
      if (live.has(k)) continue;
      if (vcache[k].thumb) { try { Deno.removeSync(`${THUMB_DIR}${SEP}${vcache[k].thumb}`); } catch { /* gone */ } }
      delete vcache[k]; removed++;
    }
    if (todo.length || removed) { try { Deno.writeTextFileSync(VCACHE_FILE, JSON.stringify(vcache)); } catch (e) { log(`video cache: ${e}`); } }

    const lower = new Set(rels.map((r) => r.toLowerCase()));
    const videos = [];
    for (const [rel, c] of items) {
      if (!c.vcodec && !c.acodec) continue; // not readable as a video
      const ext = extOf(rel), needs = needsFor(ext, c.vcodec, c.acodec, c.pix);
      const base = rel.replace(/\.[^./]+$/, "");
      // already converted: show the MP4 only (an .mp4 that needs converting is its own original, so it stays)
      if (needs && ((ext !== "mp4" && lower.has(`${base}.mp4`.toLowerCase())) || lower.has(`${base} (converted).mp4`.toLowerCase()))) continue;
      const slash = rel.lastIndexOf("/"), folder = slash < 0 ? "" : rel.slice(0, slash), file = rel.slice(slash + 1);
      const stem = file.replace(/\.[^.]+$/, "");
      const outside = rel[0] === "@" ? folder.split("/")[0] : "";
      // one from another folder that was converted: its MP4 copy is in Videos\Converted, show that only
      if (outside && needs && (lower.has(`${CONVERTED}/${stem}.mp4`.toLowerCase()) || lower.has(`${CONVERTED}/${stem} (converted).mp4`.toLowerCase()))) continue;
      const sidecars = (subs[folder] || [])
        .filter((n) => n.toLowerCase().startsWith(stem.toLowerCase() + "."))
        .map((n) => {
          const lang = n.slice(stem.length + 1).replace(/\.(vtt|srt)$/i, "");
          return { url: VIDEO_URL + encodeRel(folder ? `${folder}/${n}` : n) + (/\.srt$/i.test(n) ? "?vtt" : ""), lang, label: subLabel(lang) };
        });
      videos.push({
        id: rel, url: VIDEO_URL + encodeRel(rel), folder: outside ? labels[outside] + folder.slice(outside.length) : folder, outside: !!outside, file, title: c.title || stem,
        dur: c.dur, w: c.w, h: c.h, size: c.size, added: Math.floor((c.added || c.mtime) / 1000),
        needs, thumb: c.thumb ? `/Player/vthumbs/${c.thumb}` : null, subs: sidecars,
      });
    }
    return { videos };
  })().finally(() => { scanning = null; });
  return scanning;
}

function srtToVtt(text) {
  return "WEBVTT\n\n" + text.replace(/^\uFEFF/, "").replace(/\r/g, "").replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, "$1.$2");
}

// Makes an MP4 copy next to a video Edge can't play. The original is never changed.
function convert(rel) {
  const full = videoPath(rel);
  const c = vcache?.[rel];
  if (!full || !c || !exists(full)) return null;
  const needs = needsFor(extOf(rel), c.vcodec, c.acodec, c.pix);
  if (!needs) return null;
  const audioOk = !c.acodec || OK_AUDIO.has(c.acodec) || extraPlays.has(c.acodec);
  const outside = rel[0] === "@";   // from another folder: the copy goes to Videos\Converted (see extraFolders)
  const stemPath = outside ? `${VIDEOS_DIR}${SEP}${CONVERTED}${SEP}${baseName(full).replace(/\.[^.]+$/, "")}` : full.replace(/\.[^.\\/]+$/, "");
  const out = exists(`${stemPath}.mp4`) ? `${stemPath} (converted).mp4` : `${stemPath}.mp4`;
  const tmp = `${stemPath}.converting.mp4`;
  const name = rel.split("/").pop();
  return startJob("convert", `Converting ${name}`, async () => {
    job.step = "Converting"; job.current = c.title || name; job.percent = 0;
    if (outside) Deno.mkdirSync(`${VIDEOS_DIR}${SEP}${CONVERTED}`, { recursive: true });
    const a = ["-hide_banner", "-nostdin", "-y", "-i", full, "-map", "0:V:0", "-map", "0:a:0?"];
    if (needs === "remux") a.push("-c", "copy");
    else if (needs === "audio") a.push("-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ac", "2");
    else {
      // A new picture, at the video's own size. It used to be x264 "veryfast" at CRF 21, which smears fine
      // detail like hair, grain and text, and 10-bit HEVC (most TV episodes) was cut to 8 bits with no
      // dithering, which bands skies and dark scenes. Now: "slow" at CRF 18, close to the original by eye;
      // 10 bits come down with error-diffusion dithering, and HDR is tone-mapped so it isn't washed out.
      const hdr = /smpte2084|arib-std-b67/.test(c.trc || "");
      const vf = hdr ? "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv:d=error_diffusion,format=yuv420p"
        : bitDepth(c.pix) > 8 ? "zscale=d=error_diffusion,format=yuv420p" : "format=yuv420p";
      a.push("-vf", vf, "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-profile:v", "high");
      if (hdr) a.push("-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709");
      if (audioOk) a.push("-c:a", "copy"); else a.push("-c:a", "aac", "-b:a", "192k", "-ac", "2");
    }
    if (c.vcodec === "hevc" && needs !== "transcode") a.push("-tag:v", "hvc1");   // the HEVC label Edge and Apple expect in MP4
    a.push("-movflags", "+faststart", "-progress", "pipe:1", "-nostats", tmp);
    const code = await run(tool("ffmpeg.exe"), a, (line) => {
      const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
      if (m) { if (c.dur) job.percent = Math.min(100, +m[1] / 1e6 / c.dur * 100); return; }
      if (/^[a-z_]+=/.test(line)) return; // the rest of ffmpeg's progress report
      logLine(line);
    });
    if (job.cancelled || code !== 0) {
      try { Deno.removeSync(tmp); } catch { /* not created */ }
      if (job.cancelled) return "";
      throw new Error("ffmpeg couldn't convert this file");
    }
    Deno.renameSync(tmp, out);
    // text subtitles inside the file become .vtt files next to the copy
    const outStem = out.replace(/\.mp4$/i, "");
    for (const [k, s] of (c.subs || []).slice(0, 6).entries()) {
      const vtt = `${outStem}.${s.lang || `sub${k + 1}`}.vtt`;
      if (exists(vtt)) continue;
      await new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-y", "-i", full, "-map", `0:${s.index}`, vtt], stdout: "null", stderr: "null", stdin: "null" }).output();
    }
    job.step = "Making thumbnails";
    await scanVideos();
    return outside ? `“${c.title || name}” can play now. The copy is in your Videos folder, under ${CONVERTED}; the original wasn't changed.`
      : `“${c.title || name}” can play now. The original file is still in the folder; you can delete it to save space.`;
  });
}

// ---------- API ----------
// anims: Lottie animation files for the art layer; gif: animated stickers
const ASSET_EXTS = { pictures: ["jpg", "png", "webp", "gif"], fonts: ["woff2", "woff", "ttf", "otf"], anims: ["json"] };
const ASSET_URL = /^(pictures\/[0-9a-f]{16}\.(jpg|png|webp|gif)|fonts\/[0-9a-f]{16}\.(woff2|woff|ttf|otf)|anims\/[0-9a-f]{16}\.json)$/;
function listAssets(kind) {
  const out = [];
  try {
    for (const e of Deno.readDirSync(`${PLAYER_DIR}${SEP}${kind}`)) {
      const url = `${kind}/${e.name}`;
      if (e.isFile && ASSET_URL.test(url)) out.push({ url, t: Deno.statSync(`${PLAYER_DIR}${SEP}${kind}${SEP}${e.name}`).mtime?.getTime() || 0 });
    }
  } catch { /* none yet */ }
  return out.sort((a, b) => a.t - b.t).map((a) => a.url);
}
// ---------- lyrics ----------
// The sing-along view asks here first. A .lrc file with the song's name, next to the song, always wins;
// otherwise the copy kept in Player\lyrics from an earlier online lookup. The lookup itself (LRCLIB) is done
// by the page, because this helper only talks to this computer; the page sends the answer back to keep.
const LYR_DIR = `${PLAYER_DIR}${SEP}lyrics`;
async function lyrFile(key) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(key || "")));
  return `${LYR_DIR}${SEP}${Array.from(new Uint8Array(h).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}.json`;
}
function songFile(f) {
  try { const u = new URL(String(f || ""), `${ORIGIN}/Player/`); return u.origin === ORIGIN ? resolvePath(u.pathname) : null; } catch { return null; }
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

async function api(req, path) {
  // Only the player page may call the API: other websites can't send this header without a CORS preflight, which we never answer.
  if (req.headers.get("x-music-player") !== "1") return json({ error: "forbidden" }, 403);
  const origin = req.headers.get("origin");
  if (origin && origin !== ORIGIN) return json({ error: "forbidden" }, 403);
  lastPing = Date.now();
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

  if (path === "/api/ping") return json({ ok: true, windows: aliveConns, job: jobView() });
  // a copy of the window's settings, likes and stats (see the top of index.html)
  if (path === "/api/state") {
    const file = `${PLAYER_DIR}${SEP}state.json`;
    if (req.method !== "POST") {
      try { return json({ state: JSON.parse(Deno.readTextFileSync(file)) }); } catch { return json({ state: null }); }
    }
    const state = body && typeof body.state === "object" && body.state ? body.state : null;
    if (!state) return json({ ok: false }, 400);
    const text = JSON.stringify(state);
    if (text.length > 20_000_000) return json({ ok: false }, 413);
    // an older copy (from a window that hasn't seen the newest changes) never replaces a newer one
    try { if ((+JSON.parse(Deno.readTextFileSync(file)).savedAt || 0) > (+state.savedAt || 0)) return json({ ok: false, older: true }, 409); } catch { /* no copy yet */ }
    try { Deno.copyFileSync(file, `${PLAYER_DIR}${SEP}state.previous.json`); } catch { /* first copy */ }
    Deno.writeTextFileSync(`${file}.tmp`, text);
    Deno.renameSync(`${file}.tmp`, file);
    return json({ ok: true });
  }
  if (path === "/api/alive") return aliveStream(new URL(req.url).searchParams.get("id") || crypto.randomUUID());
  if (path === "/api/volume-keys" && req.method === "POST") {
    const id = String(body.id || "");
    if (body.armed && aliveSinks.has(id)) armedWindows.add(id); else armedWindows.delete(id);
    syncVolumeKeys();
    return json({ ok: true, watching: !!volKeys });
  }
  if (path === "/api/awake" && req.method === "POST") {
    if (body.on) return json({ ok: awakeOn() });
    awakeOff(); return json({ ok: true });
  }
  if (path === "/api/identify" && req.method === "POST") {
    // the page shows "Loudbox <marker>" as its title for a moment, so app-identity.ps1 can find
    // its window and give it Loudbox's own taskbar button (see that file)
    const marker = String(body.marker || "").replace(/[^a-z0-9]/gi, "").slice(0, 40);
    if (marker.length < 8 || Deno.build.os !== "windows") return json({ ok: false });
    const r = await new Deno.Command("powershell.exe", {
      args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", `${PLAYER_DIR}${SEP}app-identity.ps1`, "-Marker", `Loudbox ${marker}`],
      stdin: "null", stdout: "piped", stderr: "piped",
    }).output().catch((e) => ({ success: false, stderr: new TextEncoder().encode(String(e?.message || e)) }));
    if (!r.success) log(`couldn't give the window its taskbar identity: ${decode(r.stderr).trim().split(/\r?\n/)[0]}`);
    return json({ ok: r.success });
  }
  if (path === "/api/job") return json({ job: jobView() });
  if (path === "/api/folders") {
    const video = new URL(req.url).searchParams.get("kind") === "video";
    const folders = [];
    try {
      for (const e of Deno.readDirSync(video ? VIDEOS_DIR : MUSIC_DIR)) {
        if (e.isDirectory && !e.name.startsWith(".") && (video || e.name.toLowerCase() !== "player")) folders.push(e.name);
      }
    } catch { /* no such folder yet */ }
    return json({ folders: folders.sort((a, b) => a.localeCompare(b)) });
  }
  if (path === "/api/videos") { setExtraPlays(new URL(req.url).searchParams.get("plays")); return json({ ok: true, ...(await scanVideos()) }); }
  if (path === "/api/video-folders" && req.method !== "POST") return json(extraFolderList());
  if (path === "/api/video-folders") {
    if (body.remove) {
      const have = extraFolders(), k = have.findIndex((x) => x.id === body.remove);
      if (k >= 0) { have.splice(k, 1); try { saveExtraFolders(); } catch (e) { log(`video folders: ${e}`); } }
      return json(extraFolderList());
    }
    if (body.pick) {
      const p = await pickFolder();
      if (p == null) return json({ ok: false, message: "Couldn't open the folder chooser here. Type the folder's path instead." });
      if (!p) return json({ ok: false, cancelled: true });
      return json(await addExtraFolder(p));
    }
    return json(await addExtraFolder(body.add));
  }
  if (path === "/api/assets" && req.method !== "POST") return json({ ok: true, pictures: listAssets("pictures"), fonts: listAssets("fonts") });
  if (path === "/api/lyrics" && req.method !== "POST") {
    const q = new URL(req.url).searchParams, file = songFile(q.get("f"));
    let lrc = null, kept = null;
    if (file && /\.[a-z0-9]{2,5}$/i.test(file)) { try { lrc = decode(Deno.readFileSync(file.replace(/\.[^.\\/]+$/, ".lrc"))).slice(0, 300_000); } catch { /* no .lrc file */ } }
    try { kept = JSON.parse(Deno.readTextFileSync(await lyrFile(q.get("key")))); } catch { /* not looked up yet */ }
    return json({ ok: true, lrc, kept });
  }
  if (req.method !== "POST") return json({ error: "not found" }, 404);

  if (path === "/api/open") return json(await openFile(body.path));
  if (path === "/api/assets") {
    // a background picture or a font for Customize, kept in Player\pictures or Player\fonts
    const kind = body.kind === "font" ? "fonts" : body.kind === "anim" ? "anims" : "pictures";
    const ext = String(body.ext || "").toLowerCase();
    if (!ASSET_EXTS[kind].includes(ext)) return json({ ok: false, message: kind === "fonts" ? "Use a .ttf, .otf, .woff or .woff2 font file." : kind === "anims" ? "Use a Lottie .json animation file." : "Use a JPG, PNG, WebP or GIF picture." }, 400);
    let bytes;
    try { bytes = Uint8Array.from(atob(String(body.data || "")), (c) => c.charCodeAt(0)); } catch { return json({ ok: false, message: "That file couldn’t be read." }, 400); }
    if (!bytes.length || bytes.length > 15_000_000) return json({ ok: false, message: "That file is too big (15 MB at most)." }, 413);
    if (kind === "anims") {   // it is only ever played as an animation, but make sure that's what it is
      try { const j = JSON.parse(new TextDecoder().decode(bytes)); if (!j || !Array.isArray(j.layers)) throw 0; } catch { return json({ ok: false, message: "That file isn’t a Lottie animation." }, 400); }
    }
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
    const dir = `${PLAYER_DIR}${SEP}${kind}`;
    Deno.mkdirSync(dir, { recursive: true });
    const name = `${hash}.${ext}`;
    if (!exists(`${dir}${SEP}${name}`)) Deno.writeFileSync(`${dir}${SEP}${name}`, bytes);
    return json({ ok: true, url: `${kind}/${name}` });
  }
  if (path === "/api/lyrics") {
    // keeps (or, with no data, forgets) what the online lookup found for one song
    const file = await lyrFile(body.key), d = body.data;
    if (!body.key) return json({ ok: false }, 400);
    if (!d) { try { Deno.removeSync(file); } catch { /* nothing kept */ } return json({ ok: true }); }
    const keep = { at: Date.now(), found: !!d.found, instrumental: !!d.instrumental, synced: String(d.synced || "").slice(0, 300_000), plain: String(d.plain || "").slice(0, 300_000) };
    Deno.mkdirSync(LYR_DIR, { recursive: true });
    Deno.writeTextFileSync(file, JSON.stringify(keep));
    return json({ ok: true });
  }
  if (path === "/api/assets/delete") {
    // only the copies Loudbox made itself; the original file stays wherever it came from
    const url = String(body.url || "");
    if (!ASSET_URL.test(url)) return json({ ok: false }, 400);
    try { Deno.removeSync(`${PLAYER_DIR}${SEP}${url.replace("/", SEP)}`); } catch { /* already gone */ }
    return json({ ok: true });
  }

  if (path === "/api/lookup") {
    const url = String(body.url || "").trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return json({ ok: false, message: "Paste a link that starts with https://" });
    return json(await lookup(url));
  }
  if (path === "/api/download" || path === "/api/update" || path === "/api/convert") {
    if (job && job.state === "running") return json({ ok: false, message: "Something else is running. Wait for it to finish, or stop it." }, 409);
    if (path === "/api/update") { update(); return json({ ok: true, job: jobView() }); }
    if (path === "/api/convert") {
      setExtraPlays(body.plays);
      if (!vcache) await scanVideos();
      if (!convert(String(body.id || ""))) return json({ ok: false, message: "That video plays already, or it isn't in your Videos folder anymore." });
      return json({ ok: true, job: jobView() });
    }
    const url = String(body.url || "").trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return json({ ok: false, message: "Paste a link that starts with https://" }, 400);
    const kind = body.kind === "video" ? "video" : "music";
    const folder = kind === "video" && body.folder === "" ? "" : cleanFolderName(body.folder);
    if (folder == null) return json({ ok: false, message: "Pick a folder name, without characters like / or :" }, 400);
    const playlist = typeof body.playlist === "boolean" ? body.playlist : isPlaylistUrl(url);
    if (!download(url, folder, !!body.sync, playlist, kind, { height: body.height, codec: body.codec })) return json({ ok: false, message: "Pick a folder to save to." }, 400);
    return json({ ok: true, job: jobView() });
  }
  if (path === "/api/job/cancel") {
    if (job && job.state === "running") {
      job.cancelled = true;
      const proc = job.proc;
      if (proc) {
        // Stop the whole process tree first (yt-dlp's ffmpeg child can outlive it), then the process itself.
        if (WIN) { try { await new Deno.Command("taskkill.exe", { args: ["/PID", String(proc.pid), "/T", "/F"], stdout: "null", stderr: "null" }).output(); } catch { /* ignore */ } }
        else { try { proc.kill("SIGTERM"); } catch { /* gone */ } }
        try { proc.kill(); } catch { /* already gone */ }
      }
    }
    return json({ ok: true, job: jobView() });
  }
  return json({ error: "not found" }, 404);
}

async function handler(req) {
  // Refuse requests that arrive under another host name (DNS rebinding).
  if (req.headers.get("host") !== `${HOST}:${PORT}`) return new Response("Forbidden", { status: 403 });
  // Refuse files asked for by other websites (a page could load library.js as a script and read it).
  const site = req.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return new Response("Forbidden", { status: 403 });
  const path = new URL(req.url).pathname;
  lastPing = Date.now(); // songs and covers being loaded count as the player being open, too
  if (path.startsWith("/api/")) return await api(req, path);
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  if (path === "/" || path === "/Player") return Response.redirect(`${ORIGIN}/Player/`, 302);
  if (path.startsWith("/_open/")) {
    const file = opened.get(path.split("/")[2]);
    return file ? await serveFile(req, file, false) : new Response("Not found", { status: 404 });
  }
  if (path.startsWith(VIDEO_URL)) {
    const rest = path.slice(VIDEO_URL.length), xm = /^(?:@|%40)([0-9a-f]{8})\/(.+)$/i.exec(rest);
    const xf = xm && extraFolders().find((x) => x.id === xm[1].toLowerCase());
    if (xm && (!xf || !(VIDEO_EXT.has(extOf(xm[2])) || /\.(vtt|srt)$/i.test(xm[2])))) return new Response("Not found", { status: 404 });
    const vfile = xf ? resolvePath(xm[2], xf.path) : resolvePath(rest, VIDEOS_DIR);
    if (!vfile) return new Response("Bad path", { status: 400 });
    if (/\.srt$/i.test(vfile) && new URL(req.url).searchParams.has("vtt")) {
      try {
        return new Response(srtToVtt(decode(await Deno.readFile(vfile))), { headers: { "content-type": "text/vtt; charset=utf-8", "cache-control": "no-cache" } });
      } catch { return new Response("Not found", { status: 404 }); }
    }
    return await serveFile(req, vfile, false);
  }
  const file = resolvePath(path);
  if (!file) return new Response("Bad path", { status: 400 });
  return await serveFile(req, file);
}

// ---------- start ----------
if (await alreadyRunning()) {
  if (args.has("--open")) await openWindow().catch(() => {});
  Deno.exit(0);
}
// The helper runs without a console, so problems go to helper.log instead of closing it.
globalThis.addEventListener("unhandledrejection", (e) => { e.preventDefault(); log(`unhandled: ${e.reason?.stack || e.reason}`); });
globalThis.addEventListener("error", (e) => { e.preventDefault(); log(`error: ${e.error?.stack || e.message}`); });
try { if (Deno.statSync(LOG_FILE).size > 256_000) Deno.removeSync(LOG_FILE); } catch { /* no log yet */ }
log(`started${args.has("--stay") ? " (--stay)" : ""}`);

Deno.serve({
  port: PORT, hostname: HOST, onListen() {},
  onError(err) { log(`request failed: ${err?.stack || err}`); return new Response("Server error", { status: 500 }); },
}, handler);
if (args.has("--open")) openWindow().catch((e) => log(`couldn't open the window: ${e?.message || e}`));
if (!args.has("--stay")) {
  // Close only when no player window has been connected for a while. Sleep, hibernate and
  // background-window timer throttling don't close the connection, so they can't close the helper.
  setInterval(() => {
    if (aliveConns > 0 || (job && job.state === "running")) { lastPing = Date.now(); return; }
    if (Date.now() - lastPing > IDLE_EXIT_MS) { log("no player window for a while, closing"); Deno.exit(0); }
  }, 10_000);
}
