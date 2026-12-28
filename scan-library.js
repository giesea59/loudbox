// Loudbox library scanner for macOS and Linux (Windows uses build-library.ps1, which does the same).
// The helper runs it when you click "Update library" or add music:
//   deno run --allow-read --allow-write=<Music folder> --allow-run --allow-env --allow-net=i.ytimg.com scan-library.js [--skip-downloads]
// 1. Downloads new songs for each playlist in playlists.txt (skipped when offline).
// 2. Reads the tags of every song in the folders next to this one (Music/*).
// 3. Takes each song's cover from the picture inside its file, else from YouTube (skipped when offline),
//    else from cover.jpg, folder.jpg or the like in its folder.
// 4. Measures how loud each new song is, for the player's "Even out volume".
// 5. Writes library.js, which index.html reads.
// Tags, colors and loudness are cached in library-cache.json, so later runs are quick.

const WIN = Deno.build.os === "windows", SEP = WIN ? "\\" : "/", EXE = WIN ? ".exe" : "";
const HOME = Deno.env.get(WIN ? "USERPROFILE" : "HOME") || "";
const PLAYER = import.meta.dirname;
const MUSIC = PLAYER.replace(/[\\/][^\\/]+$/, "");
const COVERS = `${PLAYER}${SEP}covers`, RAW = `${COVERS}${SEP}_raw`, CACHE_FILE = `${PLAYER}${SEP}library-cache.json`;
const AUDIO = new Set([".mp3", ".m4a", ".opus", ".ogg", ".flac", ".wav", ".aac"]);
const skipDownloads = Deno.args.includes("--skip-downloads");
const say = (s = "") => console.log(s);

const exists = (p) => { try { Deno.statSync(p); return true; } catch { return false; } };
const TOOL_DIRS = [`${PLAYER}${SEP}tools`, `${HOME}${SEP}Downloads${SEP}ytdlp-tools`];
const TOOLKIT = TOOL_DIRS.find((d) => exists(`${d}${SEP}yt-dlp${EXE}`));
function tool(name) {
  for (const d of TOOL_DIRS) if (exists(`${d}${SEP}${name}${EXE}`)) return `${d}${SEP}${name}${EXE}`;
  return name + EXE;   // whatever is on PATH
}
const env = TOOLKIT ? { PATH: `${TOOLKIT}${WIN ? ";" : ":"}${Deno.env.get("PATH") || ""}`, PYTHONUTF8: "1" } : { PYTHONUTF8: "1" };
const YTDLP = tool("yt-dlp"), FFPROBE = tool("ffprobe"), FFMPEG = tool("ffmpeg");
const dec = (b) => new TextDecoder().decode(b);
async function run(cmd, args) {
  try { return await new Deno.Command(cmd, { args, stdout: "piped", stderr: "piped", stdin: "null", env }).output(); }
  catch (e) { throw new Error(`Couldn't run ${cmd.split(/[\\/]/).pop()}. Run the Loudbox installer again, then try again. (${e?.message || e})`); }
}
async function eachLimited(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}
const CORES = Math.max(2, (navigator.hardwareConcurrency || 4) - 1);

async function online() {
  try { await fetch("https://i.ytimg.com/", { method: "HEAD", signal: AbortSignal.timeout(6000) }); return true; } catch { return false; }
}
const isOnline = await online();
Deno.mkdirSync(COVERS, { recursive: true });

// ---------- 1. Download new songs ----------
const listFile = `${PLAYER}${SEP}playlists.txt`;
if (skipDownloads) say("Skipping downloads.");
else if (!isOnline) say("You're offline, so no new songs will be downloaded. Your library still updates.");
else if (exists(listFile)) {
  for (let line of Deno.readTextFileSync(listFile).split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(/\s*\|\s*/);
    if (parts.length < 2 || !parts[1]) { say(`Skipping a line in playlists.txt that isn't 'Folder | link': ${line}`); continue; }
    const name = parts[0], url = parts.slice(1).join("|"), dest = `${MUSIC}${SEP}${name}`;
    say(); say(`Checking ${name} for new songs...`);
    const child = new Deno.Command(YTDLP, {
      args: ["-f", "ba/b", "-x", "--embed-metadata", "--parse-metadata", `%(album|${name})s:%(meta_album)s`,
        "--quiet", "--no-warnings", "--no-simulate", "--print", "after_move:  + %(title)s",
        "--download-archive", `${dest}${SEP}.archive.txt`, "-o", `${dest}${SEP}%(playlist_index)03d - %(title)s.%(ext)s`, url],
      stdout: "piped", stderr: "piped", stdin: "null", env,
    }).spawn();
    let added = 0, skipped = 0;
    const read = async (stream) => {
      let buf = "";
      for await (const chunk of stream.pipeThrough(new TextDecoderStream())) {
        buf += chunk; const lines = buf.split(/\r?\n/); buf = lines.pop();
        for (const s of lines) { if (s.startsWith("  + ")) { say(s); added++; } else if (/^ERROR:/.test(s)) skipped++; }
      }
    };
    await Promise.all([read(child.stdout), read(child.stderr)]); await child.status;
    say(`${name}: ${added} new song(s). ${skipped} song(s) YouTube won't serve were skipped.`);
  }
}

