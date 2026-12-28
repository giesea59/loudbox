// The Phone switch, on the PC's side. server.js loads this the first time the Phone window is opened, or at
// the start if the switch was left on; with the switch off, nothing here runs.
//
// It starts and stops phone-server.js (the part that listens on the home network, see there), keeps the list
// of paired phones in Player\phone.json, and tells the player window what to show. It also runs the party: friends
// on the same network vote for songs, use the scene's tool and bring films from their phones (films.js), until the party is
// switched off.
import { qrPath, QR_SIZE } from "./qr.js";
import { phoneNet } from "./net.js";
import { filmShelf } from "./films.js";

export function phoneControl({ playerDir, musicDir, videosDir, origin, sep, port, log, sendWindows, lookAt, poster, free }) {
  const FILE = `${playerDir}${sep}phone.json`, WIN = Deno.build.os === "windows", MAC = Deno.build.os === "darwin";
  let saved = { on: false, devices: [] };
  try { const j = JSON.parse(Deno.readTextFileSync(FILE)); saved = { on: !!j.on, devices: (Array.isArray(j.devices) ? j.devices : []).filter((d) => d && /^[0-9a-f]{64}$/.test(d.hash)) }; } catch { /* never used */ }
  const save = () => { Deno.writeTextFileSync(`${FILE}.tmp`, JSON.stringify(saved)); Deno.renameSync(`${FILE}.tmp`, FILE); };

  let child = null, stdin = null, state = "off", message = "", addresses = [], code = null, shared = null, crashes = 0;
  const net = phoneNet({ port, log }), came = new Map();   // came: devices that opened the page, by address -> { at, name }
  const HOST = Deno.env.get("LOUDBOX_PHONE_HOST") === "127.0.0.1" ? "127.0.0.1" : "0.0.0.0";   // (only this computer: for tests)
  let party = null, crowd = [], kept = null, screen = null;   // party: { secret, code } while it's on; crowd: who's there; kept: the guests and films as phone-server.js needs them after it had to start again; screen: what the phones were shown last
  const newParty = () => ({ secret: randomHex(10), code: String(100_000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900_000) });
  // what phones can cause in helper.log: forty lines in ten minutes, then only how many more there were. A phone could fill the disk otherwise
  let lines = 0, more = 0, linesAt = 0;
  const few = (text) => { const t = Date.now(); if (t - linesAt > 600_000) { if (more) log(`phone: and ${more} more like that`); lines = more = 0; linesAt = t; } if (lines < 40) { lines++; log(String(text).slice(0, 600)); } else more++; };
  const films = filmShelf({ sep, videosDir, origin, log: few, lookAt, poster, free, toPhones: (m) => tell(m), changed: (list) => sendWindows(`party ${JSON.stringify({ do: "films", list })}`) });
  const wanted = () => saved.on || !!party;
  const randomHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
  const seen = new Map();   // phone id -> { at, until }: when it was last here, and until when it counts as playing
  const tell = (msg) => { stdin?.write(new TextEncoder().encode(JSON.stringify(msg) + "\n")).catch(() => {}); };

  function start() {
    if (child) return;
    state = "starting"; message = "";
    const me = child = new Deno.Command(Deno.execPath(), {
      // what this process may do: listen on its one port, read the Music folder, and look up this PC's address
      args: ["run", "--no-prompt", "--no-config", "--no-lock", "--no-remote", `--allow-net=${HOST}:${port}`, `--allow-read=${musicDir}`, "--allow-sys=networkInterfaces",
        `${playerDir}${sep}phone${sep}phone-server.js`, String(port), playerDir, HOST],
      stdin: "piped", stdout: "piped", stderr: "piped",
    }).spawn();
    stdin = me.stdin.getWriter();
    tell({ type: "devices", devices: saved.devices });
    if (shared) tell(shared);
    if (party) { tell({ type: "party", on: true, ...party, kept, state: screen }); films.again(); }
    const started = Date.now();
    let err = "";
    readNews(me.stdout, (line) => { if (me === child) { try { news(JSON.parse(line)); } catch (e) { log(`phone: ${e?.message || e}`); } } }, (q, bytes) => { if (me === child) films.piece(q, bytes); });
    read(me.stderr, (line) => { if (err.length < 600) err += line + " "; });
    me.status.then((s) => {
      if (me !== child) return;   // turned off on purpose
      child = stdin = code = null; films.cut();
      log(`phone: stopped (${s.code}) ${err.trim()}`);
      crashes = Date.now() - started > 60_000 ? 1 : crashes + 1;
      if (state !== "failed" && crashes < 3) { state = "starting"; setTimeout(() => { if (wanted()) start(); }, 1500); return; }
      if (state !== "failed") message = "It stopped working. Turn it off and on again; helper.log in the Player folder says what happened.";
      state = "failed";
    });
  }
  function stop() {
    const c = child;
    child = stdin = code = null; state = "off"; message = ""; crashes = 0; seen.clear(); hold();
    try { c?.kill(); } catch { /* gone */ }
  }
  async function read(stream, onLine) {
    let buf = "";
    try {
      for await (const chunk of stream.pipeThrough(new TextDecoderStream())) {
        buf += chunk; const lines = buf.split("\n"); buf = lines.pop();
        for (const l of lines) if (l.trim()) onLine(l);
      }
    } catch { /* closed */ }
    if (buf.trim()) onLine(buf);
  }
  // the same lines from phone-server.js, and between them the pieces of films: {"type":"piece","q":…,"n":…} and then n bytes as they are
  async function readNews(stream, onLine, onPiece) {
    let rest = null, take = null; const text = new TextDecoder();
    try {
      for await (const chunk of stream) {
        let b = chunk; if (rest) { b = new Uint8Array(rest.length + chunk.length); b.set(rest); b.set(chunk, rest.length); rest = null; }
        while (b.length) {
          if (take) { const n = Math.min(take.n, b.length); onPiece(take.q, b.subarray(0, n)); take.n -= n; b = b.subarray(n); if (!take.n) take = null; continue; }
          const i = b.indexOf(10); if (i < 0) { if (b.length < 1_000_000) rest = b.slice(); break; }
          const line = text.decode(b.subarray(0, i)); b = b.subarray(i + 1);
          const p = /^\{"type":"piece","q":"([0-9a-f]{24})","n":(\d{1,7})\}$/.exec(line); if (p) take = +p[2] ? { q: p[1], n: +p[2] } : null; else if (line.trim()) onLine(line);
        }
      }
    } catch { /* closed */ }
  }
  // (it goes back to the process it came from, and to nobody else; looked at all the same)
  const hexOf = (v, n) => typeof v === "string" && v.length === n && /^[0-9a-f]+$/.test(v), short = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
  const keptOf = (m) => ({ guests: (Array.isArray(m.guests) ? m.guests : []).slice(0, 40).filter((g) => hexOf(g?.hash, 64) && hexOf(g.id, 8)).map((g) => ({ hash: g.hash, id: g.id, name: short(g.name, 18), color: short(g.color, 7), paint: short(g.paint, 7) || undefined, from: short(g.from, 45) })),
    films: (Array.isArray(m.films) ? m.films : []).slice(0, 12).filter((f) => hexOf(f?.id, 12) && hexOf(f.g, 8)).map((f) => ({ id: f.id, g: f.g, name: short(f.name, 260), size: Number(f.size) || 0 })) });
  function news(m) {
    if (m.type === "ready") { state = "on"; if (pairUntil > Date.now()) tell({ type: "pairing", on: true }); }
    else if (m.type === "addresses") { addresses = m.addresses; net.check(true); }
    else if (m.type === "arrived") { came.set(m.ip, { at: Date.now(), name: m.name }); if (came.size > 30) came.delete(came.keys().next().value); }
    else if (m.type === "film") films.news(m).catch((e) => log(`film: ${e?.message || e}`));
    else if (m.type === "kept") { if (party) kept = keptOf(m); }
    else if (m.type === "crowd") { crowd = m.guests; films.people(new Set(crowd.map((g) => g.id))); sendWindows(`party ${JSON.stringify({ do: "crowd", guests: crowd })}`); }
    else if (m.type === "guest") { const { type: _, ...x } = m; sendWindows(`party ${JSON.stringify(x)}`); }
    else if (m.type === "code") code = m;
    else if (m.type === "log") few(`phone: ${m.text}`);
    else if (m.type === "failed") {
      state = "failed"; log(`phone: ${m.text}`);
      message = m.inUse ? `Another program is using port ${port}, which the phone version needs. Close it, then turn this off and on again.` : "It couldn’t start listening on your network.";
    } else if (m.type === "paired") {
      saved.devices.push(m.device); seen.set(m.device.id, { at: Date.now(), until: 0 });
      log(`phone: paired ${m.device.name}`); save();
    } else if (m.type === "seen") {
      seen.set(m.id, { at: Date.now(), until: m.hold == null ? seen.get(m.id)?.until || 0 : Date.now() + m.hold * 1000 });
      hold();
    }
  }

  // ---------- keeping the PC from falling asleep while a phone plays ----------
  // The same kind of small child process server.js uses to keep the screen on, but this one lets the screen turn off.
  let holding = null;
  const playing = () => [...seen.values()].some((s) => s.until > Date.now());
  function hold() {
    if (!playing()) { const h = holding; holding = null; try { h?.kill(); } catch { /* gone */ } return; }
    if (holding) return;
    try {
      const quiet = { stdin: "piped", stdout: "null", stderr: "null" };
      // 2147483649 = "continuous" + "system required"; then wait until the input closes
      const ps = "$t = Add-Type -PassThru -Name Awake -Namespace Loudbox -MemberDefinition '[DllImport(\"kernel32.dll\")] public static extern uint SetThreadExecutionState(uint f);'; [void]$t::SetThreadExecutionState(2147483649); [void][Console]::In.ReadLine()";
      const utf16 = String.fromCharCode(...new Uint8Array(Uint16Array.from(ps, (c) => c.charCodeAt(0)).buffer));
      const me = holding = WIN ? new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-EncodedCommand", btoa(utf16)], ...quiet }).spawn()
        : MAC ? new Deno.Command("caffeinate", { args: ["-i", "-w", String(Deno.pid)], ...quiet }).spawn()
        : new Deno.Command("systemd-inhibit", { args: ["--what=idle:sleep", "--who=Loudbox", "--why=Music is playing on a phone", "cat"], ...quiet }).spawn();
      me.status.then(() => { if (holding === me) holding = null; }, () => {});
    } catch (e) { log(`phone: couldn't keep the PC awake: ${e?.message || e}`); }
  }
  setInterval(() => { if (holding) hold(); if (pairUntil && Date.now() > pairUntil) showCode(false); }, 5000);
  globalThis.addEventListener("unload", () => { try { child?.kill(); } catch { /* gone */ } try { holding?.kill(); } catch { /* gone */ } });

  // ---------- pairing: the code only works while the Phone window is open on the PC ----------
  let pairUntil = 0;
  function showCode(on) {
    const was = pairUntil > 0;
    pairUntil = on ? Date.now() + 90_000 : 0;
    if (on === was) return;
    if (!on) code = null;
    if (state === "on") tell({ type: "pairing", on });
  }

  // the network this PC is on, as far as phones care: does the firewall let them in, is it one that keeps devices apart
  function netView() {
    const n = net.check(), here = n?.nets.find((x) => x.ip === addresses[0]), h = n?.hot, pages = [...came.values()].filter((x) => Date.now() - x.at < 600_000);
    let wifi = null; if (h?.on && h.ssid) { try { wifi = { size: QR_SIZE, path: qrPath(net.wifiText(h)) }; } catch { /* too long for this code: the name and password are shown */ } }
    return { windows: WIN, looked: !!n, name: here?.name || "", open: here ? here.open : null, sealed: !!here?.sealed, apart: /guest|hotel|visitor|public|campus|eduroam|school|university|free.?wi-?fi/i.test(here?.name || ""),
      hot: h && { can: h.can, on: h.on, ssid: h.on ? h.ssid : "", pass: h.on ? h.pass : "", qr: wifi }, came: pages.length, last: pages.sort((a, b) => b.at - a.at)[0]?.name || "" };
  }
  function view() {
    const url = addresses[0] ? `http://${addresses[0]}:${port}/` : "";
    return {
      net: wanted() ? netView() : null,
      party: party && { url: url && `${url}party`, code: party.code, qr: url ? { size: QR_SIZE, path: qrPath(`${url}party#${party.secret}`) } : null, guests: crowd, films: films.list() },
      ok: true, on: saved.on, state, message, url, others: addresses.slice(1).map((a) => `http://${a}:${port}/`),
      code: code && pairUntil ? code.code : "", qr: code && pairUntil && url ? { size: QR_SIZE, path: qrPath(`${url}#${code.secret}`) } : null,
      devices: saved.devices.map((d) => ({ id: d.id, name: d.name, added: d.added, seen: seen.get(d.id)?.at || 0, playing: (seen.get(d.id)?.until || 0) > Date.now() })),
    };
  }
  if (saved.on) start();
  return {
    view,
    films,
    isOn: wanted,   // (a window opened in the middle of a party has to hear of it too)
    // phones that were here in the last half hour keep the helper open after the player window closes
    inUse: () => playing() || [...seen.values()].some((s) => Date.now() - s.at < 1_800_000),
    async act(body) {
      if (body.net === "rule") message = await net.letThrough(); else if (body.net === "hotspot" || body.net === "hotspot-off") message = await net.hotspot(body.net === "hotspot");
      if (typeof body.party === "boolean" && body.party !== !!party) {
        party = body.party ? newParty() : null; crowd = []; kept = screen = null; log(`phone: party ${party ? "started" : "ended"}`);
        if (party) { if (child) tell({ type: "party", on: true, ...party }); else start(); sendWindows("phone"); } else { films.clear(); tell({ type: "party", on: false }); if (!saved.on) setTimeout(() => { if (!wanted()) stop(); }, 700); }
      }
      if (party && body.partyState) tell({ type: "partyState", state: screen = body.partyState });
      if (party && typeof body.partyView === "string" && body.partyView.length < 60_000) tell({ type: "partyView", jpg: body.partyView });
      if (party && body.partyPool && JSON.stringify(body.partyPool).length < 6000) tell({ type: "partyPool", to: String(body.partyPool.to), m: body.partyPool.m });
      // taken off, and the code is a new one: the old one would let the same phone in again at once
      if (party && body.kick) { crowd = crowd.filter((g) => g.id !== String(body.kick)); if (kept) kept.guests = kept.guests.filter((g) => g.id !== String(body.kick)); tell({ type: "kick", id: String(body.kick) }); party = newParty(); tell({ type: "party", on: true, ...party }); sendWindows(`party ${JSON.stringify({ do: "code" })}`); }
      if (party && body.film && typeof body.film === "object") await films.act(body.film);
      if (typeof body.on === "boolean" && body.on !== saved.on) {
        saved.on = body.on; save(); log(`phone: turned ${body.on ? "on" : "off"}`);
        if (body.on) { start(); sendWindows("phone"); } else if (party) { saved.on = false; showCode(false); } else stop();
      }
      if (typeof body.pairing === "boolean") showCode(body.pairing && saved.on);
      if (body.remove) {
        saved.devices = saved.devices.filter((d) => d.id !== body.remove); seen.delete(String(body.remove)); save(); hold();
        tell({ type: "devices", devices: saved.devices });
      }
      if (body.names && wanted()) {
        // the songs' names and your imported playlists, as the player window shows them
        shared = { type: "shared", names: (Array.isArray(body.names) ? body.names : []).filter(Array.isArray), lists: Array.isArray(body.lists) ? body.lists : [] };
        tell(shared);
      }
      return view();
    },
  };
}
