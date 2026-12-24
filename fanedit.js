/* fanedit.js: your films and shows, cut to the song that's playing (loaded by index.html when "Cut it to the music" is opened, see
   "cut to the music" there). Nothing here knows the player: index.html hands over the song's beat map and the shots the helper found
   in the videos, and this file is the director and the cutting room.
     const f = Fanedit.create({ box, clock: now => seconds of the song as you hear them, playing: () => bool, reduced, piece: (id, t, d) => a
                                promise of an address for a few seconds of a video Edge can't open, frame: (now, canvas) => after every picture })
     f.shots([{ id, url, needs, dur, shots, talk, skip }])   what can be shown; call again whenever more is known
     f.song({ title, artist, map, dur, mood: [r, g, b], title: bool })   a new edit; f.map(map) when the beat map came later
     f.mood([r, g, b])  f.again()  f.stats()  f.destroy()
   How it cuts. The song is laid out first: phrases of four bars, each calm, moving or loud by the song's own measure. Calm phrases get
   long shots that dissolve, moving ones a cut a bar, loud ones a cut every beat or two. Before a drop the cuts get shorter and
   shorter, the last beat holds its breath, and the drop itself lands on the picture with the most movement. Then every cut gets its
   shot: one that moves as much as the music does, close in brightness and color to the one before (or far from it, on a drop), not
   shown yet in this song, sometimes going back to a place that was there before.
   Several silent <video> elements take turns. The next shots already stand on their first picture, the next one is already rolling
   when its beat comes, so a cut is only a change of which picture is drawn. A shot that isn't ready is left out and the one on
   screen stays. Everything goes through one shader: the grade (contrast curve, the song's color in highlights and shadows), halation
   around bright things, grain, the bars, the flash on a drop and the opening title. */