// ---------- 2. Read tags ----------
let cache = {}, colors = {}, folderPics = {};
try { const c = JSON.parse(Deno.readTextFileSync(CACHE_FILE)); cache = c.files || {}; colors = c.colors || {}; folderPics = c.pics || {}; }
catch (e) { if (exists(CACHE_FILE)) say("The library cache was unreadable, so every song will be rescanned."); }
const folders = [...Deno.readDirSync(MUSIC)]
  .filter((e) => e.isDirectory && !e.name.startsWith(".") && `${MUSIC}${SEP}${e.name}` !== PLAYER)
  .map((e) => e.name).sort((a, b) => a.localeCompare(b));
const entries = [], newCache = {};
let probed = 0;
say(); say("Reading song tags...");
const toRead = [];
for (const folder of folders) {
  const dir = `${MUSIC}${SEP}${folder}`;
  const files = [...Deno.readDirSync(dir)].filter((e) => e.isFile && !/\.temp\.[^.]+$/i.test(e.name) && AUDIO.has((/\.[^.]+$/.exec(e.name)?.[0] || "").toLowerCase()))
    .map((e) => e.name).sort((a, b) => a.localeCompare(b));
  for (const name of files) {
    const full = `${dir}${SEP}${name}`, st = Deno.statSync(full);
    const stamp = `${st.size}|${(st.mtime?.getTime() || 0) * 10000 + 621355968000000000}`;
    const e = { folder, name, full, st, meta: cache[full] };
    if (!e.meta || e.meta.stamp !== stamp) toRead.push([e, stamp]);
    entries.push(e);
  }
}
await eachLimited(toRead, 8, async ([e, stamp]) => {
  const out = await run(FFPROBE, ["-v", "error", "-select_streams", "a:0", "-show_entries", "format=duration:format_tags=title,artist,album,date,genre,purl,comment:stream_tags=title,artist,album,date,genre,purl,comment", "-of", "json", e.full]);
  let j = {}; try { j = JSON.parse(dec(out.stdout) || "{}"); } catch { /* unreadable */ }
  const ft = j.format?.tags, tags = (ft && (ft.title || ft.TITLE) ? ft : j.streams?.[0]?.tags) || ft || {},   // Opus and Ogg keep their tags on the audio stream
    tag = (k) => tags[k] ?? tags[k.toUpperCase()] ?? null;
  const url = tag("purl") || tag("comment") || "";
  e.meta = { stamp, t: tag("title"), a: tag("artist"), al: tag("album"), y: /^(\d{4})/.exec(tag("date") || "")?.[1] || null, g: tag("genre")?.slice(0, 80) || null,
    d: j.format?.duration ? Math.round(+j.format.duration * 10) / 10 : 0, id: /[?&]v=([\w-]{11})/.exec(url)?.[1] || null, lu: null };
  if (++probed % 100 === 0) say(`  ${probed} songs read...`);
});
for (const e of entries) newCache[e.full] = e.meta;
say(`  ${entries.length} songs found (${probed} read fresh, the rest from cache).`);

