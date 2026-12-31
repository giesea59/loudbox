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
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", wasm: "application/wasm", css: "text/css; charset=utf-8",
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
  // songs and films never go into the browser's cache: when a player and a whole fetch (the search for silence, the beats) ask for the same file within a few thousandths of a second,
  // the cache hands the player an empty answer, and the song is skipped as broken
  const headers = { "content-type": type, "accept-ranges": "bytes", "cache-control": /^(audio|video)\//.test(type) ? "no-store" : "no-cache", "x-content-type-options": "nosniff" };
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
// Each player window holds GET /api/alive open. The helper writes to it every 5 s, so a
// closed window is noticed within seconds, and a sleeping or throttled window still counts.
// The same connection carries volume-button skips to the window ("key next" / "key prev").
let aliveConns = 0;
const aliveSinks = new Map();   // window id -> push(line)
function aliveStream(id) {
  const enc = new TextEncoder();
  let timer = 0, open = true, mine = null;
  const close = () => {
    if (!open) return;
    open = false; clearInterval(timer); aliveConns--; lastPing = Date.now();
    // the window may be back on a new line already (it asks again after 10 s of silence): that one stays
    if (aliveSinks.get(id) === mine) { aliveSinks.delete(id); armedWindows.delete(id); syncVolumeKeys(); }
  };
  return new Response(new ReadableStream({
    start(ctl) {
      aliveConns++;
      mine = (line) => { try { ctl.enqueue(enc.encode(line + "\n")); } catch { close(); } };
      aliveSinks.set(id, mine);
      ctl.enqueue(enc.encode("ok\n"));
      if (phone?.isOn()) ctl.enqueue(enc.encode("phone\n"));
      // a file opened with Loudbox before this window was ready
      for (const o of pendingOpen.splice(0)) ctl.enqueue(enc.encode(`open ${JSON.stringify(o)}\n`));
      timer = setInterval(() => { try { ctl.enqueue(enc.encode(".\n")); } catch { close(); } }, 5_000);
    },
    cancel: close,
  }), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

// ---------- files opened with Loudbox ----------
// "Open with → Loudbox" on a video anywhere on this computer (Downloads, a USB drive): Loudbox.exe sends
// the path here. Only files opened this way are served, under /_open/<id>/<name>, and the newest player
// window is told to play it (or the next window to open, if none is open yet).
const OPEN_EXTS = ["mp4", "m4v", "mov", "webm", "mkv", "ogv", "avi", "wmv", "flv", "mpg", "mpeg", "ts", "m2ts", "mts", "3gp", "vob", "divx", "asf", "rm", "rmvb"];
const OPEN_AUDIO = ["mp3", "m4a", "aac", "opus", "ogg", "oga", "flac", "wav", "weba",
  // these play once converted (see /api/aconv): Windows Media, Apple Lossless, Monkey's Audio, AIFF, WavPack…
  "wma", "ape", "aiff", "aif", "wv", "mka", "ac3", "eac3", "dts", "tta", "mpc", "amr", "m4b", "caf", "mp2", "alac"];
const NATIVE_AUDIO = new Set(["mp3", "m4a", "aac", "opus", "ogg", "oga", "flac", "wav", "weba", "m4b"]);
const opened = new Map();   // id -> path
let pendingOpen = [];
async function registerOpen(p) {
  p = String(p || "");
  const ext = p.split(".").pop().toLowerCase();
  if (!OPEN_EXTS.includes(ext) && !OPEN_AUDIO.includes(ext)) return { ok: false, message: "Loudbox opens songs and videos, but not that kind of file." };
  let info;
  try { info = await Deno.stat(p); } catch { return { ok: false, message: "That file isn't there anymore." }; }
  if (!info.isFile) return { ok: false, message: "That isn't a file." };
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p.toLowerCase()));
  const id = Array.from(new Uint8Array(h).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  opened.set(id, p);
  const name = p.split(/[\\/]/).pop();
  const kind = OPEN_AUDIO.includes(ext) ? "audio" : "video";
  // a video is looked at now (to play it live if Edge can't), a song only if its kind of file may need converting
  let needs = null, dur = 0;
  if (kind === "video") { const info = await probeVideo(p); liveInfo.set("open:" + id, info); needs = info.vcodec ? needsFor(ext, info.vcodec, info.acodec, info.pix) : null; dur = info.dur || 0; }
  else if (!NATIVE_AUDIO.has(ext)) needs = "audio";
  return { ok: true, id: "open:" + id, kind, needs, dur, url: `/_open/${id}/${encodeURIComponent(name)}`, name, size: info.size, added: Math.floor((info.mtime?.getTime() || Date.now()) / 1000) };
}
async function openFile(p) {
  const o = await registerOpen(p);
  if (!o.ok) return o;
  delete o.ok;
  const sinks = [...aliveSinks.values()];
  if (sinks.length) sinks[sinks.length - 1](`open ${JSON.stringify(o)}`);
  else { pendingOpen.push(o); pendingOpen = pendingOpen.slice(-1); }
  return { ok: true, sent: sinks.length > 0 };
}

// ---------- the web, through curl ----------
// The helper itself may only talk to this computer, so internet radio, podcasts and web addresses are fetched
// by curl (part of Windows 10 and 11, and of macOS), and passed on to the player as /_net/<token>?u=<address>.
// Only the player knows the token (it asks /api/net, which other websites can't), so no other page can use
// this. Seeking works (a Range asked for is passed on), and a radio station's "now playing" title (ICY
// metadata) is taken out of the sound and sent to the player windows as "icy {...}".
const NET_TOKEN = crypto.randomUUID().replace(/-/g, "");
const CURL = Deno.build.os === "windows" ? (() => { const p = `${Deno.env.get("SystemRoot") || "C:\\Windows"}\\System32\\curl.exe`; return exists(p) ? p : "curl.exe"; })() : "curl";
const icyNow = new Map();   // address -> latest title
function icySay(u, title) {
  if (icyNow.get(u) === title) return;
  icyNow.set(u, title); if (icyNow.size > 50) icyNow.delete(icyNow.keys().next().value);
  for (const push of aliveSinks.values()) push(`icy ${JSON.stringify({ u, title })}`);
}
const cat = (a, b) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
function headerEnd(b) { for (let i = 0; i + 3 < b.length; i++) if (b[i] === 13 && b[i + 1] === 10 && b[i + 2] === 13 && b[i + 3] === 10) return i; return -1; }
async function netProxy(req, u, sp) {
  if (!/^https?:\/\/[^\s]+$/i.test(u) || u.length > 4000) return new Response("Bad address", { status: 400 });
  const icy = sp.has("icy"), secs = Math.min(120, +sp.get("t") || 0);
  const args = ["-sS", "-L", "--max-redirs", "8", "--proto", "=http,https", "--proto-redir", "=http,https", "-N", "-D", "-",
    "-A", `Loudbox/${VERSION} (music player)`, "--connect-timeout", "15"];   // not --compressed: the length passed on must be the length sent
  if (secs) args.push("--max-time", String(secs));
  const range = req.headers.get("range");
  if (range && /^bytes=\d*-\d*$/.test(range)) args.push("-H", `Range: ${range}`);
  if (icy) args.push("-H", "Icy-MetaData: 1");
  args.push(u);
  let child;
  try { child = new Deno.Command(CURL, { args, stdout: "piped", stderr: "null", stdin: "null" }).spawn(); }
  catch { return new Response("curl is missing", { status: 502 }); }
  const reader = child.stdout.getReader();
  const kill = () => { try { child.kill(); } catch { /* done */ } };
  // curl writes each response's headers first (one block per redirect), then the body
  let buf = new Uint8Array(0), status = 0, head = {};
  for (;;) {
    const end = headerEnd(buf);
    if (end < 0) {
      const { value, done } = await reader.read();
      if (done || buf.length > 256_000) { kill(); return new Response("No answer from that address", { status: 502 }); }
      buf = cat(buf, value); continue;
    }
    const lines = new TextDecoder().decode(buf.subarray(0, end)).split("\r\n");
    buf = buf.subarray(end + 4);
    status = +(/^\S+\s+(\d{3})/.exec(lines[0])?.[1] || 0);
    head = {};
    for (const l of lines.slice(1)) { const k = l.indexOf(":"); if (k > 0) head[l.slice(0, k).trim().toLowerCase()] = l.slice(k + 1).trim(); }
    if ((status >= 300 && status < 400 && head.location) || status === 100) continue;   // curl followed it: the next block is the answer
    break;
  }
  const h = { "cache-control": "no-store", "content-type": head["content-type"] || "application/octet-stream", "x-content-type-options": "nosniff" };
  const metaint = icy ? +head["icy-metaint"] || 0 : 0;
  if (!metaint) for (const k of ["content-length", "content-range", "accept-ranges"]) if (head[k]) h[k] = head[k];
  if (head["icy-name"]) h["x-icy-name"] = encodeURIComponent(head["icy-name"]);
  // radio: every <metaint> bytes of sound comes one length byte and that many 16-byte blocks of "StreamTitle='…';"
  let left = metaint, meta = null, metaLeft = 0;
  const strip = (chunk) => {
    if (!metaint) return chunk;
    const out = [];
    let i = 0;
    while (i < chunk.length) {
      if (meta) {
        const n = Math.min(metaLeft, chunk.length - i);
        meta.push(chunk.subarray(i, i + n)); metaLeft -= n; i += n;
        if (!metaLeft) {
          const text = new TextDecoder().decode(meta.reduce((a, b) => cat(a, b), new Uint8Array(0)));
          const m = /StreamTitle='(.*?)';/s.exec(text);
          if (m && m[1].trim()) icySay(u, m[1].trim().slice(0, 300));
          meta = null; left = metaint;
        }
      } else if (left) {
        const n = Math.min(left, chunk.length - i);
        out.push(chunk.subarray(i, i + n)); left -= n; i += n;
      } else {
        metaLeft = chunk[i] * 16; i++;
        if (metaLeft) meta = []; else left = metaint;
      }
    }
    return out.length === 1 ? out[0] : out.reduce((a, b) => cat(a, b), new Uint8Array(0));
  };
  const body = new ReadableStream({
    start(ctl) { if (buf.length) { const b = strip(buf); if (b.length) ctl.enqueue(b); } },
    async pull(ctl) {
      try {
        const { value, done } = await reader.read();
        if (done) { ctl.close(); return; }
        const b = strip(value); if (b.length) ctl.enqueue(b);
      } catch { try { ctl.close(); } catch { /* closed */ } }
    },
    cancel() { kill(); },
  });
  return new Response(body, { status: status >= 200 && status < 600 ? status : 502, headers: h });
}

// ---------- any format, as it plays ----------
// Videos Edge can't open play anyway: ffmpeg repackages or converts them while they play, into fragmented MP4
// that the player feeds to Edge through Media Source (see liveFetch in index.html). Seeking starts ffmpeg
// again at that point. A picture that needs converting is made at up to 1080p, with the graphics card's
// encoder when there is one (NVIDIA, Intel, AMD), so it keeps up; "Convert" still makes a full-quality copy.
var liveInfo = new Map();   // "open:…" or "url:…" -> what ffprobe found
var hwEnc;                    // the graphics card's H.264 encoder, "" for none (checked once)
async function pickEncoder() {
  if (hwEnc !== undefined) return hwEnc;
  hwEnc = "";
  for (const enc of ["h264_nvenc", "h264_qsv", "h264_amf"]) {
    try {
      const r = await new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-nostdin", "-f", "lavfi", "-i", "testsrc2=s=640x360:d=0.5", "-pix_fmt", "yuv420p", "-frames:v", "8", "-c:v", enc, "-f", "null", "-"], stdout: "null", stderr: "null", stdin: "null" }).output();
      if (r.success) { hwEnc = enc; break; }
    } catch { /* not this one */ }
  }
  log(`live video: ${hwEnc || "libx264"}`);
  return hwEnc;
}
const LIVE_COPY = { h264: "avc1.640033", vp9: "vp09.00.51.08", av1: "av01.0.13M.08" };
async function liveVideo(req, sp) {
  const id = String(sp.get("id") || ""), u = String(sp.get("u") || ""), t = Math.max(0, +sp.get("t") || 0);
  let input, c, fromWeb = false, how = [];
  if (u) {
    if (!/^https?:\/\/\S+$/i.test(u)) return new Response("Bad address", { status: 400 });
    input = u; fromWeb = true;
    c = liveInfo.get("url:" + u) || await probeVideo(u, AbortSignal.timeout(25000)).catch(() => null);
    if (c) liveInfo.set("url:" + u, c);
  } else if (id.startsWith("open:")) { input = opened.get(id.slice(5)); c = liveInfo.get(id); }
  else if (id.startsWith("film:")) { const f = phone?.films.find(id.slice(5)); c = liveInfo.get(id); if (f) { input = phone.films.url(f); how = FILM_ONLY; } }
  else { input = videoPath(id); if (!vcache) await scanVideos(); c = vcache?.[id]; }
  if (!input || !c || !c.vcodec) return new Response("Not found", { status: 404 });
  const hevcOk = c.vcodec === "hevc" && extraPlays.has(bitDepth(c.pix) > 8 ? "hevc10" : "hevc");
  // the picture is copied as it is when Edge decodes it (4:2:0 colour only: other kinds show wrong colours)
  const copy = !sp.has("force") && (LIVE_COPY[c.vcodec] || hevcOk) && /^(yuvj?420p(10le)?|nv12|p010le|)$/.test(c.pix || "");
  const a = ["-hide_banner", "-nostdin", "-v", "error"];
  if (fromWeb) a.push("-reconnect", "1", "-reconnect_streamed", "1", "-reconnect_delay_max", "5", "-user_agent", `Loudbox/${VERSION}`);
  // what comes out starts at 0, which is `start` in the video: exactly where asked when the picture is
  // converted; when it's only copied, the key frame before that (and the sound starts there too, so they match)
  const start = copy && t > 0 ? await keyframeBefore(input, t, how) : t;
  if (start > 0) a.push("-ss", (copy ? start + 0.01 : start).toFixed(3));
  a.push(...how, "-i", input, "-map", "0:V:0", "-map", "0:a:0?", "-sn", "-dn");
  let codecs;
  if (copy) {
    a.push("-c:v", "copy");
    if (c.vcodec === "hevc") a.push("-tag:v", "hvc1");
    codecs = LIVE_COPY[c.vcodec] || (bitDepth(c.pix) > 8 ? "hvc1.2.4.L153.B0" : "hvc1.1.6.L153.B0");
  } else {
    const hdr = /smpte2084|arib-std-b67/.test(c.trc || "");
    const vf = ["scale=-2:'min(ih,1080)'"];
    if (hdr) vf.push("zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv");
    vf.push("format=yuv420p");
    a.push("-vf", vf.join(","));
    const enc = sp.has("sw") ? "" : await pickEncoder();
    if (enc === "h264_nvenc") a.push("-c:v", enc, "-preset", "p4", "-rc", "vbr", "-cq", "21", "-b:v", "0");
    else if (enc === "h264_qsv") a.push("-c:v", enc, "-preset", "faster", "-global_quality", "22");
    else if (enc === "h264_amf") a.push("-c:v", enc, "-quality", "speed", "-rc", "cqp", "-qp_i", "20", "-qp_p", "22");
    else a.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "21");
    a.push("-g", "60", "-profile:v", "high");
    codecs = "avc1.640028";
  }
  if (c.acodec) {
    // the sound is always made fresh: quick, and the start of a piece must already say what the sound is
    // (copied AAC from HLS and .ts files only says so later, which Edge refuses). Surround stays surround.
    const ch = c.auds?.[0]?.ch || 2;
    a.push("-c:a", "aac", "-b:a", ch > 2 ? "384k" : "192k");
    // Edge only reads the ordinary speaker layouts. Dolby sound says its surrounds stand at the sides, and ffmpeg would then write
    // a layout of its own ("stream parsing failed", and the video didn't play at all)
    if (ch > 2) a.push("-af", `aformat=channel_layouts=${ch > 5 ? "5.1" : "3.0|4.0|5.0|5.1"}`);
    codecs += ",mp4a.40.2";
  }
  a.push("-f", "mp4", "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-frag_duration", "2000000", "-max_muxing_queue_size", "4096", "pipe:1");
  return pipeProcess(a, { "content-type": "video/mp4", "x-codecs": codecs, "x-start": String(start), "x-copy": copy ? "1" : "0" });
}
async function keyframeBefore(input, t, how = []) {
  try {
    const o = await new Deno.Command(tool("ffprobe.exe"), {
      args: ["-v", "error", ...how, "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=pts_time,pkt_dts_time:format=start_time", "-of", "json", "-read_intervals", `${Math.max(0, t - 30)}%${t + 0.05}`, input],
      stdout: "piped", stderr: "null", stdin: "null", signal: AbortSignal.timeout(15000),
    }).output();
    const j = JSON.parse(decode(o.stdout) || "{}"), t0 = +j.format?.start_time || 0;
    const keys = (j.frames || []).map((f) => +(f.pts_time ?? f.pkt_dts_time) - t0).filter((x) => isFinite(x) && x <= t + 0.001);
    return keys.length ? Math.max(0, ...keys) : t;
  } catch { return t; }
}
// a radio stream Edge can't play itself (HLS, Windows Media…) as AAC
function liveAudio(sp) {
  const u = String(sp.get("u") || "");
  if (!/^https?:\/\/\S+$/i.test(u)) return new Response("Bad address", { status: 400 });
  return pipeProcess(["-hide_banner", "-nostdin", "-v", "error", "-reconnect", "1", "-reconnect_streamed", "1", "-reconnect_delay_max", "5", "-user_agent", `Loudbox/${VERSION}`,
    "-i", u, "-vn", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-f", "adts", "pipe:1"], { "content-type": "audio/aac" });
}
// ffmpeg's output as the answer; ffmpeg stops when the player stops reading
function pipeProcess(args, headers) {
  let child;
  try { child = new Deno.Command(tool("ffmpeg.exe"), { args, stdout: "piped", stderr: "piped", stdin: "null" }).spawn(); }
  catch { return new Response("ffmpeg is missing", { status: 502 }); }
  const kill = () => { try { child.kill(); } catch { /* done */ } };
  (async () => { let err = ""; for await (const b of child.stderr) err = (err + decode(b)).slice(-600); const st = await child.status; if (!st.success && err.trim()) log(`live: ${err.trim()}`); })().catch(() => {});
  const reader = child.stdout.getReader();
  const body = new ReadableStream({
    async pull(ctl) {
      try { const { value, done } = await reader.read(); if (done) ctl.close(); else ctl.enqueue(value); }
      catch { try { ctl.close(); } catch { /* closed */ } }
    },
    cancel() { kill(); },
  }, { highWaterMark: 4 });
  return new Response(body, { headers: { ...headers, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
// a song Edge can't play, converted once into vtracks\: lossless stays lossless (FLAC), the rest becomes AAC
const LOSSLESS = /^(alac|ape|wavpack|tta|mlp|truehd|pcm_.*|shorten|tak)$/;
async function convertSong(path, key) {
  const info = await probeVideo(path);
  if (!info.acodec) return { ok: false, message: "That file has no sound Loudbox can read." };
  const lossless = LOSSLESS.test(info.acodec);
  const bytes = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(key));
  const name = [...new Uint8Array(bytes)].slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("") + (lossless ? ".flac" : ".m4a");
  const out = `${TRACK_DIR}${SEP}${name}`;
  if (!exists(out)) {
    Deno.mkdirSync(TRACK_DIR, { recursive: true });
    const tmp = `${out}.part`;
    const a = ["-v", "error", "-nostdin", "-y", "-i", path, "-map", "0:a:0", "-map_metadata", "0", "-vn"];
    if (lossless) a.push("-c:a", "flac", "-f", "flac"); else a.push("-c:a", "aac", "-b:a", "256k", "-f", "ipod", "-movflags", "+faststart");
    a.push(tmp);
    const r = await new Deno.Command(tool("ffmpeg.exe"), { args: a, stdout: "null", stderr: "piped", stdin: "null" }).output();
    if (!r.success || !exists(tmp)) { try { Deno.removeSync(tmp); } catch { /* none */ } log(`song convert: ${decode(r.stderr).slice(-300)}`); return { ok: false, message: "ffmpeg couldn’t convert that song." }; }
    Deno.renameSync(tmp, out); pruneTracks();
  }
  return { ok: true, url: `/Player/vtracks/${name}`, dur: info.dur || 0, title: info.title || "" };
}
// a song dropped on the window (the browser doesn't say where it is, so the player sends it here)
async function songUpload(req) {
  const name = (new URL(req.url).searchParams.get("name") || "song").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").slice(0, 120);
  const len = +req.headers.get("content-length") || 0;
  if (!req.body || len > 400_000_000) return json({ ok: false, message: "That file is too big." }, 400);
  Deno.mkdirSync(TRACK_DIR, { recursive: true });
  const tmp = `${TRACK_DIR}${SEP}upload-${crypto.randomUUID()}-${name}`;
  try {
    const f = await Deno.open(tmp, { write: true, create: true });
    await req.body.pipeTo(f.writable);
    return json(await convertSong(tmp, `up|${name}|${len}`));
  } finally { try { Deno.removeSync(tmp); } catch { /* gone */ } }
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
globalThis.addEventListener("unload", () => { shuttingDown = true; try { lidOff(); } catch { /* at the next start */ } try { volKeys?.child.kill(); } catch { /* gone */ } try { awake?.kill(); } catch { /* gone */ } });

// ---------- music with the lid closed ----------
// Windows puts a laptop to sleep when its lid closes (on most, only on battery). If you chose that the music goes on (Customize), the
// player asks for it while something plays: then closing the lid does nothing and the laptop doesn't fall asleep by itself. What Windows had
// before is written down first (lid.json) and put back as soon as the music stops, the player closes or stops asking, and after a crash
// at the next start. A value somebody changed in between stays as they set it.
const LID_FILE = `${PLAYER_DIR}${SEP}lid.json`, LID_KEYS = [["SUB_BUTTONS", "LIDACTION"], ["SUB_SLEEP", "STANDBYIDLE"]], POWERCFG = Deno.env.get("LOUDBOX_POWERCFG");   // (a stand-in, for tests)
let lidUntil = 0, lidTimer = 0;
function powercfg(...args) {
  const [cmd, ...first] = POWERCFG ? POWERCFG.split("|") : ["powercfg.exe"], r = new Deno.Command(cmd, { args: [...first, ...args], stdin: "null", stdout: "piped", stderr: "null" }).outputSync();
  if (!r.success) throw new Error(`powercfg ${args[0]}: ${r.code}`); return decode(r.stdout);
}
function lidRead(plan, [group, key]) {   // the words are in Windows' own language: the first number is the plan, the last two are "plugged in" and "on battery"
  const s = powercfg("/qh", plan, group, key), v = s.match(/0x[0-9a-f]{8}/gi), id = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.exec(s);
  if (!v || v.length < 2 || !id) throw new Error("couldn't read the lid's setting"); return { plan: id[0], ac: parseInt(v.at(-2), 16), dc: parseInt(v.at(-1), 16) };
}
const lidWrite = (plan, [group, key], at, value) => powercfg(at === "ac" ? "/setacvalueindex" : "/setdcvalueindex", plan, group, key, String(value));
function lidOff() {
  lidUntil = 0; if (lidTimer) { clearInterval(lidTimer); lidTimer = 0; } if (!WIN) return;
  let was; try { was = JSON.parse(Deno.readTextFileSync(LID_FILE)); } catch { return; }
  try {
    for (const w of was.set) { const now = lidRead(was.plan, w.key); for (const at of ["ac", "dc"]) if (w[at] && now[at] === 0) lidWrite(was.plan, w.key, at, w[at]); }
    if (lidRead("SCHEME_CURRENT", LID_KEYS[0]).plan === was.plan) powercfg("/setactive", was.plan);
    Deno.removeSync(LID_FILE);
  } catch (e) { log(`lid: couldn't put Windows' setting back, trying again at the next start: ${e?.message || e}`); }
}
function lidOn() {
  if (!WIN) return false; lidUntil = Date.now() + 150_000; if (lidTimer) return true;
  try {
    lidOff(); lidUntil = Date.now() + 150_000; const set = []; let plan = "";
    for (const key of LID_KEYS) { const v = lidRead("SCHEME_CURRENT", key); plan = v.plan; set.push({ key, ac: v.ac, dc: v.dc }); }
    Deno.writeTextFileSync(LID_FILE, JSON.stringify({ plan, set }));   // first written down, then changed
    for (const w of set) for (const at of ["ac", "dc"]) if (w[at]) lidWrite(plan, w.key, at, 0);
    powercfg("/setactive", plan); lidTimer = setInterval(() => { if (Date.now() > lidUntil) lidOff(); }, 5000); return true;
  } catch (e) { log(`lid: ${e?.message || e}`); lidOff(); return false; }
}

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

// ---------- the line: downloads, updates and conversions ----------
// Everything that takes a while is an entry in `line`. Up to three links download side by side; the rest wait their turn. Two never
// go into the same folder at once (they'd write the same list of what's already there), Update library waits until the music downloads
// are through, and one video is converted at a time. When YouTube asks whether you're a bot or says it's too much, everything stops
// for a while and then goes on one link at a time. Downloads that aren't finished are kept in downloads.json: after a restart they're
// offered, they don't start by themselves. yt-dlp skips what's in the folder's .archive.txt and goes on with a half-loaded song.
const LINE_MAX = 3, LINE_FILE = `${PLAYER_DIR}${SEP}downloads.json`;
const WAIT_X = +(Deno.env.get("LOUDBOX_WAIT") || 60_000);   // one minute of waiting, shorter in tests
const BREAKS = [5, 10, 20, 40, 60], OFFLINE_WAITS = [.25, .5, 1, 2, 5], OFFLINE_MAX = 120, SLOW_FOR = 60;   // minutes
const line = [];
const hold = { until: 0, why: "", strikes: 0, good: 0, slowUntil: 0, offTries: 0, offSince: 0 };
let libN = 0, vidN = 0;   // go up when the library or the videos changed, so every window knows to read them again
let lastPing = Date.now();
const isLoad = (x) => x.kind === "download" || x.kind === "video";
const isActive = (x) => x.state === "running" || x.state === "waiting";
const working = () => line.some((x) => x.state === "running");
const folderKey = (x) => `${x.kind}|${WIN || MAC ? x.folder.toLowerCase() : x.folder}`;

function newEntry(kind, label, more = {}) {
  return {
    id: crypto.randomUUID(), kind, label, title: "", url: "", folder: "", playlist: false, sync: false, count: 0,
    state: "waiting", step: "", current: "", percent: 0, index: 0, total: 0, added: [], addedN: 0, skipped: 0, alreadyHad: 0,
    lastError: "", lines: [], message: "", started: 0, finished: 0, cancelled: false, ending: false, proc: null, run: null, ...more,
  };
}
// the one job a page from before the line asks about: what's running, else what waits, else what finished last
function jobView(x) {
  x ||= line.find((e) => e.state === "running" && !isLoad(e)) || line.find((e) => e.state === "running") || line.find((e) => e.state === "waiting")
    || line.filter((e) => e.finished).sort((a, b) => b.finished - a.finished)[0];
  if (!x) return null;
  const { proc: _p, run: _r, work: _w, ...rest } = x;
  return { ...rest, state: x.state === "waiting" ? "running" : x.state === "paused" ? "cancelled" : x.state, lines: x.lines.slice(-40) };
}
function whyWaiting(x) {
  if (x.state !== "waiting") return "";
  if (x.kind === "convert") return "turn";
  if (hold.until > Date.now()) return hold.why;
  if (x.kind === "update") return "downloads";
  if (line.some((e) => e.state === "running" && e.kind === "update") && x.kind === "download") return "update";
  if (line.some((e) => e.state === "running" && !e.ending && isLoad(e) && folderKey(e) === folderKey(x))) return "folder";
  return "turn";
}
const lineView = () => ({
  queue: line.map((x) => ({
    id: x.id, kind: x.kind, state: x.state, label: x.label, title: x.title, folder: x.folder, playlist: x.playlist, step: x.step, current: x.current,
    percent: x.percent, index: x.index, total: x.total || x.count, added: x.addedN, skipped: x.skipped, ending: x.ending, message: x.message, why: whyWaiting(x),
  })),
  hold: hold.until > Date.now() ? { until: hold.until, why: hold.why } : null, slow: slowNow(), libN, vidN,
});
const slowNow = () => Date.now() < hold.slowUntil;

let lineSaveT = 0;
function saveLine(soon) {
  if (soon) { lineSaveT ||= setTimeout(() => saveLine(), 3000); return; }
  clearTimeout(lineSaveT); lineSaveT = 0;
  const keep = line.filter((x) => isLoad(x) && x.state !== "done").map((x) => ({
    id: x.id, kind: x.kind, label: x.label, title: x.title, url: x.url, folder: x.folder, playlist: x.playlist, sync: x.sync, count: x.count, height: x.height, codec: x.codec,
    state: x.state, index: x.index, total: x.total, addedN: x.addedN, message: isActive(x) ? "" : x.message,
  }));
  try {
    if (!keep.length && !slowNow()) { if (exists(LINE_FILE)) Deno.removeSync(LINE_FILE); return; }
    Deno.writeTextFileSync(`${LINE_FILE}.tmp`, JSON.stringify({ line: keep, hold })); Deno.renameSync(`${LINE_FILE}.tmp`, LINE_FILE);
  } catch (e) { log(`downloads.json: ${e?.message || e}`); }
}
function loadLine() {
  let j; try { j = JSON.parse(Deno.readTextFileSync(LINE_FILE)); } catch { return; }
  for (const k of Object.keys(hold)) if (typeof j?.hold?.[k] === typeof hold[k]) hold[k] = j.hold[k];
  hold.offTries = hold.offSince = 0; if (hold.why === "offline") hold.until = 0;
  for (const x of Array.isArray(j?.line) ? j.line : []) {
    const video = x?.kind === "video", folder = video && x?.folder === "" ? "" : cleanFolderName(x?.folder);
    if (!x || !/^https?:\/\/\S+$/i.test(x.url) || folder == null || (x.kind !== "download" && !video)) continue;
    const e = newEntry(x.kind, String(x.label || ""), { title: String(x.title || ""), url: x.url, folder, playlist: !!x.playlist, sync: !!x.sync, count: +x.count || 0, height: x.height, codec: x.codec, index: +x.index || 0, total: +x.total || 0, addedN: +x.addedN || 0, work: loadLink });
    const cut = x.state === "waiting" || x.state === "running" || x.state === "paused";
    e.state = cut ? "paused" : x.state === "failed" ? "failed" : "cancelled"; e.message = cut && x.state !== "paused" ? "Loudbox was closed before this was finished." : String(x.message || "");
    line.push(e);
  }
}

function enter(x) {   // joins the line, unless the same thing is already in it
  const same = line.find((e) => e.state !== "done" && e.kind === x.kind && (x.kind === "update" ? isActive(e) : x.kind === "convert" ? isActive(e) && e.rel === x.rel : e.url === x.url && folderKey(e) === folderKey(x)));
  if (same) { if (!isActive(same)) { if (x.sync) same.sync = true; same.height = x.height; same.codec = x.codec; goOn(same); } else same.sync ||= x.sync; return same; }
  line.push(x); saveLine(); lineNext(); return x;
}
function goOn(x) {
  if (isActive(x) || !isLoad(x) || x.state === "done") return;
  Object.assign(x, { state: "waiting", cancelled: false, message: "", finished: 0, step: "", current: "", percent: 0 });
  hold.offTries = hold.offSince = 0; if (hold.why === "offline") hold.until = 0;   // somebody is here and wants it now; a break YouTube asked for stays
  saveLine(); lineNext();
}
let lineTimer = 0;
function lineNext() {
  clearTimeout(lineTimer);
  const now = Date.now(), held = hold.until > now;
  if (held) lineTimer = setTimeout(lineNext, Math.min(hold.until - now + 20, 2_000_000_000));
  for (const x of line) {
    if (x.state !== "waiting") continue;
    const on = line.filter((e) => e.state === "running" && !e.ending);
    if (x.kind === "convert") { if (!on.some((e) => e.kind === "convert")) begin(x); continue; }
    if (held || on.filter((e) => e.kind !== "convert").length >= (slowNow() ? 1 : LINE_MAX)) continue;
    if (x.kind === "update") { if (!line.some((e) => e.kind === "download" && isActive(e) && !e.ending)) begin(x); continue; }
    if (x.kind === "download" && on.some((e) => e.kind === "update")) continue;
    if (!on.some((e) => isLoad(e) && folderKey(e) === folderKey(x))) begin(x);
  }
}
const BACK = Symbol("back in the line");
function begin(x) {
  Object.assign(x, { state: "running", started: Date.now(), finished: 0, cancelled: false, ending: false, step: "", current: "", percent: 0, message: "" });
  const stopped = () => `Stopped.${isLoad(x) && x.addedN ? ` ${x.addedN === 1 ? "The one that finished was" : `The ${x.addedN} that finished were`} kept.` : ""}`;
  (async () => await x.work(x))().then((msg) => {
    if (x.cancelled) { x.state = "cancelled"; x.message = stopped(); }
    else if (msg === BACK) { x.state = x.run?.paused ? "paused" : "waiting"; x.message = x.run?.paused || ""; }
    else { x.state = "done"; x.message = msg; }
  }).catch((err) => {
    x.state = x.cancelled ? "cancelled" : "failed";
    x.message = x.cancelled ? stopped() : err instanceof Said ? err.message : `Something went wrong: ${err.message}`;
  }).finally(() => {
    x.proc = null; x.ending = false; x.current = ""; x.percent = 0; x.step = "";
    if (!isActive(x)) x.finished = Date.now();
    const done = line.filter((e) => e.state === "done" || (!isActive(e) && !isLoad(e))); for (const e of done.slice(0, -20)) line.splice(line.indexOf(e), 1);
    saveLine(); lineNext();
  });
}
class Said extends Error {}   // a message meant for the person, shown as it is
async function stopProc(x) {
  const proc = x.proc; if (!proc) return;
  // Stop the whole process tree first (yt-dlp's ffmpeg child can outlive it), then the process itself.
  if (WIN) { try { await new Deno.Command("taskkill.exe", { args: ["/PID", String(proc.pid), "/T", "/F"], stdout: "null", stderr: "null" }).output(); } catch { /* ignore */ } }
  try { proc.kill("SIGTERM"); } catch { /* already gone */ }
}
async function stopEntry(x) {
  if (x.state === "waiting") { x.state = "cancelled"; x.finished = Date.now(); x.message = x.addedN ? `Stopped. The ${x.addedN === 1 ? "one that finished was" : `${x.addedN} that finished were`} kept.` : "Stopped before it started."; saveLine(); lineNext(); return; }
  if (x.state !== "running" || x.ending) return;   // the songs are in already, only the library is still being read
  x.cancelled = true; await stopProc(x);
}
function pauseAll(message) {   // what's running and being sent back to the line ends up paused as well
  for (const x of line) if (!isLoad(x)) continue; else if (x.state === "waiting") { x.state = "paused"; x.message = message; x.finished = Date.now(); } else if (x.state === "running" && x.run) x.run.paused = message;
}
const siteName = (u) => { try { const h = new URL(u).hostname.replace(/^(www|m|music)\./, ""); return /^(youtube\.com|youtu\.be)$/.test(h) ? "YouTube" : h; } catch { return "The site"; } };
// The site asked whether this is a bot, or said it's too many requests: nothing more is asked of it for a while.
function takeBreak(err, url) {
  if (hold.why === "break" && hold.until > Date.now()) return;   // several heard it at the same time
  const site = siteName(url), mins = /up to an hour/i.test(err) ? 60 : BREAKS[Math.min(hold.strikes, BREAKS.length - 1)];
  hold.strikes++; hold.good = 0;
  if (hold.strikes > BREAKS.length) {
    hold.strikes = 0; hold.until = Date.now() + 60 * WAIT_X; hold.why = "break"; hold.slowUntil = hold.until + SLOW_FOR * WAIT_X;
    pauseAll(`${site} keeps saying it's too much. Try again tomorrow: what's in already stays.`);
  } else { hold.until = Date.now() + mins * WAIT_X; hold.why = "break"; hold.slowUntil = hold.until + SLOW_FOR * WAIT_X; }
  log(`${site} asked for a break (${hold.strikes}): ${String(err).slice(0, 160)}`);
  for (const x of line) if (x.state === "running" && !x.ending && isLoad(x) && x.run) { x.run.back = true; stopProc(x); }
}
function wentOffline() {
  const now = Date.now(); if (hold.until > now) return;
  hold.offSince ||= now;
  if (now - hold.offSince > OFFLINE_MAX * WAIT_X) { hold.offSince = hold.offTries = 0; pauseAll("The internet was gone for a long time."); return; }
  hold.until = now + OFFLINE_WAITS[Math.min(hold.offTries++, OFFLINE_WAITS.length - 1)] * WAIT_X; hold.why = "offline";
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

async function run(me, cmd, cmdArgs, onLine) {
  if (me.cancelled) return -1;
  const child = new Deno.Command(cmd, {
    args: cmdArgs, stdout: "piped", stderr: "piped", stdin: "null", env: childEnv(),
  }).spawn();
  me.proc = child;
  await Promise.all([pump(child.stdout, onLine), pump(child.stderr, onLine)]);
  const status = await child.status;
  me.proc = null;
  return status.code;
}

function logLine(me, text) {
  me.lines.push(text);
  if (me.lines.length > 400) me.lines.splice(0, me.lines.length - 400);
}
function gotOne(me, title) {
  me.addedN++; me.added.push(title); if (me.added.length > 200) me.added.shift();
  saveLine(true);
}

const REFUSED = /not a bot|HTTP Error 429|too many requests|rate.?limited/i, DISK_FULL = /no space left|not enough space|disk full/i;
const NO_NET = /getaddrinfo|failed to resolve|name resolution|timed out|failed to establish|connection (was |has been )?(refused|reset|aborted|broken)|connection lost|unreachable|incomplete ?read|remote end closed|WinError 100(5[1-4]|6[0-5])/i;
function ytdlpLine(me, text) {
  const r = me.run;
  if (text.startsWith("ADDED\t")) { r.net = 0; gotOne(me, text.slice(6)); hold.offTries = hold.offSince = 0; if (++hold.good >= 25) hold.strikes = 0; return; }
  if (text.startsWith("LIST\t")) { r.list = true; const n = +text.split("\t")[1]; if (n) me.total = n; return; }   // the whole list has been gone through
  if (r.back || r.full) return;   // it's being stopped; what it still says doesn't count
  if (text.startsWith("NOW\t")) {
    const [, idx, total, title] = text.split("\t");
    me.current = title; me.percent = 0; r.net = 0; r.began = true;
    if (idx && total && idx !== "NA" && total !== "NA") { me.index = +idx; me.total = +total; }
    return;
  }
  if (text.startsWith("PCT")) { const m = /([\d.]+)%/.exec(text); if (m) me.percent = +m[1]; return; }
  if (/^ERROR:/.test(text)) {
    logLine(me, text);
    if (REFUSED.test(text)) { r.back = true; takeBreak(text, me.url); stopProc(me); return; }
    if (DISK_FULL.test(text)) { r.full = true; stopProc(me); return; }
    if (NO_NET.test(text) && !/HTTP Error \d/.test(text)) {
      // one song that didn't come through is tried again at the end; three in a row, or nothing at all, means the internet is gone
      r.missed++; if (!r.began || ++r.net >= 3) { r.back = true; wentOffline(); stopProc(me); return; }
    } else r.net = 0;
    me.skipped++; me.lastError = text; return;
  }
  logLine(me, text);
}

// The library is only ever read by one at a time. Downloads that finish while it's being read share the next round.
let libLock = Promise.resolve(), libSoon = null;
function withLibrary(fn) { const p = libLock.then(fn); libLock = p.catch(() => {}); return p; }
const freshLibrary = () => libSoon ||= withLibrary(async () => {
  await new Promise((r) => setTimeout(r, 700)); libSoon = null;
  const me = newEntry("library", ""), code = await rebuildLibrary(me, false); libN++;
  if (code !== 0) log(`the library couldn't be read again (${code}): ${me.lines.slice(-3).join(" / ").slice(0, 400)}`);
  return code === 0;
});
async function rebuildLibrary(me, withDownloads) {
  const onLine = (text) => {
    const m = /^\s+\+ (.+)$/.exec(text);
    if (m) { gotOne(me, m[1]); return; }
    logLine(me, text);
  };
  if (WIN && Deno.env.get("LOUDBOX_SCAN") !== "js") {   // LOUDBOX_SCAN=js tries the macOS/Linux scanner on Windows
    const psArgs = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", `${PLAYER_DIR}${SEP}build-library.ps1`];
    if (!withDownloads) psArgs.push("-SkipDownloads");
    return await run(me, "powershell.exe", psArgs, onLine);
  }
  const a = ["run", "--no-prompt", "--allow-read", `--allow-write=${MUSIC_DIR}`, "--allow-run", "--allow-env", "--allow-net=i.ytimg.com", `${PLAYER_DIR}${SEP}scan-library.js`];
  if (!withDownloads) a.push("--skip-downloads");
  return await run(me, Deno.execPath(), a, onLine);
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

// Turns a yt-dlp error line into something a person can act on. The words name the site the link leads to.
function friendly(errLine, url) {
  const e = String(errLine || "").replace(/^ERROR:\s*(\[[^\]]+\]\s*)?/, "").replace(/^[\w-]{11}:\s*/, "");
  const site = url ? siteName(url) : "YouTube", yt = site === "YouTube", http = +(/HTTP Error (\d{3})/.exec(e) || [])[1] || 0;
  if (!e) return "Couldn't read that link. Check it, and check that you're online.";
  if (/not a bot/i.test(e)) return `${site} asked to confirm you're not a bot. Wait a minute, then try again.`;
  if (/confirm your age|age.restricted|inappropriate for some users/i.test(e)) return `${site} only plays this one for signed-in adults, so it can't be downloaded.`;
  if (/drm/i.test(e)) return "This one is copy-protected (DRM), so it can't be downloaded. Streaming services like Netflix work this way.";
  if (/requires? (an? )?(account|login|sign)|log ?in to|members.only|premium members/i.test(e)) return "This one needs a signed-in account to watch, so it can't be downloaded.";
  if (/playlist (does not exist|is private|type is unviewable)/i.test(e)) return yt ? "That playlist is private or gone. If it's yours, set it to Unlisted on YouTube." : "That playlist is private or gone.";
  if (/private video|video unavailable|not available|has been removed|does not exist/i.test(e)) return `That one isn't available on ${site} anymore.`;
  if (/unsupported url|is not a valid url/i.test(e)) return yt ? "That link isn't a YouTube song or playlist." : `Found no song or video on that page of ${site}.`;
  if (http === 404 || http === 410) return `There's nothing at that address on ${site}. Check the link.`;
  if (http === 401 || http === 403) return `${site} doesn't hand this one out, so it can't be downloaded.`;
  if (http >= 500) return `${site} has trouble right now. Try again later.`;
  if (/getaddrinfo|failed to resolve/i.test(e)) return yt ? "Couldn't reach YouTube. Check that you're online." : `Couldn't find ${site}. Check the link, and check that you're online.`;
  if (/unable to download webpage|timed out|connection|network/i.test(e)) return yt ? "Couldn't reach YouTube. Check that you're online." : `${site} doesn't answer. Check the link, or try again later.`;
  const short = e.replace(/\s*(Use --cookies|See https?:|Also see https?:).*$/i, "").trim();
  return `${site} said: ${short.length > 160 ? short.slice(0, 157) + "..." : short}`;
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
  if (REFUSED.test(err) && !text) takeBreak(err, url);
  if (!out.success || !text) return { ok: false, message: friendly(err, url) };
  const [listTitle, count, title, who] = text.split("\t");
  return listTitle
    ? { ok: true, kind: "playlist", title: listTitle, count: +count || null }
    : { ok: true, kind: "song", title: title || "Untitled", artist: who || "" };
}

// kind "music": songs (the audio YouTube serves, kept as it is: usually Opus, else AAC) into Music\<folder>, then the music library is rebuilt.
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
function download(url, folder, sync, playlist, kind, quality = {}, title = "", count = 0) {
  if (!folder && kind !== "video") return null;
  const where = folder || "Videos";
  return enter(newEntry(kind === "video" ? "video" : "download", `${playlist ? "Downloading the playlist" : "Downloading"} into ${where}`,
    { url, folder, sync, playlist, title, count, height: quality.height, codec: quality.codec, work: loadLink }));
}
async function loadLink(me) {
  const { url, folder, playlist } = me, video = me.kind === "video", where = folder || "Videos";
  const root = video ? VIDEOS_DIR : MUSIC_DIR, dest = folder ? `${root}${SEP}${folder}` : root;
  const archive = video
    ? `${PLAYER_DIR}${SEP}video-archives${SEP}${folder ? folder.replace(/[^\w -]/g, "_") : "_main"}.txt`
    : `${dest}${SEP}.archive.txt`;
  me.step = "Downloading";
  Deno.mkdirSync(dest, { recursive: true });
  if (video) Deno.mkdirSync(`${PLAYER_DIR}${SEP}video-archives`, { recursive: true });
  const a = video
    ? [...videoFormatArgs(me.height, me.codec), "--embed-metadata", "--embed-thumbnail", "--write-subs", "--sub-langs", "en.*,-live_chat", "--convert-subs", "vtt"]
    : ["-f", "ba/b", "-x", "--embed-metadata", "--parse-metadata", `%(album|${folder})s:%(meta_album)s`];
  a.push(
    "--no-simulate", "--no-warnings", "--newline", "--progress",
    "--progress-template", "download:PCT %(progress._percent_str)s",
    "--print", "before_dl:NOW\t%(playlist_index|NA)s\t%(n_entries|NA)s\t%(title)s",
    "--print", "after_move:ADDED\t%(title)s",
    "--print", "playlist:LIST\t%(playlist_count|NA)s",   // also comes when there was nothing new on the list
    "--download-archive", archive,
    "-o", `${dest}${SEP}%(playlist_index&{:03d} - |)s%(title)s.%(ext)s`,
  );
  if (!playlist) a.push("--no-playlist");
  if (slowNow()) a.push("--sleep-requests", "1", "--sleep-interval", "3", "--max-sleep-interval", "8");
  a.push("--", url);
  for (let round = 0; ; round++) {
    me.skipped = 0; me.lastError = "";
    const r = me.run = { began: false, list: false, back: false, full: false, net: 0, missed: 0 };
    const code = await run(me, tool("yt-dlp.exe"), a, (text) => ytdlpLine(me, text));
    if (me.cancelled) {
      // the half-downloaded files yt-dlp leaves behind when it's stopped (only ones from this download)
      try {
        for (const e of Deno.readDirSync(dest)) {
          if (!e.isFile || !/\.(part|ytdl)$|\.part-Frag\d+$|\.f\d+\.\w+$|\.temp\.\w+$/i.test(e.name)) continue;
          const p = `${dest}${SEP}${e.name}`;
          try { if ((Deno.statSync(p).mtime?.getTime() || 0) >= me.started - 5000) Deno.removeSync(p); } catch { /* in use */ }
        }
      } catch { /* folder gone */ }
      if (me.addedN) { if (video) videosChanged(); else freshLibrary().catch(() => {}); }   // the ones that came through show up
      return "";
    }
    if (r.back) return BACK;
    if (r.full) throw new Said("The disk is full. Make some room, then press Go on.");
    if (r.missed && round < 2) continue;   // a shaky connection: the songs it lost get another try
    if (code !== 0 && !me.skipped) throw new Said("The download broke off. Go on picks it up where it was.");
    if (!r.began && !r.list && me.skipped && !me.addedN) throw new Said(`Couldn't download it. ${friendly(me.lastError, me.url)}`);
    break;
  }
  me.current = ""; me.percent = 0; me.ending = true;
  const n = me.addedN, one = video ? "video" : "song", many = video ? "videos" : "songs", total = me.total || me.count;
  if (!video && me.sync && playlist) {
    const listFile = `${PLAYER_DIR}${SEP}playlists.txt`;
    const current = exists(listFile) ? Deno.readTextFileSync(listFile) : "";
    if (!current.includes(url)) Deno.writeTextFileSync(listFile, (current.endsWith("\n") || !current ? current : current + "\n") + `${folder} | ${url}\n`);
  }
  // the slot is free from here: the next one starts while this one's songs are being read in
  me.step = video ? "Making thumbnails" : "Updating the library"; saveLine(); lineNext();
  const read = video ? (await videosChanged(), true) : await freshLibrary();
  // yt-dlp says nothing about what it already has
  me.alreadyHad = playlist ? Math.max(0, total - n - me.skipped) : n || me.skipped ? 0 : 1;
  const parts = [n ? `Added ${n} ${n === 1 ? one : many} to ${where}.` : me.alreadyHad || !me.skipped ? `You already have ${playlist ? `all of ${me.title || "this playlist"}` : `this ${one}`} in ${where}.` : `No ${many} were added.`];
  if (n === 0 && playlist && me.skipped && me.alreadyHad) parts[0] = `Nothing new for ${where}.`;
  if (me.skipped) parts.push(`${me.skipped} couldn't be downloaded (removed or blocked${video ? "" : ` on ${siteName(url)}`}).`);
  if (!video && me.sync && playlist) parts.push("The Update library button will keep checking this playlist for new songs.");
  if (!read) parts.push("The song list couldn't be refreshed. Press Update library.");
  return parts.join(" ");
}
async function videosChanged() { if (scanning) await scanning.catch(() => {}); await scanVideos(); vidN++; }

function update() {
  return enter(newEntry("update", "Updating your library", { work: async (me) => await withLibrary(async () => {
    me.step = "Checking playlists and updating the library";
    await rebuildLibrary(me, true); libN++;
    const n = me.addedN;
    return n ? `Added ${n} new ${n === 1 ? "song" : "songs"}.` : "Your library is up to date. No new songs in your playlists.";
  }) }));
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

async function probeVideo(path, signal, how = []) {
  const out = await new Deno.Command(tool("ffprobe.exe"), {
    signal,
    args: ["-v", "error", ...how, "-show_chapters", "-show_entries",
      "format=duration:format_tags=title:stream=index,codec_type,codec_name,width,height,pix_fmt,color_transfer,avg_frame_rate,r_frame_rate,channels:stream_tags=language,title:stream_disposition=attached_pic,default:chapter=start_time:chapter_tags=title",
      "-of", "json", path],
    stdout: "piped", stderr: "null", stdin: "null",
  }).output();
  let j = {};
  try { j = JSON.parse(decode(out.stdout) || "{}"); } catch { /* unreadable */ }
  const streams = j.streams || [];
  const v = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const cover = streams.find((s) => s.codec_type === "video" && s.disposition?.attached_pic);
  const a = streams.find((s) => s.codec_type === "audio");
  // frames a second, for stepping one frame at a time ("30000/1001" → 29.97)
  const rate = (r) => { const [n, d] = String(r || "").split("/").map(Number); return n > 0 && d > 0 && n / d < 400 ? Math.round(n / d * 1000) / 1000 : 0; };
  return {
    fps: rate(v?.avg_frame_rate) || rate(v?.r_frame_rate),
    chap: (j.chapters || []).map((c, i) => [Math.round(+c.start_time * 1000) / 1000, String(c.tags?.title || c.tags?.TITLE || `Chapter ${i + 1}`).slice(0, 120)]).filter((c) => isFinite(c[0])),
    dur: +j.format?.duration || 0, title: j.format?.tags?.title || j.format?.tags?.TITLE || "",
    w: v?.width || 0, h: v?.height || 0, vcodec: v?.codec_name || "", acodec: a?.codec_name || "",
    pix: v?.pix_fmt || "", trc: v?.color_transfer || "",
    cover: cover ? cover.index : null,
    subs: streams.filter((s) => s.codec_type === "subtitle" && TEXT_SUBS.has(s.codec_name))
      .map((s) => ({ index: s.index, lang: s.tags?.language || "", title: s.tags?.title || "" })),
    // subtitles that are pictures (Blu-ray and DVD rips): they can't be shown, but the player says they're there
    isubs: streams.filter((s) => s.codec_type === "subtitle" && !TEXT_SUBS.has(s.codec_name)).length,
    // every sound track: films often have several languages, a commentary, or a stereo and a surround mix
    auds: streams.filter((s) => s.codec_type === "audio")
      .map((s) => ({ index: s.index, codec: s.codec_name || "", ch: s.channels || 0, lang: s.tags?.language || "", title: s.tags?.title || "" })),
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
      else if (c.vcodec && (c.pix == null || c.chap == null || c.auds == null)) c.fresh = true;   // probed before 1.7: look again for the bit depth, chapters, frame rate and tracks (the thumbnail stays)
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
        needs, thumb: c.thumb ? `/Player/vthumbs/${c.thumb}` : null, subs: sidecars, chap: c.chap || [], fps: c.fps || 0,
        // the tracks inside the file (the player asks for one with /api/vsub or /api/vaudio, by its number here)
        esubs: (c.subs || []).map((s, i) => ({ lang: s.lang, label: trackLabel(s.lang, s.title, `Subtitles ${i + 1}`) })), isubs: c.isubs || 0,
        auds: (c.auds || []).length > 1 ? c.auds.map((a, i) => ({ lang: a.lang, label: trackLabel(a.lang, a.title, `Sound ${i + 1}`), ch: a.ch })) : [],
      });
    }
    return { videos };
  })().finally(() => { scanning = null; });
  return scanning;
}

// "English", "English (Commentary)", "Japanese (SDH)"
function trackLabel(lang, title, none) {
  const l = lang && lang !== "und" ? subLabel(lang) : "";
  const t = String(title || "").trim();
  return l && t && t.toLowerCase() !== l.toLowerCase() ? `${l} (${t})` : l || t || none;
}

// ---------- recaps, title sequences and credits ----------
// Found by comparing an episode's sound with other episodes of the show (skip-intro.js, a worker of its own). The answers are kept
// in vskip.json, the episodes' sound prints (about 170 KB each) in vprints\.
const SKIP_FILE = `${PLAYER_DIR}${SEP}vskip.json`, PRINT_DIR = `${PLAYER_DIR}${SEP}vprints`;
let skipDb = null, skipWorker = null, skipRest = 0, skipBusy = null, skipN = 0;
const skipQueue = [];
async function skipKey(id) {
  const full = videoPath(id), c = vcache?.[id]; if (!full || !c || !c.acodec || !exists(full)) return null;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`1|${id}|${c.size}|${c.mtime}`));
  return { file: full, key: Array.from(new Uint8Array(h).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("") };
}
function skipNext() {
  if (skipBusy || !skipQueue.length) return;
  const i = skipQueue.findIndex((j) => !j.later), j = skipQueue.splice(Math.max(0, i), 1)[0]; skipBusy = j; clearTimeout(skipRest);
  const done = (r) => {
    if (skipBusy !== j) return; skipBusy = null; clearTimeout(j.limit);
    if (r.error) log(`recaps and credits of ${j.id}: ${r.error}`);
    else { skipDb[j.job.ep.key] = { recap: r.recap, intro: r.intro, credits: r.credits, b: j.job.before.length, o: j.job.others.length }; try { Deno.writeTextFileSync(SKIP_FILE, JSON.stringify(skipDb)); } catch (e) { log(`skip file: ${e}`); } }
    j.done(r); skipRest = setTimeout(() => { skipWorker?.terminate(); skipWorker = null; prunePrints(); }, 60_000); skipNext();
  };
  if (!skipWorker) {
    skipWorker = new Worker(new URL("./skip-intro.js", import.meta.url).href, { type: "module" });
    skipWorker.onmessage = (m) => { if (skipBusy && m.data.n === skipBusy.job.n) skipBusy.finish(m.data); };
    skipWorker.onerror = (e) => { e.preventDefault(); skipWorker = null; skipBusy?.finish({ error: e.message || "the worker stopped" }); };
  }
  j.finish = done; j.limit = setTimeout(() => { skipWorker?.terminate(); skipWorker = null; done({ error: "it took too long" }); }, 240_000);
  skipWorker.postMessage(j.job);
}
function prunePrints() {
  try {
    const all = [...Deno.readDirSync(PRINT_DIR)].map((e) => { const p = `${PRINT_DIR}${SEP}${e.name}`, st = Deno.statSync(p); return { p, size: st.size, t: st.mtime?.getTime() || 0 }; }).sort((a, b) => b.t - a.t);
    let sum = 0; for (const f of all) { sum += f.size; if (sum > 60e6) { try { Deno.removeSync(f.p); } catch { /* in use */ } } }
  } catch { /* none yet */ }
}
async function skipFind(body) {
  if (!vcache) return { ok: false };
  if (!skipDb) { try { skipDb = JSON.parse(Deno.readTextFileSync(SKIP_FILE)); } catch { skipDb = {}; } }
  const list = async (l) => (await Promise.all((Array.isArray(l) ? l : []).slice(0, 4).map(skipKey))).filter(Boolean);
  const ep = await skipKey(body.id), before = await list(body.before), others = await list(body.others); if (!ep || !others.length) return { ok: false };
  const was = skipDb[ep.key]; if (was && was.b >= before.length && was.o >= others.length) return { ok: true, recap: was.recap, intro: was.intro, credits: was.credits };
  const same = [skipBusy, ...skipQueue].find((j) => j && j.job.ep.key === ep.key); if (same) { if (!body.later) same.later = false; return await same.wait; }
  if (skipQueue.length > 8) return { ok: false };
  const j = { id: body.id, later: !!body.later, job: { n: ++skipN, ffmpeg: tool("ffmpeg.exe"), dir: PRINT_DIR.replaceAll("\\", "/"), ep, before, others } };
  j.wait = new Promise((r) => j.done = (x) => r(x.error ? { ok: false } : { ok: true, recap: x.recap, intro: x.intro, credits: x.credits })); skipQueue.push(j); skipNext(); return await j.wait;
}

// A track out of a video, made once and kept in vtracks\ (cleared down to the newest 2 GB).
const TRACK_DIR = `${PLAYER_DIR}${SEP}vtracks`;
const trackJobs = new Map();
function pruneTracks() {
  try {
    const all = [...Deno.readDirSync(TRACK_DIR)].filter((e) => e.isFile).map((e) => { const p = `${TRACK_DIR}${SEP}${e.name}`, st = Deno.statSync(p); return { p, size: st.size, t: st.mtime?.getTime() || 0 }; })
      .sort((a, b) => b.t - a.t);
    let sum = 0;
    for (const f of all) { sum += f.size; if (sum > 2e9) { try { Deno.removeSync(f.p); } catch { /* in use */ } } }
  } catch { /* no folder yet */ }
}
// the ways an audio track can play in Edge as it is; anything else (Dolby, DTS, PCM…) becomes AAC
const AUDIO_AS = { aac: ["m4a", "ipod"], mp3: ["mp3", "mp3"], opus: ["webm", "webm"], vorbis: ["webm", "webm"], flac: ["flac", "flac"] };
async function extractTrack(id, kind, n) {
  const full = videoPath(id), c = vcache?.[id];
  if (!full || !c || !exists(full)) return { ok: false, message: "That video isn’t in your Videos folder any more." };
  const list = kind === "sub" ? c.subs : c.auds, tr = list && list[n];
  if (!tr) return { ok: false, message: "That track isn’t in the file." };
  const as = kind === "sub" ? ["vtt", "webvtt"] : AUDIO_AS[tr.codec] || ["m4a", "ipod"];
  const name = `${(await thumbName(id, c)).replace(/\.jpg$/, "")}-${kind}${n}.${as[0]}`, out = `${TRACK_DIR}${SEP}${name}`;
  const url = `/Player/vtracks/${name}`;
  if (exists(out)) { try { const now = new Date(); Deno.utimeSync(out, now, now); } catch { /* fine */ } return { ok: true, url, file: out }; }
  if (!trackJobs.has(name)) {
    trackJobs.set(name, (async () => {
      Deno.mkdirSync(TRACK_DIR, { recursive: true });
      const tmp = `${out}.part`;
      const a = ["-v", "error", "-nostdin", "-y", "-i", full, "-map", `0:${tr.index}`, "-vn"];
      if (kind === "sub") a.push("-f", "webvtt");
      else if (AUDIO_AS[tr.codec]) a.push("-c:a", "copy", "-f", as[1]);
      else a.push("-c:a", "aac", "-b:a", tr.ch > 2 ? "320k" : "192k", "-f", "ipod");   // surround stays surround; the player mixes it down
      if (as[1] === "ipod") a.push("-movflags", "+faststart");
      a.push(tmp);
      const r = await new Deno.Command(tool("ffmpeg.exe"), { args: a, stdout: "null", stderr: "piped", stdin: "null" }).output();
      if (!r.success || !exists(tmp)) { try { Deno.removeSync(tmp); } catch { /* none */ } log(`track ${kind}${n} of ${id}: ${decode(r.stderr).slice(-400)}`); return false; }
      Deno.renameSync(tmp, out); pruneTracks(); return true;
    })().finally(() => trackJobs.delete(name)));
  }
  return (await trackJobs.get(name)) ? { ok: true, url, file: out } : { ok: false, message: "ffmpeg couldn’t take that track out of the file." };
}

function srtToVtt(text) {
  return "WEBVTT\n\n" + text.replace(/^\uFEFF/, "").replace(/\r/g, "").replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, "$1.$2");
}

// The sound tracks a converted copy keeps: all of them (languages, commentary), so they can still be picked.
// When the sound is copied as it is, only the tracks an MP4 can hold and Edge can play come along.
function convAudioMaps(c, needs) {
  const auds = c.auds || [];
  if (!auds.length) return ["-map", "0:a:0?"];
  const copying = needs === "remux" || (needs !== "audio" && (!c.acodec || OK_AUDIO.has(c.acodec) || extraPlays.has(c.acodec)));
  const keep = copying ? auds.filter((t, i) => i === 0 || OK_AUDIO.has(t.codec) || extraPlays.has(t.codec)) : auds;
  return keep.flatMap((t) => ["-map", `0:${t.index}`]);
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
  const tmp = `${stemPath}.converting.mp4`;
  const name = rel.split("/").pop();
  return enter(newEntry("convert", `Converting ${name}`, { rel, title: c.title || name, work: async (me) => {
    const out = exists(`${stemPath}.mp4`) ? `${stemPath} (converted).mp4` : `${stemPath}.mp4`;   // looked at now: another one may have been converted while this one waited
    me.step = "Converting"; me.current = c.title || name; me.percent = 0;
    if (outside) Deno.mkdirSync(`${VIDEOS_DIR}${SEP}${CONVERTED}`, { recursive: true });
    const a = ["-hide_banner", "-nostdin", "-y", "-i", full, "-map", "0:V:0", ...convAudioMaps(c, needs)];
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
    const code = await run(me, tool("ffmpeg.exe"), a, (line) => {
      const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
      if (m) { if (c.dur) me.percent = Math.min(100, +m[1] / 1e6 / c.dur * 100); return; }
      if (/^[a-z_]+=/.test(line)) return; // the rest of ffmpeg's progress report
      logLine(me, line);
    });
    if (me.cancelled || code !== 0) {
      try { Deno.removeSync(tmp); } catch { /* not created */ }
      if (me.cancelled) return "";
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
    me.step = "Making thumbnails";
    me.ending = true; await videosChanged();
    return outside ? `“${c.title || name}” can play now. The copy is in your Videos folder, under ${CONVERTED}; the original wasn't changed.`
      : `“${c.title || name}” can play now. The original file is still in the folder; you can delete it to save space.`;
  } }));
}

// ---------- cut to the music ----------
// "Cut it to the music" (fanedit.js, and "cut to the music" in index.html) makes a music video out of your own films and shows as the
// song plays. For that the page has to know where every shot of a video begins and what it's like. ffmpeg plays a video in very small
// pictures (48 by 27, twelve a second), and wherever the picture changes all at once, a shot ends. A few short stretches spread over
// what was picked are looked at first, so the edit can begin within seconds; the rest follows two minutes at a time, from all over
// the videos, at the lowest priority and one at a time, and only while an edit is open. What was learned is kept in fanedit\, a
// small file a video, under its path, size and date: a video is only ever looked at once.
const FAN_DIR = `${PLAYER_DIR}${SEP}fanedit`, FAN_W = 48, FAN_H = 27, FAN_FPS = 12, FAN_PX = FAN_W * FAN_H, FAN_T = 18, FAN_FRAME = FAN_W * (FAN_H + FAN_T) * 3;
// the small picture, and under it a map of where thin bright strokes are in the lower half: that's what names and other words look like
const FAN_VF = `fps=${FAN_FPS}:start_time=0,split[a][b];[a]scale=${FAN_W}:${FAN_H}:flags=area,format=rgb24[p];[b]crop=iw:ih*.5:0:ih*.5,scale=640:180:flags=area,format=gray,split[c][d];[d]erosion,erosion,dilation,dilation[e];[c][e]blend=all_mode=difference,lut=y='if(gt(val,70),255,0)',scale=${FAN_W}:${FAN_T}:flags=area,format=rgb24[t];[p][t]vstack`;
const fanDb = new Map();
let fanUntil = 0, fanIds = [], fanQueue = [], fanQuick = 0, fanSlow = false, fanTick = 0, fanSince = 0, fanSaves = 0;
const fanStat = { files: new Set(), runs: 0, ms: 0 };   // what looking has cost since the helper started: videos opened, times ffmpeg ran, how long it ran
// ffmpeg at the lowest priority (low: true), or a step under the player's (low: "below"): the lowest gets the slow half of a processor and
// takes three times as long. On Windows through "start /low" (the file's name goes in as a variable, so no name can break the line)
function fanSpawn(args, file, low) {
  const o = { stdout: "piped", stderr: "null", stdin: "null" };
  if (low && WIN) {
    const q = (a) => /[%\s"&|<>^()]/.test(a) ? `"${a}"` : a;
    try { return new Deno.Command("cmd.exe", { ...o, args: [`/d /s /c "start "" /${low === "below" ? "belownormal" : "low"} /b /wait ${q(tool("ffmpeg.exe"))} ${args.map((a) => a === file ? '"%FAN_IN%"' : q(a)).join(" ")}"`], windowsRawArguments: true, env: { FAN_IN: file } }).spawn(); } catch { /* then the plain way */ }
  }
  if (low && !WIN) { try { return new Deno.Command("nice", { ...o, args: ["-n", low === "below" ? "8" : "19", tool("ffmpeg.exe"), ...args] }).spawn(); } catch { /* no nice here */ } }
  return new Deno.Command(tool("ffmpeg.exe"), { ...o, args }).spawn();
}
// one stretch of a video as small pictures: what each one is like, how much it differs from the one before, where the picture slides
// to, and whether it stands in the middle of a dissolve or a fade. st counts over the whole file how bright every place gets (for
// black bars and a logo in a corner).
function fanFrames(st) {
  let prev = null, part = new Uint8Array(0), hist0 = null; const rows = [], ring = [], N = FAN_PX, skin = new Uint8Array(N), todo = [], maps = [];
  // words that stand still (the names over the first minutes of a show): one line of strokes that stays for three quarters of a second, with nothing like it above and below
  const words = (f) => {
    const m = new Uint8Array(FAN_W * FAN_T); for (let k = 0, p = N * 3; k < m.length; k++, p += 3) m[k] = f[p]; maps.push(m); if (maps.length > 9) maps.shift(); if (maps.length < 9) return;
    const mn = maps[0].slice(), mx = maps[0].slice(); for (const o of maps) for (let k = 0; k < mn.length; k++) { if (o[k] < mn[k]) mn[k] = o[k]; if (o[k] > mx[k]) mx[k] = o[k]; }
    for (let yy = 3; yy < FAN_T - 1; yy++) for (let x = 2; x < FAN_W - 2; x++) {
      if (mn[yy * FAN_W + x] < 30) continue; let e = x, hole = 0, c = 0, still = 0; while (e < FAN_W - 1) { const k = yy * FAN_W + e; if (mn[k] >= 30) { hole = 0; c++; still += mn[k] / Math.max(1, mx[k]); } else if (++hole > 1) break; e++; } const len = e - hole - x + (e >= FAN_W - 1 ? 0 : 0);
      if (c >= 5 && len <= 32 && c > len * .7 && still / c > .6) { let around = 0, own = 0; for (let k = x; k < x + len; k++) { own += mn[yy * FAN_W + k]; around += Math.max(mn[(yy - 3) * FAN_W + k], yy + 2 < FAN_T ? mn[(yy + 2) * FAN_W + k] : 0); } if (around < own * .35) { for (let k = Math.max(0, rows.length - 9); k < rows.length; k++) rows[k][15] = 1; return; } } x = e; }
  };
  // how far the picture slid between two frames: the shift at which they fit best (-3 to 3 small pictures), sideways or up and down
  const slide = (a, b, vert) => {
    let best = 0, bv = 1e12, v0 = 0; const s = [];
    for (let k = -3; k <= 3; k++) { let d = 0; for (let y = 4; y < FAN_H - 4; y++) for (let x = 4 + (y & 1); x < FAN_W - 4; x += 2) d += Math.abs(a[y * FAN_W + x] - b[vert ? (y + k) * FAN_W + x : y * FAN_W + x + k]); s.push(d); if (!k) v0 = d; if (d < bv) { bv = d; best = k; } }
    if (!best || bv > v0 * .8 || v0 < 380) return 0; const i = best + 3, l = s[i - 1] ?? s[i], r = s[i + 1] ?? s[i], den = l + r - 2 * s[i]; return -(best + (den > 0 ? Math.max(-.5, Math.min(.5, (l - r) / (2 * den))) : 0));
  };
  // eight by five places, how light each is: two shots of the same view have the same
  const small = (y) => { const v = new Float32Array(40); for (let b = 0; b < 5; b++) for (let a = 0; a < 8; a++) { let s = 0, n = 0; for (let j = Math.floor(b * FAN_H / 5); j < Math.floor((b + 1) * FAN_H / 5); j++) for (let i = a * 6; i < a * 6 + 6; i++) { s += y[j * FAN_W + i]; n++; } v[b * 8 + a] = s / n; } return v; };
  const one = (f) => {
    const y = new Uint8Array(N); let sum = 0; for (let i = 0, p = 0; i < N; i++, p += 3) sum += y[i] = (f[p] * 77 + f[p + 1] * 150 + f[p + 2] * 29) >> 8;
    skin.fill(0);
    // black bars at the top and bottom don't count as picture
    let top = 0, bot = FAN_H; const dark = (r) => { for (let x = 0; x < FAN_W; x++) if (y[r * FAN_W + x] > 13) return false; return true; }; while (top < FAN_H && dark(top)) top++; while (bot > top && dark(bot - 1)) bot--;
    const n = (bot - top) * FAN_W; let r = 0, g = 0, b = 0, d = 0, dc = 0, db = 0, lo = 0, sk = 0, kx = 0, ky = 0, kt = 0, kh = 0, rim = 0, gx = 0, gy = 0, gw = 0;
    for (let i = top * FAN_W, p = i * 3; i < bot * FAN_W; i++, p += 3) { r += f[p]; g += f[p + 1]; b += f[p + 2]; if (prev) d += Math.abs(f[p] - prev[p]) + Math.abs(f[p + 1] - prev[p + 1]) + Math.abs(f[p + 2] - prev[p + 2]); if (f[p] + f[p + 1] + f[p + 2] < 60) lo++;
      // people: what has the color of skin (any skin: it's the red in it that counts, not how light it is), and where it is
      const Y = .299 * f[p] + .587 * f[p + 1] + .114 * f[p + 2], cb = 128 - .169 * f[p] - .331 * f[p + 1] + .5 * f[p + 2], cr = 128 + .5 * f[p] - .419 * f[p + 1] - .081 * f[p + 2]; if (Y > 42 && Y < 235 && cb > 82 && cb < 124 && cr > 137 && cr < 170) { skin[i] = 1; const x = i % FAN_W, yy = (i / FAN_W) | 0; if (x < 3 || x >= FAN_W - 3 || yy < top + 3) rim++; } }
    // wood, sand and evening light have that color too. A person is a patch of it that's about as high as wide, mostly filled, not cut off
    // on two sides, it isn't all around the picture, and it never keeps quite still. It counts for as much as it is big, and the eye goes to its upper half
    const past = ring[ring.length - 4]; if (rim < (FAN_W * 3 + (bot - top) * 6) * .4) for (let i = top * FAN_W; i < bot * FAN_W; i++) if (skin[i]) {
      let c = 0, sx = 0, sy = 0, mo = 0, x0 = 99, x1 = -1, y0 = 99, y1 = -1; todo.length = 0; todo.push(i); skin[i] = 0;
      while (todo.length) { const q = todo.pop(), x = q % FAN_W, yy = (q / FAN_W) | 0; c++; sx += x; sy += yy; if (past) mo += Math.abs(y[q] - past[q]); if (x < x0) x0 = x; if (x > x1) x1 = x; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; if (x && skin[q - 1]) { skin[q - 1] = 0; todo.push(q - 1); } if (x < FAN_W - 1 && skin[q + 1]) { skin[q + 1] = 0; todo.push(q + 1); } if (yy > top && skin[q - FAN_W]) { skin[q - FAN_W] = 0; todo.push(q - FAN_W); } if (yy < bot - 1 && skin[q + FAN_W]) { skin[q + FAN_W] = 0; todo.push(q + FAN_W); } }
      const w = x1 - x0 + 1, h = y1 - y0 + 1; if (c < 7 || c < w * h * .42 || w > h * 1.9 || h > w * 2.6 || w > FAN_W * .7 || (x0 === 0 && x1 === FAN_W - 1) || (y0 <= top && y1 >= bot - 1)) continue;
      const k = c * (past ? Math.max(.15, Math.min(1, (mo / c - 1.2) / 3)) : .5); sk += k; kx += sx / c * k; ky += (y0 + h * .35) * k; kt += (y0 - h * .28) * k; kh += h * k; }
    // how much is going on in the middle of the picture and around it: a close shot is sharp in the middle and soft around
    for (let yy = 0; yy < FAN_H - 1; yy++) for (let x = 0; x < FAN_W - 1; x++) { const p = (yy * FAN_W + x) * 3, v = Math.abs(f[p + 1] - f[p + 4]) + Math.abs(f[p + 1] - f[p + 1 + FAN_W * 3]); if (x >= 12 && x < 36 && yy >= 6 && yy < 21) dc += v; else db += v; if (v > 24) { gx += v * x; gy += v * yy; gw += v; } }
    // where the eye goes: to the people if there are any, else to where most is going on
    const face = sk > n * .025, ex = face ? kx / sk / (FAN_W - 1) : gw ? gx / gw / (FAN_W - 1) : .5, ey = face ? ky / sk / (FAN_H - 1) : gw ? gy / gw / (FAN_H - 1) : .5;
    let dx = 0, dy = 0; const y1 = ring[ring.length - 1], y4 = ring[ring.length - 4];
    // how differently light and colors are spread over the picture than one picture earlier: a pan changes little there, a cut much
    const hs = new Uint16Array(48); for (let i = 0, p = 0; i < N; i++, p += 3) { hs[y[i] >> 4]++; hs[16 + Math.max(0, Math.min(15, (f[p] - y[i] + 64) >> 3))]++; hs[32 + Math.max(0, Math.min(15, (f[p + 2] - y[i] + 64) >> 3))]++; }
    let hd = 0; if (hist0) for (let c = 0; c < 48; c += 16) { let s = 0; for (let i = c; i < c + 16; i++) { s += hs[i] - hist0[i]; hd += Math.abs(s); } } hd /= N; hist0 = hs;
    // and how little its shapes have to do with the shapes before (0 the same, 1 nothing): lightning changes the light, but not those
    let odd = 0; if (y1) { let a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let i = 0; i < N; i++) { const p = y[i], q = y1[i]; a += p; b += q; aa += p * p; bb += q * q; ab += p * q; } const va = aa - a * a / N, vb = bb - b * b / N; odd = va > N && vb > N ? 1 - Math.max(0, (ab - a * b / N) / Math.sqrt(va * vb)) : va > N || vb > N ? 1 : 0; }
    if (y1) { dx = slide(y, y1, false); dy = slide(y, y1, true); if (y4) { if (!dx) dx = slide(y, y4, false) / 4; if (!dy) dy = slide(y, y4, true) / 4; } }
    const row = n ? [r / n / 255, g / n / 255, b / n / 255, prev ? d / n / 765 : 0, dc / 360 / 510, db / 836 / 510, lo / n, dx, dy, 0, sk / n, ex, ey, hd, odd, 0, face ? kt / sk / FAN_H : -1, face ? kh / sk / FAN_H : 0, small(y)] : [0, 0, 0, prev ? d / N / 765 : 0, 0, 0, 1, 0, 0, 0, 0, .5, .5, hd, odd, 0, -1, 0, null]; rows.push(row); words(f);
    // a dissolve or a fade: the picture in the middle of a short stretch is the two at its ends laid over each other, half and half
    for (const k of [6, 12]) { const A = ring[ring.length - k], M = ring[ring.length - k / 2]; if (!A) continue; let ab = 0, m = 0; for (let i = 0; i < N; i += 2) { ab += Math.abs(A[i] - y[i]); m += Math.abs(2 * M[i] - A[i] - y[i]); } ab /= N / 2 * 255; m /= N * 255; if (ab > .04) { const mid = rows[rows.length - 1 - k / 2]; mid[9] = Math.max(mid[9], 1 - m / (ab * .5)); } }
    if (st && sum / N > 22) { st.n++; const h = st.hist; for (let i = 0; i < N; i++) h[i * 8 + (y[i] >> 5)]++; }
    ring.push(y); if (ring.length > 13) ring.shift(); prev = f;
  };
  return { rows, push(chunk) { let buf = chunk; if (part.length) { buf = new Uint8Array(part.length + chunk.length); buf.set(part); buf.set(chunk, part.length); } let o = 0; for (; o + FAN_FRAME <= buf.length; o += FAN_FRAME) one(buf.subarray(o, o + FAN_FRAME).slice()); part = buf.slice(o); } };
}
// the shots between the cuts: [start, length, how much it moves, where it moves most, brightness, red, green, blue, how close, how much
// of it is black, where it slides to sideways and up-down (pictures a second, right and down are more than 0), 1 = words on black
// (credits that roll, a title card), how much of it is skin, where the eye goes (0 to 1 across, 0 to 1 down), and where its movement has
// come to rest after the biggest of it (0 to 1 of its length; 1 = it never does), where the top of the heads is (0 to 1 down, -1 = nobody
// there), how high a face is, and how light eight by five places of it are, a letter each]. Dissolves, fades and black pictures belong to no shot: a
// shot ends before one and the next begins after it.
function fanShots(rows, from) {
  const n = rows.length, cut = new Uint8Array(n + 1), ex = new Uint8Array(n), med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1] || 0; }; cut[0] = cut[n] = 1;
  for (let i = 1; i < n; i++) {
    const d = rows[i][3], h = rows[i][13]; if (d < .03 || rows[i][14] < .12) continue; const near = [], nh = [], no = []; for (let j = Math.max(1, i - 6); j <= Math.min(n - 1, i + 6); j++) if (j !== i) { near.push(rows[j][3]); nh.push(rows[j][13]); no.push(rows[j][14]); }
    // much more changes than usual around here; in the middle of fast movement less has to change, if light and colors are suddenly spread differently or the shapes are all new
    const k = d / Math.max(.004, med(near)); if (k < 3 && !(k > 1.6 && (h > 1 && h > 2.6 * med(nh) && rows[i][14] > .3 || rows[i][14] > .5 && rows[i][14] > 2.6 * med(no)))) continue; let top = true; for (let j = Math.max(1, i - 2); j <= Math.min(n - 1, i + 2); j++) if (rows[j][3] > d) top = false; if (top) cut[i] = 1;
  }
  for (let i = 0; i < n; i++) { const f = rows[i]; if (.299 * f[0] + .587 * f[1] + .114 * f[2] < .04 || f[6] > .97) ex[i] = 1; }
  // names over the picture: nothing of a shot is used while they stand there, nor while they come and go
  for (let i = 0; i < n; i++) if (rows[i][15]) for (let k = Math.max(0, i - 8); k <= Math.min(n - 1, i + 8); k++) ex[k] = 1;
  // soft changes: two pictures or more in a row that are halfway between what was before and what comes after, and no hard cut next to them
  for (let i = 0; i < n; i++) { if (rows[i][9] < .55) continue; let j = i; while (j + 1 < n && rows[j + 1][9] >= .55) j++; let hard = false; for (let k = Math.max(0, i - 3); k <= Math.min(n, j + 4); k++) if (cut[k] && k > 0 && k < n) hard = true; if (j > i && !hard) for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, j + 4); k++) ex[k] = 1; i = j; }
  const out = [], q = (v, m = 1000) => Math.round(v * m) / m;
  for (let a = 0; a < n;) {
    if (ex[a]) { a++; continue; } let b = a + 1; while (b < n && !ex[b] && !cut[b]) b++; const len = b - a; if (len < FAN_FPS * .5) { a = b; continue; }
    let r = 0, g = 0, bl = 0, mv = 0, top = 0, at = a, dc = 0, db = 0, lo = 0, dx = 0, dy = 0, up = 0, dn = 0, sk = 0, px = 0, py = 0, ht = 0, hh = 0, hn = 0; const sg = new Float32Array(40);
    for (let i = a; i < b; i++) { const f = rows[i]; r += f[0]; g += f[1]; bl += f[2]; dc += f[4]; db += f[5]; lo += f[6]; sk += f[10]; px += f[11]; py += f[12]; if (f[18]) for (let k = 0; k < 40; k++) sg[k] += f[18][k]; if (f[16] > -1) { ht += f[16]; hh += f[17]; hn++; } if (i > a) { mv += f[3]; dx += f[7]; dy += f[8]; if (f[8] < -.05) up++; else if (f[8] > .05) dn++; const s = f[3] + (rows[i - 1][3] * (i - 1 > a) + (i + 1 < b ? rows[i + 1][3] : 0)) * .5; if (s > top) { top = s; at = i; } } }
    r /= len; g /= len; bl /= len; lo /= len; const m = Math.max(1, len - 1), move = Math.min(1, mv / m * 12), sx = dx / m * FAN_FPS / FAN_W, sy = dy / m * FAN_FPS / FAN_H;
    const words = lo > .45 && len > FAN_FPS * 3 && Math.max(up, dn) > m * .6 && Math.min(up, dn) < m * .08 && Math.abs(sx) < .02 || lo > .72 && move < .02 && len < FAN_FPS * 15;
    // the movement is over when it has stayed under a third of its biggest for a quarter of a second
    let rest = b; { const lim = Math.max(.004, rows[at][3] * .34); for (let i = at + 1, k = 0; i < b; i++) { if (rows[i][3] < lim) { if (++k >= 3) { rest = i - 2; break; } } else k = 0; } }
    out.push([q(from + a / FAN_FPS, 100), q(len / FAN_FPS, 100), q(move), q((at - a) / len, 100), q(.299 * r + .587 * g + .114 * bl), q(r), q(g), q(bl), q(dc / (dc + db + 1e-6), 100), q(lo, 100), q(sx), q(sy), words ? 1 : 0, q(sk / len), q(px / len, 100), q(py / len, 100), q((rest - a) / len, 100), hn > len * .3 ? q(Math.max(0, ht / hn), 100) : -1, hn > len * .3 ? q(hh / hn, 100) : 0, Array.from(sg, (v) => Math.min(35, Math.round(v / len / 255 * 60)).toString(36)).join("")]);
    a = b;
  }
  return out;
}
// black bars and a logo, from what was counted over the whole file: rows and columns that are never anything but black, and a small
// patch in a corner that never gets dark while everything around it does
function fanEdges(st) {
  const h = st.hist, n = st.n, pct = (i, p) => { let c = 0; for (let b = 0; b < 8; b++) { c += h[i * 8 + b]; if (c >= n * p) return b; } return 7; }, hi = new Uint8Array(FAN_PX), lw = new Uint8Array(FAN_PX);
  for (let i = 0; i < FAN_PX; i++) { hi[i] = pct(i, .995); lw[i] = pct(i, .08); }
  const rowDark = (y) => { let c = 0; for (let x = 0; x < FAN_W; x++) if (!hi[y * FAN_W + x]) c++; return c > FAN_W * .7; }, colDark = (x) => { let c = 0; for (let y = 0; y < FAN_H; y++) if (!hi[y * FAN_W + x]) c++; return c > FAN_H * .9; };
  let t = 0, b = FAN_H, l = 0, r = FAN_W; while (t < 9 && rowDark(t)) t++; while (b > FAN_H - 9 && rowDark(b - 1)) b--; while (l < 12 && colDark(l)) l++; while (r > FAN_W - 12 && colDark(r - 1)) r--;
  // the logo: in a corner of the picture, at most a quarter wide and a fifth high
  let logo = null; const all = []; for (let y = t; y < b; y++) for (let x = l; x < r; x++) all.push(lw[y * FAN_W + x]); all.sort();
  if (all.length && all[all.length >> 1] === 0) { const zw = Math.ceil((r - l) * .27), zh = Math.ceil((b - t) * .24); let bestN = 0;
    for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { let x0 = 99, y0 = 99, x1 = -1, y1 = -1, c = 0; for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) { const X = cx ? r - 1 - x : l + x, Y = cy ? b - 1 - y : t + y; if (lw[Y * FAN_W + X] >= 2) { c++; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } }
      if (c >= 2 && c > bestN && c >= (x1 - x0 + 1) * (y1 - y0 + 1) * .3) { bestN = c; logo = [Math.max(0, x0 - 1) / FAN_W, Math.max(0, y0 - 1) / FAN_H, Math.min(FAN_W, x1 + 2) / FAN_W, Math.min(FAN_H, y1 + 2) / FAN_H].map((v) => Math.round(v * 1000) / 1000); } } }
  return { bars: t > 0 || b < FAN_H || l > 0 || r < FAN_W ? [l / FAN_W, t / FAN_H, r / FAN_W, b / FAN_H] : null, logo };
}
// when somebody speaks, from subtitle files next to the video: [[from, to], …]
function fanTalk(file) {
  const out = [], cut = Math.max(file.lastIndexOf("/"), file.lastIndexOf("\\")), dir = file.slice(0, cut), stem = file.slice(cut + 1).replace(/\.[^.]+$/, "").toLowerCase();
  try {
    const sub = [...Deno.readDirSync(dir)].find((e) => e.isFile && /\.(srt|vtt)$/i.test(e.name) && e.name.toLowerCase().startsWith(stem + ".")); if (!sub || Deno.statSync(`${dir}${SEP}${sub.name}`).size > 4e6) return out;
    const sec = (h, m, s, f) => (+h || 0) * 3600 + +m * 60 + +s + +("0." + f);
    for (const m of Deno.readTextFileSync(`${dir}${SEP}${sub.name}`).matchAll(/(?:(\d+):)?(\d\d):(\d\d)[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d\d):(\d\d)[.,](\d{1,3})/g)) { const a = sec(m[1], m[2], m[3], m[4]), b = sec(m[5], m[6], m[7], m[8]), l = out[out.length - 1]; if (l && a <= l[1] + .4) l[1] = Math.max(l[1], b); else if (b > a) out.push([Math.round(a * 10) / 10, Math.round(b * 10) / 10]); }
  } catch { /* no subtitles to read */ }
  return out;
}
// no subtitle file beside the video, but words inside it: ffmpeg writes the first such track out as text, and only the times are kept
async function fanTalkIn(e) {
  try {
    const child = fanSpawn(["-v", "error", "-nostdin", "-i", e.file, "-map", "0:s:0", "-f", "srt", "-"], e.file, true), limit = setTimeout(() => { try { child.kill(); } catch { /* done */ } }, 90_000); let txt = "";
    try { const dec = new TextDecoder(); for await (const chunk of child.stdout) { txt += dec.decode(chunk, { stream: true }); if (txt.length > 6e6) break; } await child.status; } finally { clearTimeout(limit); }
    const out = [], sec = (h, m, s2, f2) => (+h || 0) * 3600 + +m * 60 + +s2 + +("0." + f2);
    for (const m of txt.matchAll(/(?:(\d+):)?(\d\d):(\d\d)[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d\d):(\d\d)[.,](\d{1,3})/g)) { const a = sec(m[1], m[2], m[3], m[4]), b = sec(m[5], m[6], m[7], m[8]), l = out[out.length - 1]; if (l && a <= l[1] + .4) l[1] = Math.max(l[1], b); else if (b > a) out.push([Math.round(a * 10) / 10, Math.round(b * 10) / 10]); }
    if (out.length) { e.talk = out; e.dirty = true; }
  } catch (x) { log(`cut to the music, words in ${e.id}: ${x}`); }
}
// Where a video has its fights and chases, without looking at a single picture: ffmpeg reads the sound of the whole of it and only the
// size of every packet of the picture. Loud and low, no pauses like between words, big packets (much moves) and pictures that stand by
// themselves close together (that's where it cuts) = much is going on. Three seconds for an episode. e.act: how much, for every half second, 0
// to 99, against the rest of this video; e.say: how sure somebody is talking, 0 to 99; e.hit: the moments something hits, [when, how hard].
async function fanListen(e) {
  if (e.act || e.hearing) return; e.hearing = true; const began = performance.now(), H = .5, N = Math.ceil(e.dur / H) + 1, SR = 8000, FR = 160, per = SR * H / FR; fanStat.files.add(e.id); fanStat.runs++;
  try {
    const sq = new Float64Array(N), lw = new Float64Array(N), md = new Float64Array(N), env = new Float32Array(N * per), bits = new Float64Array(N), cut = new Float64Array(N); let bytes = 0;
    const run = async (args, on) => { const c = fanSpawn(["-v", "error", "-nostdin", "-threads", "1", "-i", e.file, ...args, "-"], e.file, "below"), limit = setTimeout(() => { try { c.kill(); } catch { /* done */ } }, 25_000); try { for await (const chunk of c.stdout) on(chunk); await c.status; } finally { clearTimeout(limit); } };
    const kl = 1 - Math.exp(-2 * Math.PI * 160 / SR), kh = 1 - Math.exp(-2 * Math.PI * 300 / SR), km = 1 - Math.exp(-2 * Math.PI * 3000 / SR); let l1 = 0, l2 = 0, h1 = 0, m1 = 0, i = 0, odd = -1, fe = 0;
    const sound = (chunk) => { bytes += chunk.length; for (let p = 0; p < chunk.length; p++) { if (odd < 0) { odd = chunk[p]; continue; } let v = odd | chunk[p] << 8; odd = -1; if (v > 32767) v -= 65536; const x = v / 32768, k = (i / (SR * H)) | 0; if (k >= N) return; l1 += (x - l1) * kl; l2 += (l1 - l2) * kl; h1 += (x - h1) * kh; m1 += (x - h1 - m1) * km; sq[k] += x * x; lw[k] += l2 * l2; md[k] += m1 * m1; fe += x * x; if (++i % FR === 0) { env[i / FR - 1] = Math.sqrt(fe / FR); fe = 0; } } };
    let line = "", tb = .001; const dec = new TextDecoder(), packets = (chunk) => { line += dec.decode(chunk, { stream: true }); const a = line.split("\n"); line = a.pop(); for (const s of a) { if (s[0] === "#") { const m = /^#tb 0: (\d+)\/(\d+)/.exec(s); if (m) tb = m[1] / m[2]; continue; } const f = s.split(","), k = (+f[2] * tb / H) | 0; if (k < 0 || k >= N) continue; if (s.includes("F=0x0")) bits[k] += +f[4]; else cut[k]++; } };
    await Promise.all([run(["-map", "0:a:0", "-ac", "1", "-ar", String(SR), "-f", "s16le"], sound), run(["-map", "0:V:0", "-c", "copy", "-f", "framecrc"], packets)]);
    // the moments something hits (a shot, a punch, a door): the sound is suddenly several times as loud as in the third of a second before
    const hits = []; { let pre = 0; const L = 16; for (let j = 0; j < env.length; j++) { if (j >= L + 2) { const m = Math.max(.004, pre / L), r = env[j] / m; if (r > 3 && env[j] > .06 && env[j] >= env[j - 1] && env[j] >= (env[j + 1] || 0)) { const s = Math.min(9, r) * Math.sqrt(env[j]), l = hits[hits.length - 1], t = j * FR / SR; if (l && t - l[0] < .4) { if (s > l[1]) { l[0] = t; l[1] = s; } } else hits.push([t, s]); } } pre += env[j - 2] || 0; if (j >= L) pre -= env[j - 2 - L] || 0; } }
    const root = (a) => Array.from(a, (v) => Math.sqrt(v / SR / H)), rms = root(sq), low = root(lw), mid = root(md), full = new Array(N).fill(0), heard = bytes > SR;
    for (let k = 0; k < N; k++) { let m = 0, n = 0, c = 0; const a = Math.max(0, (k - 1) * per), z = Math.min(env.length, (k + 2) * per); for (let j = a; j < z; j++) { m += env[j]; n++; } m /= n || 1; for (let j = a; j < z; j++) if (env[j] < m * .5) c++; full[k] = 1 - c / (n || 1); }
    const mean = (a, w) => { const c = [0]; for (const v of a) c.push(c[c.length - 1] + v); return Array.from(a, (_, j) => { const p = Math.max(0, j - w), z = Math.min(a.length, j + w + 1); return (c[z] - c[p]) / (z - p); }); };
    const rank = (a) => { const o = a.map((v, j) => [v, j]).sort((x, y) => x[0] - y[0]), r = new Float32Array(a.length); o.forEach((x, j) => { r[x[1]] = j / a.length; }); return r; };
    const parts = [[rank(mean(bits, 8)), 1], [rank(mean(cut, 12)), .7]]; if (heard) parts.push([rank(mean(rms, 8)), 1], [rank(mean(low, 8)), 1], [rank(mean(full, 8)), .6]);
    const all = new Array(N).fill(0); for (const [r, w] of parts) for (let k = 0; k < N; k++) all[k] += r[k] * w; const best = rank(all), quiet = rms.slice().sort((a, b) => a - b)[(N * .3) | 0] || 1e-6, c1 = (v) => Math.max(0, Math.min(1, v));
    e.act = Array.from(best, (v) => Math.round(v * 99)); e.say = heard ? mean(rms.map((r, k) => c1((.85 - full[k]) / .25) * c1(mid[k] / (low[k] + 1e-6) - .35) * c1(r / quiet - .4)), 3).map((v) => Math.round(c1(v) * 99)) : []; { const top = hits.length ? hits.map((h) => h[1]).sort((a, b) => b - a)[Math.min(hits.length - 1, 20)] : 1; e.hit = hits.sort((a, b) => b[1] - a[1]).slice(0, 400).map((h) => [Math.round(h[0] * 100) / 100, Math.min(99, Math.round(h[1] / top * 90))]).sort((a, b) => a[0] - b[0]); }
    e.dirty = true;
  } catch (x) { log(`cut to the music, the sound of ${e.id}: ${x}`); }
  e.hearing = false; e.heard = true; fanStat.ms += performance.now() - began;
}
// where a video has the most going on: half minutes, best first, none on top of another, and never in its credits. Most of a show's action is in
// its last minutes; so that the rest of the story has some too, a place counts less the more there are close to it already
function fanBest(e, n) {
  const out = [], all = [], end = e.dur * (e.dur > 1000 ? .97 : .985); if (!e.act) return out; for (let t = 4; t < end - 30; t += 4) { let s = 0; for (let k = t * 2; k < (t + 30) * 2; k++) s += e.act[k] || 0; all.push([s / 5940, t]); }
  while (out.length < n) { let b = -1, bs = -9; for (const [s, t] of all) { let v = s; for (const x of out) { const d = Math.abs(x - t); if (d < 30) v = -9; else if (d < 200) v -= .05; } if (v > bs) { bs = v; b = t; } } if (b < 0) break; out.push(b); } return out;
}
// where the picture really is: the small pictures say roughly where black bars are, a few big ones (from the brightest shots) say it
// to the line. Words that stand in a bar don't make it picture: only the outer quarters of a line are looked at.
async function fanEdge(e) {
  if (e.edging || !e.st || e.st.n < 500) return; e.edging = true;
  try {
    const g = fanEdges(e.st); let box = null;
    if (g.bars) {
      const BW = 96, BH = 270, mx = new Uint8Array(BW * BH), at = e.shots.filter((s) => s[1] > 1 && !s[12]).sort((a, b) => b[4] - a[4]).slice(0, 5).map((s) => s[0] + s[1] / 2); let seen = 0;
      for (const t of at) { try { const o = await new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-nostdin", "-threads", "1", "-ss", t.toFixed(2), "-i", e.file, "-frames:v", "1", "-an", "-sn", "-vf", `scale=${BW}:${BH}:flags=area,format=gray`, "-f", "rawvideo", "-"], stdout: "piped", stderr: "null", stdin: "null" }).output(); if (o.stdout.length >= BW * BH) { seen++; for (let i = 0; i < BW * BH; i++) if (o.stdout[i] > mx[i]) mx[i] = o.stdout[i]; } } catch { /* this one not */ } }
      if (seen >= 2) {
        const row = (y) => { for (let x = 0; x < BW; x++) if ((x < BW / 4 || x >= BW * 3 / 4) && mx[y * BW + x] > 26) return false; return true; }; let t = 0, b = BH; if (g.bars[1] > 0) while (t < BH * .3 && row(t)) t++; if (g.bars[3] < 1) while (b > BH * .7 && row(b - 1)) b--;
        const col = (x) => { for (let y = t; y < b; y++) if (mx[y * BW + x] > 26) return false; return true; }; let l = 0, r = BW; if (g.bars[0] > 0) while (l < BW * .3 && col(l)) l++; if (g.bars[2] < 1) while (r > BW * .7 && col(r - 1)) r--;
        if (t || b < BH || l || r < BW) box = [l ? (l + 1) / BW : 0, t ? (t + 1) / BH : 0, r < BW ? (r - 1) / BW : 1, b < BH ? (b - 1) / BH : 1].map((v) => Math.round(v * 10000) / 10000);
      }
    }
    const was = JSON.stringify([e.box, e.logo]); e.box = box; e.logo = g.logo; e.edgeN = e.st.n; if (JSON.stringify([box, g.logo]) !== was) e.dirty = true;
  } catch (x) { log(`cut to the music, edges of ${e.id}: ${x}`); }
  e.edging = false;
}
async function fanOpen(id) {
  const file = videoPath(id), c = vcache?.[id]; if (!file || !c || !c.vcodec || !(c.dur > 1) || !exists(file)) return null;
  const key = hexOf(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`fan5|${id}|${c.size}|${c.mtime}`))).slice(0, 24);
  let e = fanDb.get(key); if (e) return e;
  e = { id, file, key, dur: c.dur, heavy: c.w * c.h > 3e6, spans: [], shots: [], talk: null, box: null, logo: null, edgeN: 0, act: null, say: null, hit: null, st: null, dirty: false, busy: new Set() };
  try { const j = JSON.parse(Deno.readTextFileSync(`${FAN_DIR}${SEP}${key}.json`)); if (j.v === 5 && Array.isArray(j.spans) && Array.isArray(j.shots)) { e.spans = j.spans; e.shots = j.shots; e.talk = j.talk || null; e.box = Array.isArray(j.box) ? j.box : null; e.logo = Array.isArray(j.logo) ? j.logo : null; e.edgeN = +j.edgeN || 0; e.act = Array.isArray(j.act) ? j.act : null; e.say = Array.isArray(j.say) ? j.say : null; e.hit = Array.isArray(j.hit) ? j.hit : null; } } catch { /* not looked at yet */ }
  if (!e.talk) { e.talk = fanTalk(file); if (!e.talk.length && c.subs && c.subs.length) fanTalkIn(e); }
  fanDb.set(key, e); while (fanDb.size > 400) fanDb.delete(fanDb.keys().next().value); return e;
}
const fanHas = (e, a, b) => e.spans.some((s) => s[0] <= a + .01 && s[1] >= b - .01), fanDone = (e) => fanHas(e, 0, e.dur - .5);
function fanSave(e) {
  if (!e.dirty) return; e.dirty = false;
  try { Deno.mkdirSync(FAN_DIR, { recursive: true }); const f = `${FAN_DIR}${SEP}${e.key}.json`; Deno.writeTextFileSync(f + ".tmp", JSON.stringify({ v: 5, id: e.id, dur: e.dur, spans: e.spans, shots: e.shots, talk: e.talk, box: e.box, logo: e.logo, edgeN: e.edgeN, act: e.act, say: e.say, hit: e.hit })); Deno.renameSync(f + ".tmp", f); if (++fanSaves % 200 === 0) fanPrune(); } catch (x) { log(`cut to the music: ${x}`); }
}
// videos come and go: only the 4000 files used last are kept (a film's file is some ten thousand letters)
function fanPrune() {
  try { const all = [...Deno.readDirSync(FAN_DIR)].filter((e) => e.isFile && e.name.endsWith(".json")).map((e) => { const p = `${FAN_DIR}${SEP}${e.name}`; return { p, t: Deno.statSync(p).mtime?.getTime() || 0 }; }).sort((a, b) => b.t - a.t); for (const f of all.slice(4000)) { try { Deno.removeSync(f.p); } catch { /* in use */ } } } catch { /* none yet */ }
}
// two looks met at t in the middle of a shot: its halves become one again
function fanJoin(shots, t) {
  const i = shots.findIndex((s) => Math.abs(s[0] + s[1] - t) < .2), x = shots[i], y = shots[i + 1]; if (i < 0 || !y || Math.abs(y[0] - t) > .2 || x[12] || y[12] || Math.abs(x[5] - y[5]) + Math.abs(x[6] - y[6]) + Math.abs(x[7] - y[7]) > .07) return;
  const len = y[0] + y[1] - x[0], m = y[2] > x[2] ? y : x, q = (v, k = 1000) => Math.round(v * k) / k, mix = (k, p) => q((x[k] * x[1] + y[k] * y[1]) / (x[1] + y[1]), p);
  shots.splice(i, 2, [x[0], q(len, 100), mix(2), q((m[0] + m[3] * m[1] - x[0]) / len, 100), mix(4), mix(5), mix(6), mix(7), mix(8, 100), mix(9, 100), mix(10), mix(11), 0, mix(13), mix(14, 100), mix(15, 100), q(Math.min(1, (m[0] + m[16] * m[1] - x[0]) / len), 100), x[17] < 0 ? y[17] : y[17] < 0 ? x[17] : Math.min(x[17], y[17]), Math.max(x[18] || 0, y[18] || 0), x[1] > y[1] ? x[19] : y[19]]);
}
// looks at the video from a to b and puts what it found in the place of what was known about that stretch
async function fanLook(e, a, b, low) {
  const tag = `${a}-${b}`; if (e.busy.has(tag)) return; e.busy.add(tag); const began = performance.now(); fanStat.files.add(e.id); fanStat.runs++;
  try {
    if (!e.st && e.edgeN < 6000) e.st = { n: 0, hist: new Uint32Array(FAN_PX * 8) };
    const F = fanFrames(e.st), child = fanSpawn(["-v", "error", "-nostdin", "-threads", low ? low === "below" && e.heavy ? "2" : "1" : "4", "-filter_threads", "1", "-skip_loop_filter", "all", "-ss", a.toFixed(2), "-t", (b - a).toFixed(2), "-i", e.file, "-an", "-sn", "-dn", "-vf", FAN_VF, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], e.file, low);
    const limit = setTimeout(() => { try { child.kill(); } catch { /* done */ } }, 240_000);
    try { for await (const chunk of child.stdout) F.push(chunk); await child.status; } finally { clearTimeout(limit); }
    // a stretch that can't be read (a broken end) counts as looked at: there is just nothing in it
    const got = fanShots(F.rows, a).filter((s) => s[9] < .9 && s[4] > .035);
    e.shots = e.shots.filter((s) => s[0] + s[1] <= a + .01 || s[0] >= b - .01).concat(got).sort((x, y) => x[0] - y[0]); fanJoin(e.shots, a); fanJoin(e.shots, b);
    const sp = e.spans.concat([[a, b]]).sort((x, y) => x[0] - y[0]), out = []; for (const s of sp) { const l = out[out.length - 1]; if (l && s[0] <= l[1] + .01) l[1] = Math.max(l[1], s[1]); else out.push([s[0], s[1]]); }
    e.spans = out; e.dirty = true; e.at = Date.now();
    // bars and logo: a first answer after the quick looks, better ones as more is seen, the last one when all of it was looked at
    if (e.st && (e.st.n >= 500 && !e.edgeN || e.st.n > e.edgeN * 3 || fanDone(e) && e.st.n > e.edgeN)) { await fanEdge(e); if (fanDone(e) || e.edgeN >= 6000) e.st = null; }
  } catch (x) { log(`cut to the music, ${e.id}: ${x}`); }
  e.busy.delete(tag); fanStat.ms += performance.now() - began;
}
// what to look at next: first a third of a minute here and there (three at once until there is something to show, then one after the
// other), then a little more around each of them
function fanNext() {
  if (Date.now() > fanUntil) { if (!fanQuick && !fanSlow) for (const e of fanDb.values()) fanSave(e); return; }
  while (fanQuick < (fanQueue[0]?.e.shots.length > 12 ? 2 : fanQueue[0]?.e.heavy && !fanQueue[0].e.shots.length ? 1 : 3) && fanQueue.length && fanQueue[0].quick) { const j = fanQueue.shift(); if (fanHas(j.e, j.a, j.b)) continue; fanQuick++; fanLook(j.e, j.a, j.b, j.e.shots.length > 0 && "below").finally(() => { fanQuick--; fanSave(j.e); fanNext(); }); }
  if (fanQuick || fanSlow || !fanQueue.length || fanQueue[0].quick) return;
  const j = fanQueue.shift(); if (fanHas(j.e, j.a, j.b)) return fanNext();
  fanSlow = true; fanLook(j.e, j.a, j.b, true).finally(() => { fanSlow = false; if (fanDone(j.e) || ++fanSince >= 6) { fanSince = 0; for (const e of fanDb.values()) fanSave(e); } fanNext(); });
}
// What is looked at of a video, and in which order. The beginning first (that's where the song starts); then, as soon as the sound has told
// where most is going on, those half minutes; then some of everything in between, so that the story has a way from one to the next.
function fanPlan(e, more, calm) {
  fanQueue = fanQueue.filter((j) => j.e !== e); if (fanDone(e)) return; const add = (a, b, quick) => { a = Math.max(0, a); b = Math.min(e.dur, b); if (b - a > .5 && !fanHas(e, a, b) && !fanQueue.some((j) => j.e === e && Math.min(j.b, b) - Math.max(j.a, a) > (b - a) * .5)) fanQueue.push({ e, a, b, quick }); };
  if (e.dur <= 900) { const s = e.heavy ? 8 : 20;   // a third of every minute (of a 4K video less, it takes long): the beginning, the end, then spread wide; after that the rest from the beginning
    const n = Math.ceil((e.dur - 2) / 60), ord = [...new Set([0, 1, n - 1, 2])].filter((k) => k < n); while (ord.length < n) { let bk = 0, bd = -1; for (let k = 0; k < n; k++) { const d = Math.min(...ord.map((o) => Math.abs(o - k))); if (d > bd) { bd = d; bk = k; } } ord.push(bk); }
    for (const k of ord) add(k * 60, k * 60 + s, true); for (let k = 0; k < n; k++) for (let a = k * 60 + s, z = Math.min(e.dur, k * 60 + 60); a < z - .5; a += 40) add(a, Math.min(z, a + 40), e.dur <= 300); return; }
  const a0 = Math.min(40, e.dur * .03), a1 = e.dur * .94 - 60, at = (k, l) => Math.floor(a0 + (a1 - a0) * (k + [0, .5, .25, .75, .12, .62][l]) / 11);
  add(at(0, 0), at(0, 0) + 20, true); if (!e.act && !e.heard) { add(at(0, 0) + 20, at(0, 0) + 40, true); if (e.slow) for (const k of [1, 2]) add(at(k, 0), at(k, 0) + 26, true); return; }
  // the next place of the story first (the song gets there within seconds), then the two strongest of the first half (a drop may be close, and
  // the story is there), then the others in the order of the story, which is the order they are shown in. The strongest of all, when it comes
  // late in the video, waits a little: the big moment of a song does too
  { const all = fanBest(e, (calm ? 5 : e.heavy ? 7 : 12) + more * 5); const next = Math.min(...all.filter((t) => t > at(0, 0) + 90)), two = all.filter((t) => t !== next && t < e.dur * .5).slice(0, 2), rest = all.filter((t) => t !== next && !two.includes(t)).sort((a, b) => a - b); if (rest.includes(all[0])) { rest.splice(rest.indexOf(all[0]), 1); rest.splice(Math.min(2, rest.length), 0, all[0]); } [...new Set([...(next < 1e9 ? [next] : []), ...two, ...rest])].forEach((t, i) => add(t, t + 30, i < 5)); }
  // a fight has ten short shots in half a minute and is used up in as little time: more of the strongest stretches, next to those
  if (!calm && !e.heavy) for (const t of fanBest(e, 21 + more * 5).slice(12 + more * 5).sort((a, b) => a - b)) add(t, t + 30, false);
  for (const k of e.act ? [] : [1, 11, 5, 2, 8, 3, 4, 6, 7, 9, 10]) add(at(k, 0), at(k, 0) + 20, true);
  const len = e.act ? calm ? 40 : 26 : 60; for (let l = 0; l <= more; l++) for (let k = 0; k < (l ? 11 : 12); k++) if (!e.heavy || !(k & 1)) add(at(k, l), at(k, l) + len, false);
}
// Where ffmpeg really begins to read when it's told to go to t: at a picture that stands by itself, but the index of many MKVs points a
// little too far, and then that picture is up to some seconds after t. So it's asked first, further and further back. [what to tell it, where it begins]
async function fanKey(file, t) {
  for (const back of [0, 2.5, 5, 10]) {
    const x = Math.max(0, t - back); try { const o = await new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-nostdin", "-ss", x.toFixed(3), "-copyts", "-i", file, "-map", "0:V:0", "-c", "copy", "-frames:v", "1", "-f", "framecrc", "-"], stdout: "piped", stderr: "null", stdin: "null" }).output(), s = decode(o.stdout), u = /^#tb 0: (\d+)\/(\d+)/m.exec(s), m = /^0,\s*-?\d+,\s*(-?\d+)/m.exec(s); if (!u || !m) return null; const k = m[1] * u[1] / u[2]; if (k <= t + .01) return [x, k]; } catch { return null; }
    if (!x) break;
  }
  return null;
}
async function fanApi(req, path, body) {
  if (!vcache) await scanVideos();
  if (path === "/api/fanedit/piece") {   // a few seconds of a video Edge can't open, as a small MP4 without sound
    const q = new URL(req.url).searchParams, id = String(q.get("id") || ""), file = videoPath(id), c = vcache?.[id], t = Math.max(0, +q.get("t") || 0), d = Math.max(.5, Math.min(30, +q.get("d") || 4));
    if (!file || !c || !c.vcodec || !exists(file)) return json({ ok: false }, 404);
    // Edge knows this kind of picture and only not the file around it: the shot is copied as it is, in full size and at once. It begins at
    // the picture before it that stands by itself; the page is told when that is. Anything else gets a new picture.
    const k = await fanKey(file, t), x = k ? k[0] : t, copy = k && /^(h264|hevc|av1|vp9)$/.test(c.vcodec) && ["remux", "audio"].includes(needsFor("", c.vcodec, c.acodec, c.pix)), head = ["-hide_banner", "-nostdin", "-v", "error", "-threads", "2", "-ss", x.toFixed(3)], foot = ["-f", "mp4", "-movflags", "frag_keyframe+empty_moov+default_base_moof", "pipe:1"], pick = ["-map", "0:V:0", "-an", "-sn", "-dn"];
    if (copy) return pipeProcess([...head, "-t", (t + d - x + .1).toFixed(3), "-i", file, ...pick, "-c", "copy", ...(c.vcodec === "hevc" ? ["-tag:v", "hvc1"] : []), ...foot], { "content-type": "video/mp4", "x-from": k[1].toFixed(3) });
    return pipeProcess([...head, "-i", file, "-ss", (t - x).toFixed(3), "-t", d.toFixed(3), ...pick, "-vf", "scale=-2:'min(ih,720)',format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "22", "-g", "24", ...foot], { "content-type": "video/mp4" });
  }
  if (path === "/api/fanedit/stop") { fanUntil = 0; fanQueue = []; fanIds = []; setTimeout(fanNext, 0); return json({ ok: true }); }
  if (path !== "/api/fanedit") return json({ error: "unknown" }, 404);
  // { ids, have: { id: what the page already has }, more }: answers with what's new, and keeps looking for another 20 seconds.
  // A song is cut from one video, two at the very most: only the first two that are asked for are ever looked at, however many there
  // are in the list. And of a long one only what a song needs: twelve minutes, spread from its beginning to its end. more (0, 1, 2 ...)
  // asks for twelve others between them, when another song is cut from the same video. Of a 4K video it's half as much: it takes five times
  // as long to read.
  const more = Math.max(0, Math.min(5, Math.floor(+body.more) || 0)), ids = (Array.isArray(body.ids) ? body.ids : []).slice(0, 2).map(String), have = body.have && typeof body.have === "object" ? body.have : {}, es = (await Promise.all(ids.map(fanOpen))).filter(Boolean);
  fanUntil = Date.now() + 20_000;
  const calm = !!body.calm;   // a soft song: less of the fights, more of what lies between them
  if ([more, calm, ...ids].join("\n") !== fanIds.join("\n")) {
    fanIds = [more, calm, ...ids]; fanQueue = [];
    // (a busy computer takes long over the sound: then the next two places of the story are looked at without it)
    for (const e of es) { fanPlan(e, more, calm); if (!e.act && !fanDone(e)) { const late = setTimeout(() => { if (!e.hearing || !fanIds.includes(e.id)) return; e.slow = true; fanPlan(e, more, fanIds[1]); fanNext(); }, 14_000); fanListen(e).then(() => { clearTimeout(late); if (fanIds.includes(e.id)) { fanPlan(e, more, fanIds[1]); fanNext(); } }); } }
  }
  fanNext(); clearTimeout(fanTick); fanTick = setTimeout(fanNext, 21_000);
  const files = {}, left = fanQueue.length + fanQuick + fanSlow + es.filter((e) => e.hearing).length; let known = 0, all = 0;
  for (const e of es) { all += e.dur; known += Math.min(e.dur, e.spans.reduce((s, x) => s + x[1] - x[0], 0)); const done = fanDone(e), sig = `${e.shots.length}:${e.spans.length}:${Math.round(e.spans.reduce((s, x) => s + x[1] - x[0], 0))}:${e.talk ? e.talk.length : 0}:${e.box || ""}:${e.logo || ""}:${e.act ? 1 : 0}`; if (have[e.id] !== sig) files[e.id] = { sig, dur: e.dur, done, shots: e.shots, talk: e.talk, box: e.box, logo: e.logo, act: e.act, say: e.say, hit: e.hit }; }
  return json({ ok: true, files, left, share: all ? known / all : 1, looking: fanQuick > 0 || fanSlow, looked: { files: fanStat.files.size, runs: fanStat.runs, secs: Math.round(fanStat.ms / 100) / 10 } });
}

// ---------- find the line ----------
// What somebody said, found by typing it: every subtitle line of every video and every line of the songs' lyrics, searched by a worker
// of its own (find-line.js). The lines are kept in findline\lines, one file a video; findline\index.json says which videos were read
// (by size, date and subtitle files), so only new and changed ones are read again. Reading is quiet: one video at a time, and never
// while a video is being played or converted or something is being downloaded. findline\frames holds the small pictures of the moments
// that were found (the newest 60 MB of them).
const FIND_DIR = `${PLAYER_DIR}${SEP}findline`, FIND_FILE = `${FIND_DIR}${SEP}index.json`, FRAME_DIR = `${FIND_DIR}${SEP}frames`;
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
let findDb = null, findWorker = null, findN = 0, findRest = 0, findLoaded = null, findRun = null, findPlan = null, findAt = 0, findLeft = 0, findTotal = -1;
let findSongList = null, findSongSig = "", findSongSent = "", findSongAt = 0, findSongN = 0, videoBytesAt = 0;
const findWait = new Map();
// a video that is being read right now (playing, or converted as it plays): the reading of subtitles waits for it
function watched(res) {
  videoBytesAt = Date.now();
  if (!res.body || res.status >= 300) return res;
  return new Response(res.body.pipeThrough(new TransformStream({ transform(chunk, ctl) { videoBytesAt = Date.now(); ctl.enqueue(chunk); } })), { status: res.status, headers: res.headers });
}
const findBusy = () => working() || !!skipBusy || trackJobs.size > 0 || Date.now() - videoBytesAt < 20_000;
function findRead() {
  if (!findDb) { try { findDb = JSON.parse(Deno.readTextFileSync(FIND_FILE)); } catch { findDb = null; } if (!findDb || findDb.ver !== 1 || !findDb.v || typeof findDb.v !== "object") findDb = { ver: 1, v: {} }; }
  return findDb;
}
function findSave() {
  try { Deno.mkdirSync(FIND_DIR, { recursive: true }); Deno.writeTextFileSync(FIND_FILE + ".part", JSON.stringify(findDb)); Deno.renameSync(FIND_FILE + ".part", FIND_FILE); } catch (e) { log(`find the line: ${e}`); }
}
function findStop() { clearTimeout(findRest); findWorker?.terminate(); findWorker = null; findLoaded = null; findSongSent = ""; for (const w of findWait.values()) w({ error: "stopped" }); findWait.clear(); }
// the worker goes away again ten minutes after it was last asked something
function findAsk(op, m = {}) {
  if (!findWorker) {
    findWorker = new Worker(new URL("./find-line.js", import.meta.url).href, { type: "module", name: "find-line" });
    findWorker.onmessage = (e) => { const w = findWait.get(e.data.re); findWait.delete(e.data.re); if (w) w(e.data); };
    findWorker.onerror = (e) => { e.preventDefault(); log(`find the line: ${e.message}`); findStop(); };
    findLoaded = null;
  }
  clearTimeout(findRest); const rest = () => { if (findRun || findWait.size) findRest = setTimeout(rest, 60_000); else findStop(); }; findRest = setTimeout(rest, 600_000);
  return new Promise((r) => { const n = ++findN; findWait.set(n, r); findWorker.postMessage({ n, op, ...m }); });
}
// the worker, with everything that was read before and the songs' words
async function findUp() {
  await (findLoaded ||= (async () => {
    findRead();
    const r = await findAsk("load", { dir: FIND_DIR, items: Object.entries(findDb.v).filter(([, x]) => x.n > 0).map(([id, x]) => ({ id, key: x.key })) });
    for (const id of r.lost || []) delete findDb.v[id];   // its file is gone or broken: it's read again
    if ((r.lost || []).length) findAt = 0;
  })());
  if (findSongList && findSongSent !== findSongSig) { const sig = findSongSig; findSongSent = sig; const r = await findAsk("songs", { list: findSongList }); if (!r.error) findSongN = r.songs | 0; else findSongSent = ""; }
}
// which subtitles of a video are read: the files next to it, then the tracks inside it; one for each language, three at most
async function findSources(v) {
  const c = vcache?.[v.id]; if (!c) return null;
  const all = [];
  for (let i = 0; i < (v.subs || []).length; i++) {
    let rel; try { rel = decodeURIComponent(v.subs[i].url.slice(VIDEO_URL.length).replace(/\?vtt$/, "")); } catch { continue; }
    const file = videoPath(rel); if (!file) continue;
    try { const st = await Deno.stat(file); all.push({ track: "f" + i, label: v.subs[i].label, file, sig: `${baseName(rel)}:${st.size}:${st.mtime?.getTime() || 0}` }); } catch { /* gone */ }
  }
  (v.esubs || []).forEach((s, i) => all.push({ track: "e" + i, label: s.label, n: i, sig: `e${i}:${s.label}` }));
  const plain = all.filter((x) => !/forced|sign|song|comment/i.test(x.label)), langs = new Set(), use = [];
  for (const x of plain.length ? plain : all) { const l = x.label.split(" (")[0].toLowerCase(); if (!langs.has(l) && use.length < 3) { langs.add(l); use.push(x); } }
  return { use, sig: `${c.size}|${c.mtime}|${all.map((x) => x.sig).join(",")}` };
}
function findSync() {
  if (findRun) return findRun;
  let planned; findPlan = new Promise((r) => planned = r);
  findRun = (async () => {
    const { videos } = await scanVideos(); findRead();
    const todo = [], live = new Set();
    for (const v of videos) {
      const src = await findSources(v); if (!src) continue; live.add(v.id);
      const was = findDb.v[v.id]; if (!was || was.sig !== src.sig) todo.push({ id: v.id, ...src });
    }
    const gone = Object.keys(findDb.v).filter((id) => !live.has(id));
    findTotal = videos.length; findLeft = todo.length; planned();
    if (gone.length) {
      const had = gone.filter((id) => findDb.v[id].n > 0).map((id) => ({ id, key: findDb.v[id].key }));
      if (had.length) { await findUp(); await findAsk("drop", { items: had }); }
      for (const id of gone) delete findDb.v[id]; findSave();
    }
    let unsaved = 0;
    for (const j of todo) {
      const was = findDb.v[j.id];
      if (!j.use.length) {   // no subtitles that are text: it simply isn't searched
        if (was && was.n > 0) { await findUp(); await findAsk("drop", { items: [{ id: j.id, key: was.key }] }); }
        findDb.v[j.id] = { sig: j.sig, key: "", n: 0 }; findLeft--; unsaved++; continue;
      }
      while (findBusy()) await nap(3000);
      await findUp();
      const sources = [];
      for (const u of j.use) {
        if (u.file) sources.push({ track: u.track, label: u.label, file: u.file });
        else { const r = await extractTrack(j.id, "sub", u.n); if (r.ok) sources.push({ track: u.track, label: u.label, file: r.file }); }
      }
      const h = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(j.id)), key = Array.from(new Uint8Array(h).slice(0, 10), (b) => b.toString(16).padStart(2, "0")).join("");
      const r = await findAsk("add", { id: j.id, key, sources });
      findLeft--;
      if (r.error) { log(`find the line, ${j.id}: ${r.error}`); continue; }
      if (r.skipped?.length) log(`find the line, ${j.id}: passed over ${r.skipped.join("; ")}`);
      findDb.v[j.id] = { sig: j.sig, key, n: r.n | 0 };
      if (++unsaved >= 12) { findSave(); unsaved = 0; }
      await nap(60);
    }
    if (unsaved) findSave();
  })().catch((e) => log(`find the line: ${e?.stack || e}`)).finally(() => { planned(); findRun = null; findLeft = 0; findAt = Date.now(); });
  return findRun;
}
// A small picture of one moment of a video, made once. Two at a time; the one asked for last comes first.
const frameJobs = new Map(), frameQueue = [];
let frameBusy = 0, frameMade = 0;
async function findFrame(id, t, big) {
  if (!vcache) await scanVideos();
  const full = videoPath(id), c = vcache?.[id];
  if (!full || !c || !c.vcodec || !exists(full)) return { ok: false };
  t = Math.max(0, Math.min(+t || 0, (c.dur || 1e9) - .3)); const w = big ? 960 : 384;
  const name = `${(await thumbName(id, c)).replace(/\.jpg$/, "")}-${Math.round(t * 10)}-${w}.jpg`, out = `${FRAME_DIR}${SEP}${name}`, url = `/Player/findline/frames/${name}`;
  if (exists(out)) return { ok: true, url };
  if (!frameJobs.has(name)) {
    frameJobs.set(name, new Promise((done) => { frameQueue.push({ full, t, w, out, done }); while (frameQueue.length > 30) frameQueue.shift().done(false); frameNext(); }).finally(() => frameJobs.delete(name)));
  }
  return (await frameJobs.get(name)) ? { ok: true, url } : { ok: false };
}
function frameNext() {
  while (frameBusy < 2 && frameQueue.length) {
    const j = frameQueue.pop(); frameBusy++;
    (async () => {
      Deno.mkdirSync(FRAME_DIR, { recursive: true });
      const tmp = j.out + ".part";
      const r = await new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-nostdin", "-y", "-threads", "1", "-ss", j.t.toFixed(3), "-i", j.full, "-frames:v", "1", "-an", "-sn", "-vf", `scale=${j.w}:-2`, "-q:v", "4", "-f", "mjpeg", tmp], stdout: "null", stderr: "null", stdin: "null" }).output();
      if (!r.success || !exists(tmp)) { try { Deno.removeSync(tmp); } catch { /* none */ } return false; }
      Deno.renameSync(tmp, j.out); if (++frameMade % 40 === 0) framePrune();
      return true;
    })().then(j.done, () => j.done(false)).finally(() => { frameBusy--; frameNext(); });
  }
}
function framePrune() {
  try {
    const all = [...Deno.readDirSync(FRAME_DIR)].filter((e) => e.isFile).map((e) => { const p = `${FRAME_DIR}${SEP}${e.name}`, st = Deno.statSync(p); return { p, size: st.size, t: st.mtime?.getTime() || 0 }; }).sort((a, b) => b.t - a.t);
    let sum = 0; for (const f of all) { sum += f.size; if (sum > 60e6) { try { Deno.removeSync(f.p); } catch { /* in use */ } } }
  } catch { /* none yet */ }
}
async function findApi(path, body) {
  if (path === "/api/findline") {   // how much can be searched; asking also has new videos read
    if (!findRun && Date.now() - findAt > 30_000) findSync();
    if (findRun && findTotal < 0) await Promise.race([findPlan, nap(4000)]);
    const all = Object.values(findRead().v);
    return json({ ok: true, videos: Math.max(findTotal, 0), read: all.length, subs: all.filter((x) => x.n > 0).length, lines: all.reduce((a, x) => a + (x.n | 0), 0), left: findLeft, waiting: !!findRun && findLeft > 0 && findBusy(), songs: findSongN });
  }
  if (path === "/api/findline/search") {
    await findUp();
    const r = await findAsk("search", { q: String(body.q || "").slice(0, 300), limit: Math.max(1, Math.min(2000, body.limit | 0 || 24)), per: Math.max(1, Math.min(2000, body.per | 0 || 6)) });
    return json(r.error ? { ok: false } : { ok: true, groups: r.groups, total: r.total, ms: r.ms });
  }
  if (path === "/api/findline/pick") { await findUp(); const r = await findAsk("pick", { count: Math.max(1, Math.min(40, body.count | 0 || 6)) }); return json({ ok: !r.error, lines: r.lines || [] }); }
  if (path === "/api/findline/around") { await findUp(); const r = await findAsk("around", { id: String(body.id || ""), track: String(body.track || ""), t: +body.t, text: String(body.text || "").slice(0, 400), count: Math.max(1, Math.min(8, body.count | 0 || 2)) }); return json({ ok: !r.error, lines: r.lines || [], at: r.at ?? -1 }); }
  if (path === "/api/findline/frame") return json(await findFrame(String(body.id || ""), body.t, !!body.big));
  if (path === "/api/findline/songs") {   // the player's songs, [[key, address]]: their .lrc files and looked-up lyrics are read
    const list = (Array.isArray(body.songs) ? body.songs : []).slice(0, 60000).filter((s) => Array.isArray(s) && typeof s[0] === "string" && typeof s[1] === "string");
    let dirAt = 0; try { dirAt = Deno.statSync(LYR_DIR).mtime?.getTime() || 0; } catch { /* nothing looked up yet */ }
    const sig = `${list.length}|${dirAt}|${list.length ? list[0][0] + list[list.length - 1][0] : ""}`;
    if (sig !== findSongSig.split("#")[0] || Date.now() - findSongAt > 600_000) {
      const out = [];
      for (const [key, src] of list) { const f = songFile(src); out.push({ key, lrc: f && /\.[a-z0-9]{2,5}$/i.test(f) ? f.replace(/\.[^.\\/]+$/, ".lrc") : "", kept: await lyrFile(key) }); }
      findSongList = out; findSongAt = Date.now(); findSongSig = `${sig}#${findSongAt}`;
    }
    await findUp();
    return json({ ok: true, songs: findSongN });
  }
  return json({ error: "not found" }, 404);
}

// ---------- splitting songs ----------
// A song comes apart into voice, drums, bass and the rest. The page does the work, on the graphics card (see "the parts of a song" in
// index.html); the helper gets it what it needs. It fetches the network once (HTDemucs by Meta, as htdemucs-web-onnx by monteslu, and
// Microsoft's ONNX Runtime; all MIT), checking every file's fingerprint. It hands the page the song as plain samples, and packs what
// comes back into Player\parts: one Opus file of eight channels a song, and how loud each part is over time (for the scenes).
const SPLIT_DIR = `${PLAYER_DIR}${SEP}splitter`, PARTS_DIR = `${PLAYER_DIR}${SEP}parts`, PARTS_MAX = 4e9;
const NET_URL = "https://huggingface.co/monteslu/htdemucs-web-onnx/resolve/a4a57cc0cf707e5b9a3e6ad3c2c4b21fcbe608c1/", ORT_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const SPLIT_FILES = [
  ["ort.jspi.min.mjs", 70904, "722bdee68871a7787afbd667ea2d65a1261f635455b601bc8a1a4e65f22ea46d", ORT_URL],
  ["ort-wasm-simd-threaded.jspi.mjs", 51321, "eeb051cdbdb9f6edd8992cb4f81ad3c94ad01e4d8f767ffb415143e8afc41fc5", ORT_URL],
  ["ort-wasm-simd-threaded.jspi.wasm", 17920659, "b89a3efceeb6df2ba29a66fef59f48fd7b7c22a62af54c3cfe05e63863a07fd5", ORT_URL],
  ["htdemucs_split_manifest.json", 5318, "3b8f5089fa43b9483b816c837d69a955aeb8d0fb88bc8a0b57b778c1e9005768", NET_URL],
  ["htdemucs_p00.onnx", 28110, "dc981b294afd05180890334d7a1994bd01af049c828634f5e9589c996baf9342", NET_URL],
  ["htdemucs_p01.onnx", 16551977, "a3dbe16bfa14cc438bc9906e7949658794d4df8a23260815d4ebc7bbaa0e2cba", NET_URL],
  ["htdemucs_p02.onnx", 293808, "2dd65ec05b6d1b3eba32394b7c39c3081d7086542373a5011e01a414b4f8504e", NET_URL],
  ["htdemucs_p03.onnx", 6207085, "e306ad650ef8f41c34f5c68b0f25fbc2d9944ebecc810dddfd00e96f9370bf82", NET_URL],
  ["htdemucs_p04.onnx", 21052, "b67b06ddbacdce6d25f3c2390018b1c3cac81124e85e99abeaab223b7a5ea4bd", NET_URL],
  ["htdemucs_p05.onnx", 36401, "72800f59b4897a8d4768ae89a60712c24c3b35528348b6d3298a53cceed1df2a", NET_URL],
  ["htdemucs_p06.onnx", 293435, "3a13a16ba15a5a6b1afb99597ab4dc72333d002d634964017244b46fec14be7d", NET_URL],
  ["htdemucs_p07.onnx", 6205601, "745602c473ea3887e483fd2ced4ed191356294c9591d0cf595c9cf048c81ebf1", NET_URL],
  ["htdemucs_p08.onnx", 16789948, "9885a20cd42090b0033c2dc9be4f236b15e930896d0040caf684f0600402e0a0", NET_URL],
  ["htdemucs_p09.onnx", 12663168, "c477f4ce84e2a936effab2a2c6260dba42a4062e02fddeb5f18afe1d2c757615", NET_URL],
  ["htdemucs_p10.onnx", 12656234, "56cc39a9bb812a5cd4daefe0a0d903dc7b752866d88694b4e7063dcf764a6060", NET_URL],
  ["htdemucs_p11.onnx", 12663251, "6bbb50b8afe31ea1dce6c9c2a5025d5dd35a05331841eeeade983ac443b21e09", NET_URL],
  ["htdemucs_p12.onnx", 12655956, "857583f4618a255f675cb146aef3276cf3aca682a0df34c05c2913ef6197ed50", NET_URL],
  ["htdemucs_p13.onnx", 22007636, "a72774f04ee131596066c9768f430f8671e85635a44b56972310e368a3a5f71b", NET_URL],
  ["htdemucs_p14.onnx", 5149584, "90542229d4662c01e428282838d1b39b840dfce7f2081a4ac5157e7b6fd3b6e3", NET_URL],
  ["htdemucs_p15.onnx", 884773, "e46d3a24d84627ed85b13328a07e2717a9ddfdfb7fe8e318739d08db022b97c3", NET_URL],
  ["htdemucs_p16.onnx", 441716, "1f4acdec85a277613cc7929d4f51601ce0a58bee5f77034f437192b7a8db0d66", NET_URL],
  ["htdemucs_p17.onnx", 184145, "396a306a69ab388eb4b6773106c10862bb3249808109144c2d8e9b49c1d28988", NET_URL],
  ["htdemucs_p18.onnx", 43437, "488d9cb2672cb1211a719a9170c76eef1cf1d278d832f8a756ce4cfa85836346", NET_URL],
  ["htdemucs_p19.onnx", 73203, "331d197571f917b752416592b3cc776ede027a87258adf461d65bfd5753db327", NET_URL],
  ["htdemucs_p20.onnx", 30725, "b7acdfcda80ca8d1f23768af12ec8b93d5b46d5f3918629859380ee5d864777e", NET_URL],
];
const SPLIT_TOTAL = SPLIT_FILES.reduce((s, f) => s + f[1], 0);
const splitGet = { on: false, message: "" };
const fileSize = (p) => { try { return Deno.statSync(p).size; } catch { return 0; } };
const splitHave = () => SPLIT_FILES.reduce((s, [n, size]) => s + (fileSize(`${SPLIT_DIR}${SEP}${n}`) === size ? size : Math.min(size, fileSize(`${SPLIT_DIR}${SEP}${n}.part`))), 0);
const splitReady = () => SPLIT_FILES.every(([n, size]) => fileSize(`${SPLIT_DIR}${SEP}${n}`) === size);
const hexOf = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
async function splitFetch() {
  if (splitGet.on) return; splitGet.on = true; splitGet.message = "";
  try {
    Deno.mkdirSync(SPLIT_DIR, { recursive: true });
    for (const [name, size, sha, from] of SPLIT_FILES) {
      const to = `${SPLIT_DIR}${SEP}${name}`; if (fileSize(to) === size) continue;
      for (let tries = 0; ; tries++) {
        const { code } = await new Deno.Command(WIN ? "curl.exe" : "curl", { args: ["-fsSL", "--connect-timeout", "20", "--retry", "2", "-o", `${to}.part`, from + name], stdin: "null", stdout: "null", stderr: "null" }).output();
        if (code === 0 && fileSize(`${to}.part`) === size && hexOf(await crypto.subtle.digest("SHA-256", Deno.readFileSync(`${to}.part`))) === sha) { Deno.renameSync(`${to}.part`, to); break; }
        try { Deno.removeSync(`${to}.part`); } catch { /* nothing came */ }
        if (tries === 2) throw new Error(code ? "The download didn't go through. Check your internet connection and try again." : "A downloaded file was damaged. Try again.");
      }
    }
  } catch (e) { splitGet.message = e.message; log(`splitter: ${e.message}`); }
  splitGet.on = false;
}
// ---------- newer versions of Loudbox ----------
// VERSION is this copy's; a release on GitHub with a higher number is offered, downloaded when you say so, checked against the
// fingerprint GitHub lists for it, and put in place by the installer that came with it (install.ps1 -Update).
// Test versions ("2.2.0-beta.1") come before the version they lead to and are only offered to people who asked for them.
const VERSION = "2.2.0-beta.5";
const RELEASES = Deno.env.get("LOUDBOX_RELEASES") || "https://api.github.com/repos/giesea59/loudbox/releases/latest";   // (another address only for testing)
const UPDATE_DIR = `${PLAYER_DIR}${SEP}update`;
const upd = { at: 0, tests: false, latest: null, error: "", on: false, ready: "", message: "" };
const verParts = (v) => { const [n, b] = String(v).split("-beta."), p = n.split(".").map(Number); return [p[0] || 0, p[1] || 0, p[2] || 0, b ? Number(b) || 0 : Infinity]; };
const newer = (a, b) => { const x = verParts(a), y = verParts(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function curlOut(args) { const r = await new Deno.Command(WIN ? "curl.exe" : "curl", { args: ["-fsSL", "--connect-timeout", "15", ...args], stdin: "null", stdout: "piped", stderr: "null" }).output().catch(() => null); return r && r.success ? r.stdout : null; }
async function versionLook(tests) {   // tests: every release counts, not only the one GitHub calls the latest
  // switched off: a test version found earlier is no longer offered, whether GitHub answers or not
  upd.at = Date.now(); upd.tests = tests; if (!tests && !upd.on && upd.latest && upd.latest.version.includes("beta")) { upd.latest = null; upd.ready = ""; } const n = upd.n = (upd.n || 0) + 1, raw = await curlOut(["--max-time", "30", "-H", "Accept: application/vnd.github+json", "-A", "Loudbox", tests ? RELEASES.replace(/\/latest$/, "?per_page=15") : RELEASES]); if (n !== upd.n) return; if (!raw) { upd.error = "Couldn't reach GitHub. Check your internet connection."; return; }
  try {
    const got = JSON.parse(decode(raw)), tag = (r) => /^v(\d+\.\d+(?:\.\d+)?(?:-beta\.\d+)?)$/.exec(r.tag_name || ""), zip = (r) => (r.assets || []).find((x) => x.name === "Loudbox.zip");
    const r = Array.isArray(got) ? got.filter((x) => !x.draft && tag(x) && zip(x)).sort((x, y) => newer(tag(x)[1], tag(y)[1]) ? -1 : 1)[0] : got; if (!r || !tag(r) || (!tests && r.tag_name.includes("beta"))) throw new Error("no version"); const v = tag(r), a = zip(r);
    const sha = a && /^sha256:([0-9a-f]{64})$/.exec(a.digest || ""), home = Deno.env.get("LOUDBOX_RELEASES") ? "http" : "https://github.com/giesea59/loudbox/releases/download/";
    upd.latest = { version: v[1], notes: String(r.body || "").slice(0, 6000), date: String(r.published_at || "").slice(0, 10), page: `https://github.com/giesea59/loudbox/releases/tag/v${v[1]}`, size: a ? a.size : 0, sha: sha ? sha[1] : "", from: a && String(a.browser_download_url).startsWith(home) ? a.browser_download_url : "" }; upd.error = "";
  } catch { upd.error = "GitHub's answer wasn't what Loudbox expected. Try again later."; }
}
function versionCan() {   // why this copy can't replace itself, or ""
  if (exists(`${PLAYER_DIR}${SEP}.git`)) return "This copy is the one Loudbox is made in, so it doesn't replace itself.";
  if (!WIN) return "On a Mac or on Linux, download the new version and run its installer once more."; return "";
}
async function versionInfo(look, tests) {   // look: "now" asks GitHub again, "day" only once a day
  if (look === "now" || (look === "day" && (Date.now() - upd.at > 20 * 3600e3 || upd.tests !== tests))) await versionLook(tests);
  const l = upd.latest, part = l ? fileSize(`${UPDATE_DIR}${SEP}Loudbox.zip`) || fileSize(`${UPDATE_DIR}${SEP}Loudbox.zip.part`) : 0;
  return { ok: true, version: VERSION, newer: !!l && newer(l.version, VERSION), latest: l && { version: l.version, notes: l.notes, date: l.date, page: l.page, size: l.size }, looked: upd.at, error: upd.error, cant: versionCan(), getting: upd.on, have: upd.on ? part : 0, ready: !!l && upd.ready === l.version, message: upd.message };
}
async function updateGet() {
  const l = upd.latest; if (upd.on || !l || !newer(l.version, VERSION) || versionCan()) return; upd.on = true; upd.message = ""; upd.ready = "";
  try {
    if (!l.from || !l.sha) throw new Error("This release can't be checked, so Loudbox doesn't install it by itself. Download it from GitHub instead.");
    try { Deno.removeSync(UPDATE_DIR, { recursive: true }); } catch { /* none yet */ } Deno.mkdirSync(UPDATE_DIR, { recursive: true }); const zip = `${UPDATE_DIR}${SEP}Loudbox.zip`;
    if (!await curlOut(["--retry", "2", "-o", zip + ".part", l.from])) throw new Error("The download didn't go through. Check your internet connection and try again.");
    if (hexOf(await crypto.subtle.digest("SHA-256", Deno.readFileSync(zip + ".part"))) !== l.sha) throw new Error("The download was damaged, so nothing was changed. Try again.");
    Deno.renameSync(zip + ".part", zip);
    const r = await new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-Command", "$ProgressPreference='SilentlyContinue'; Expand-Archive -LiteralPath $env:LB_ZIP -DestinationPath $env:LB_TO -Force"], env: { LB_ZIP: zip, LB_TO: `${UPDATE_DIR}${SEP}new` }, stdin: "null", stdout: "null", stderr: "null" }).output();
    if (!r.success || !exists(`${UPDATE_DIR}${SEP}new${SEP}Loudbox${SEP}files${SEP}install.ps1`)) throw new Error("The download couldn't be unpacked. Is the disk full?"); upd.ready = l.version;
  } catch (e) { upd.message = e.message; log(`update: ${e.message}`); }
  upd.on = false;
}
async function updateInstall() {   // the installer closes the player and this helper, so it has to be a program of its own
  const l = upd.latest, ps1 = `${UPDATE_DIR}${SEP}new${SEP}Loudbox${SEP}files${SEP}install.ps1`; if (!l || upd.ready !== l.version || !exists(ps1) || versionCan()) return { ok: false, message: "Get the update first." };
  const cmd = "Start-Process powershell.exe -WindowStyle Hidden -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File \"{0}\" -Update -MusicDir \"{1}\" -VideosDir \"{2}\"' -f $env:LB_PS1, $env:LB_MUSIC, $env:LB_VIDEOS)";
  const r = await new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-Command", cmd], env: { LB_PS1: ps1, LB_MUSIC: MUSIC_DIR, LB_VIDEOS: VIDEOS_DIR }, stdin: "null", stdout: "null", stderr: "null" }).output();
  log(`updating to ${l.version}`); return { ok: r.success, message: r.success ? "" : "The installer didn't start." };
}
setTimeout(() => { if (!upd.on && !upd.ready) try { Deno.removeSync(UPDATE_DIR, { recursive: true }); } catch { /* nothing left over from an update */ } }, 20_000);
// a clip: the page sends the recording (a short description, the pictures as H.264 in IVF, the sound as samples) and gets one MP4 back.
// "small" keeps it under Discord's 10 MB: two passes, so the bits go where the picture needs them
const CLIPS_DIR = `${VIDEOS_DIR}${SEP}Loudbox clips`;
let clipBusy = false;
async function clipMake(req) {
  if (req.method !== "POST" || clipBusy) return json({ ok: false, message: "Still saving the last clip." }, 409);
  clipBusy = true; const tmp = `${CLIPS_DIR}${SEP}.clip-${crypto.randomUUID().slice(0, 8)}`, rm = (p) => { try { Deno.removeSync(p); } catch { /* not there */ } };
  try {
    const u = new Uint8Array(await req.arrayBuffer()), dv = new DataView(u.buffer), n = dv.getUint32(0, true); if (n > 4000 || u.length < n + 100) throw new Error("The recording is damaged.");
    const m = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))), num = (v, lo, hi) => { const x = Number(v); if (!(x >= lo && x <= hi)) throw new Error("The recording is damaged."); return x; };
    const secs = num(m.secs, 1, 70), skip = num(m.skip, 0, 20), rate = num(m.rate, 8000, 192000), video = num(m.video, 33, u.length - 4 - n); Deno.mkdirSync(CLIPS_DIR, { recursive: true });
    Deno.writeFileSync(tmp + ".ivf", u.subarray(4 + n, 4 + n + video)); Deno.writeFileSync(tmp + ".pcm", u.subarray(4 + n + video));
    const d = new Date(), two = (x) => String(x).padStart(2, "0"), stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}`;
    const title = String(m.name || "Loudbox").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 120), name = `${title.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim() || "Loudbox"} ${stamp}.mp4`, out = `${CLIPS_DIR}${SEP}${name}`;
    const from = /^smpte170m|bt470bg$/.test(m.matrix) ? "bt601" : "bt709", vf = `trim=start=${skip.toFixed(4)}:duration=${secs.toFixed(4)},setpts=PTS-STARTPTS,scale=in_range=${m.full ? "pc" : "tv"}:out_range=tv:in_color_matrix=${from}:out_color_matrix=bt709,format=yuv420p,fps=30`;
    const af = `atrim=start=${skip.toFixed(4)}:duration=${secs.toFixed(4)},asetpts=PTS-STARTPTS,alimiter=limit=0.93:level=false,afade=t=in:d=0.06,afade=t=out:st=${Math.max(0, secs - .5).toFixed(3)}:d=0.5`;
    const threads = String(Math.max(4, Math.round((navigator.hardwareConcurrency || 8) * .75))), go = async (args) => { const r = await new Deno.Command(tool("ffmpeg.exe"), { args: ["-y", "-hide_banner", "-v", "error", "-threads", "4", ...args], cwd: CLIPS_DIR, stdin: "null", stdout: "null", stderr: "piped" }).output(); if (!r.success) throw new Error(decode(r.stderr).trim().split(/\r?\n/).pop() || "The video couldn't be made."); };
    const pic = ["-i", tmp + ".ivf"], snd = ["-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", tmp + ".pcm"], x264 = ["-c:v", "libx264", "-preset", "medium", "-profile:v", "high", "-threads", threads, "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
    const last = [...pic, ...snd, "-map", "0:v", "-map", "1:a", "-vf", vf, "-af", af], end = ["-c:a", "aac", "-b:a", "160k", "-metadata", `title=${title}`, "-movflags", "+faststart", tmp + ".mp4"];
    if (m.small === false) await go([...last, ...x264, "-crf", "17", ...end]);
    else for (let kbps = Math.floor(Math.min(8000, (9_550_000 * 8 / secs - 165_000) / 1000)), tries = 0; ; tries++) {
      const rates = ["-b:v", `${kbps}k`, "-maxrate", `${Math.round(kbps * 2.2)}k`, "-bufsize", `${kbps * 4}k`, "-passlogfile", tmp];
      await go([...pic, "-vf", vf, ...x264, ...rates, "-pass:v", "1", "-an", "-f", "null", "-"]); await go([...last, ...x264, ...rates, "-pass:v", "2", ...end]);
      const size = fileSize(tmp + ".mp4"); if (size < 9_900_000 || tries === 2) break; kbps = Math.floor(kbps * 9_300_000 / size);
    }
    Deno.renameSync(tmp + ".mp4", out); let copied = false;
    if (m.copy && WIN) { const r = await new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-STA", "-Command", "Set-Clipboard -LiteralPath $env:LOUDBOX_CLIP"], env: { LOUDBOX_CLIP: out }, stdin: "null", stdout: "null", stderr: "null" }).output().catch(() => null); copied = !!r && r.success; }
    return json({ ok: true, name, size: fileSize(out), copied });
  } catch (e) { log(`clip: ${e.message}`); return json({ ok: false, message: e.message || "The clip couldn't be saved." }, 500); }
  finally { clipBusy = false; for (const x of [".ivf", ".pcm", ".mp4", "-0.log", "-0.log.mbtree", "-0.log.temp", "-0.log.mbtree.temp"]) rm(tmp + x); }
}
function clipReveal(name) {   // opens the folder with the clip picked out
  const p = `${CLIPS_DIR}${SEP}${baseName(String(name || ""))}`; if (exists(p)) showFile(p);
}
function showFile(p) {
  const [cmd, args] = WIN ? ["explorer.exe", ["/select,", p]] : MAC ? ["open", ["-R", p]] : ["xdg-open", [p.replace(/[\/][^\/]+$/, "")]];
  try { new Deno.Command(cmd, { args, stdin: "null", stdout: "null", stderr: "null" }).spawn().status.catch(() => {}); } catch { /* no file manager */ }
}
// the names Windows gives the speakers and headphones it knows, so the page can suggest the tuning that fits (state 1: connected now, 8: not connected)
async function soundOutputs() {
  if (!WIN) return [];
  const ps = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\MMDevices\\Audio\\Render' | ForEach-Object { $s=(Get-ItemProperty $_.PSPath).DeviceState; if ($s -eq 1 -or $s -eq 8) { $p=Get-ItemProperty (Join-Path $_.PSPath 'Properties'); \"$s|\" + $p.'{b3f8fa53-0004-438e-9003-51a46e139bfc},6' } }";
  const r = await new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-Command", ps], stdin: "null", stdout: "piped", stderr: "null" }).output().catch(() => null);
  return !r || !r.success ? [] : decode(r.stdout).split(/\r?\n/).map((l) => /^(1|8)\|(.+)$/.exec(l.trim())).filter(Boolean).map((m) => ({ name: m[2].slice(0, 80), now: m[1] === "1" }));
}
// a song's parts are kept under its path, size and date, so a changed file is split again
function splitSong(f) {
  const s = String(f || "").split("#")[0], o = s.startsWith("/_open/") ? opened.get(s.split("/")[2]) : null;
  return o || (s.startsWith("/_") ? null : songFile(s));
}
async function partsKey(p) { const st = Deno.statSync(p); return hexOf(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${p}|${st.size}|${st.mtime?.getTime() || 0}`))).slice(0, 24); }
try { for (const e of Deno.readDirSync(PARTS_DIR)) if (e.name.endsWith(".part")) Deno.removeSync(`${PARTS_DIR}${SEP}${e.name}`); } catch { /* none left over from last time */ }
function partsUsed(trim) {
  const all = []; let n = 0; try { for (const e of Deno.readDirSync(PARTS_DIR)) if (/^[0-9a-f]{24}\.webm$/.test(e.name)) { const st = Deno.statSync(`${PARTS_DIR}${SEP}${e.name}`); all.push([st.mtime?.getTime() || 0, st.size, e.name]); n += st.size; } } catch { /* none yet */ }
  if (trim) { all.sort((a, b) => a[0] - b[0]); while (n > PARTS_MAX && all.length > 1) { const [, size, name] = all.shift(); try { Deno.removeSync(`${PARTS_DIR}${SEP}${name}`); Deno.removeSync(`${PARTS_DIR}${SEP}${name.replace(".webm", ".json")}`); } catch { /* in use */ } n -= size; } }
  return { used: n, songs: all.length };
}
// the song as stereo samples at 44.1 kHz, as fast as the page reads them
// For listening only (lite, see "songs like this" in index.html): one channel at 22 kHz, two half-minute stretches of a long song,
// read on a single core so the music never notices.
function songSamples(f, lite, secs) {
  const p = splitSong(f); if (!p || !exists(p)) return new Response("Not found", { status: 404 });
  const two = lite && secs > 80 && secs < 36000, cut = (a) => ["-ss", String(Math.round(secs * a)), "-t", "30", "-i", p];
  const args = !lite ? ["-v", "error", "-i", p, "-map", "0:a:0", "-ac", "2", "-ar", "44100", "-f", "f32le", "-"]
    : ["-v", "error", "-threads", "1", ...(two ? [...cut(.25), ...cut(.58), "-filter_complex", "[0:a:0][1:a:0]concat=n=2:v=0:a=1[a]", "-map", "[a]"] : ["-t", "70", "-i", p, "-map", "0:a:0"]), "-ac", "1", "-ar", "22050", "-f", "f32le", "-"];
  const child = new Deno.Command(tool("ffmpeg.exe"), { args, stdin: "null", stdout: "piped", stderr: "null" }).spawn(), r = child.stdout.getReader(), stop = () => { try { child.kill(); } catch { /* done */ } };
  return new Response(new ReadableStream({ async pull(c) { const { value, done } = await r.read(); if (done) c.close(); else c.enqueue(value); }, cancel: stop }), { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
}
// What every song sounds like: a short line per song that the page worked out by listening once, kept in a file of its own under the
// song's address with the file's size and date. A changed file is heard again, a removed one is forgotten.
const SOUND_FILE = `${PLAYER_DIR}${SEP}sound-map.json`, sound = { map: null, checked: 0, busy: null };
function soundSave() { Deno.writeTextFileSync(SOUND_FILE + ".tmp", JSON.stringify({ v: 1, songs: sound.map })); Deno.renameSync(SOUND_FILE + ".tmp", SOUND_FILE); }
async function soundApi(req, body) {
  if (!sound.map) { try { const j = JSON.parse(Deno.readTextFileSync(SOUND_FILE)); sound.map = j && j.v === 1 && j.songs && typeof j.songs === "object" ? j.songs : {}; } catch { sound.map = {}; } }
  const stat = async (f) => { const p = songFile(f); if (!p) return null; try { const st = await Deno.stat(p); return st.isFile ? [st.size, st.mtime?.getTime() || 0] : null; } catch { return null; } };
  if (req.method === "POST") {
    let n = 0;
    for (const [f, v] of Object.entries(body.add && typeof body.add === "object" ? body.add : {}).slice(0, 2000)) {
      if (typeof v !== "string" || v.length > 400 || !/^[A-Za-z0-9+/=]+$/.test(v) || f.length > 2000 || f.startsWith("/_")) continue;
      const st = await stat(f); if (st) { sound.map[f] = [st[0], st[1], v]; n++; }
    }
    if (n) soundSave(); return json({ ok: true, kept: n });
  }
  // every ten minutes at most: is each song still the file that was heard?
  if (Date.now() - sound.checked > 600_000) {
    await (sound.busy ||= (async () => { let gone = 0; for (const f of Object.keys(sound.map)) { const e = sound.map[f], st = await stat(f); if (!st || !Array.isArray(e) || st[0] !== e[0] || st[1] !== e[1]) { delete sound.map[f]; gone++; } } if (gone) try { soundSave(); } catch { /* next time */ } sound.checked = Date.now(); sound.busy = null; })());
  }
  const songs = {}; for (const f in sound.map) songs[f] = sound.map[f][2];
  return json({ ok: true, songs });
}
const partsIn = new Map();   // songs being packed: id -> { child, w, key }
async function partsPush(req) {
  const j = partsIn.get(new URL(req.url).searchParams.get("id") || ""); if (!j) return json({ ok: false, message: "That song isn't being split any more." }, 410);
  try { j.at = Date.now(); await j.w.write(new Uint8Array(await req.arrayBuffer())); return json({ ok: true }); } catch (e) { return json({ ok: false, message: String(e.message || e) }, 500); }
}
async function partsApi(path, body) {
  if (path === "/api/split/get") { splitFetch(); return json({ ok: true }); }
  if (path === "/api/split/clear") { partsIn.clear(); for (const d of body.all ? [PARTS_DIR, SPLIT_DIR] : [PARTS_DIR]) { try { Deno.removeSync(d, { recursive: true }); } catch { /* none */ } } return json({ ok: true }); }
  if (path === "/api/parts/open") {
    const p = splitSong(body.f); if (!p || !exists(p)) return json({ ok: false, message: "That song can't be split." });
    const key = await partsKey(p), id = crypto.randomUUID(); Deno.mkdirSync(PARTS_DIR, { recursive: true });
    for (const [k, j] of partsIn) if (j.key === key || Date.now() - j.at > 120_000) { partsIn.delete(k); try { j.child.kill(); } catch { /* gone */ } }
    const tmp = `${PARTS_DIR}${SEP}${key}.${id.slice(0, 8)}.part`, child = new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-y", "-f", "f32le", "-ar", "44100", "-ac", "8", "-i", "-", "-c:a", "libopus", "-mapping_family", "255", "-b:a", "512k", "-f", "webm", tmp], stdin: "piped", stdout: "null", stderr: "null" }).spawn();
    partsIn.set(id, { child, w: child.stdin.getWriter(), key, tmp, at: Date.now() }); return json({ ok: true, id });
  }
  if (path === "/api/parts/close") {
    const j = partsIn.get(String(body.id || "")); if (!j) return json({ ok: false }); partsIn.delete(String(body.id));
    if (!body.env) { try { j.child.kill(); } catch { /* gone */ } await j.child.status; try { Deno.removeSync(j.tmp); } catch { /* gone */ } return json({ ok: true }); }
    await j.w.close(); const { code } = await j.child.status; if (code !== 0) { try { Deno.removeSync(j.tmp); } catch { /* gone */ } return json({ ok: false, message: "The parts couldn't be saved." }); }
    Deno.writeTextFileSync(`${PARTS_DIR}${SEP}${j.key}.json`, JSON.stringify(body.env)); Deno.renameSync(j.tmp, `${PARTS_DIR}${SEP}${j.key}.webm`); partsUsed(true); return json({ ok: true, url: `parts/${j.key}.webm` });
  }
  return json({ error: "not found" }, 404);
}
async function partsOf(f) {
  const p = splitSong(f); if (!p || !exists(p)) return json({ ok: false });
  const key = await partsKey(p), file = `${PARTS_DIR}${SEP}${key}.webm`; if (!exists(file)) return json({ ok: true, ready: false });
  let env = null; try { env = JSON.parse(Deno.readTextFileSync(file.replace(".webm", ".json"))); const n = new Date(); Deno.utimeSync(file, n, n); } catch { /* the sound still works without it */ }
  return json({ ok: true, ready: true, url: `parts/${key}.webm`, env });
}

// ---------- phone ----------
// The Phone switch and the party: the library on a phone, and friends joining in, over the same network. This helper never
// listens on the network itself. While either is on, phone/control.js runs a second, read-only program that does
// (phone/phone-server.js). With both off, none of it is loaded.
let phone = null, phoneLoading = null;
function phoneControl() {
  return phoneLoading ||= import("./phone/control.js").then((m) => phone = m.phoneControl({
    playerDir: PLAYER_DIR, musicDir: MUSIC_DIR, videosDir: VIDEOS_DIR, origin: ORIGIN, sep: SEP, port: PORT + 1, log, lookAt: filmLook, poster: filmPoster, free: diskFree,
    sendWindows: (line) => { for (const send of aliveSinks.values()) send(line); },
  }));
}

// A film a friend's phone is sending (phone/films.js). ffmpeg reads it from /_film/ like any player, and may read nothing else: a file
// that is really a playlist of other files or addresses isn't opened. Nor are pictures larger than 8K, whatever the file says about itself, and it
// decodes on a few threads: every one of them keeps whole pictures, and a small file with huge ones took a gigabyte on 24.
const FILM_ONLY = ["-max_pixels", "36000000", "-threads", "6", "-protocol_whitelist", "http,tcp", "-format_whitelist", "mov,matroska,avi,mpegts,mpeg,mpegvideo,asf,flv,ogg"];
async function filmLook(key, url, ext) {
  const c = await probeVideo(url, AbortSignal.timeout(90_000), FILM_ONLY); if (!c.vcodec) return null;
  liveInfo.set("film:" + key, c); return { ...c, needs: needsFor(ext, c.vcodec, c.acodec, c.pix) };
}
async function filmPoster(url, dur) {
  const o = await new Deno.Command(tool("ffmpeg.exe"), { args: ["-v", "error", "-nostdin", "-filter_threads", "1", ...FILM_ONLY, "-threads", "1", "-ss", Math.min(90, (dur || 0) * 0.1).toFixed(2), "-i", url, "-frames:v", "1", "-vf", "scale=400:-2", "-q:v", "5", "-f", "mjpeg", "pipe:1"], stdout: "piped", stderr: "null", stdin: "null", signal: AbortSignal.timeout(60_000) }).output();
  return o.stdout.length > 500 ? "data:image/jpeg;base64," + o.stdout.toBase64() : "";
}
async function diskFree(dir) {
  if (WIN) return +decode((await new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-Command", "[IO.DriveInfo]::new($env:LB_DIR.Substring(0, 1)).AvailableFreeSpace"], env: { LB_DIR: dir }, stdin: "null", stdout: "piped", stderr: "null" }).output()).stdout) || 0;
  const l = decode((await new Deno.Command("df", { args: ["-Pk", dir], stdin: "null", stdout: "piped", stderr: "null" }).output()).stdout).trim().split("\n").pop().trim().split(/\s+/); return (+l[3] || 0) * 1024;
}
async function filmServe(req, path) {
  const [, , key, name] = path.split("/"), f = phone?.films.find(key); if (!f || f.state === "asked" || f.state === "bad") return new Response("Not found", { status: 404 });
  if (name === "poster.jpg") return f.pic ? new Response(Uint8Array.fromBase64(f.pic.split(",")[1]), { headers: { "content-type": "image/jpeg", "cache-control": "no-store", "x-content-type-options": "nosniff" } }) : new Response("Not found", { status: 404 });
  return watched(f.path ? await serveFile(req, f.path, false) : phone.films.serve(req, f));
}

// ---------- skins ----------
// Looks for one song that somebody's AI agent wrote (rooms/skins/SKINS.md). The agent talks to this through `loudbox`, and only once that is turned on in Customize.
let skins = null;
const skinDoor = () => skins ||= import("./rooms/skins/door.js").then((m) => m.skinDoor({ playerDir: PLAYER_DIR, sep: SEP, origin: ORIGIN, port: PORT, win: WIN, log, resolve: resolvePath, browser: appBrowser, windows: () => aliveSinks.size,
  send: (line) => { for (const push of aliveSinks.values()) push(line); } })).catch((e) => { skins = null; throw e; });
async function skinsApi(path, body, url) {
  const r = path.startsWith("/api/agent/") ? await (await skinDoor()).agent(path, body) : await (await skinDoor()).page(path, body, url);
  return r ? json(r) : json({ error: "not found" }, 404);
}
// ---------- the video editor (studio/) ----------
// loaded when the editor asks for something the first time
let studio = null;
const studioApi = () => studio ||= import("./studio/helper.js").then((m) => m.studioHelper({ WIN, SEP, PLAYER_DIR, VIDEOS_DIR, tool, json, log, videoPath, songPath: splitSong, reveal: showFile }));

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

// a name in waves.json is a song's file in the music folder, or the id of a downloaded song that is in the library
const wave = { checked: 0, busy: false, ids: null, idsAt: -1 };
function waveIds() { try { const f = `${PLAYER_DIR}${SEP}library.js`, at = Deno.statSync(f).mtime?.getTime() || 0; if (at !== wave.idsAt) { wave.ids = new Set(Array.from(Deno.readTextFileSync(f).matchAll(/"id":"([\w-]{11})"/g), (m) => m[1])); wave.idsAt = at; } } catch { wave.ids = null; wave.idsAt = -1; } return wave.ids; }
async function waveReal(k, ids) {
  if (/^[\w-]{11}$/.test(k)) return ids ? ids.has(k) : true;   // (the library can't be read just now: nothing is thrown away for that)
  if (k.length > 600 || k.startsWith("/_")) return false; const p = songFile(k); if (!p) return false; try { return (await Deno.stat(p)).isFile; } catch { return false; }
}

// ---------- The 11:40, the night radio: where a voice comes from ----------
// One place: { host, text, mood } in, sound out, with engines behind it. The computer's own offline voices (radio-voice.ps1 on Windows,
// "say" on a Mac, espeak-ng elsewhere): every host of the station speaks with the one that fits it best, at its own speed and height,
// and with its own way of pausing. And a door for better ones: a folder under voices/ with an engine.json in it,
//   { "name": "…", "run": ["bin/speak.exe", "--voice={voice}", "--output={out}", "{text}"], "hosts": { "vesper": { "voice": 16 }, … } }
// "run" is a program in that folder. It's started there once for every piece of text, below everything else that wants the processor:
// {out} is the WAV it has to write, {text} the words, anything else in braces comes from that host's own entry. A host it doesn't know,
// or an answer that isn't sound, and the computer's own voice speaks instead. One request at a time. Nothing is sent anywhere.
let radioBusy = Promise.resolve(), radioVoices = null, radioDoor; const radioSaid = new Map();   // the last few things said, so nothing is spoken twice
const b64 = (u8) => { let t = ""; for (let i = 0; i < u8.length; i += 32768) t += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(t); };
const unb64 = (t) => { const s = atob(String(t)), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
function wavI16(u8) {   // a WAV file's samples as 16-bit mono
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let p = 12, hz = 22050, ch = 1, bits = 16;
  while (p + 8 <= u8.length) { const id = String.fromCharCode(...u8.subarray(p, p + 4)); let n = v.getUint32(p + 4, true); if (id === "fmt ") { ch = v.getUint16(p + 10, true) || 1; hz = v.getUint32(p + 12, true); bits = v.getUint16(p + 22, true); }
    if (id === "data") { n = Math.min(n, u8.length - p - 8); if (bits !== 16 || !(hz >= 8000 && hz <= 96000)) return null; const fr = Math.floor(n / 2 / ch), o = new Int16Array(fr); for (let i = 0; i < fr; i++) o[i] = v.getInt16(p + 8 + i * 2 * ch, true); return { hz, i16: o }; } p += 8 + n + (n & 1); }
  return null;
}
const i16b64 = (a) => b64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
async function radioRun(cmd, args, input, cwd, ms = 25000) {
  const child = new Deno.Command(cmd, { args, cwd, stdin: input == null ? "null" : "piped", stdout: "piped", stderr: "null" }).spawn(), timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, ms);
  try { if (input != null) { const w = child.stdin.getWriter(); await w.write(new TextEncoder().encode(input)); await w.close(); } const r = await child.output(); return r.stdout; } finally { clearTimeout(timer); }
}
// who is who: the voice wanted first (by its name on each kind of computer), then anyone of the right kind; how fast they talk
// (-6 to 6), how high (1 = as the voice is: the sound is declared a little faster or slower, as a tape would do it), and how much of a long
// silence they keep (the computer's voices stop for three quarters of a second after every sentence, which is what makes them sound like a list being read out)
const RADIO_HOSTS = {
  vesper: { want: [/david/i, /^daniel/i, /^alex/i, /^en-gb$/], sex: "Male", rate: 2, pitch: .95, breath: .3 },
  cora: { want: [/zira/i, /^samantha/i, /^karen/i, /^(moira|tessa|victoria|allison|ava|susan|fiona|kate)/i, /\+f/], sex: "Female", rate: 1, pitch: 1.05, breath: .4 },
  hollis: { want: [/\bmark\b/i, /^fred/i, /^ralph/i, /^en-us$/], sex: "Male", rate: -1, pitch: .93, breath: .3 },
  fig: { want: [/zira/i, /^moira/i, /^samantha/i, /^(karen|tessa|victoria|allison|ava|susan|fiona|kate)/i, /\+f/], sex: "Female", rate: 1, pitch: 1, breath: .5 },
  pip: { want: [/david/i, /^fred/i, /^en-us$/], sex: "Male", rate: 0, pitch: 1.26, breath: .6 },
};
function radioCast(voices, desk) {
  const en = voices.filter((v) => /^en/i.test(v.lang)), cast = {};
  for (const id in RADIO_HOSTS) { const h = RADIO_HOSTS[id]; let v = null; for (const w of h.want) if ((v = en.find((x) => w.test(x.name)))) break; v = v || en.find((x) => x.gender === h.sex) || en[0]; if (v) cast[id] = { voice: v.name, rate: h.rate, pitch: h.pitch, breath: h.breath }; }
  if (cast.hollis && cast.vesper && cast.hollis.voice === cast.vesper.voice) { cast.hollis.rate = -2; cast.hollis.pitch = .86; }   // one man's voice for both: the old one slower and lower
  // the caller and Pip never sound like whoever is at the desk
  const d = cast[desk]; if (d) for (const id of ["fig", "pip"]) { const c = cast[id]; if (c && id !== desk && c.voice === d.voice && Math.abs(c.pitch / d.pitch - 1) < .09) { c.pitch = +(d.pitch * (id === "pip" ? 1.3 : RADIO_HOSTS[desk].sex === "Female" ? .89 : 1.15)).toFixed(3); if (id === "fig") c.rate = 0; } }
  return cast;
}
// what a voice is given to read: pauses as [ms:300]
const radioScript = (text) => text.replace(/\[pp\]/g, "[ms:650]").replace(/\[p\]/g, "[ms:300]").replace(/\s+/g, " ").trim();
// the pauses as that speaker makes them: a silence longer than a comma's is shortened (its middle is taken out), more for someone
// brisk, less for someone slow; in a quiet hour they are left longer, in an advert shorter
function radioPace(p, keep, mood) {
  const k = Math.max(.15, Math.min(1, keep + (mood === "low" ? .2 : mood === "bright" ? -.1 : 0))), x = p.i16, hop = Math.round(p.hz * .01), n = Math.floor(x.length / hop), still = 42, cuts = []; let run = 0;
  for (let i = 0; i <= n; i++) { let q = false; if (i < n) { let e = 0; for (let j = i * hop, z = j + hop; j < z; j++) e += x[j] * x[j]; q = e / hop < 22500; } if (q) run++; else { if (run > still) { const drop = Math.round((run - still) * (1 - k)); if (drop > 0) { const a = i - run + ((run - drop) >> 1); cuts.push([a * hop, (a + drop) * hop]); } } run = 0; } }
  if (!cuts.length) return p; const o = new Int16Array(x.length - cuts.reduce((s, c) => s + c[1] - c[0], 0)); let at = 0, from = 0; for (const [a, b] of cuts) { o.set(x.subarray(from, a), at); at += a - from; from = b; } o.set(x.subarray(from), at); return { hz: p.hz, i16: o };
}
// the computer's own voices: which there are, and a list of { voice, rate, text } as sound
async function radioOwn(say) {
  if (WIN) {
    const r = JSON.parse(decode(await radioRun("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", `${PLAYER_DIR}${SEP}radio-voice.ps1`], JSON.stringify(say ? { say } : { list: true }))) || "{}");
    if (!say) return r.voices || []; if (!Array.isArray(r.parts)) throw Error(r.error || "no voice");
    return r.parts.map((p) => p.wav ? wavI16(unb64(p.wav)) : { hz: p.hz, i16: new Int16Array(unb64(p.pcm).buffer) });
  }
  if (MAC) {
    if (!say) return decode(await radioRun("say", ["-v", "?"])).split("\n").map((l) => /^(.+?)\s+([a-z]{2}[_-][A-Z]{2})\s+#/.exec(l)).filter(Boolean).map((m) => ({ name: m[1].trim(), lang: m[2].replace("_", "-"), gender: "" }));
    const out = [];
    for (const p of say) { const tmp = await Deno.makeTempFile({ suffix: ".wav" }); try { await radioRun("say", [...(p.voice ? ["-v", p.voice] : []), "-r", String(175 + p.rate * 12), "-o", tmp, "--data-format=LEI16@22050", p.text.replace(/\[ms:(\d+)\]/g, " [[slnc $1]] ")]); out.push(wavI16(await Deno.readFile(tmp))); } finally { try { Deno.removeSync(tmp); } catch { /* gone */ } } }
    return out;
  }
  if (!say) return decode(await radioRun("espeak-ng", ["--version"])).trim() ? [{ name: "en-us", lang: "en-US", gender: "Male" }, { name: "en-us+f3", lang: "en-US", gender: "Female" }, { name: "en-gb", lang: "en-GB", gender: "Male" }] : [];
  const out = []; for (const p of say) out.push(wavI16(await radioRun("espeak-ng", ["--stdout", "-m", "-v", p.voice || "en-us", "-s", String(165 + p.rate * 10), p.text.replaceAll("&", " and ").replace(/\[ms:(\d+)\]/g, '<break time="$1ms"/>')])));
  return out;
}
// better voices, if there is an engine in voices/
const VOICES_DIR = `${PLAYER_DIR}${SEP}voices`;
async function radioBetter() {
  try {
    const names = []; for await (const e of Deno.readDir(VOICES_DIR)) if (e.isDirectory && !e.name.startsWith(".")) names.push(e.name); names.sort();
    for (const n of names) { const dir = `${VOICES_DIR}${SEP}${n}`; try {
      const j = JSON.parse(await Deno.readTextFile(`${dir}${SEP}engine.json`)), ok = (x) => typeof x === "string" && !/["%^\u0000-\u001f]/.test(x); if (!Array.isArray(j.run) || !j.run.length || !j.run.every(ok) || !j.hosts || typeof j.hosts !== "object") continue;
      if (/^[\\/]|\.\.|:/.test(j.run[0]) || !(await Deno.stat(`${dir}${SEP}${j.run[0]}`)).isFile) continue;   // only a program of its own folder
      let size = 0; const walk = async (d) => { for await (const e of Deno.readDir(d)) { const p = `${d}${SEP}${e.name}`; if (e.isDirectory) await walk(p); else if (e.isFile) size += (await Deno.stat(p)).size; } }; await walk(dir);
      const mine = dir === VOICE_HOME && fileSize(`${dir}${SEP}${VOICE_ENGINE.run[0]}`) > 0 ? VOICE_ENGINE : j;   // (how our own package is used can get better with a new Loudbox, without another download)
      return { name: String(j.name || n).replace(/[\u0000-\u001f<>]/g, " ").slice(0, 40), dir, run: mine.run, hosts: mine.hosts, size };
    } catch { /* not an engine */ } }
  } catch { /* no such folder */ }
  return null;
}
async function radioProgram(door, spec, text) {   // one piece of text, one run of the program: its sound without the silence at both ends, or null
  const out = `say-${crypto.randomUUID().slice(0, 8)}.wav`, words = text.replace(/[^A-Za-z0-9 .,!?'$-]/g, " ").replace(/\s+/g, " ").replace(/^[ .,!?'-]+/, "").trim(); if (!words) return null;
  const args = door.run.slice(1).map((a) => a.replace(/\{(\w+)\}/g, (_, k) => k === "out" ? out : k === "text" ? words : String(spec[k] ?? "").replace(/["%^]/g, ""))), exe = `${door.dir}${SEP}${door.run[0].replaceAll("/", SEP)}`, home = exe.slice(0, exe.lastIndexOf(SEP));
  const o = { cwd: door.dir, stdin: "null", stdout: "null", stderr: "null" }, env = WIN ? { PATH: `${home};${home}\\..\\lib;${Deno.env.get("PATH") || ""}` } : {};   // (paths inside its folder only: a program may not cope with the letters in a user's name)
  const child = WIN ? new Deno.Command("cmd.exe", { ...o, env, args: [`/d /s /c "start "" /belownormal /b /wait "${door.run[0].replaceAll("/", SEP)}" ${args.map((x) => `"${x}"`).join(" ")}"`], windowsRawArguments: true }).spawn() : new Deno.Command("nice", { ...o, args: ["-n", "10", exe, ...args] }).spawn();
  const timer = setTimeout(() => { try { if (WIN) new Deno.Command("taskkill.exe", { args: ["/PID", String(child.pid), "/T", "/F"], stdin: "null", stdout: "null", stderr: "null" }).spawn().status.catch(() => {}); else child.kill(); } catch { /* gone */ } }, 60000);
  try { await child.status; const w = wavI16(await Deno.readFile(`${door.dir}${SEP}${out}`)); return w && radioTrim(w.hz, w.i16); }
  catch { return null; } finally { clearTimeout(timer); try { Deno.removeSync(`${door.dir}${SEP}${out}`); } catch { /* it wrote none */ } }
}
// The package's program reads every sentence by itself, as if nothing came before it, always says "read" and "used to" the same way, stops
// after "Mrs.", and writes another alphabet of sounds than the one this voice learned. So Loudbox reads the words itself (radio-words.js) and
// has the same engine speak them a whole passage at a time (radio-speaker.ps1). The program stays for words nobody knows (what it makes
// of them is kept in words.json), and for everything where this way doesn't work
let radioWordsJs = null, radioOwnWay = 0;   // (the time from which on it may be tried: it failed once, so not again for ten minutes)
const radioKokoro = (door) => { const [prog, model] = VOICE_PACK.files.map(voiceName), d = `${door.dir}${SEP}`; return { dll: `${d}${prog}${SEP}bin${SEP}onnxruntime.dll`, exe: `${d}${prog}${SEP}bin${SEP}sherpa-onnx-offline-tts.exe`, dir: `${d}${model}${SEP}`, words: `${d}words.json` }; };
async function radioUnknown(k, kind, list) {   // how the program would say these: it writes down what it reads when it's asked to
  const got = {}, ask = async (ws) => {
    const child = new Deno.Command(k.exe, { cwd: k.dir, args: ["--debug=1", "--kokoro-model=model.onnx", "--kokoro-voices=voices.bin", "--kokoro-tokens=tokens.txt", "--kokoro-data-dir=espeak-ng-data", "--kokoro-lexicon=lexicon-us-en.txt", ...(kind === "gb" ? ["--kokoro-lang=en"] : []), "--num-threads=2", "--sid=3", `--output-filename=..${SEP}say-word.wav`, ws.map((w) => `${w}.`).join(" ")], stdin: "null", stdout: "piped", stderr: "piped" }).spawn(), timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, 40000);
    let r; try { r = await child.output(); } finally { clearTimeout(timer); } return `${decode(r.stderr)}\n${decode(r.stdout)}`.split(/\r?\n/).filter((l) => /^0 [\d ]+ 0\s*$/.test(l)).map((l) => l.trim().split(" ").slice(1, -1)); };
  const T = {}; for (const l of (await Deno.readTextFile(`${k.dir}tokens.txt`)).split(/\r?\n/)) { const i = l.lastIndexOf(" "); if (i > 0) T[l.slice(i + 1)] = l.slice(0, i); }
  const take = (w, ids) => { const x = radioWordsJs.translate(ids.map((n) => T[n] || "").join("").replace(/[.,!? ]/g, ""), kind); if (x) got[w] = x; };
  const all = await ask(list); if (all.length === list.length) list.forEach((w, i) => take(w, all[i])); else for (const w of list) { const one = await ask([w]); if (one.length) take(w, one.flat()); }
  try { Deno.removeSync(`${k.dir}..${SEP}say-word.wav`); } catch { /* it wrote none */ } return got;
}
async function radioWhole(door, items) {   // like radioBetterSay, or null if it has to be done the program's way
  const k = radioKokoro(door); if (!(await Promise.all([k.dll, `${k.dir}tokens.txt`, `${k.dir}model.onnx`].map((f) => Deno.stat(f).then((x) => x.isFile, () => false)))).every(Boolean)) return null;
  radioWordsJs = radioWordsJs || await import("./radio-words.js"); const { reader, breaths } = radioWordsJs, ID = {}; for (const l of (await Deno.readTextFile(`${k.dir}tokens.txt`)).split(/\r?\n/)) { const i = l.lastIndexOf(" "); if (i > 0) ID[l.slice(0, i)] = +l.slice(i + 1); }
  let found = { us: {}, gb: {} }; try { const j = JSON.parse(await Deno.readTextFile(k.words)); found = { us: j.us || {}, gb: j.gb || {} }; } catch { /* none yet */ }
  const readers = {}, say = [], plan = [];
  for (const it of items) {
    const spec = door.hosts[it.host], kind = spec && spec.english === "gb" ? "gb" : "us"; if (!spec || !Number.isInteger(spec.sid)) return null;
    const make = async () => readers[kind] = reader(await Deno.readTextFile(`${k.dir}lexicon-${kind}-en.txt`), kind, found[kind]); if (!readers[kind]) await make();
    let sounds = (t) => readers[kind].say(t); it.text.split(/\[ms:\d+\]/).forEach(sounds);
    if (readers[kind].odd.size) { const odd = [...readers[kind].odd].slice(0, 24), more = await radioUnknown(k, kind, odd); if (odd.some((w) => !more[w])) return null; Object.assign(found[kind], more); const keep = Object.entries(found[kind]); if (keep.length > 4000) found[kind] = Object.fromEntries(keep.slice(-3000)); try { Deno.writeTextFileSync(k.words, JSON.stringify(found)); } catch { /* asked again next time */ } await make(); }
    // cut at the pauses, which are put back as silence of just that length. A word or two on their own come out weak, so they go with what follows
    const bits = it.text.split(/\[ms:(\d+)\]/), seq = []; let lead = 0; for (let i = 0; i < bits.length; i += 2) { const s = sounds(bits[i]), gap = i ? +bits[i - 1] : 0; if (!/[^.,!?;: ]/.test(s)) { lead += gap; continue; } const l = seq[seq.length - 1]; if (l && (l.s.length < 16 || s.length < 14)) l.s += (/[.,!?;:]$/.test(l.s) ? " " : ", ") + s; else seq.push({ s, gap: gap + lead }); lead = 0; }
    if (!seq.length) return null; const mine = []; for (const x of seq) breaths(x.s).forEach((s, i) => { mine.push({ at: say.length, gap: i ? 180 : x.gap }); say.push({ ids: [0, ...[...s].map((c) => ID[c]).filter((n) => n !== undefined), 0], sid: spec.sid, speed: 1 / (+spec.slow || 1) }); }); plan.push({ it, spec, mine });
  }
  const r = JSON.parse(decode(await radioRun("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", `${PLAYER_DIR}${SEP}radio-speaker.ps1`], JSON.stringify({ dll: k.dll, model: `${k.dir}model.onnx`, voices: `${k.dir}voices.bin`, say }), undefined, 150000)) || "{}"); if (!Array.isArray(r.parts) || r.parts.length !== say.length) throw new Error(r.error || "the speaker didn't answer");
  return plan.map(({ it, spec, mine }) => ({ hz: Math.round(24000 * (+spec.pitch > .5 && +spec.pitch < 2 ? +spec.pitch : 1)), i16: radioJoin(mine.map((m, i) => { const w = radioTrim(24000, new Int16Array(unb64(r.parts[m.at]).buffer)); if (!w) throw new Error("a passage without a sound"); return { w, gap: m.gap + (i ? 240 : 0) }; }), +spec.breath || .3, it.mood, Math.min(800, +spec.rest || 0)) }));
}
const radioTrim = (hz, x) => { let a = 0, z = x.length; while (a < z && Math.abs(x[a]) < 260) a++; while (z > a && Math.abs(x[z - 1]) < 260) z--; a = Math.max(0, a - Math.round(hz * .015)); z = Math.min(x.length, z + Math.round(hz * .05)); return z - a < hz * .08 ? null : { hz, i16: x.subarray(a, z) }; };   // without the silence at both ends
// somebody who takes his time stops a little longer after every sentence (rest: milliseconds more)
function radioRest(p, rest) {
  if (!rest) return p; const x = p.i16, hop = Math.round(p.hz * .01), n = Math.floor(x.length / hop), at = []; let run = 0; for (let i = 0; i < n; i++) { let e = 0; for (let j = i * hop, z = j + hop; j < z; j++) e += x[j] * x[j]; if (e / hop < 22500) run++; else { if (run >= 24) at.push((i - (run >> 1)) * hop); run = 0; } }
  const more = Math.round(p.hz * rest / 1000), o = new Int16Array(x.length + at.length * more); let from = 0, to = 0; for (const a of at) { o.set(x.subarray(from, a), to); to += a - from + more; from = a; } o.set(x.subarray(from), to); return { hz: p.hz, i16: o };
}
function radioJoin(parts, breath, mood, rest) { const b = parts.flatMap(({ w, gap }) => [...(gap ? [new Int16Array(Math.round(Math.min(1500, gap) / 1000 * w.hz))] : []), radioRest(radioPace(w, breath, mood), rest).i16]), o = new Int16Array(b.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of b) { o.set(x, at); at += x.length; } return o; }
async function radioBetterSay(door, items, program) {   // null: it can't, the computer's own voices do it
  if (WIN && Date.now() >= radioOwnWay && !program && door.dir === VOICE_HOME) { try { const r = await radioWhole(door, items); if (r) return r; } catch (e) { radioOwnWay = Date.now() + 6e5; log(`radio: ${e.message}; for ten minutes the package's program speaks`); } }
  const done = [];
  for (const it of items) {
    const spec = door.hosts[it.host]; if (!spec || typeof spec !== "object") return null;
    // cut at the pauses, which are put back as silence of just that length. A word or two on their own come out weak, so they go with what follows
    const bits = it.text.split(/\[ms:(\d+)\]/), seq = []; let lead = 0; for (let i = 0; i < bits.length; i += 2) { const t = bits[i].trim(), gap = i ? +bits[i - 1] : 0; if (!t) { lead += gap; continue; } const last = seq[seq.length - 1]; if (last && (last.t.split(" ").length < 4 || t.split(" ").length < 3)) last.t += " " + t; else seq.push({ t, gap: gap + lead }); lead = 0; }
    if (!seq.length) return null; const parts = []; let hz = 0;
    for (const [i, x] of seq.entries()) { const w = await radioProgram(door, spec, x.t); if (!w || (hz && w.hz !== hz)) return null; hz = w.hz; parts.push({ w, gap: x.gap + (i ? 240 : 0) }); }
    done.push({ hz: Math.round(hz * (+spec.pitch > .5 && +spec.pitch < 2 ? +spec.pitch : 1)), i16: radioJoin(parts, +spec.breath || .3, it.mood) });
  }
  return done;
}
async function radioVoice(body) {
  // which voices there are: answered at once, also while a story is being spoken for somebody else (and asked again when the computer named none)
  if (!(Array.isArray(body.say) && body.say.length)) { if (!radioVoices || !radioVoices.length) radioVoices = await radioOwn(null).catch(() => []); radioDoor = await radioBetter(); return { ok: true, voices: radioVoices, better: voiceState() }; }
  const job = radioBusy.then(async () => {
    const say = (Array.isArray(body.say) ? body.say : []).slice(0, 8).map((p) => ({ host: Object.hasOwn(RADIO_HOSTS, p.host) ? p.host : "vesper", mood: p.mood === "low" || p.mood === "bright" ? p.mood : "plain", text: String(p.text || "").replace(/[\u0000-\u001f<>]/g, " ").slice(0, 1600) })).filter((p) => p.text.replace(/\[p+\]/g, "").trim());
    if (!radioVoices || !radioVoices.length) radioVoices = await radioOwn(null).catch(() => []); if (!say.length) return { ok: false, message: "no words" };
    if (radioDoor === undefined) radioDoor = await radioBetter();
    const door = body.engine === "own" ? null : radioDoor, desk = Object.hasOwn(RADIO_HOSTS, body.desk) ? body.desk : say[0].host, program = body.engine === "program", key = JSON.stringify([door ? door.name : "", program, desk, say]), had = radioSaid.get(key); if (had) { radioSaid.delete(key); radioSaid.set(key, had); return had; }
    const done = (engine, parts) => { const r = { ok: true, engine, hzs: parts.map((p) => p.hz), pcm: parts.map((p) => i16b64(p.i16)) }; radioSaid.set(key, r); while (radioSaid.size > 12) radioSaid.delete(radioSaid.keys().next().value); return r; };
    if (door) { try { const parts = await radioBetterSay(door, say.map((p) => ({ ...p, text: radioScript(p.text) })), program); if (parts) return done(door.name, parts); log(`radio: ${door.name} said nothing, the computer's own voice does it`); } catch (e) { log(`radio: ${door.name}: ${e.message}`); } }
    const cast = radioCast(radioVoices, desk); if (say.some((p) => !cast[p.host])) return { ok: false, message: "no voice" };
    const parts = await radioOwn(say.map((p) => { const c = cast[p.host]; return { voice: c.voice, rate: Math.max(-6, Math.min(6, c.rate + (p.mood === "bright" ? 1 : p.mood === "low" ? -1 : 0))), text: radioScript(p.text) }; }));
    if (parts.length !== say.length || parts.some((p) => !p || !p.i16.length)) return { ok: false, message: "no voice" };
    return done("own", parts.map((p, i) => { const c = cast[say[i].host], q = radioPace(p, c.breath, say[i].mood); return { hz: Math.round(q.hz * c.pitch), i16: q.i16 }; }));
  }).catch((e) => ({ ok: false, voices: [], message: String(e?.message || e).slice(0, 200) }));
  radioBusy = job.then(() => {}); return await job;
}
// Better voices: Kokoro 82M (Apache 2.0) and the program that speaks it, sherpa-onnx (with espeak-ng inside, GPL 3), one download from their
// makers' own address, unpacked and tried in a corner of its own (voices/.get) before it becomes voices/kokoro. Never part of Loudbox's own download.
// What counts is what's inside: every file that is used has its fingerprint here, and nothing is run before all of them were compared. So the
// voices may be packed anew by their makers (they were, on 26 December, for a change in the Chinese words nobody needs here). The program is a
// program: its package has to be the very one that was looked at. A name with a / at its end is a whole folder with one fingerprint
const VOICE_PACK = (() => { try { return JSON.parse(Deno.env.get("LOUDBOX_VOICES") || "null"); } catch { return null; } })() || { from: "https://github.com/k2-fsa/sherpa-onnx/releases/download/", files: [   // (another list only for testing)
  { at: "v1.13.5/sherpa-onnx-v1.13.5-win-x64-shared-MT-Release.tar.bz2", name: "the program that speaks", sizes: [24499217], sha: "70b7193e40ce5c393a218c6383069a64cf6479962ae87cdc19373b8b57e3f285", open: 20247040, inside: {
    "bin/sherpa-onnx-offline-tts.exe": "9807a2f13ebdcf4ce2f9ae2c3592fe76b3b3f9ddae5e3ef6bf4a93e56c66ffdd",
    "bin/onnxruntime.dll": "b9f6713c3602a4742680a7e6a77e3f9ac4a676ad9447bce609e53efcda795d7e",
    "bin/onnxruntime_providers_shared.dll": "1f8b8ebfb07aad2c692669ba77c45b5a24e72b9c708bc3f2be4103ff29370c60" } },
  { at: "tts-models/kokoro-multi-lang-v1_0.tar.bz2", name: "the voices", sizes: [349894751, 349886476], most: 5e8, open: 384077374, inside: {   // (sizes: today's package, then the ones before it)
    "model.onnx": "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11",
    "voices.bin": "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29",
    "tokens.txt": "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425",
    "lexicon-us-en.txt": "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14",
    "lexicon-gb-en.txt": "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7",
    "espeak-ng-data/": "90386dbde93e96bf69a01319c241ffd033c8c737e4ac3651f28421665a76d3e8" } }] };
const VOICE_HOME = `${VOICES_DIR}${SEP}kokoro`, VOICE_GET = `${VOICES_DIR}${SEP}.get`, VOICE_NEW = `${VOICE_GET}${SEP}kokoro`, voiceName = (f) => f.at.split("/").pop().replace(/\.tar\.bz2$/, ""), voicePart = (f) => `${VOICE_GET}${SEP}${f.at.split("/").pop()}`, voiceFile = (f, n) => `${VOICE_NEW}${SEP}${voiceName(f)}${SEP}${n.replaceAll("/", SEP)}`;
const VOICE_ENGINE = (() => { const [prog, model] = VOICE_PACK.files.map(voiceName), k = (n) => `${model}/${n}`; return {
  name: "Kokoro", run: [`${prog}/bin/sherpa-onnx-offline-tts.exe`, `--kokoro-model=${k("model.onnx")}`, `--kokoro-voices=${k("voices.bin")}`, `--kokoro-tokens=${k("tokens.txt")}`, `--kokoro-data-dir=${k("espeak-ng-data")}`, `--kokoro-lexicon=${model}/lexicon-{english}-en.txt`, "--kokoro-length-scale={slow}", "--tts-silence-scale=1", "--num-threads=4", "--sid={sid}", "--output-filename={out}", "{text}"],
  // am_michael, af_heart, bm_george, bf_emma, am_puck, by their numbers in this package
  hosts: { vesper: { sid: 16, english: "us", slow: 1.04, breath: .35, rest: 110 }, cora: { sid: 3, english: "us", slow: 1, breath: .25 }, hollis: { sid: 26, english: "gb", slow: 1.14, breath: .6, rest: 280 }, fig: { sid: 21, english: "gb", slow: 1.04, breath: .45, pitch: .94 }, pip: { sid: 18, english: "us", slow: 1, breath: .4, pitch: 1.16 } } }; })();
const VOICE_CHANGED = "The makers have changed this package. Loudbox doesn't use it until it has been looked at. An update will bring it.";
const voiceGet = { on: false, step: "", message: "", file: 0, more: false, child: null, run: 0, seen: 0, at: 0, pace: [] };
// beside every part lies a note: how big the whole file is and which version of it (size, tag), and "no" when its contents were others than these here
const voiceNote = (f) => { try { return JSON.parse(Deno.readTextFileSync(`${voicePart(f)}.json`)); } catch { return null; } }, voiceKeep = (f, note) => Deno.writeTextFileSync(`${voicePart(f)}.json`, JSON.stringify(note));
const voiceSize = (f) => voiceNote(f)?.size || f.sizes[0], voiceFull = (f) => { const n = fileSize(voicePart(f)), w = voiceNote(f); return n > 0 && (w ? n === w.size : f.sizes.includes(n)); }, voiceList = (f) => JSON.stringify([f.sha, f.inside]), voiceNo = () => VOICE_PACK.files.some((f) => voiceNote(f)?.no === voiceList(f));
function voiceState() {
  const files = VOICE_PACK.files, now = Date.now(), got = files.map((f) => Math.min(voiceSize(f), fileSize(voicePart(f)))), all = got.reduce((n, x) => n + x, 0), total = files.reduce((n, f) => n + voiceSize(f), 0), g = voiceGet, get = g.on && g.step === "get";
  if (all !== g.seen || !g.on) { g.seen = all; g.at = now; } if (!get) g.pace = []; else if (!g.pace.length || now - g.pace[g.pace.length - 1][0] > 1900) { g.pace.push([now, all]); while (now - g.pace[0][0] > 90000) g.pace.shift(); }
  const p = g.pace, speed = p.length > 5 ? (p[p.length - 1][1] - p[0][1]) / (p[p.length - 1][0] - p[0][0]) * 1000 : 0;
  // the bar isn't full before the first word was spoken: loading is nine tenths of it
  const open = g.step === "unpack" ? files.reduce((n, f) => n + Object.keys(f.inside).reduce((m, k) => m + (k.endsWith("/") ? 0 : fileSize(voiceFile(f, k))), 0), 0) / files.reduce((n, f) => n + f.open, 0) : 0, bar = g.step === "try" ? .98 : g.step === "check" && all >= total ? .96 : g.step === "unpack" ? .9 + .06 * Math.min(1, open) : .9 * all / total;
  return { quiet: get && now - g.at > 7000, can: WIN, have: !!radioDoor, name: radioDoor ? radioDoor.name : "", size: radioDoor ? radioDoor.size : 0, own: !!radioDoor && radioDoor.dir === VOICE_HOME, total, got: radioDoor ? 0 : all, on: g.on, step: g.step, bar,
    file: g.file, files: files.length, what: files[g.file].name, fileGot: got[g.file], fileTotal: voiceSize(files[g.file]), left: speed > 100 ? Math.round((total - all) / speed) : 0, more: g.more, changed: !g.on && !radioDoor && voiceNo(), message: radioDoor ? "" : g.message || (!g.on && voiceNo() ? VOICE_CHANGED : "") };   // (got: 0 for a file that's in use already)
}
// what a server says about a file: the last answer counts, the ones before it only send us on
function voiceHead(text) { const h = text.split(/\r?\n\r?\n/).filter((x) => /^HTTP\//.test(x)).pop() || "", one = (n) => (new RegExp(`^${n}:[ \\t]*(.*?)[ \\t]*$`, "im").exec(h) || [])[1] || ""; return { http: +(/^HTTP\/\S+ (\d+)/.exec(h) || [])[1] || 0, size: +((/\/(\d+)$/.exec(one("content-range")) || [])[1] || one("content-length")) || 0, tag: one("etag") || one("last-modified") }; }
async function voiceSum(p, stopped) { const h = (await import("node:crypto")).createHash("sha256"); for await (const c of (await Deno.open(p)).readable) { h.update(c); stopped(); } return h.digest("hex"); }
async function voiceOdd(f, stopped) {   // the first of the files we use that isn't there or isn't the one that was looked at, or ""
  for (const [n, sum] of Object.entries(f.inside)) { let is = ""; const p = voiceFile(f, n);
    if (n.endsWith("/")) { const all = [], walk = (d, r) => { for (const e of Deno.readDirSync(d)) if (e.isDirectory) walk(`${d}${e.name}${SEP}`, `${r}${e.name}/`); else all.push([`${r}${e.name}`, `${d}${e.name}`]); }; try { walk(p, ""); } catch { return n; }
      const h = (await import("node:crypto")).createHash("sha256"); for (const [r, x] of all.sort((x, y) => x[0] < y[0] ? -1 : 1)) h.update(`${r} ${await voiceSum(x, stopped)}\n`); is = h.digest("hex"); }
    else if (fileSize(p)) is = await voiceSum(p, stopped);
    if (is !== sum) return n; }
  return "";
}
async function voiceFetch() {   // (it never deletes a folder it didn't make itself: somebody may have put voices there by hand meanwhile)
  if (voiceGet.on || radioDoor || !WIN) return; const my = ++voiceGet.run, files = VOICE_PACK.files; Object.assign(voiceGet, { on: true, step: "get", message: "", at: Date.now(), file: 0, more: false, pace: [] });
  const gone = (p) => { try { Deno.removeSync(p, { recursive: true }); } catch { /* not there */ } }, drop = (f) => { gone(voicePart(f)); gone(`${voicePart(f)}.json`); voiceGet.more = false; }, stopped = () => { if (!voiceGet.on || voiceGet.run !== my) throw new Error(""); }, wait = async (s) => { for (const z = Date.now() + s * 1000 * (VOICE_PACK.wait ?? 1); Date.now() < z;) { await new Promise((ok) => setTimeout(ok, 200)); stopped(); } };
  const go = async (cmd, args) => { stopped(); const c = new Deno.Command(cmd, { args, stdin: "null", stdout: "piped", stderr: "null" }).spawn(); voiceGet.child = c; try { const r = await c.output(); stopped(); return r; } finally { if (voiceGet.child === c) voiceGet.child = null; } };
  const curl = (f, ...args) => go(CURL, ["-sSL", "--connect-timeout", "20", ...args, VOICE_PACK.from + f.at]), tar = (...args) => go(`${Deno.env.get("SystemRoot") || "C:\\Windows"}\\System32\\tar.exe`, args);
  const free = async () => VOICE_PACK.free ?? (Number(decode((await go("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `[IO.DriveInfo]::new('${VOICES_DIR.slice(0, 1)}').AvailableFreeSpace`])).stdout)) || Infinity), kept = () => files.reduce((n, f) => n + fileSize(voicePart(f)), 0) > 1e6 ? " What is here already is kept." : "";
  const changed = (f, now) => { if (now) voiceKeep(f, { ...now, no: voiceList(f) }); else drop(f); return new Error(VOICE_CHANGED); };
  // Is what's here the beginning of what's there now? Four small pieces of it are asked for and compared. (null: no answer)
  const same = async (f, had) => { const n = Math.min(had, 16384); for (const x of [0, .37, .71, 1]) { const from = Math.floor((had - n) * x), r = await curl(f, "-f", "--max-time", "60", "--max-filesize", String(n), "-r", `${from}-${from + n - 1}`, "-o", "-"); if (r.code === 63) return false; if (r.code || r.stdout.length !== n) return null; const mine = new Uint8Array(n), d = await Deno.open(voicePart(f)); try { await d.seek(from, Deno.SeekMode.Start); for (let i = 0, k; i < n && (k = await d.read(mine.subarray(i))); ) i += k; } finally { d.close(); } if (mine.some((b, i) => b !== r.stdout[i])) return false; } return true; };
  const load = async (f) => {   // until the whole file is here
    const to = voicePart(f), start = fileSize(to), top = `${to}.head`, broke = "The connection broke off.", none = "Nothing came through. Is this computer online?", busy = "The makers' server doesn't answer properly right now."; let room = false, sum = "", swaps = 0, came = false; voiceGet.more = start > 1e6;
    for (let dry = 0; ;) {   // dry: how often in a row nothing much came
      voiceGet.step = "get"; let wrong = "";
      if (voiceFull(f) && voiceNote(f)?.no !== voiceList(f)) {
        if (!f.sha) return; voiceGet.step = "check"; const is = await voiceSum(to, stopped); if (is === f.sha) return;
        const note = voiceNote(f); drop(f); if (sum && is === sum) throw changed(f, note); if (sum) throw new Error("The download came out damaged twice, so nothing was changed. Try again another day."); sum = is; continue;   // (the same wrong file twice isn't damaged, it's another one)
      }
      // how big is it now, and which version? Nothing is loaded for that
      let now = voiceHead(decode((await curl(f, "-I", "--max-time", "60")).stdout)), had = fileSize(to); const was = voiceNote(f);
      if (now.http === 404 || now.http === 410) throw new Error(`The makers have moved this package. An update of Loudbox will know the new place.${kept()}`);
      if (now.http === 405 || now.http === 501 || now.http === 200 && !now.size) now = { http: 200, size: f.sizes[0], tag: "" };   // (a server that doesn't tell)
      if (now.http !== 200) wrong = now.http ? busy : came ? broke : none;
      else {
        const note = { size: now.size, tag: now.tag };
        if (was && was.no === voiceList(f) && was.size === now.size && was.tag === now.tag) throw new Error(VOICE_CHANGED);   // nothing new since last time
        if (f.sha ? now.size !== f.sizes[0] : now.size > f.most) { gone(to); throw changed(f, note); }
        const mine = !had || (was && !was.no && was.tag && was.size === now.size && was.tag === now.tag) || (had <= now.size && !was?.no && await same(f, had));
        if (mine === null) wrong = broke;
        else {
          if (!mine) { drop(f); had = 0; } voiceKeep(f, note); if (had === now.size) continue;
          if (!room) { const later = files.slice(files.indexOf(f) + 1), need = now.size - had + later.reduce((n, x) => n + Math.max(0, voiceSize(x) - fileSize(voicePart(x))), 0) + files.reduce((n, x) => n + x.open, 0) + 1e8; if (await free() < need) throw new Error(`There isn't enough room on this drive. The voices need ${need > 1e9 ? `${(need / 1e9).toFixed(1)} GB` : `${Math.ceil(need / 1e7) * 10} MB`} to move in.${kept()}`); room = true; }
          // is the answer another file than the one that was asked about (exchanged a moment ago)? Then it's stopped at once, and what it added is cut off again
          const said = () => { try { return voiceHead(Deno.readTextFileSync(top)); } catch { return { http: 0, size: 0, tag: "" }; } }, other = (h) => h.http >= 200 && h.http < 300 && (h.size !== 0 && h.size !== now.size || h.tag !== "" && now.tag !== "" && h.tag !== now.tag);
          gone(top); const look = setInterval(() => { if (other(said())) try { voiceGet.child?.kill(); } catch { /* it just ended */ } }, 1000);
          let r; try { r = await curl(f, "-f", "--speed-limit", "200", "--speed-time", "20", "--max-filesize", String(now.size - had), "-D", top, ...(had ? ["-C", String(had)] : []), "-o", to); } finally { clearInterval(look); }
          const h = said(), got = fileSize(to) - had; gone(top);
          if (other(h) || had && h.http === 200) { if (had && h.http === 200) drop(f); else if (got > 0) Deno.truncateSync(to, had); if (++swaps > 3) throw new Error(`The makers are changing this package right now. Try again later.${kept()}`); await wait(1); continue; }   // (200: it only ever starts at the beginning)
          if (r.code === 23) throw new Error(`The download can't be written. Is the drive full?${kept()}`);
          if (got > 0) came = true; if (got > 1e6) dry = 0; if (had + got !== now.size) wrong = h.http >= 400 ? busy : came ? broke : none;
        }
      }
      if (wrong) { if (++dry > (came ? 14 : 3)) throw new Error(wrong + kept()); await wait([1.5, 1.5, 1.5, 4, 8, 15, 30][Math.min(6, dry - 1)]); }   // with something coming in it's worth a quarter of an hour of patience
    }
  };
  try {
    const there = async () => { if (!radioDoor) { const d = await radioBetter(); stopped(); radioDoor = radioDoor || d; } return !!radioDoor; };
    Deno.mkdirSync(VOICE_GET, { recursive: true }); for (const [i, f] of files.entries()) { if (await there()) break; voiceGet.file = i; await load(f); }
    if (!await there()) {
      gone(VOICE_NEW); Deno.mkdirSync(VOICE_NEW, { recursive: true });
      for (const [i, f] of files.entries()) for (let again = false; ;) {   // only what's used is unpacked, and compared before any of it is run
        voiceGet.file = i; voiceGet.step = "unpack"; gone(`${VOICE_NEW}${SEP}${voiceName(f)}`); const r = await tar("-xf", voicePart(f), "-C", VOICE_NEW, ...Object.keys(f.inside).map((n) => `${voiceName(f)}/${n.replace(/\/$/, "")}`));
        voiceGet.step = "check"; const odd = await voiceOdd(f, stopped); if (!odd) break; log(`voices: ${odd} isn't the file it should be`);
        if (r.code && await free() < 5e7) throw new Error(`The drive is full.${kept()}`);
        if (f.sha && !r.code) throw new Error("Something on this computer took a file of it away again, maybe a virus scanner. Everything stays as it was.");   // (the package was the right one)
        if (!r.code || !(await tar("-tf", voicePart(f))).code) throw changed(f, voiceNote(f) || { size: fileSize(voicePart(f)), tag: "" });   // the package is whole: these are other files
        drop(f); if (again) throw new Error("The download came out damaged twice, so nothing was changed. Try again another day."); again = true; await load(f);
      }
      voiceGet.step = "try"; if (!await radioProgram({ dir: VOICE_NEW, ...VOICE_ENGINE }, VOICE_ENGINE.hosts.vesper, "This is the eleven forty, out of Vesper. The night program.")) throw new Error("These voices don't run on this computer, so everything stays as it was.");
      stopped(); Deno.writeTextFileSync(`${VOICE_NEW}${SEP}engine.json`, JSON.stringify(VOICE_ENGINE, null, 1));
      if (!await there()) {
        for (let i = 1; exists(VOICE_HOME); i++) if (!exists(`${VOICE_HOME}-old-${i}`)) Deno.renameSync(VOICE_HOME, `${VOICE_HOME}-old-${i}`);   // something that isn't an engine lies in its place: it's put aside, not deleted
        for (let i = 0; ; i++) try { Deno.renameSync(VOICE_NEW, VOICE_HOME); break; } catch (e) { if (i > 20) throw e; await wait(.5); }   // (a virus scanner may still be looking at it)
        await there();
      }
    }
    gone(VOICE_GET);
  } catch (e) { if (voiceGet.run !== my) return; if (e.message) { log(`voices: ${e.message}`); radioDoor = radioDoor || await radioBetter(); if (voiceGet.run !== my) return; } voiceGet.message = radioDoor ? "" : e.message; gone(radioDoor ? VOICE_GET : VOICE_NEW); }
  voiceGet.on = false; voiceGet.step = "";
}
async function voiceDo(what) {   // the buttons in the radio's window: get them, stop, throw away what is here of a download, or take the voices away again
  if (!radioDoor && !voiceGet.on) radioDoor = await radioBetter(); if (what === "get") voiceFetch();
  else if (what === "stop" && voiceGet.on) { voiceGet.on = false; try { voiceGet.child?.kill(); } catch { /* it just ended */ } }
  else if (what === "drop" && !voiceGet.on) { try { Deno.removeSync(VOICE_GET, { recursive: true }); } catch { /* not there */ } voiceGet.message = ""; }
  else if (what === "clear" && !voiceGet.on) { await radioBusy; try { Deno.removeSync(VOICE_HOME, { recursive: true }); } catch { /* not there */ } try { Deno.removeSync(VOICE_GET, { recursive: true }); } catch { /* not there */ } radioSaid.clear(); radioDoor = await radioBetter(); voiceGet.message = ""; }
  return voiceState();
}

async function api(req, path) {
  // Only the player page may call the API: other websites can't send this header without a CORS preflight, which we never answer.
  if (req.headers.get("x-music-player") !== "1") return json({ error: "forbidden" }, 403);
  const origin = req.headers.get("origin");
  if (origin && origin !== ORIGIN) return json({ error: "forbidden" }, 403);
  lastPing = Date.now();
  if (path === "/api/aconvup") return await songUpload(req);   // its body is the file, not JSON
  if (path === "/api/parts/push") return await partsPush(req);
  if (path === "/api/clip") return await clipMake(req);   // its body is the recording, not JSON
  if (path.startsWith("/api/studio/")) return await (await studioApi())(req, path);   // its bodies are pictures and sound, too
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

  if (path === "/api/ping") return json({ ok: true, windows: aliveConns, job: jobView(), ...lineView() });
  if (path === "/api/split") return json({ ok: true, ready: splitReady(), getting: splitGet.on, have: splitHave(), total: SPLIT_TOTAL, message: splitGet.message, ...partsUsed() });
  if (path === "/api/parts") return await partsOf(new URL(req.url).searchParams.get("f"));
  if (path === "/api/pcm") { const q = new URL(req.url).searchParams; return songSamples(q.get("f"), q.get("lite") === "1", +q.get("secs") || 0); }
  if (path === "/api/soundmap") return await soundApi(req, body);
  if (req.method === "POST" && (path.startsWith("/api/split/") || path.startsWith("/api/parts/"))) return await partsApi(path, body);
  // a copy of the window's settings, likes and stats (see the top of index.html)
  if (path === "/api/state") {
    const file = `${PLAYER_DIR}${SEP}state.json`, before = `${PLAYER_DIR}${SEP}state.previous.json`;
    // when the computer stops dead, a file can come back full of zeros: then the copy before it counts
    const read = (f) => { try { const s = JSON.parse(Deno.readTextFileSync(f)); return s && typeof s === "object" ? s : null; } catch { return null; } };
    const good = read(file), kept = good || read(before);
    if (req.method !== "POST") return json({ state: kept });
    const state = body && typeof body.state === "object" && body.state ? body.state : null;
    if (!state) return json({ ok: false }, 400);
    const text = JSON.stringify(state);
    if (text.length > 20_000_000) return json({ ok: false }, 413);
    // an older copy (from a window that hasn't seen the newest changes) never replaces a newer one
    if ((+kept?.savedAt || 0) > (+state.savedAt || 0)) return json({ ok: false, older: true }, 409);
    // first the new copy, whole and really on the disk; then the last good one steps back, then the new one takes its place. So a good one is there at every moment, and a broken one never replaces it
    Deno.writeTextFileSync(`${file}.tmp`, text);
    const f = Deno.openSync(`${file}.tmp`, { write: true }); try { f.syncSync(); } finally { f.close(); }
    if (good) try { Deno.renameSync(file, before); } catch { /* another program is reading it: it stays as it is */ }
    Deno.renameSync(`${file}.tmp`, file);
    return json({ ok: true });
  }
  // How loud each song is from start to end, in 32 letters a song, for the sleeves the player draws
  // for songs without a cover. The player works them out while it listens; they're kept here.
  // Only songs that exist are kept (waveReal), 2,000 a time; the ones that are gone are dropped a while after the player asked.
  if (path === "/api/waves") {
    const file = `${PLAYER_DIR}${SEP}waves.json`, put = (w) => { Deno.writeTextFileSync(`${file}.tmp`, JSON.stringify(w)); Deno.renameSync(`${file}.tmp`, file); };
    let waves = {}; try { const j = JSON.parse(Deno.readTextFileSync(file)); if (j && typeof j === "object" && !Array.isArray(j)) waves = j; } catch { /* none yet */ }
    if (req.method !== "POST") {
      if (!wave.busy && Date.now() - wave.checked > 600_000) { wave.busy = true; (async () => { try { const ids = waveIds(), gone = []; for (const k of Object.keys(waves)) if (typeof waves[k] !== "string" || !await waveReal(k, ids)) gone.push(k);
        if (gone.length) { let w = {}; try { w = JSON.parse(Deno.readTextFileSync(file)); } catch { /* gone itself */ } for (const k of gone) delete w[k]; put(w); log(`waves: ${gone.length} songs that are gone were dropped`); } wave.checked = Date.now(); } catch { /* next time */ } wave.busy = false; })(); }
      return json({ ok: true, waves });
    }
    let n = 0; const ids = waveIds();
    for (const [k, v] of Object.entries(body.add && typeof body.add === "object" ? body.add : {}).slice(0, 2000)) if (typeof v === "string" && /^[0-9a-z]{32}$/.test(v) && waves[k] !== v && await waveReal(k, ids)) { waves[k] = v; n++; }
    if (n) put(waves);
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
  if (path === "/api/lid" && req.method === "POST") { if (body.on) return json({ ok: lidOn() }); lidOff(); return json({ ok: true }); }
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
  if (path === "/api/version") { const q = new URL(req.url).searchParams; return json(await versionInfo(q.get("look"), q.get("tests") === "1")); }
  if (path === "/api/version/get") { updateGet(); return json({ ok: true }); }
  if (path === "/api/version/install") return json(await updateInstall());
  if (path === "/api/clip/show") { clipReveal(body.name); return json({ ok: true }); }
  if (path === "/api/radio") return json(await radioVoice(body));
  if (path === "/api/radio/voices") return json(await voiceDo(String(body.do || "")));
  if (path === "/api/outputs") return json({ ok: true, list: await soundOutputs() });
  if (path === "/api/job") return json({ job: jobView(), ...lineView() });
  if (path === "/api/phone") {
    try { const p = await phoneControl(); return json(req.method === "POST" ? await p.act(body) : p.view()); }
    catch (e) { phoneLoading = null; log(`phone: ${e?.stack || e}`); return json({ ok: false, message: "The phone version couldn’t start. Run the Loudbox installer again." }); }
  }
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
  if (path === "/api/skins" || path.startsWith("/api/skins/") || path.startsWith("/api/agent/") && req.method === "POST") return await skinsApi(path, body, new URL(req.url));
  if (path === "/api/findline" || path.startsWith("/api/findline/")) return await findApi(path, body);
  if (path === "/api/fanedit" || path.startsWith("/api/fanedit/")) return await fanApi(req, path, body);
  if (req.method !== "POST") return json({ error: "not found" }, 404);

  if (path === "/api/open") return json(await openFile(body.path));
  if (path === "/api/net") return json({ ok: true, token: NET_TOKEN });
  if (path === "/api/aconv") {
    const id = String(body.id || ""), p = id.startsWith("open:") ? opened.get(id.slice(5)) : null;
    if (!p) return json({ ok: false, message: "That file isn’t open any more." });
    let st; try { st = Deno.statSync(p); } catch { return json({ ok: false, message: "That file isn’t there any more." }); }
    return json(await convertSong(p, `${p}|${st.size}|${st.mtime?.getTime()}`));
  }
  if (path === "/api/liveprobe") {
    // a web address: is it a video (played live) or only sound (played as a radio stream)?
    const u = String(body.u || "");
    if (!/^https?:\/\/\S+$/i.test(u)) return json({ ok: false, message: "That isn’t a web address." });
    const c = await probeVideo(u, AbortSignal.timeout(25000)).catch(() => null);
    if (!c || (!c.vcodec && !c.acodec)) return json({ ok: false, message: "ffmpeg couldn’t read that address." });
    liveInfo.set("url:" + u, c);
    return json({ ok: true, video: !!c.vcodec, dur: c.dur || 0, title: c.title || "" });
  }
  if (path === "/api/openpaths") {
    // a playlist file's songs that aren't in the library: each one that exists can be played from /_open/
    const out = [];
    for (const p of (Array.isArray(body.paths) ? body.paths : []).slice(0, 2000)) { const o = await registerOpen(p); out.push(o.ok ? o : null); }
    return json({ ok: true, files: out });
  }
  if (path === "/api/saveplaylist") {
    // a playlist as an .m3u8 file in Music\Playlists, with paths other players (VLC, foobar2000, phones) can follow
    const name = String(body.name || "Playlist").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Playlist";
    const text = String(body.text || "");
    if (!text.startsWith("#EXTM3U") || text.length > 5_000_000) return json({ ok: false, message: "That playlist couldn’t be saved." }, 400);
    const dir = `${MUSIC_DIR}${SEP}Playlists`;
    Deno.mkdirSync(dir, { recursive: true });
    Deno.writeTextFileSync(`${dir}${SEP}${name}.m3u8`, "\uFEFF" + text.replace(/\r?\n/g, "\r\n"));
    return json({ ok: true, path: `${dir}${SEP}${name}.m3u8`, name: `${name}.m3u8` });
  }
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
  if (path === "/api/vskip") return json(await skipFind(body));
  if (path === "/api/vtrack") {
    // one of the tracks inside a video: {id, kind: "sub" | "audio", n} → a subtitle track's text, or an audio track's address
    const kind = body.kind === "sub" ? "sub" : "audio", r = await extractTrack(String(body.id || ""), kind, body.n | 0);
    if (!r.ok || kind !== "sub") return json(r.ok ? { ok: true, url: r.url } : r);
    return json({ ok: true, text: decode(await Deno.readFile(r.file)) });
  }
  if (path === "/api/snapshot") {
    // a frame of a video, saved as a PNG picture in Videos\Snapshots ("<video> 1-02-03.png")
    let bytes;
    try { bytes = Uint8Array.from(atob(String(body.data || "")), (c) => c.charCodeAt(0)); } catch { return json({ ok: false, message: "That picture couldn’t be read." }, 400); }
    if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes.length > 60_000_000) return json({ ok: false, message: "That picture couldn’t be saved." }, 400);
    const stem = String(body.name || "Video").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Video";
    const dir = `${VIDEOS_DIR}${SEP}Snapshots`;
    Deno.mkdirSync(dir, { recursive: true });
    let name = `${stem}.png`;
    for (let i = 2; exists(`${dir}${SEP}${name}`); i++) name = `${stem} (${i}).png`;
    Deno.writeFileSync(`${dir}${SEP}${name}`, bytes);
    return json({ ok: true, name, folder: dir });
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
    if (hold.why === "break" && hold.until > Date.now()) return json({ ok: false, hold: hold.until, message: "YouTube asked for a break, so links can't be checked right now." });
    return json(await lookup(url));
  }
  if (path === "/api/update") return json({ ok: true, job: jobView(update()), ...lineView() });
  if (path === "/api/convert") {
    setExtraPlays(body.plays);
    if (!vcache) await scanVideos();
    const x = convert(String(body.id || ""));
    if (!x) return json({ ok: false, message: "That video plays already, or it isn't in your Videos folder anymore." });
    return json({ ok: true, job: jobView(x), ...lineView() });
  }
  if (path === "/api/download") {   // one link, or many as items: [{ url, folder, playlist, title, count }]
    const items = (Array.isArray(body.items) ? body.items : [body]).slice(0, 200), kind = body.kind === "video" ? "video" : "music", ready = [];
    for (const it of items) {
      const url = String(it?.url || "").trim();
      if (!/^https?:\/\/\S+$/i.test(url)) return json({ ok: false, message: "Paste a link that starts with https://" }, 400);
      const folder = kind === "video" && it.folder === "" ? "" : cleanFolderName(it.folder);
      if (folder == null) return json({ ok: false, message: "Pick a folder name, without characters like / or :" }, 400);
      ready.push([url, folder, !!(it.sync ?? body.sync), typeof it.playlist === "boolean" ? it.playlist : isPlaylistUrl(url), kind, { height: body.height, codec: body.codec }, String(it.title || "").slice(0, 200), Math.max(0, it.count | 0)]);
    }
    if (!ready.length) return json({ ok: false, message: "Paste a link that starts with https://" }, 400);
    const made = ready.map((r) => download(...r));
    return json({ ok: true, job: jobView(made[0]), ids: made.map((x) => x.id), ...lineView() });
  }
  if (path.startsWith("/api/job/") && req.method === "POST") {
    const does = path.slice(9), pick = (ok) => line.filter((x) => (body.id ? x.id === body.id : body.all) && ok(x));
    if (does === "cancel") {   // without an id: the one job a page from before the line shows
      const list = body.id || body.all ? pick(isActive) : line.filter((x) => isActive(x) && x.id === jobView()?.id);
      for (const x of list.filter((x) => x.state === "waiting")) await stopEntry(x);   // the waiting ones first, or they'd start in the free places
      await Promise.all(list.map(stopEntry));
    } else if (does === "go") { for (const x of pick((x) => !isActive(x) && (body.id || x.state === "paused"))) goOn(x); }
    else if (does === "clear") { for (const x of pick((x) => !isActive(x))) line.splice(line.indexOf(x), 1); saveLine(); }
    else return json({ error: "not found" }, 404);
    return json({ ok: true, job: jobView(), ...lineView() });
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
  if (path.startsWith("/_live/")) {
    if (path.slice(7) !== NET_TOKEN) return new Response("Not found", { status: 404 });
    const sp = new URL(req.url).searchParams;
    return sp.has("audio") ? liveAudio(sp) : watched(await liveVideo(req, sp));
  }
  if (path.startsWith("/_net/")) {
    if (path.slice(6) !== NET_TOKEN) return new Response("Not found", { status: 404 });
    const sp = new URL(req.url).searchParams;
    return await netProxy(req, String(sp.get("u") || ""), sp);
  }
  if (path.startsWith("/_film/")) return await filmServe(req, path);
  if (path.startsWith("/_open/")) {
    const file = opened.get(path.split("/")[2]);
    return file ? (VIDEO_EXT.has(extOf(file)) ? watched(await serveFile(req, file, false)) : await serveFile(req, file, false)) : new Response("Not found", { status: 404 });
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
    // (a silent look at a moment in "Find the line" asks with ?peek and doesn't count as watching)
    return VIDEO_EXT.has(extOf(vfile)) && !new URL(req.url).searchParams.has("peek") ? watched(await serveFile(req, vfile, false)) : await serveFile(req, vfile, false);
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
loadLine();
if (WIN) lidOff();   // what a crash left behind

Deno.serve({
  port: PORT, hostname: HOST, onListen() {},
  onError(err) { log(`request failed: ${err?.stack || err}`); return new Response("Server error", { status: 500 }); },
}, handler);
// the Phone switch was left on
try { if (JSON.parse(Deno.readTextFileSync(`${PLAYER_DIR}${SEP}phone.json`)).on) phoneControl().catch((e) => log(`phone: ${e?.stack || e}`)); } catch { /* never used */ }
if (args.has("--open")) openWindow().catch((e) => log(`couldn't open the window: ${e?.message || e}`));
if (!args.has("--stay")) {
  // Close only when no player window has been connected for a while. A throttled window in the
  // background stays connected, so it can't close the helper.
  let ticked = Date.now();
  setInterval(() => {
    // When the computer sleeps, the windows lose their connection and this comes much too late.
    // That time doesn't count: after waking up they get a full minute to connect again.
    const now = Date.now(), slept = now - ticked > 30_000;
    ticked = now;
    if (slept || aliveConns > 0 || line.some(isActive) || phone?.inUse()) { lastPing = now; return; }
    if (now - lastPing > IDLE_EXIT_MS) { log("no player window for a while, closing"); Deno.exit(0); }
  }, 10_000);
}