const Fanedit = (() => {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mixN = (a, b, t) => a + (b - a) * t, ease = u => u * u * (3 - 2 * u);
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lastLE = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const near = (a, t) => { const i = lastLE(a, t); let b = -1, d = 1e9; for (const j of [i, i + 1]) if (j >= 0 && j < a.length && Math.abs(a[j] - t) < d) { d = Math.abs(a[j] - t); b = j; } return [b, d]; };
  const POOL = 6, PRE = .1, MARGIN = .17, CALM = 0, MOVING = 1, LOUD = 2;

  /* ---------- the plan: where the cuts of this song are ---------- */
  function grid(map, dur, R) {
    const out = [], put = (t, o) => out.push(Object.assign({ t, tier: MOVING, e: .5 }, o));
    let B = map && map.beats && map.beats.length >= 8 ? Array.from(map.beats) : null;
    if (!B || !(dur > 0)) {   // no map (yet): a cut every few seconds, so there is always a picture
      for (let t = 0; t < (dur || 36000); t += 2.2 + R() * 1.4) { put(t, { free: true }); if (out.length > 4000) break; }
      return lens(out, dur || out[out.length - 1].t + 3);
    }
    const gaps = B.slice(1).map((b, i) => b - B[i]).sort((a, b) => a - b); let per = gaps[gaps.length >> 1] || .5;
    while (B[0] > per * .8) B.unshift(B[0] - per); while (B[B.length - 1] < dur - per * 1.2) B.push(B[B.length - 1] + per);
    const kick = t => { const [i, d] = near(map.kicks, t); return i >= 0 && d < .07 ? map.kstr[i] : 0; };
    if (per < .34) {   // very fast songs are counted in half time, on the stronger half
      let s = [0, 0]; B.forEach((b, i) => { s[i & 1] += kick(b); }); const p = s[1] > s[0] ? 1 : 0; B = B.filter((b, i) => (i & 1) === p); per *= 2;
    }
    const n = B.length, E = t => map.sect[clamp(Math.round(t / map.hopS), 0, map.n - 1)] || 0;
    // every drop sits on a beat; that beat moves to where the drop really is
    const dropAt = new Set(); for (const d of map.drops || []) { const [i, dd] = near(B, d); if (i > 0 && dd < per * .6) { B[i] = d; dropAt.add(i); } }
    // where the bars begin: on the beats with the strongest kicks, and so that the drops open a bar
    let phase = 0; { const s = [0, 0, 0, 0]; B.forEach((b, i) => { s[i & 3] += kick(b); }); for (const i of dropAt) s[i & 3] += n / 40 + 2; phase = s.indexOf(Math.max(...s)); }
    // phrases of four bars, each calm, moving or loud: by how loud it is and by where it stands among the song's own phrases, so only
    // the loudest third of a song is cut fast, however loud the whole song is
    const ph = []; for (let a = phase - 16; a < n; a += 16) { const i0 = Math.max(0, a), i1 = Math.min(n, a + 16); if (i1 <= i0) continue; let e = 0; for (let i = i0; i < i1; i++) e += E(B[i]); ph.push({ a: i0, b: i1, e: e / (i1 - i0) }); }
    const rank = ph.map(p => p.e).sort((x, y) => x - y); ph.forEach(p => { const r = rank.length > 1 ? lastLE(rank, p.e) / (rank.length - 1) : .5, s = p.e * .4 + r * .6; p.s = s; p.tier = p.e < .2 || s < .3 ? CALM : s < .74 || p.e < .45 ? MOVING : LOUD; });
    ph.forEach((p, k) => { p.bridge = p.tier === CALM && k > 0 && ph.slice(0, k).some(q => q.tier === LOUD); });
    const cut = new Map(), mark = (i, o) => { if (i >= 0 && i < n - .4) cut.set(i, Object.assign(cut.get(i) || {}, o)); };
    for (const p of ph) {
      for (let bar = p.a; bar < p.b; bar += 4) {
        const k = (bar - p.a) >> 2, o = { tier: p.tier, e: p.e, bridge: p.bridge };
        if (p.tier === CALM) { if (k % 2 === 0 && (p.e > .12 || k === 0)) mark(bar, o); }
        else if (p.tier === MOVING) { mark(bar, o); if (R() < .22) mark(bar + 2, o); }
        else { const r = R(), pat = p.s > .9 && r < .2 ? [0, 1, 2, 3] : r < .5 ? [0, 2] : r < .68 ? [0, 2, 3] : r < .84 ? [0, 1, 2] : r < .93 ? [0] : [0, 1, 2, 3]; for (const j of pat) mark(bar + j, o); }
      }
    }
    // towards a drop: 2, 2, 1, 1, a half, a half, then one beat held; on the drop and after it, every beat
    for (const d of dropAt) {
      for (const k of [...cut.keys()]) if (k > d - 8.01 && k < d + 4) cut.delete(k);
      const e = E(B[d] + 1), o = { tier: LOUD, e, build: true };
      for (const j of [8, 6, 4, 3, 2, 1.5]) if (d - j >= 0) mark(d - j, o); mark(d - 1, Object.assign({ hold: true }, o));
      mark(d, { tier: LOUD, e, drop: true }); for (const j of [1, 2, 3, 4, 6]) mark(d + j, { tier: LOUD, e, after: true });
    }
    const at = i => { const a = Math.floor(i), f = i - a; return f && a + 1 < n ? mixN(B[a], B[a + 1], f) : B[a]; };
    for (const k of [...cut.keys()].sort((x, y) => x - y)) put(at(k), Object.assign(cut.get(k), { beat: k }));
    // the opening belongs to the title: one shot until the first bar after three seconds
    const first = out.findIndex(x => x.t >= 3 || x.drop); out.splice(0, first < 0 ? out.length : first); if (!out.length || out[0].t > .05) out.unshift({ t: 0, tier: out.length ? Math.min(out[0].tier, MOVING) : CALM, e: E(.5), open: true });
    for (let i = out.length - 1; i > 0; i--) if (out[i].t - out[i - 1].t < .19 && !out[i].drop) out.splice(i, 1);
    return lens(out, dur, per);
  }
  function lens(out, dur, per) {
    out.forEach((x, i) => { x.len = (i + 1 < out.length ? out[i + 1].t : Math.max(dur, x.t + 1)) - x.t; x.per = per || .5; });
    // two calm shots in a row melt into each other
    out.forEach((x, i) => { const p = out[i - 1]; x.lead = PRE; x.tail = 0; if (p && x.tier === CALM && p.tier === CALM && x.len > 2.4 && p.len > 2.4 && !x.drop) { x.mix = Math.min(1.4, x.len * .3, p.len * .3); x.lead = PRE + x.mix / 2; p.tail = x.mix / 2; } });
    return out;
  }

  /* ---------- the picture ---------- */
  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FS = `precision mediump float;
uniform sampler2D A, B, T, G; uniform vec2 res, goff; uniform vec4 fa, fb; uniform vec3 hi, sh;
uniform float band, mixv, flash, burn, dim, sat, grain, gsize, titleA, fade, hal, split;
varying vec2 v; const vec3 LUM = vec3(.299, .587, .114);
vec3 pick(vec2 uv){ vec3 a = texture2D(A, (uv - .5) * fa.xy + .5 + fa.zw).rgb; if (mixv > .002) a = mix(a, texture2D(B, (uv - .5) * fb.xy + .5 + fb.zw).rgb, mixv); return a; }
void main(){
  vec2 uv = vec2(v.x, (v.y - .5) / band + .5); float asp = res.x / (res.y * band);
  vec3 c = pick(uv);
  if (split > .0005) { vec2 d = (uv - .5) * split; c.r = pick(uv - d).r; c.b = pick(uv + d).b; }
  // halation: light that went through the film, came back off its base and exposed it once more, in red
  vec3 h = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .39, r = mod(float(i), 2.) < .5 ? .011 : .0052; vec3 s = pick(uv + vec2(cos(a), sin(a) * asp) * r); h += s * smoothstep(.6, .95, dot(s, LUM)); }
  c += h * .125 * vec3(1., .33, .12) * hal;
  c *= dim; float l = dot(c, LUM);
  c = mix(vec3(l), c, sat);
  c = clamp(c, 0., 1.); c = mix(c, c * c * (3. - 2. * c), .6);
  l = dot(c, LUM);
  c = c * mix(vec3(1.), hi, smoothstep(.3, 1., l) * .55) + sh * (1. - smoothstep(0., .55, l)) * .075;
  c = c * .972 + sh * .028;
  vec2 q = (v - .5) * vec2(1., band); c *= 1. - .42 * smoothstep(.25, .78, length(q * vec2(1., asp * .62)));
  // the drop: a frame or two burned by too much light (the picture stays in it), not a white card
  c = c * (1. + burn * 2.) + burn * vec3(.2, .09, .03) + flash * vec3(.34, .31, .27); c *= fade;
  vec4 tt = texture2D(T, v); c *= 1. - .5 * tt.a * titleA; c = mix(c, vec3(.965, .945, .9), tt.g * tt.a * titleA);
  float g = texture2D(G, gl_FragCoord.xy / (256. * gsize) + goff).r - .5; l = dot(c, LUM); c += g * grain * (.55 + .9 * (1. - abs(l * 2. - 1.)));
  float inb = smoothstep(band * .5 + 1.5 / res.y, band * .5, abs(v.y - .5));
  gl_FragColor = vec4(c * inb, 1.);
}`;

  function create(o) {
    const box = o.box, cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default' });
    if (!gl) return null;
    cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let prog; try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link'); } catch (e) { console.warn('Loudbox, cut to the music: ' + e.message); cv.remove(); return null; }
    gl.useProgram(prog); const U = {}; for (const k of ['A', 'B', 'T', 'res', 'fa', 'fb', 'hi', 'sh', 'band', 'mixv', 'G', 'goff', 'gsize', 'flash', 'burn', 'dim', 'sat', 'grain', 'titleA', 'fade', 'hal', 'split']) U[k] = gl.getUniformLocation(prog, k);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; };
    const texs = [tex(0), tex(1), tex(2), tex(3)]; gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.T, 2); gl.uniform1i(U.G, 3);
    { const N = 256, a = new Float32Array(N * N), px = new Uint8Array(N * N * 4), Rg = rng(99); for (let i = 0; i < N * N; i++) a[i] = (Rg() + Rg() + Rg() + Rg() - 2) * .5;   // the grain: noise with a bell shape, a little soft
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = a[y * N + x] * .62 + (a[y * N + (x + 1) % N] + a[(y + 1) % N * N + x] + a[y * N + (x + N - 1) % N] + a[(y + N - 1) % N * N + x]) * .19, i = (y * N + x) * 4; px[i] = px[i + 1] = px[i + 2] = clamp(128 + v * 150, 0, 255); px[i + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); let grainAt = 0, gx = 0, gy = 0;
    let lost = false; const onLost = e => { e.preventDefault(); lost = true; if (o.fail) o.fail(); }; cv.addEventListener('webglcontextlost', onLost);

    // ---- the videos that take turns ----
    const slots = Array.from({ length: POOL }, (_, k) => { const el = document.createElement('video'); el.muted = true; el.defaultMuted = true; el.volume = 0; el.playsInline = true; el.preload = 'auto'; el.disablePictureInPicture = true; const s = { k, el, src: '', item: null, ready: false, rolling: false, base: 0, want: 0, since: 0, tok: 0, blob: '', busy: false }; el.addEventListener('error', () => { if (s.item && el.getAttribute('src')) failed(s, 'error'); }); return s; });
    let files = [], pool = [], song = null, items = [], ix = -1, cur = null, old = null, raf = 0, last = 0, tPrev = -1, t0 = 0, seed = (Date.now() ^ Math.random() * 1e9) | 0, R = rng(seed), W = 0, H = 0, band = 1, hasPic = false, picAt = 0, pieceBusy = 0, dead = false, hidden = document.hidden, cutN = 0, drawn = 0;
    const used = new Map(), pieces = new Map(), bad = new Set(), hist = [], st = { cuts: [], due: 0, missed: 0, frames: 0, late: 0, worst: 0, opened: 0, failed: 0, gaps: [] };

    function size() {
      const w = box.clientWidth || 1, h = box.clientHeight || 1, k = Math.min(window.devicePixelRatio || 1, 1920 / w, 1.5); W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); titleDraw(); }
      band = Math.min(1, (W / 2.35) / H);
    }
    const ro = new ResizeObserver(size); ro.observe(box);

    // the opening title, set like in a cinema: the name wide and calm in the middle, the artist small under it
    function titleDraw() {
      if (lost) return; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
      if (song && song.title && song.showTitle) {
        const fam = getComputedStyle(box).fontFamily || 'sans-serif', words = song.title.toUpperCase().split(/\s+/).filter(Boolean), bh = H * band, top = Math.round(bh * .082); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
        const wide = (tx, px) => { g.font = `600 ${px}px ${fam}`; g.letterSpacing = (px * .3).toFixed(1) + 'px'; return g.measureText(tx).width; };
        // a long name takes two or three lines of about the same length instead of getting tiny
        const split = n => { const all = words.join(' ').length, out = []; let line = ''; for (const w of words) { if (line && out.length < n - 1 && (line + ' ' + w).length > all / n + 3) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } out.push(line); return out; };
        let lines = [words.join(' ')], px = top; for (let n = 1; n <= 3; n++) { lines = split(n); px = Math.round(top * [1, .8, .62][n - 1]); while (px > 12 && Math.max(...lines.map(l => wide(l, px))) > W * .8) px -= 1; if (px >= top * [.72, .6, 0][n - 1]) break; }
        const lh = px * 1.42, y0 = H / 2 + px * .18 - (lines.length - 1) * lh / 2, p2 = Math.max(11, Math.round(Math.max(px, top * .7) * .3));
        // twice: first soft and red (the shader darkens the picture there, so the name can be read over anything), then the letters
        for (const soft of [true, false]) { g.filter = soft ? `blur(${Math.round(px * .45)}px)` : 'none'; g.fillStyle = soft ? '#f00' : '#fff'; g.globalAlpha = 1; wide('', px); lines.forEach((l, i) => g.fillText(l, W / 2 + px * .15, y0 + i * lh));
          if (song.artist) { g.font = `500 ${p2}px ${fam}`; g.letterSpacing = (p2 * .42).toFixed(1) + 'px'; g.globalAlpha = soft ? 1 : .86; g.fillText(song.artist.toUpperCase(), W / 2 + p2 * .21, y0 + (lines.length - 1) * lh + p2 * 2.7, W * .8); } }
        g.filter = 'none';
      }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texs[2]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }

    // ---- which shots there are ----
    function setShots(list) {
      const was = new Map(files.map(f => [f.id, f])); files = list.map(f => { const w = was.get(f.id); return Object.assign(w && w.url === f.url ? w : { strikes: 0, dead: false }, f); }); pool = [];
      files.forEach((f, fi) => { if (f.dead) return; const talk = f.talk || [], skip = f.skip || [];
        for (const s of f.shots || []) { const a = s[0], b = s[0] + s[1]; if (s[1] < .9 || bad.has(f.id + '@' + a) || skip.some(x => a < x[1] && b > x[0])) continue; let sp = 0; for (const x of talk) sp += Math.max(0, Math.min(b, x[1]) - Math.max(a, x[0]));
          pool.push({ f: fi, id: f.id + '@' + s[0], t: a, len: s[1], mv: Math.sqrt(s[2]), peak: s[3], l: s[4], r: s[5], g: s[6], b: s[7], cl: s[8], sp: clamp(sp / s[1], 0, 1) }); } });
    }

    // ---- the shot for a cut ----
    function rates(it) {   // how fast the shot runs: [speed at its start, speed later, when "later" begins (0 to 1)]
      if (it.hold) return [.14, .14, 0]; if (it.drop) return o.reduced ? [1, 1, 0] : [1.7, 1, .3];
      if (it.tier === CALM) return it.bridge ? [.5, .5, 0] : [.72, .72, 0]; if (it.tier === MOVING) return it.len > 1.6 && it.r1 < .3 && !o.reduced ? [1.8, .7, .42] : [.92, .92, 0];
      return it.len > 1.1 && it.r1 < .22 && !o.reduced ? [2, .85, .4] : [1.06, 1.06, 0];
    }
    const need = it => { const [a, b, u] = it.rate; return it.len * (u ? u * (a + b) / 2 + (1 - u) * b : a) + it.lead * a + it.tail * b; };
    function choose(it, prevShot) {
      if (!pool.length) return false; it.r1 = it.r1 == null ? R() : it.r1; it.rate = rates(it); const want = need(it) + .08, target = it.drop ? 1 : it.hold ? .5 : it.tier === CALM ? .18 : it.tier === MOVING ? .42 : .7, p = prevShot, recent = hist.slice(-3), n = hist.length;
      let best = null, bs = -1e9;
      for (const s of pool) {
        const f = files[s.f]; if (f.dead || bad.has(s.id)) continue; const room = s.len - 2 * MARGIN; let k = 0, slow = 1;
        if (room < want) { slow = room / want; if (slow < .45) continue; k -= (1 - slow) * 5; }
        const u = used.get(s.id); if (u) { k -= u.song === cutN ? (room > want * 2.4 && u.n < 2 ? 2.2 : 7) : 1.2; k -= Math.max(0, 2 - (n - u.at) * .1); }
        k -= Math.abs(s.mv - target) * 2.2;
        if (p) { const dl = s.l - p.l, dc = Math.abs(s.r - p.r) + Math.abs(s.g - p.g) + Math.abs(s.b - p.b);
          if (it.drop) k += clamp(dl, -.3, .4) * 2 + s.cl * .5; else if (it.tier === LOUD) k -= Math.abs(dl) * .5 + dc * .25; else k -= Math.abs(dl) * 1.5 + dc * .8;
          const same = s.f === p.f; if (it.tier === LOUD) k -= same ? .25 : 0; else if (same && Math.abs(s.t - p.t) < 40) k += .45; }
        if (it.tier === LOUD) k -= s.sp * .7; if (it.open) k -= s.cl * .5 + s.sp * .4 - (s.len > 5 ? .4 : 0);
        // going back to somebody or some place from before
        if (it.tier !== LOUD && !u) for (const h of hist) { if (h.f === s.f && Math.abs(h.t - s.t) < 25 && !recent.includes(h) && n - h.at > 5 && Math.abs(h.r - s.r) + Math.abs(h.g - s.g) + Math.abs(h.b - s.b) < .1) { k += .7; break; } }
        k += (R() - .5) * 1.1;
        if (k > bs) { bs = k; best = s; }
      }
      if (!best) return false; const s = best, room = s.len - 2 * MARGIN, src = Math.min(want, room), u = used.get(s.id);
      if (room < want) { const q = room / want; it.rate = [it.rate[0] * q, it.rate[1] * q, it.rate[2]]; }
      // where in the shot: around the moment it moves most, or a part that wasn't shown yet
      let a = s.t + MARGIN + it.lead * it.rate[0] + clamp(s.peak * s.len - src * (it.tier === CALM ? .3 : .5) - MARGIN, 0, room - src); if (u && u.song === cutN) a = s.t + MARGIN + it.lead * it.rate[0] + ((u.a - s.t - MARGIN + src + (room - src) * .5) % Math.max(.01, room - src));
      it.shot = s; it.in = a; it.out = s.t + s.len - MARGIN * .5; took(it); return true;
    }
    function took(it) { const s = it.shot, u = used.get(s.id) || { n: 0 }; u.n++; u.at = hist.length; u.a = it.in; u.song = cutN; used.set(s.id, u); hist.push({ f: s.f, t: s.t, r: s.r, g: s.g, b: s.b, at: hist.length }); if (hist.length > 400) hist.splice(0, 100); if (used.size > 6000) used.clear(); }

    // ---- getting a shot ready ----
    function release(s) { s.tok++; s.item = null; s.ready = s.rolling = false; try { s.el.pause(); } catch (e) {} }
    function failed(s, why) {
      const it = s.item; if (!it) return; st.failed++; const f = files[it.shot.f]; bad.add(it.shot.id); if (bad.size > 3000) bad.clear(); if (f && ++f.strikes >= 3) { f.dead = true; pool = pool.filter(x => files[x.f] !== f); }
      it.shot = null; it.slot = null; release(s); if (s.blob) { const p = pieces.get(s.blob); if (p) { URL.revokeObjectURL(p.url); pieces.delete(s.blob); } s.blob = ''; } s.src = ''; s.el.removeAttribute('src'); try { s.el.load(); } catch (e) {}
    }
    function prepare(s, it, now) {
      const f = files[it.shot.f], el = s.el, at = Math.max(0, it.in - it.lead * it.rate[0]), tok = ++s.tok; s.item = it; it.slot = s; s.ready = s.rolling = false; s.since = now;
      el.pause();
      if (f.needs) {   // Edge can't open this one: the helper hands over the shot (of a long one, just these seconds) as a small video, kept for a while
        const sh = it.shot, whole = sh.len <= 14, a = whole ? Math.max(0, sh.t - .04) : at, d = whole ? sh.len + .04 : need(it) + .7, key = f.id + '@' + a.toFixed(2), put = p => { s.blob = key; s.src = p.url; s.base = a; s.want = at - a; el.src = p.url; try { el.currentTime = s.want; } catch (e) {} el.playbackRate = clamp(it.rate[0], .07, 4); s.since = performance.now(); };
        const have = pieces.get(key); if (have) { pieces.delete(key); pieces.set(key, have); put(have); return; }
        s.base = a; s.want = at - a; s.src = ''; s.blob = ''; pieceBusy++; s.busy = true;
        Promise.resolve(o.piece ? o.piece(f.id, a, d) : null).then(url => { pieceBusy--; s.busy = false; if (dead) { if (url) URL.revokeObjectURL(url); return; } if (!url) { if (s.tok === tok) failed(s, 'piece'); return; }
          const p = { url }; pieces.set(key, p); for (const [k, q] of pieces) { if (pieces.size <= 14) break; if (!slots.some(x => x.blob === k)) { URL.revokeObjectURL(q.url); pieces.delete(k); } }
          if (s.tok === tok) put(p); }, () => { pieceBusy--; s.busy = false; if (s.tok === tok) failed(s, 'piece'); });
        return;
      }
      s.blob = '';
      if (s.src !== f.url) { s.src = f.url; el.src = f.url; }
      s.base = 0; s.want = at; try { el.currentTime = at; } catch (e) {} el.playbackRate = clamp(it.rate[0], .07, 4);
    }
    const isReady = s => { const el = s.el; return !s.busy && !el.seeking && el.readyState >= 2 && Math.abs(el.currentTime - s.want) < .5 + (s.rolling ? 2 : 0); };
    function reach(t, now) {   // shots for the cuts that come next, as far as there are free videos
      let prev = cur ? cur.shot : null; const want = [], me = items[ix], nx = items[ix + 1];
      if (me && me !== cur && (!cur || cur.stale) && (!nx || nx.t - t > .7)) want.push(me);   // the cut we are in only needs a shot when nothing of this song is showing
      for (let i = ix + 1; i < items.length && want.length < POOL - 2; i++) { const it = items[i]; if (it.t - t > 9 && want.length >= 2) break; if (it.t - t > .05) want.push(it); }
      for (const it of want) {
        if (!it.shot && !choose(it, prev)) break;
        if (!it.slot) { if (files[it.shot.f].needs && pieceBusy >= 2 && !pieces.has(files[it.shot.f].id + '@' + Math.max(0, it.shot.t - .04).toFixed(2))) break; const free = slots.filter(s => !s.item && s !== (cur && cur.slot) && s !== (old && old.slot)); if (!free.length) break; prepare(free.find(s => s.src === files[it.shot.f].url) || free.find(s => !s.src) || free[0], it, now); }
        prev = it.shot;
      }
      for (const s of slots) if (s.item && !s.ready && !s.rolling) { if (isReady(s)) s.ready = true; else if (now - s.since > 5000 && !s.busy) failed(s, 'slow'); }
    }

    // ---- a new song, a jump, a new start ----
    function lay(map) { if (!song) return; song.map = map || null; items = grid(song.map, song.dur, R); ix = -1; tPrev = -1; if (cur) cur.stale = true; for (const s of slots) if (s.item && s.item !== cur) { s.item.slot = null; release(s); } }
    function setSong(sg) {
      cutN++; song = Object.assign({ showTitle: true }, sg); t0 = performance.now(); R = rng(seed += 7919); lay(sg.map);
      tone(sg.mood); titleDraw();
    }
    // the song's color: in the highlights as it is, in the shadows its opposite (a gray cover gives the old warm and teal)
    function tone(m) { if (!song) return; m = m || [.9, .6, .4]; const mx = Math.max(m[0], m[1], m[2], .01), mn = Math.min(m[0], m[1], m[2]), c = mx - mn < .08 * mx ? [1, .78, .56] : m.map(v => v / mx); song.hi = c.map(v => mixN(1, v, .42)); song.sh = c.map(v => mixN(.5, 1 - v * .8, .9)); }
    function seat(t) {   // after a jump: the cut we are in, and nothing prepared for the old place
      ix = lastLE(items.map(x => x.t), t); if (cur && cur !== items[ix]) cur.stale = true; for (const s of slots) if (s.item && s.item !== cur && s.item !== (old && old.item)) { s.item.slot = null; if (s.item.t < t - .05) s.item.shot = null; release(s); }
    }

    // ---- one picture ----
    function show(it, t, now, kind) {
      if (old && old.slot !== it.slot) { release(old.slot); old = null; }
      if (cur && cur.slot && cur.slot !== it.slot) { if (it.mix && kind === 'cut') old = { slot: cur.slot, item: cur, until: it.t + it.mix / 2 }; else release(cur.slot); }
      cur = it; it.shownAt = t; const s = it.slot; files[it.shot.f].strikes = 0; if (!s.rolling && o.playing()) { s.rolling = true; const p = s.el.play(); if (p && p.catch) p.catch(() => {}); }
      if (!hasPic) { hasPic = true; picAt = now; }
      if (kind === 'cut') { const m = song.map, bt = m && m.beats ? near(m.beats, it.t)[1] : null; st.cuts.push({ t: +it.t.toFixed(3), ms: +((t - it.t) * 1000).toFixed(1), beat: it.beat, off: bt == null ? null : +(bt * 1000).toFixed(1), tier: it.tier, len: +it.len.toFixed(2), kind: it.drop ? 'drop' : it.hold ? 'hold' : it.mix ? 'dissolve' : 'cut', shot: it.shot.id, ready: s.el.readyState, pos: +(s.el.currentTime + s.base - it.in).toFixed(3) }); if (st.cuts.length > 5000) st.cuts.splice(0, 1000); } else st.opened++;
    }
    function frame(now) {
      raf = requestAnimationFrame(frame); if (lost || dead) return;
      const dt = last ? now - last : 16.7; last = now; st.frames++; if (dt > 34) { st.late++; st.worst = Math.max(st.worst, dt); if (st.gaps.length < 200) st.gaps.push(+dt.toFixed(0)); }
      if (!W) size(); let cutNow = false; const playing = o.playing(), t = song ? o.clock(now) : 0, half = Math.min(.012, dt / 2000);
      if (song && items.length) {
        if (tPrev < 0 || t < tPrev - .08 || t > tPrev + .6) seat(t); tPrev = t;
        reach(t, now);
        let nx = items[ix + 1];
        // the cut we are in has no picture yet (the start, a jump, a shot that failed): it comes as soon as it stands
        const me = items[ix]; if (me && me !== cur && me.slot && me.slot.ready && (!cur || cur.stale)) { show(me, t, now, 'open'); cutNow = true; }
        // the next shot starts to roll a moment before its beat, so it is already moving when it's seen
        if (nx && nx.slot && nx.slot.ready && !nx.slot.rolling && playing && t >= nx.t - nx.lead) { nx.slot.rolling = true; const p = nx.slot.el.play(); if (p && p.catch) p.catch(() => {}); }
        while (nx && t >= nx.t - half) {
          cutNow = true; ix++; st.due++; if (nx.slot && (nx.slot.ready || nx.slot.rolling) && nx.slot.el.readyState >= 2) show(nx, t, now, t - nx.t < .25 ? 'cut' : 'open'); else { st.missed++; if (nx.slot) { const s = nx.slot; nx.slot = null; nx.shot = null; release(s); } if (cur && !cur.stale) cur.len += nx.len; if (nx.len > 2.6 && !nx.again) { const m = song.map, bi = m && m.beats ? lastLE(m.beats, t + 1.1) + 1 : -1, at = bi > 0 && bi < m.beats.length ? m.beats[bi] : t + 1.2; if (nx.t + nx.len - at > 1.2) { const re = Object.assign({}, nx, { t: at, len: nx.t + nx.len - at, again: true, mix: 0, lead: PRE, drop: false, hold: false, shot: null, slot: null }); if (cur && !cur.stale) cur.len -= re.len; items.splice(ix + 1, 0, re); } } }
          nx = items[ix + 1];
        }
        if (old && t >= old.until) { release(old.slot); old = null; }
      }
      // how fast each video runs, and that none of them runs out of its shot
      for (const s of slots) { const it = s.item, el = s.el; if (!it || !s.rolling) continue; if (!playing || hidden) { if (!el.paused) el.pause(); continue; } if (el.paused && !el.ended) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
        const u = clamp((t - it.t) / it.len, 0, 1), [a, b, k] = it.rate; let r = k ? (u < k ? mixN(a, b, ease(u / k)) : b) : a; const left = it.out - (el.currentTime + s.base), time = it.stale ? 1 : it.t + it.len + it.tail - t;
        if (left < r * Math.max(.05, time)) r = Math.max(.07, left / Math.max(.05, time)); r = clamp(r, .07, 4); if (Math.abs(el.playbackRate - r) > .02) el.playbackRate = r; }
      // a screen that shows 144 or 240 pictures a second gets 60 of them drawn; a cut is drawn at once
      if (cutNow || now - drawn > 15.4) { drawn = now; draw(now, t, playing); if (o.frame) o.frame(now, cv); }
    }
    const fit = (el, z) => { const va = (el.videoWidth || 16) / (el.videoHeight || 9), ba = W / (H * band); return va > ba ? [ba / va / z, 1 / z] : [1 / z, va / ba / z]; };
    function draw(now, t, playing) {
      const it = cur, s = it && it.slot, m = song && song.map, tt = (now - t0) / 1000; let zoom = 1, dim = 1, flash = 0, burn = 0, mixv = 0, split = 0, fb = [1, 1];
      if (it && s && s.el.readyState >= 2) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[0]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.el); } catch (e) {}
        const u = clamp((t - it.t) / it.len, 0, 1), since = t - it.t;
        if (!o.reduced) {
          zoom += it.hold ? .1 * u * u : it.tier === LOUD ? .012 : (it.r1 < .5 ? u : 1 - u) * .04;
          if (it.drop) { zoom += .15 * Math.exp(-since / .26); flash = Math.exp(-since / .07); burn = Math.exp(-since / .22); split = .02 * Math.exp(-since / .3); }
          else if (it.tier === LOUD && !it.hold) zoom += .022 * Math.exp(-since / .11);
          // a step closer on every hard snare of a loud shot
          if (m && it.tier === LOUD && !it.hold && it.len > it.per * 1.6) { let k = 0; for (let i = lastLE(m.snares, t); i >= 0 && m.snares[i] > it.t + .12 && k < 3; i--) if (m.sstr[i] > .55) { zoom += .05 + .035 * Math.exp(-(t - m.snares[i]) / .16); k++; } }
          if (m && it.tier !== CALM) { const i = lastLE(m.kicks, t); if (i >= 0) dim += .05 * m.kstr[i] * Math.exp(-(t - m.kicks[i]) / .1); }
        }
        if (it.hold) dim *= 1 - .38 * u;
        if (old && old.slot.el.readyState >= 2 && it.mix) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, old.slot.el); } catch (e) {} mixv = 1 - ease(clamp((t - (it.t - it.mix / 2)) / it.mix, 0, 1)); fb = fit(old.slot.el, old.item.z || 1); }
        it.z = zoom; const f = fit(s.el, zoom); gl.uniform4f(U.fa, f[0], f[1], 0, 0);
      }
      // a dissolve begins before its beat: the coming shot shows through the one on screen
      const nx = items[ix + 1]; if (it && nx && nx.mix && nx.slot && nx.slot.rolling && nx.slot.el.readyState >= 2 && t > nx.t - nx.mix / 2) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nx.slot.el); } catch (e) {} mixv = ease(clamp((t - (nx.t - nx.mix / 2)) / nx.mix, 0, 1)); fb = fit(nx.slot.el, o.reduced || nx.r1 < .5 ? 1 : 1.04); }
      const ta = song && song.showTitle ? ease(clamp((tt - .35) / 1.1, 0, 1)) * (1 - ease(clamp((tt - 4.6) / 1.2, 0, 1))) : 0, fade = hasPic ? ease(clamp((now - picAt) / 900, 0, 1)) : 0;
      gl.uniform4f(U.fb, fb[0], fb[1], 0, 0); gl.uniform2f(U.res, W, H); gl.uniform1f(U.band, band); gl.uniform1f(U.mixv, mixv); if (playing && now - grainAt > 41) { grainAt = now; gx = Math.random(); gy = Math.random(); } gl.uniform2f(U.goff, gx, gy); gl.uniform1f(U.gsize, Math.max(1, W / 1500)); gl.uniform1f(U.flash, flash); gl.uniform1f(U.burn, burn); gl.uniform1f(U.split, split);
      gl.uniform1f(U.dim, dim * (1 - .3 * ta)); gl.uniform1f(U.sat, .9); gl.uniform1f(U.grain, .075); gl.uniform1f(U.hal, 1.5); gl.uniform1f(U.titleA, ta); gl.uniform1f(U.fade, fade);
      const hi = song ? song.hi : [1, 1, 1], sd = song ? song.sh : [.5, .5, .5]; gl.uniform3f(U.hi, hi[0], hi[1], hi[2]); gl.uniform3f(U.sh, sd[0], sd[1], sd[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const onHide = () => { hidden = document.hidden; last = 0; }; document.addEventListener('visibilitychange', onHide);
    size(); raf = requestAnimationFrame(frame);
    return {
      canvas: cv, shots: setShots, song: setSong, mood: tone,
      // the beat map came after the song began: the cuts are laid out anew, the shot on screen stays and becomes the one the new plan has here
      map(m, d) { if (!song || !m || song.map === m) return; if (d > 0) song.dur = d; const c = cur && !cur.stale ? cur : null, t = tPrev; lay(m); if (!c || t < 0) return; const i = lastLE(items.map(x => x.t), t), p = items[i]; if (!p) return; c.stale = false; c.t = p.t; c.len = p.len; c.tail = p.tail; c.tier = p.tier; c.per = p.per; c.beat = p.beat; c.open = p.open; c.hold = c.drop = false; c.mix = 0; items[i] = c; },
      again() { if (!song) return; R = rng(seed += 104729); cutN++; lay(song.map); },
      stats: () => Object.assign({}, st, { cutsPlanned: items.length, shots: pool.length, now: ix, tier: cur ? cur.tier : -1, pic: hasPic, files: files.length, dead: files.filter(f => f.dead).map(f => f.id), slots: slots.map(s => (s.item ? (s.rolling ? 'r' : s.ready ? 'k' : 's') : '-') + s.el.readyState).join(' '), plan: items.slice(0, 400).map(x => [+x.t.toFixed(2), x.tier, x.drop ? 'D' : x.hold ? 'H' : x.mix ? 'M' : '']) }),
      destroy() {
        dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', onHide); cv.removeEventListener('webglcontextlost', onLost);
        for (const s of slots) { s.tok++; try { s.el.pause(); } catch (e) {} s.el.removeAttribute('src'); try { s.el.load(); } catch (e) {} s.item = null; } for (const p of pieces.values()) URL.revokeObjectURL(p.url); pieces.clear();
        for (const t of texs) gl.deleteTexture(t); gl.deleteBuffer(quad); gl.deleteProgram(prog); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.remove(); items = []; pool = []; files = []; cur = old = null;
      },
    };
  }
  return { create, grid, rng };
})();
if (typeof module !== 'undefined') module.exports = Fanedit;