// ---------- 3. Cover art ----------
async function colorOf(file) {
  const out = await run(FFMPEG, ["-v", "error", "-i", file, "-vf", "scale=1:1:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const b = out.stdout;
  return b.length >= 3 ? "#" + [b[0], b[1], b[2]].map((v) => v.toString(16).padStart(2, "0")).join("") : null;
}
const ids = [...new Set(entries.map((e) => e.meta.id).filter(Boolean))].sort();
const need = ids.filter((id) => !exists(`${COVERS}${SEP}${id}.jpg`));
if (need.length && !isOnline) say(`${need.length} songs have no cover yet. Run this again while online to fetch them.`);
else if (need.length) {
  say(`Fetching cover art for ${need.length} songs...`);
  Deno.mkdirSync(RAW, { recursive: true });
  let done = 0;
  await eachLimited(need, 16, async (id) => {
    let bytes = null;
    for (const size of ["maxresdefault", "hqdefault"]) {
      try { const r = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`, { signal: AbortSignal.timeout(20000) }); if (r.ok) { bytes = new Uint8Array(await r.arrayBuffer()); break; } await r.body?.cancel(); } catch { /* try the next size */ }
    }
    if (!bytes) return;
    const raw = `${RAW}${SEP}${id}.jpg`; Deno.writeFileSync(raw, bytes);
    // center square crop (removes YouTube's letterbox bars), 360 px
    await run(FFMPEG, ["-v", "error", "-y", "-i", raw, "-vf", "crop=w='min(iw*9/16,ih)':h='min(iw*9/16,ih)',scale=360:360", "-q:v", "4", `${COVERS}${SEP}${id}.jpg`]);
    try { Deno.removeSync(raw); } catch { /* gone */ }
    if (++done % 100 === 0) say(`  ${done} covers ready...`);
  });
  try { Deno.removeSync(RAW, { recursive: true }); } catch { /* gone */ }
  say(`  ${done} covers saved.`);
}
// a color for every cover that has none yet
await eachLimited(ids.filter((id) => !colors[id] && exists(`${COVERS}${SEP}${id}.jpg`)), CORES, async (id) => {
  const c = await colorOf(`${COVERS}${SEP}${id}.jpg`); if (c) colors[id] = c;
});

// The picture inside each song file. A song remembers its picture's name ("" = it has none), so only
// new and changed songs are read. The name is made from the picture's own bytes: an album stores one.
let rawN = 0;
async function picture(file, map) {
  // center square, 360 px like the other covers (a see-through picture is laid on black), a 1-pixel average for the color, and the hash
  Deno.mkdirSync(RAW, { recursive: true });
  const jpg = `${RAW}${SEP}${++rawN}.jpg`, m = ["-map", map, "-frames:v", "1"];
  const out = await run(FFMPEG, ["-v", "error", "-nostdin", "-y", "-i", file, ...m, "-vf", "crop='min(iw,ih)':'min(iw,ih)',scale=360:360:alphablend=uniform_color", "-q:v", "4", jpg, ...m, "-c", "copy", "-f", "md5", "-"]);
  let name = "";
  try {
    const h = /=([0-9a-f]{16})/i.exec(dec(out.stdout))?.[1].toLowerCase();
    if (h && Deno.statSync(jpg).size > 0) {
      name = `p-${h}`;
      if (!exists(`${COVERS}${SEP}${name}.jpg`)) Deno.renameSync(jpg, `${COVERS}${SEP}${name}.jpg`);
      if (!colors[name]) { const c = await colorOf(`${COVERS}${SEP}${name}.jpg`); if (c) colors[name] = c; }
    }
  } catch { /* no picture, or a broken one */ }
  try { Deno.removeSync(jpg); } catch { /* moved or never made */ }
  return name;
}
const needPic = entries.filter((e) => e.meta.pic == null || (e.meta.pic && !exists(`${COVERS}${SEP}${e.meta.pic}.jpg`)));
if (needPic.length) {
  say(`Looking for pictures inside ${needPic.length} songs (only new songs need this)...`);
  let done = 0;
  await eachLimited(needPic, CORES, async (e) => {
    // MP3, FLAC and Ogg name their pictures: the front cover first, else the first picture
    const named = !/\.(m4a|aac|wav)$/i.test(e.name) && await picture(e.full, "0:v:m:comment:Cover (front)");
    e.meta.pic = named || await picture(e.full, "0:v:0");
    if (++done % 500 === 0) say(`  ${done} of ${needPic.length} looked at...`);
  });
  say(`  ${needPic.filter((e) => e.meta.pic).length} have a picture inside.`);
}
// Songs that still have no cover take cover.jpg, folder.jpg, front.jpg or the like from their folder,
// when the folder is one album or that picture is the only one in it.
const hasYt = new Set(ids.filter((id) => exists(`${COVERS}${SEP}${id}.jpg`))), folderCover = {}, newFolderPics = {};
for (const folder of folders) {
  const songs = entries.filter((e) => e.folder === folder);
  if (!songs.some((e) => !e.meta.pic && !hasYt.has(e.meta.id))) continue;
  const dir = `${MUSIC}${SEP}${folder}`;
  const imgs = [...Deno.readDirSync(dir)].filter((e) => e.isFile && /\.(jpe?g|png|webp|bmp)$/i.test(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b));
  if (!imgs.length) continue;
  const albums = new Set(songs.map((e) => (e.meta.al || "").trim().toLowerCase()).filter(Boolean));
  let named = null;
  for (const want of [/^cover\.[^.]+$/i, /^folder\.[^.]+$/i, /^front\.[^.]+$/i, /^album\.[^.]+$/i, /^(album)?art/i, /^(cover|folder|front)/i]) if ((named = imgs.find((n) => want.test(n)))) break;
  const img = imgs.length === 1 ? (named || albums.size === 1 ? imgs[0] : null) : named && albums.size === 1 ? named : null;
  if (!img) continue;
  const full = `${dir}${SEP}${img}`, st = Deno.statSync(full), stamp = `${st.size}|${(st.mtime?.getTime() || 0) * 10000 + 621355968000000000}`;
  let known = folderPics[full];
  if (!known || known.stamp !== stamp || (known.pic && !exists(`${COVERS}${SEP}${known.pic}.jpg`))) known = { stamp, pic: await picture(full, "0:v:0") };
  newFolderPics[full] = known;
  if (known.pic) folderCover[folder] = known.pic;
}
try { Deno.removeSync(RAW, { recursive: true }); } catch { /* gone */ }

// ---------- 4. Loudness, for the player's "Even out volume" ----------
const needLu = entries.filter((e) => e.meta.lu == null);
if (needLu.length) {
  say(`Measuring how loud ${needLu.length} songs are (only new songs need this)...`);
  let done = 0;
  await eachLimited(needLu, CORES, async (e) => {
    const out = await run(FFMPEG, ["-hide_banner", "-nostats", "-i", e.full, "-map", "0:a:0", "-af", "ebur128=framelog=quiet", "-f", "null", "-"]);
    const found = [...dec(out.stderr).matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
    e.meta.lu = found.length ? Math.round(+found[found.length - 1][1] * 10) / 10 : -99;
    if (++done % 100 === 0) say(`  ${done} of ${needLu.length} measured...`);
  });
}

// ---------- 5. Write library.js ----------
const esc = encodeURIComponent;   // the same escaping as build-library.ps1, so a song keeps its links across the two
const tracks = entries.map((e) => {
  const m = e.meta, base = e.name.replace(/\.[^.]+$/, ""), num = /^(\d+)\s*-\s*(.+)$/.exec(base);
  const pic = m.pic || (m.id && hasYt.has(m.id) ? m.id : folderCover[e.folder]) || null;   // the picture inside the file, else YouTube's, else the folder's
  return {
    p: e.folder, f: `../${esc(e.folder)}/${esc(e.name)}`, n: num ? +num[1] : null, t: m.t || (num ? num[2] : base),
    a: m.a ?? null, al: m.al ?? null, y: m.y ?? null, g: m.g ?? undefined, d: m.d, id: m.id ?? null, c: pic ? `covers/${pic}.jpg` : null, col: (pic && colors[pic]) || null,
    lu: m.lu != null && m.lu > -70 ? m.lu : null, added: Math.floor((e.st.birthtime || e.st.mtime || new Date(0)).getTime() / 1000),
  };
});
const now = new Date(), pad = (v) => String(v).padStart(2, "0");
const generated = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
const write = (file, text) => { Deno.writeTextFileSync(file + ".tmp", text); Deno.renameSync(file + ".tmp", file); };
write(`${PLAYER}${SEP}library.js`, `window.LIBRARY = ${JSON.stringify({ generated, tracks })};\n`);
write(CACHE_FILE, JSON.stringify({ files: newCache, colors, pics: newFolderPics }));
say();
say(`Library ready: ${tracks.length} songs in ${folders.length} playlist(s), ${tracks.filter((t) => t.c).length} with cover art.`);
