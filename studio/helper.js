/* studio/helper.js: the editor's part of the helper, loaded by server.js when the editor asks for something the first time (/api/studio/...).
   - what a file is, and where in it every coded picture lies and when it's shown: the page then fetches exactly those bytes and decodes them itself
   - "small" pieces: ten seconds of a film at a time, as little pictures that stand close to a picture of their own, so that scrubbing is smooth;
     "full" pieces for films Edge can't decode: the same in full size, for the finished file
   - sound as plain samples from any place, and how loud a file is from start to end
   - the projects (edits\), and making the finished file
   ffmpeg works below normal priority, one piece at a time, only for what the page still asks for, and never on an original: those are only read. */
const TICK = 240000, PIECE = 10, SIDE = 540, KEEP = 3e9;   // seconds a piece, the shorter side of small pictures, bytes that may lie in edits-cache
const u8 = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function studioHelper({ WIN, SEP, PLAYER_DIR, VIDEOS_DIR, tool, json, log, videoPath, songPath, reveal }) {
  const EDITS = `${PLAYER_DIR}${SEP}edits`, OWN = `${EDITS}${SEP}files`, GONE = `${EDITS}${SEP}deleted`, CACHE = `${PLAYER_DIR}${SEP}edits-cache`, OUT = `${VIDEOS_DIR}${SEP}Loudbox edits`;
  const text = (b) => new TextDecoder().decode(b), exists = (p) => { try { Deno.statSync(p); return true; } catch { return false; } }, rm = (p) => { try { Deno.removeSync(p); } catch { /* not there */ } };
  const write = (p, data) => { typeof data === "string" ? Deno.writeTextFileSync(p + ".tmp", data) : Deno.writeFileSync(p + ".tmp", data); Deno.renameSync(p + ".tmp", p); };
  // A program below normal priority. (On Windows through "start"; the file's name goes in as a variable, so no name can break the line.)
  function low(exe, args, file, o = {}) {
    o = { stdout: "piped", stderr: "null", stdin: "null", ...o };
    if (WIN) { const q = (a) => /[%\s"&|<>^(),;=]/.test(a) ? `"${a}"` : a; try { return new Deno.Command("cmd.exe", { ...o, args: [`/d /s /c "start "" /belownormal /b /wait ${q(tool(exe + ".exe"))} ${args.map((a) => a === file ? '"%STUDIO_IN%"' : q(a)).join(" ")}"`], windowsRawArguments: true, env: { STUDIO_IN: file || "" } }).spawn(); } catch { /* then the plain way */ } }
    else { try { return new Deno.Command("nice", { ...o, args: ["-n", "8", tool(exe + ".exe"), ...args] }).spawn(); } catch { /* no nice here */ } }
    return new Deno.Command(tool(exe + ".exe"), { ...o, args }).spawn();
  }
  // ends a program of ours with everything it started
  async function end(child) { if (!child) return; if (WIN) { try { await new Deno.Command("taskkill.exe", { args: ["/PID", String(child.pid), "/T", "/F"], stdin: "null", stdout: "null", stderr: "null" }).output(); } catch { /* gone */ } } try { child.kill(); } catch { /* gone */ } }

  /* ---------- what a file is ---------- */
  const ownPath = (id) => /^[0-9a-f]{16}\.[a-z0-9]{2,5}$/.test(id) ? `${OWN}${SEP}${id}` : null, PICTURE = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
  const pathOf = (at, id) => at === "video" ? videoPath(id) : at === "song" ? songPath(id) : at === "own" ? ownPath(id) : null;
  const known = new Map();   // "at id" → what's known about it, as long as the file stays the same
  const hex = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", typeof s === "string" ? new TextEncoder().encode(s) : s)).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  async function lookAt(at, id) {
    const file = pathOf(at, id); if (!file) return null; let st; try { st = await Deno.stat(file); } catch { return null; } if (!st.isFile) return null;
    const tag = `${at} ${id}`, sig = `${st.size}|${st.mtime?.getTime() || 0}`; let e = known.get(tag); if (e && e.sig === sig) return e.ready;
    e = { sig }; known.set(tag, e); e.ready = learn(file, st, await hex(`${file}|${sig}`)).catch((x) => { log(`studio, looking at a file: ${x}`); known.delete(tag); return null; }); return e.ready;
  }
  async function learn(file, st, key) {
    const f = `${CACHE}${SEP}${key}.json`; try { const j = JSON.parse(Deno.readTextFileSync(f)); if (j.v === 4 && (!j.n || exists(`${CACHE}${SEP}${key}.idx`))) return { ...j, file }; } catch { /* new */ }
    if (PICTURE.test(file)) { const r = await probe(file, false), v = r.v || {}; return { v: 4, key, file, size: st.size, picture: true, dur: 0, w: v.width || 0, h: v.height || 0 }; }
    const { v, a, dur, start } = await probe(file, true), e = { v: 4, key, size: st.size, time: st.mtime?.getTime() || 0, dur, start, sound: !!a, n: 0 }; let ix = null;
    if (v) {
      const side = (v.side_data_list || []).find((x) => x.rotation !== undefined), sar = /^(\d+):(\d+)$/.exec(v.sample_aspect_ratio || ""), px0 = sar && +sar[1] && +sar[2] ? sar[1] / sar[2] : 1, px = Math.abs(px0 - 1) < .006 ? 1 : px0 /* a rounding, not another shape */, [fn, fd] = String(v.avg_frame_rate || v.r_frame_rate || "").split("/").map(Number);
      // which way the film is turned (a phone held upright writes it lying and says so), in quarter turns to the right
      const turn = side ? ((Math.round(-side.rotation / 90) % 4) + 4) % 4 : 0, hdr = /smpte2084|arib-std-b67/.test(v.color_transfer || ""), depth = +(/p(\d\d)(?:le|be)$/.exec(v.pix_fmt || "")?.[1] || 8);
      Object.assign(e, { cw: v.width, ch: v.height, turn, px, w: Math.round(turn & 1 ? v.height : v.width * px), h: Math.round(turn & 1 ? v.width * px : v.height), fps: fn > 0 && fd > 0 ? fn / fd : 0, codec: v.codec_name, hdr, depth, pix: v.pix_fmt || "", color: colorOf(v, hdr) });
      try { ix = await mp4Index(file, st.size); } catch (x) { log(`studio, index: ${x}`); }
      if (!ix) ix = await probeIndex(file, v, start); if (ix && ix.n) {
        e.n = ix.n; const s = !hdr && /^yuvj?420p(10le)?$/.test(e.pix) ? codecOf(v.codec_name, ix.desc, v) : null; if (s && ix.direct) { e.read = s; if (ix.desc && /^(avc1|hvc1)/.test(s)) e.desc = btoa(String.fromCharCode(...ix.desc)); }
        // the numbers the page gets: how many, then for each coded picture in the order they lie there: when it's shown, where it lies, how long it is, whether it stands by itself
        let last = 0; for (const t of ix.pts) if (t > last) last = t; e.vdur = last / TICK + (e.fps ? 1 / e.fps : 0); if (!(e.dur > 0)) e.dur = e.vdur; Deno.mkdirSync(CACHE, { recursive: true }); const b = new Uint8Array(8 + ix.n * 21), dv = new DataView(b.buffer); dv.setUint32(0, ix.n, true);
        for (let i = 0; i < ix.n; i++) { dv.setFloat64(8 + i * 8, ix.pts[i], true); dv.setFloat64(8 + ix.n * 8 + i * 8, ix.off[i], true); dv.setUint32(8 + ix.n * 16 + i * 4, ix.size[i], true); b[8 + ix.n * 20 + i] = ix.key[i]; } write(`${CACHE}${SEP}${key}.idx`, b);
      }
    }
    Deno.mkdirSync(CACHE, { recursive: true }); write(f, JSON.stringify(e)); return { ...e, file };
  }
  async function probe(file, more) {
    const r = await new Deno.Command(tool("ffprobe.exe"), { args: ["-v", "error", ...(more ? ["-show_data"] : []), "-show_entries", "format=duration,start_time:stream=index,codec_type,codec_name,profile,level,width,height,pix_fmt,sample_aspect_ratio,avg_frame_rate,r_frame_rate,time_base,color_range,color_space,color_transfer,color_primaries,extradata,duration:stream_disposition=attached_pic:stream_side_data=rotation", "-of", "json", file], stdin: "null", stdout: "piped", stderr: "null" }).output();
    let j = {}; try { j = JSON.parse(text(r.stdout)); } catch { /* nobody can read it */ } const s = j.streams || [], num = (x) => Number.isFinite(+x) ? +x : 0;
    return { v: s.find((x) => x.codec_type === "video" && !x.disposition?.attached_pic), a: s.find((x) => x.codec_type === "audio"), dur: num(j.format?.duration), start: num(j.format?.start_time) };
  }
  // A film that says nothing about its colors has those of its size: large ones the modern kind, small ones the old one. Said once here, so that the
  // film, its small pieces and the finished file can't disagree.
  function colorOf(v, hdr) {
    const big = v.width >= 1200 || v.height >= 700, old = big ? "bt709" : "smpte170m", is = (x, l) => l.includes(x) ? x : null;
    return { matrix: is(v.color_space === "bt2020nc" ? "bt2020-ncl" : v.color_space, ["bt709", "smpte170m", "bt470bg", "bt2020-ncl"]) || old, primaries: is(v.color_primaries, ["bt709", "smpte170m", "bt470bg", "bt2020"]) || old, transfer: hdr ? "pq" : is(v.color_transfer, ["bt709", "smpte170m", "iec61966-2-1"]) || "bt709", fullRange: v.color_range === "pc" || /^yuvj/.test(v.pix_fmt || "") };
  }
  function codecOf(name, d, v) {
    const h = (n) => n.toString(16).padStart(2, "0"); if (name === "h264") return d && d[0] === 1 ? `avc1.${h(d[1])}${h(d[2])}${h(d[3])}` : null;
    if (name === "hevc") { if (!d || d[0] !== 1) return null; let c = 0; for (let i = 0; i < 4; i++) for (let b = 0; b < 8; b++) if (d[2 + i] >> (7 - b) & 1) c = (c | (1 << (i * 8 + b))) >>> 0; let s = `hvc1.${["", "A", "B", "C"][d[1] >> 6]}${d[1] & 31}.${c.toString(16).toUpperCase()}.${d[1] & 32 ? "H" : "L"}${d[12]}`, k = [...d.slice(6, 12)]; while (k.length && !k[k.length - 1]) k.pop(); for (const x of k) s += "." + x.toString(16).toUpperCase(); return s; }
    const ten = /10le/.test(v.pix_fmt) ? "10" : "08"; if (name === "vp8") return "vp8"; if (name === "vp9") return `vp09.${ten === "10" ? "02" : "00"}.51.${ten}`; if (name === "av1") return `av01.0.${String(v.level > 0 ? v.level : 12).padStart(2, "0")}M.${ten}`; return null;
  }
  // MP4 and MOV say at one place where everything is
  async function mp4Index(file, size) {
    const f = await Deno.open(file); try {
      const at = async (p, n) => { const b = new Uint8Array(n); await f.seek(p, Deno.SeekMode.Start); let k = 0; while (k < n) { const r = await f.read(b.subarray(k)); if (!r) break; k += r; } return b.subarray(0, k); }; let p = 0, moov = null;
      while (p + 8 <= size) { const h = await at(p, 16), d = new DataView(h.buffer, h.byteOffset, h.length); if (h.length < 8) break; let n = d.getUint32(0); const t = text(h.subarray(4, 8)); if (!p && !/^(ftyp|moov|wide|free|skip|mdat)$/.test(t)) return null; if (n === 1) n = Number(d.getBigUint64(8)); else if (!n) n = size - p; if (n < 8) return null; if (t === "moof") return null; if (t === "moov") { if (n > 3e8) return null; moov = await at(p, n); } p += n; }
      if (!moov) return null; const D = new DataView(moov.buffer, moov.byteOffset, moov.length), boxes = (a, b) => { const o = []; while (a + 8 <= b) { let n = D.getUint32(a), h = 8; if (n === 1) { n = Number(D.getBigUint64(a + 8)); h = 16; } if (n < h) break; o.push({ t: text(moov.subarray(a + 4, a + 8)), a: a + h, b: Math.min(b, a + n) }); a += n; } return o; }, get = (l, t) => l.find((x) => x.t === t);
      const top = boxes(8, moov.length); if (get(top, "mvex")) return null; const mvhd = get(top, "mvhd"), mts = D.getUint32(mvhd.a + (moov[mvhd.a] ? 20 : 12));
      for (const tr of top.filter((x) => x.t === "trak")) {
        const T = boxes(tr.a, tr.b), mdia = get(T, "mdia"); if (!mdia) continue; const M = boxes(mdia.a, mdia.b), hd = get(M, "hdlr"); if (text(moov.subarray(hd.a + 8, hd.a + 12)) !== "vide") continue;
        const mdhd = get(M, "mdhd"), ts = D.getUint32(mdhd.a + (moov[mdhd.a] ? 20 : 12)), minf = get(M, "minf"), stbl = get(boxes(minf.a, minf.b), "stbl"), S = boxes(stbl.a, stbl.b), stsd = get(S, "stsd"); if (D.getUint32(stsd.a + 4) !== 1) return null;   // (more than one kind of picture in one film)
        const ent = { a: stsd.a + 16, b: stsd.a + 8 + D.getUint32(stsd.a + 8), t: text(moov.subarray(stsd.a + 12, stsd.a + 16)) }; if (/^(jpeg|png |mjpa)$/.test(ent.t)) continue; const conf = boxes(ent.a + 78, ent.b).find((x) => /^(avcC|hvcC|av1C|vpcC)$/.test(x.t));
        const stsz = get(S, "stsz"), n = D.getUint32(stsz.a + 8), one = D.getUint32(stsz.a + 4), sz = new Uint32Array(n); for (let i = 0; i < n; i++) sz[i] = one || D.getUint32(stsz.a + 12 + i * 4); if (!n) return null;
        const pts = new Float64Array(n), stts = get(S, "stts"), ctts = get(S, "ctts"); { let i = 0, t = 0; for (let k = 0, c = D.getUint32(stts.a + 4); k < c; k++) for (let q = D.getUint32(stts.a + 8 + k * 8), d = D.getUint32(stts.a + 12 + k * 8); q-- > 0 && i < n; t += d) pts[i++] = t; }
        if (ctts) { let i = 0; for (let k = 0, c = D.getUint32(ctts.a + 4); k < c; k++) for (let q = D.getUint32(ctts.a + 8 + k * 8), d = D.getInt32(ctts.a + 12 + k * 8); q-- > 0 && i < n;) pts[i++] += d; }
        const off = new Float64Array(n), co = get(S, "stco"), c8 = get(S, "co64"), cN = D.getUint32((co || c8).a + 4), chunk = (k) => co ? D.getUint32(co.a + 8 + k * 4) : Number(D.getBigUint64(c8.a + 8 + k * 8)), stsc = get(S, "stsc"), sN = D.getUint32(stsc.a + 4);
        { let i = 0; for (let k = 0; k < sN; k++) { const from = D.getUint32(stsc.a + 8 + k * 12) - 1, to = k + 1 < sN ? D.getUint32(stsc.a + 20 + k * 12) - 1 : cN, per = D.getUint32(stsc.a + 12 + k * 12); for (let c = from; c < to; c++) { let o = chunk(c); for (let q = 0; q < per && i < n; q++) { off[i] = o; o += sz[i++]; } } } if (i < n) return null; }
        const key = new Uint8Array(n), stss = get(S, "stss"); if (stss) for (let k = 0, c = D.getUint32(stss.a + 4); k < c; k++) key[D.getUint32(stss.a + 8 + k * 4) - 1] = 1; else key.fill(1);
        // an edit list says where in the track the film begins (and whether it begins late)
        let shift = 0; const edts = get(T, "edts"), elst = edts && get(boxes(edts.a, edts.b), "elst"); if (elst) { const v1 = moov[elst.a], c = D.getUint32(elst.a + 4), w = v1 ? 20 : 12, E = []; for (let k = 0; k < c; k++) { const q = elst.a + 8 + k * w; E.push(v1 ? [Number(D.getBigUint64(q)), Number(D.getBigInt64(q + 8))] : [D.getUint32(q), D.getInt32(q + 4)]); } const real = E.filter((x) => x[1] >= 0); if (real.length > 1) return null; if (real.length) shift = -real[0][1] * TICK / ts; for (const x of E) if (x[1] < 0) shift += x[0] * TICK / mts; else break; }
        for (let i = 0; i < n; i++) pts[i] = Math.round(pts[i] * TICK / ts + shift); return { n, pts, off, size: sz, key, desc: conf ? moov.slice(conf.a, conf.b) : null, direct: !/^(encv)$/.test(ent.t) };
      } return null;
    } finally { f.close(); }
  }
  // everything else: ffprobe reads the file once and says where the pictures were (an MKV's picture begins four bytes after its block: track, time, flags)
  async function probeIndex(file, v, start) {
    const mkv = /\.(mkv|webm)$/i.test(file), child = low("ffprobe", ["-v", "error", "-select_streams", String(v.index), "-show_entries", "packet=pts,dts,size,pos,flags", "-of", "compact=p=0:nk=0", file], file), [tn, td] = String(v.time_base || "1/1000").split("/").map(Number), k = tn * TICK / td, pts = [], off = [], size = [], key = []; let rest = "";
    const line = (l) => { const g = (n) => { const m = new RegExp(`(?:^|\\|)${n}=([^|]*)`).exec(l); return m ? m[1] : ""; }, p = g("pts"), t = p === "N/A" ? g("dts") : p; if (!/^-?\d+$/.test(t)) return; pts.push(Math.round(t * k - start * TICK)); off.push(+g("pos") + (mkv ? 4 : 0)); size.push(+g("size")); key.push(g("flags").includes("K") ? 1 : 0); };
    const dec = new TextDecoder(); for await (const b of child.stdout) { const l = (rest + dec.decode(b, { stream: true })).split(/\r?\n/); rest = l.pop(); l.forEach(line); } if (rest) line(rest); await child.status; if (!pts.length) return null; if (key.every((x) => !x)) key[0] = 1;
    const ex = String(v.extradata || "").split("\n").map((l) => /^[0-9a-f]+:\s((?:\s?[0-9a-f]{2,4})+)/i.exec(l.trim())?.[1] || "").join("").replace(/\s/g, ""), desc = ex ? Uint8Array.from(ex.match(/../g) || [], (x) => parseInt(x, 16)) : null;
    // do the bytes there look like what they should be? (some MKVs leave out what all their pictures begin with)
    let direct = mkv && off.every((x) => x > 4); if (direct && /^(h264|hevc)$/.test(v.codec_name)) { const f = await Deno.open(file), b = new Uint8Array(4); try { for (const i of [0, pts.length >> 1]) { await f.seek(off[i], Deno.SeekMode.Start); await f.read(b); const n = new DataView(b.buffer).getUint32(0); if (!(n > 0 && n <= size[i] - 4)) direct = false; } } finally { f.close(); } }
    return { n: pts.length, pts, off, size, key, desc, direct };
  }

  /* ---------- small and full pieces ---------- */
  // The page says what it needs, the most urgent first, and asks again while something is missing; what it doesn't ask for any more isn't made.
  let wants = [], wantAt = 0, making = null, made = 0; const failed = new Map();
  const pieceFile = (e, k, kind) => `${CACHE}${SEP}${e.key}-${kind === "full" ? "f" : "s"}${k}.bin`;
  async function want(list) {
    const ready = [], left = []; for (const [at, id, k, kind] of (Array.isArray(list) ? list : []).slice(0, 400)) { const e = await lookAt(at, id); if (!e || !e.n || !(k >= 0 && k * PIECE < e.vdur + .5)) { ready.push(-1); continue; } const f = pieceFile(e, k, kind); if (failed.has(f)) ready.push(-1); else if (exists(f)) ready.push(1); else { ready.push(0); left.push({ e, k, kind, f }); } }
    wants = left; wantAt = Date.now(); makeNext(); return { ok: true, ready, making: !!making };
  }
  function makeNext() {
    if (making || !wants.length || Date.now() - wantAt > 20_000) return; const w = wants.shift(); if (exists(w.f)) return makeNext();
    making = makePiece(w).catch((x) => { failed.set(w.f, 1); log(`studio, a piece: ${x}`); }).finally(() => { making = null; if (++made % 20 === 0) sweep(); makeNext(); });
  }
  async function makePiece({ e, k, kind, f }) {
    const a = k * PIECE, b = a + PIECE, full = kind === "full", s = Math.min(1, SIDE / Math.min(e.cw, e.ch)), W = full ? e.cw & ~1 : Math.max(2, Math.round(e.cw * s / 2) * 2), H = full ? e.ch & ~1 : Math.max(2, Math.round(e.ch * s / 2) * 2), c = e.color, tmp = f + ".mp4", half = 60 / TICK;
    const idx = await index(e), want = []; for (let i = 0; i < idx.n; i++) if (idx.pts[i] >= (a - half) * TICK && idx.pts[i] < (b - half) * TICK) want.push(idx.pts[i]); const mt = c.matrix === "bt2020-ncl" ? "bt2020nc" : c.matrix;
    // the picture in the colors it has; HDR is brought down to what every screen shows
    const vf = [`trim=start=${(a + e.start - half).toFixed(6)}:end=${(b + e.start - half).toFixed(6)}`, ...(e.hdr ? [`scale=${W}:${H}`, "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv"] : [`scale=${W}:${H}:flags=${full ? "lanczos" : "bicubic"}:in_range=${c.fullRange ? "pc" : "tv"}:out_range=${c.fullRange ? "pc" : "tv"}:in_color_matrix=${mt === "bt2020nc" ? "bt2020" : mt}:out_color_matrix=${mt === "bt2020nc" ? "bt2020" : mt}`]), "format=yuv420p", "showinfo=checksum=0"].join(",");
    const col = e.hdr ? { r: "tv", m: "bt709", p: "bt709", t: "bt709" } : { r: c.fullRange ? "pc" : "tv", m: mt, p: c.primaries, t: c.transfer }; Deno.mkdirSync(CACHE, { recursive: true }); let pts = [], tb = 1;
    // (the index of many MKVs points a little too far: when the first pictures are missing, it begins to read earlier)
    for (const back of [0, 3, 12, 1e9]) {
      pts = []; const from = Math.max(0, a - back), child = low("ffmpeg", ["-hide_banner", "-nostdin", "-nostats", "-y", "-threads", "4", "-noautorotate", ...(from ? ["-ss", from.toFixed(3)] : []), "-to", (b + 1).toFixed(3), "-copyts", "-i", e.file, "-map", "0:V:0", "-an", "-sn", "-dn", "-vf", vf, "-fps_mode", "passthrough", "-enc_time_base", "1:240000", "-c:v", "libx264", "-preset", full ? "veryfast" : "superfast", "-crf", full ? "13" : "25", "-tune", "fastdecode", "-bf", "0", "-g", full ? "15" : "8", "-sc_threshold", "0", "-threads", "4", "-color_range", col.r, "-colorspace", col.m, "-color_primaries", col.p, "-color_trc", col.t, "-video_track_timescale", "240000", "-use_editlist", "0", "-f", "mp4", tmp], e.file, { stdout: "null", stderr: "piped" });
      const late = setTimeout(() => end(child), 240_000); let rest = "", tail = ""; const dec = new TextDecoder(); try { for await (const x of child.stderr) { const l = (rest + dec.decode(x, { stream: true })).split(/\r?\n/); rest = l.pop(); for (const s of l) { const m = /\bpts:\s*(-?\d+)\s/.exec(s), u = /config in time_base: (\d+)\/(\d+)/.exec(s); if (u) tb = u[1] / u[2]; if (m) pts.push(Math.round(m[1] * tb * TICK - e.start * TICK)); else if (/error|invalid/i.test(s)) tail = s; } } await child.status; } finally { clearTimeout(late); }
      if (!want.length || pts.length && Math.abs(Math.min(...pts) - Math.min(...want)) < 400 || !from) { if (!pts.length && want.length) throw new Error(tail || "no picture came out"); break; }
    }
    let out; if (!pts.length) { out = new Uint8Array(4); } else {   // one file in one read: [length of the words][words][for each picture: when, how long, by itself][the pictures]
      const ix = await mp4Index(tmp, Deno.statSync(tmp).size); if (!ix || ix.n !== pts.length) throw new Error(`${ix?.n} pictures instead of ${pts.length}`); const data = Deno.readFileSync(tmp), head = new TextEncoder().encode(JSON.stringify({ n: ix.n, w: W, h: H, codec: codecOf("h264", ix.desc), desc: btoa(String.fromCharCode(...ix.desc)), color: e.hdr ? { matrix: "bt709", primaries: "bt709", transfer: "bt709", fullRange: false } : c })), sum = ix.size.reduce((x, y) => x + y, 0);
      const pad = (8 - (4 + head.length) % 8) % 8, at = 4 + head.length + pad; out = new Uint8Array(at + ix.n * 13 + sum); const dv = new DataView(out.buffer); dv.setUint32(0, head.length + pad, true); out.set(head, 4); for (let i = 0; i < pad; i++) out[4 + head.length + i] = 32; let o = at + ix.n * 13;
      for (let i = 0; i < ix.n; i++) { dv.setFloat64(at + i * 8, pts[i], true); dv.setUint32(at + ix.n * 8 + i * 4, ix.size[i], true); out[at + ix.n * 12 + i] = ix.key[i]; out.set(data.subarray(ix.off[i], ix.off[i] + ix.size[i]), o); o += ix.size[i]; }
    } rm(tmp); write(f, out);
  }
  async function index(e) { const b = await Deno.readFile(`${CACHE}${SEP}${e.key}.idx`), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); return { n, pts: new Float64Array(b.slice(8, 8 + n * 8).buffer) }; }
  // what wasn't used for the longest time goes when there's too much
  function sweep() {
    try { const all = [...Deno.readDirSync(CACHE)].filter((x) => x.isFile).map((x) => { const p = `${CACHE}${SEP}${x.name}`, st = Deno.statSync(p); return { p, n: st.size, t: st.mtime?.getTime() || 0, big: /-[sf]\d+\.bin$/.test(x.name) }; }); let sum = all.reduce((s, x) => s + x.n, 0); for (const x of all.filter((y) => /\.tmp$|\.mp4$/.test(y.p) && Date.now() - y.t > 600_000)) rm(x.p); for (const x of all.filter((y) => y.big).sort((a, b) => a.t - b.t)) { if (sum < KEEP) break; rm(x.p); sum -= x.n; } } catch { /* nothing there yet */ }
  }
  setTimeout(sweep, 20_000);

  /* ---------- sound ---------- */
  // Samples from any place: from (in samples) to from + len, two channels of 16 bits at rate. It begins to read a second earlier and lets the filter cut at
  // the very sample, so that pieces fit together. Where the file has no sound yet or any more it's silence.
  async function sound(q, req) {
    const e = await lookAt(q.get("at"), q.get("id")), rate = +q.get("rate") || 48000, ch = q.get("ch") === "1" ? 1 : 2, from = Math.max(0, Math.round(+q.get("from") || 0)), len = Math.round(+q.get("len") || 0), all = !len; if (!e || !e.sound) return json({ error: "no sound" }, 404); if (rate < 8000 || rate > 96000 || len < 0 || len > rate * 600) return json({ error: "bad" }, 400);
    // (first the rate, then the place: first_pts counts in the samples that come in, and a song of 44,100 a second would begin a tenth too late)
    const sec = from / rate, ss = Math.max(0, sec - 1), bytes = len * ch * 2, args = ["-v", "error", "-nostdin", "-threads", "1", ...(ss ? ["-ss", ss.toFixed(4)] : []), "-copyts", "-i", e.file, "-map", "0:a:0", "-vn", "-sn", "-dn", "-af", `asetpts=PTS-${e.start}/TB,aresample=${rate},aresample=${rate}:async=1:min_hard_comp=0.05:first_pts=${from}`, "-ac", String(ch), ...(all ? [] : ["-frames:a", String(Math.ceil(len / 1024) + 40)]), "-f", "s16le", "-"];
    const child = low("ffmpeg", args, e.file), rd = child.stdout.getReader(); let got = 0, over = false; const stop = () => { if (!over) { over = true; end(child); } };
    return new Response(new ReadableStream({ async pull(c) { const { value, done } = await rd.read(); if (done) { over = true; if (!all && got < bytes) c.enqueue(new Uint8Array(bytes - got)); c.close(); return; } if (all) return c.enqueue(value); const v = value.subarray(0, bytes - got); got += v.length; if (v.length) c.enqueue(v); if (got >= bytes) { c.close(); stop(); } }, cancel: stop }), { headers: { "content-type": "application/octet-stream", "cache-control": "no-store", ...(all ? {} : { "content-length": String(bytes) }) } });
  }
  // How loud a file is, a hundred times a second: two bytes each, the loudest sample and the middle loudness. A long film's comes in as it's worked out, and is kept.
  const waves = new Map();
  async function wave(q) {
    const e = await lookAt(q.get("at"), q.get("id")); if (!e || !e.sound) return json({ error: "no sound" }, 404); const f = `${CACHE}${SEP}${e.key}.wav8`, head = { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } }; try { return new Response(Deno.readFileSync(f), head); } catch { /* new */ }
    let w = waves.get(e.key); if (!w) {
      w = { parts: [], done: false, n: 0, wake: new Set() }; waves.set(e.key, w); const child = low("ffmpeg", ["-v", "error", "-nostdin", "-threads", "1", "-copyts", "-i", e.file, "-map", "0:a:0", "-vn", "-sn", "-dn", "-af", `asetpts=PTS-${e.start}/TB,aresample=16000:async=1:first_pts=0`, "-ac", "1", "-f", "s16le", "-"], e.file); w.child = child;
      (async () => { let rest = new Uint8Array(0), out = []; const say = () => { if (out.length) { w.parts.push(Uint8Array.from(out)); out = []; } for (const g of w.wake) g(); w.wake.clear(); }; for await (const c of child.stdout) { const b = new Uint8Array(rest.length + c.length); b.set(rest); b.set(c, rest.length); const n = Math.floor(b.length / 320), dv = new DataView(b.buffer); for (let i = 0; i < n; i++) { let m = 0, s = 0; for (let k = 0; k < 160; k++) { const v = Math.abs(dv.getInt16(i * 320 + k * 2, true)) / 32768; if (v > m) m = v; s += v * v; } out.push(Math.round(Math.sqrt(m) * 255), Math.round(Math.sqrt(Math.sqrt(s / 160)) * 255)); } rest = b.slice(n * 320); if (out.length > 3000) say(); } const st = await child.status; w.done = true; say(); if (st.success) { const n = w.parts.reduce((s, x) => s + x.length, 0), all = new Uint8Array(n); let o = 0; for (const x of w.parts) { all.set(x, o); o += x.length; } Deno.mkdirSync(CACHE, { recursive: true }); write(f, all); } waves.delete(e.key); })().catch((x) => { log(`studio, waves: ${x}`); w.done = true; waves.delete(e.key); });
    }
    w.n++; let k = 0; return new Response(new ReadableStream({ async pull(c) { while (k >= w.parts.length) { if (w.done) return c.close(); await new Promise((r) => w.wake.add(r)); } c.enqueue(w.parts[k++]); }, cancel() { if (!--w.n && !w.done) { waves.delete(e.key); end(w.child); } } }), head);
  }

  /* ---------- the projects ---------- */
  const okId = (id) => /^[0-9a-z-]{6,40}$/.test(String(id || "")), editFile = (id) => `${EDITS}${SEP}${id}.json`;
  // a computer that goes down while it writes can leave a file full of zeros: then the one before is taken
  const beforeFile = (id) => `${EDITS}${SEP}${id}.before.json`, mtime = (p) => { try { return Deno.statSync(p).mtime?.getTime() || 0; } catch { return 0; } };
  function readEdit(id) { for (const f of [editFile(id), beforeFile(id)]) { try { const j = JSON.parse(Deno.readTextFileSync(f)); if (j && Array.isArray(j.project?.tracks) && j.project.clips && typeof j.project.clips === "object") return f === editFile(id) ? j : { ...j, older: true }; } catch { /* the next one */ } } return null; }
  function edits() { const out = [], ids = new Set(); let broken = 0; try { for (const e of Deno.readDirSync(EDITS)) { const m = /^([0-9a-z-]{6,40})(\.before)?\.json$/.exec(e.name); if (!m || ids.has(m[1])) continue; ids.add(m[1]); const j = readEdit(m[1]); if (!j) broken++; else out.push({ id: m[1], name: j.project.name, changed: j.changed, dur: j.dur || 0, w: j.project.w, h: j.project.h, clips: Object.keys(j.project.clips || {}).length, pic: j.pic || "" }); } } catch { /* none yet */ } return { list: out.sort((a, b) => b.changed - a.changed), broken }; }
  // the deleted ones, the last first
  function gone() { const out = []; try { for (const e of Deno.readDirSync(GONE)) { const m = /^([0-9a-z-]{6,40})\.json$/.exec(e.name), p = `${GONE}${SEP}${e.name}`; if (!m) continue; try { const j = JSON.parse(Deno.readTextFileSync(p)); out.push({ id: m[1], name: j.project.name, dur: j.dur || 0, pic: j.pic || "", at: mtime(p) }); } catch { /* can't be read */ } } } catch { /* none */ } return out.sort((a, b) => b.at - a.at).slice(0, 60); }
  /* mark: which window saves; from: the time of the state it began with. If another window has saved since then, nothing is written over: the page goes on as a copy (or,
     when it's just being closed and can't, the copy is made here: b.copy is its number). Without a project only how the edit was left is kept: that never counts as a change. */
  function save(b) {
    const p = b.project, id = p ? p.id : b.id; if (!okId(id) || p && (typeof p.clips !== "object" || !Array.isArray(p.tracks))) return { ok: false }; const f = editFile(id), was = readEdit(id), other = !!was && was.mark !== b.mark && was.changed !== b.from; Deno.mkdirSync(EDITS, { recursive: true });
    const pic = typeof b.pic === "string" && b.pic.length < 200_000 && b.pic.startsWith("data:image/") ? b.pic : was?.pic || ""; if (!p) { if (!was) return { ok: false }; if (other || was.older) return { ok: true, newer: other }; write(f, JSON.stringify({ ...was, view: b.view || was.view, pic })); return { ok: true, changed: was.changed }; }
    if (other) { if (!okId(b.copy)) return { ok: false, newer: true }; return { ...save({ ...b, copy: null, from: null, project: { ...p, id: b.copy, name: `${p.name} (2)` } }), id: b.copy }; }
    // the version before: at most a minute old while one works, and never a damaged one
    if (was && !was.older && Date.now() - mtime(beforeFile(id)) > 60_000) try { Deno.copyFileSync(f, beforeFile(id)); const now = new Date(); Deno.utimeSync(beforeFile(id), now, now); } catch { /* the disk is full: then without */ }
    const changed = Math.max(+b.changed || Date.now(), (was?.changed || 0) + 1); write(f, JSON.stringify({ v: 1, changed, mark: String(b.mark || "").slice(0, 40), dur: +b.dur || 0, view: b.view || null, pic, project: p })); return { ok: true, changed };
  }
  /* Deletes an edit, or takes it back. Nothing is ever written over by it: if another window went on with an edit that was deleted here, the one that's taken back stands
     beside it, and one that was deleted before under the same number stays among the deleted ones. A damaged file goes with the version before in its place. */
  function forget(id, back) { if (!okId(id)) return { ok: false }; const a = editFile(id), z = `${GONE}${SEP}${id}.json`, beside = (dir) => { for (let k = 2; ; k++) { const n = `${id.slice(0, 36)}-${k}`; if (!exists(`${dir}${SEP}${n}.json`) && !exists(beforeFile(n))) return n; } }; try { Deno.mkdirSync(GONE, { recursive: true });
    if (back) { if (!exists(a)) Deno.renameSync(z, a); else { const n = beside(EDITS), j = JSON.parse(Deno.readTextFileSync(z)); write(editFile(n), JSON.stringify({ ...j, project: { ...j.project, id: n, name: `${j.project.name} (2)` } })); rm(z); return { ok: true, id: n }; } }
    else { if (exists(beforeFile(id)) && (!exists(a) || readEdit(id)?.older)) Deno.renameSync(beforeFile(id), a); if (exists(z)) Deno.renameSync(z, `${GONE}${SEP}${beside(GONE)}.json`); Deno.renameSync(a, z); const now = new Date(); try { Deno.utimeSync(z, now, now); } catch { /* its time stays */ } rm(`${EDITS}${SEP}${id}.before.json`); } return { ok: true }; } catch { return { ok: false }; } }
  async function own(req, q) {   // a file that was dropped into the window: the project keeps a copy, because a page never learns where it came from
    const ext = (/\.([a-z0-9]{2,5})$/i.exec(q.get("name") || "") || [])[1]?.toLowerCase(); if (!ext || !/^(jpe?g|png|webp|gif|bmp|avif|mp4|m4v|mov|mkv|webm|avi|wmv|mts|m2ts|ts|3gp|mpg|mpeg|mp3|m4a|aac|wav|flac|ogg|opus|wma)$/.test(ext)) return json({ ok: false, message: "Loudbox can't edit this kind of file." }, 415);
    Deno.mkdirSync(OWN, { recursive: true }); const tmp = `${OWN}${SEP}.${crypto.randomUUID()}.tmp`; try { const f = await Deno.open(tmp, { create: true, write: true }), h = (await import("node:crypto")).createHash("sha256"); let n = 0; try { for await (const c of req.body) { h.update(c); n += c.length; for (let k = 0; k < c.length;) k += await f.write(c.subarray(k)); } } finally { f.close(); } if (!n) throw new Error("empty"); const id = `${h.digest("hex").slice(0, 16)}.${ext}`; if (exists(`${OWN}${SEP}${id}`)) rm(tmp); else Deno.renameSync(tmp, `${OWN}${SEP}${id}`); return json({ ok: true, id }); } catch (x) { rm(tmp); log(`studio, own file: ${x}`); return json({ ok: false, message: "The file couldn't be copied." }, 500); }
  }

  /* ---------- the finished file ---------- */
  // The page hands over plain pictures (yuv 4:2:0, exactly as they are to be), ffmpeg packs them. The sound is there first, as one file.
  const jobs = new Map();
  async function jobEnd(j, keep) { jobs.delete(j.id); clearInterval(j.watch); if (!keep) { await end(j.child); await sleep(150); rm(j.tmp); } rm(j.pcm); }
  async function out(what, req, q, body) {
    if (what === "begin") {
      const W = body.w | 0, H = body.h | 0, [rn, rd] = body.rate || []; if (!(W >= 16 && W <= 7680 && H >= 16 && H <= 7680 && !(W & 1) && !(H & 1) && rn > 0 && rn <= 240000 && rd > 0)) return json({ ok: false, message: "That size doesn't work." }, 400); Deno.mkdirSync(OUT, { recursive: true });
      const id = crypto.randomUUID().slice(0, 8), clean = String(body.name || "").replace(/[\u0000-\u001f\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim().slice(0, 100) || "Edit"; let name = `${clean}.mp4`; for (let k = 2; exists(`${OUT}${SEP}${name}`); k++) name = `${clean} ${k}.mp4`;
      const j = { id, W, H, rate: `${rn}/${rd}`, name, title: clean, crf: Math.max(8, Math.min(34, +body.crf || 19)), speed: /^(veryfast|fast|medium)$/.test(body.speed) ? body.speed : "fast", tmp: `${OUT}${SEP}.${id}.mp4`, pcm: `${OUT}${SEP}.${id}.pcm`, heard: 0, at: Date.now(), child: null, err: "", next: 0 }; jobs.set(id, j); try { Deno.removeSync(j.pcm); } catch { /* new */ }
      j.watch = setInterval(() => { if (Date.now() - j.at > 120_000) { log("studio: an unfinished video was given up"); jobEnd(j); } }, 10_000); return json({ ok: true, job: id, name });
    }
    if (what === "show") { const p = `${OUT}${SEP}${String(body.name || "").replace(/[\\/]/g, "")}`; if (exists(p)) reveal(p); return json({ ok: true }); }
    const j = jobs.get(q.get("job") || (body && body.job)); if (!j) return json({ ok: false, message: "This video isn't being made any more." }, 410); j.at = Date.now();
    if (what === "sound") { const b = new Uint8Array(await req.arrayBuffer()), f = await Deno.open(j.pcm, { create: true, append: true }); try { for (let k = 0; k < b.length;) k += await f.write(b.subarray(k)); } catch (e) { f.close(); await jobEnd(j); return json({ ok: false, message: /space/i.test(String(e)) ? "The disk is full." : "The video couldn't be written." }, 500); } f.close(); j.heard += b.length; return json({ ok: true }); }
    if (what === "pics") {
      if (!j.child) {
        const thr = String(Math.max(2, Math.min(12, Math.round((navigator.hardwareConcurrency || 8) * .5)))), pic = ["-f", "rawvideo", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-s", `${j.W}x${j.H}`, "-r", j.rate, "-i", "pipe:0"], snd = j.heard ? ["-f", "f32le", "-ar", "48000", "-ac", "2", "-i", j.pcm] : [];
        j.child = new Deno.Command(tool("ffmpeg.exe"), { args: ["-y", "-hide_banner", "-v", "error", ...pic, ...snd, "-map", "0:v", ...(j.heard ? ["-map", "1:a", "-af", "alimiter=limit=0.97:level=false:latency=1", "-c:a", "aac", "-b:a", "256k"] : []), "-c:v", "libx264", "-preset", j.speed, "-crf", String(j.crf), "-profile:v", "high", "-pix_fmt", "yuv420p", "-threads", thr, "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-metadata", `title=${j.title}`, "-movflags", "+faststart", j.tmp], stdin: "piped", stdout: "null", stderr: "piped" }).spawn(); j.in = j.child.stdin.getWriter(); (async () => { for await (const b of j.child.stderr) j.err = (j.err + text(b)).slice(-600); })().catch(() => {});
        if (WIN) new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-Command", `(Get-Process -Id ${j.child.pid}).PriorityClass='BelowNormal'`], stdin: "null", stdout: "null", stderr: "null" }).spawn().status.catch(() => {}); else new Deno.Command("renice", { args: ["-n", "8", "-p", String(j.child.pid)], stdin: "null", stdout: "null", stderr: "null" }).spawn().status.catch(() => {});
      }
      if (+q.get("n") !== j.next) return json({ ok: false, message: "A picture got lost on the way." }, 409); const one = j.W * j.H * 1.5; let part = 0;   // (written as it comes in, so a large picture never lies around twice)
      try { for await (const c of req.body) { await j.in.write(c); part += c.length; j.at = Date.now(); } } catch { await jobEnd(j); return json({ ok: false, message: /space/i.test(j.err) ? "The disk is full." : "The video couldn't be written." }, 500); }
      if (part % one) { await jobEnd(j); return json({ ok: false, message: "A picture got lost on the way." }, 409); } j.next += part / one; return json({ ok: true, next: j.next });
    }
    if (what === "end") {
      if (!j.child) { await jobEnd(j); return json({ ok: false, message: "There were no pictures." }, 409); } try { await j.in.close(); } catch { /* it ended by itself */ } const beat = setInterval(() => j.at = Date.now(), 5000), st = await j.child.status; clearInterval(beat);
      if (!st.success) { log(`studio, making a video: ${j.err.trim()}`); await jobEnd(j); return json({ ok: false, message: /space/i.test(j.err) ? "The disk is full." : "The video couldn't be made." }, 500); }
      let name = j.name; for (let k = 2; exists(`${OUT}${SEP}${name}`); k++) name = `${j.title} ${k}.mp4`; Deno.renameSync(j.tmp, `${OUT}${SEP}${name}`); await jobEnd(j, true); return json({ ok: true, name, size: Deno.statSync(`${OUT}${SEP}${name}`).size, pictures: j.next, id: `Loudbox edits/${name}` });
    }
    if (what === "stop") { await jobEnd(j); return json({ ok: true }); } return json({ error: "unknown" }, 404);
  }
  // pieces of videos that were being made when the computer or Loudbox went down
  try { for (const e of Deno.readDirSync(OUT)) if (/^\.[0-9a-f]{8}\.(mp4|pcm)$/.test(e.name)) rm(`${OUT}${SEP}${e.name}`); } catch { /* none */ } try { for (const e of Deno.readDirSync(OWN)) if (/^\..*\.tmp$/.test(e.name)) rm(`${OWN}${SEP}${e.name}`); } catch { /* none */ }

  const bin = (b) => new Response(b, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
  return async function api(req, path) {
    const what = path.slice(12), q = new URL(req.url).searchParams;   // "/api/studio/" is gone
    if (what === "own" && req.method === "POST") return await own(req, q); if (what === "out/sound" || what === "out/pics") return await out(what.slice(4), req, q);
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {}; if (what.startsWith("out/")) return await out(what.slice(4), req, q, body);
    if (what === "media") { const e = await lookAt(q.get("at"), q.get("id")); if (!e) return json({ ok: false }, 404); const { file: _f, ...o } = e; return json({ ok: true, ...o }); }
    if (what === "index") { const e = await lookAt(q.get("at"), q.get("id")); return e && e.n ? bin(await Deno.readFile(`${CACHE}${SEP}${e.key}.idx`)) : json({ ok: false }, 404); }
    if (what === "want") return json(await want(body.list));
    if (what === "piece") { const e = await lookAt(q.get("at"), q.get("id")), f = e && pieceFile(e, q.get("k") | 0, q.get("kind")); if (!f || !exists(f)) return json({ ok: false }, 404); const now = new Date(); Deno.utime(f, now, now).catch(() => {}); return bin(await Deno.readFile(f)); }
    if (what === "sound") return await sound(q, req); if (what === "wave") return await wave(q);
    if (what === "edits") return json({ ok: true, ...edits() }); if (what === "gone") return json({ ok: true, list: gone() }); if (what === "edit") { const e = okId(q.get("id")) && readEdit(q.get("id")); return e ? json({ ok: true, ...e }) : json({ ok: false }, 404); }
    if (what === "save") return json(save(body)); if (what === "forget") return json(forget(body.id, body.back)); if (what === "bye") { wants = []; return json({ ok: true }); }
    return json({ error: "unknown" }, 404);
  };
}
