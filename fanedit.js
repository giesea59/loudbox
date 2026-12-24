/* fanedit.js: your films and shows, cut to the song that's playing (loaded by index.html when "Cut it to the music" is opened, see
   "cut to the music" there). Nothing here knows the player: index.html hands over the song's beat map and the shots the helper found
   in the videos, and this file is the director and the cutting room.
     const f = Fanedit.create({ box, clock: now => seconds of the song as you hear them, playing: () => bool, reduced, piece: (id, t, d, slow) => a
                                promise of an address for a few seconds of a video (one Edge can't open, or slowed down with real pictures in
                                between), frame: (now, canvas) => after every picture })
     f.shots([{ id, url, needs, dur, shots, talk, skip }])   what can be shown, in the order of the story; call again whenever more is known
     f.song({ title, artist, map, dur, mood: [r, g, b], title: bool })   a new edit; f.map(map) when the beat map came later
     f.mood([r, g, b])  f.again()  f.ahead()  f.stats()  f.destroy()
   How it cuts. The song is laid out first: phrases of four bars, each calm, moving or loud by the song's own measure. A calm phrase is
   one shot or two, a verse gets a cut every four to eight beats, a chorus every two to four; single beats only right before the
   biggest drop. Nothing is shorter than 0.7 seconds but those two.
   What it tells. The video is told in its own order: the song's beginning is its beginning, its end the end, and the scene in which most
   happens waits for the biggest drop. Shots that follow each other in the same place and light are a scene; a phrase of the song stays in
   one scene and shows two to four shots of it in their order, each until its movement has come to rest. Only the bridge looks back.
   Scenes with people close to the camera are liked best. With little to cut from (a clip) there are fewer, longer shots.
   What it does to the picture: one grade (a film curve with a soft shoulder, the song's color in the shadows and around people but not
   on their skin, fine grain, a red rim around lamps) and three gestures a song, no more: the frame opens from its bars on the biggest
   drop, where the shot also slows down over real in-between pictures if the helper could make them in time; one cut that carries a
   movement or a shape across; one long slow walk towards the last shot.
   Several silent <video> elements take turns. The next shots already stand on their first picture, the next one is already rolling
   when its beat comes, so a cut is only a change of which picture is drawn. A shot that isn't ready is left out and the one on
   screen stays. */
const Fanedit = (() => {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mixN = (a, b, t) => a + (b - a) * t, ease = u => u * u * (3 - 2 * u);
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lastLE = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const near = (a, t) => { const i = lastLE(a, t); let b = -1, d = 1e9; for (const j of [i, i + 1]) if (j >= 0 && j < a.length && Math.abs(a[j] - t) < d) { d = Math.abs(a[j] - t); b = j; } return [b, d]; };
  const POOL = 6, PRE = .1, MARGIN = .17, CALM = 0, MOVING = 1, LOUD = 2, MINLEN = .7, WIDE = 2.35, SLOW = 4;

  /* ---------- the plan: where the cuts of this song are ---------- */
  function grid(map, dur, R) {
    const out = [], put = (t, o) => out.push(Object.assign({ t, tier: MOVING, e: .5 }, o));
    let B = map && map.beats && map.beats.length >= 8 ? Array.from(map.beats) : null;
    if (!B || !(dur > 0)) {   // no map (yet): a cut every few seconds, so there is always a picture; two shots to a scene
      for (let t = 0, k = 0; t < (dur || 36000); t += 4 + R() * 3, k++) { put(t, { free: true, ph: 'f' + (k >> 1) }); if (out.length > 4000) break; }
      out[0].open = true; out[0].ph = 'open'; return lens(out, dur || out[out.length - 1].t + 3);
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
    ph.forEach((p, k) => { p.bridge = p.tier === CALM && k > 0 && k < ph.length - 2 && ph.slice(0, k).some(q => q.tier === LOUD); });
    // phrases of one kind in a row are a part of the song (a verse, a chorus, a bridge): each part has its number
    { let sec = -1, was = -1; for (const p of ph) { if (p.tier !== was) { sec++; was = p.tier; } p.sec = sec; } }
    // a verse: a cut every four to eight beats; a chorus: every two to four; a calm phrase: one shot, or two. Never the same rhythm twice in a row.
    const VERSE = [[0, 8], [0, 4, 8], [0, 8, 12], [0, 4, 8, 12], [0, 6, 12]], CHORUS = [[0, 4, 8, 12], [0, 4, 6, 8, 12], [0, 2, 4, 8, 12], [0, 4, 8, 10, 12], [0, 2, 4, 8, 10, 12], [0, 4, 8, 12, 14]]; let lastMove = -1;
    const cut = new Map(), mark = (i, o) => { if (i >= 0 && i < n - .4) cut.set(i, Object.assign(cut.get(i) || {}, o)); };
    ph.forEach((p, k) => {
      const o = { tier: p.tier, e: p.e, bridge: p.bridge, sec: p.sec, ph: 'p' + k }; let pat;
      if (p.tier === CALM) pat = p.e > .12 && R() < .5 ? [0, 8] : [0]; else { const set = p.tier === MOVING ? VERSE : CHORUS; let m; do m = Math.floor(R() * set.length); while (m === lastMove); lastMove = m; pat = set[m]; }
      for (const j of pat) if (p.a + j < p.b) mark(p.a + j, o);
    });
    // the biggest drop is the one the song rises to most. Towards it: two shots of two bars and one, then two single beats (the only
    // short shots of the song), and the drop itself stays for two bars. The other drops are just the first cut of their bar.
    let big = -1, rise = -1; for (const d of dropAt) { const r = E(B[d] + 1) - E(B[d] - per * 6) + E(B[d] + 1) * .3; if (r > rise) { rise = r; big = d; } }
    for (const d of dropAt) {
      const P = ph.find(p => d >= p.a && d < p.b) || {}, e = E(B[d] + 1), o = { tier: LOUD, e, sec: P.sec }, isBig = d === big;
      for (const k of [...cut.keys()]) if (k > d - (isBig ? 8.01 : 4.01) && k < d + (isBig ? 8 : 4)) cut.delete(k);
      if (isBig) { for (const j of [8, 4]) if (d - j >= 0) mark(d - j, Object.assign({ build: true, ph: 'b' + d }, o)); for (const j of [2, 1]) mark(d - j, Object.assign({ build: true, burst: true, ph: 'b' + d }, o)); mark(d, Object.assign({ drop: true, big: true, ph: 'd' + d }, o)); mark(d + 8, Object.assign({ ph: 'd' + d }, o)); }
      else { mark(d - 4, Object.assign({ build: true, ph: 'b' + d }, o)); mark(d, Object.assign({ drop: true, ph: 'd' + d }, o)); mark(d + 4, Object.assign({ ph: 'd' + d }, o)); }
    }
    const at = i => { const a = Math.floor(i), f = i - a; return f && a + 1 < n ? mixN(B[a], B[a + 1], f) : B[a]; };
    for (const k of [...cut.keys()].sort((x, y) => x - y)) put(at(k), Object.assign(cut.get(k), { beat: k }));
    // the opening belongs to the title: one shot until the first cut after four and a half seconds
    const first = out.findIndex(x => x.t >= 4.5 || x.drop); out.splice(0, first < 0 ? out.length : first); if (!out.length || out[0].t > .05) out.unshift({ t: 0, tier: out.length ? Math.min(out[0].tier, MOVING) : CALM, e: E(.5), open: true, ph: 'open' });
    // nothing under 0.7 seconds, but the two beats before the biggest drop
    for (let i = out.length - 1; i > 0; i--) if (out[i].t - out[i - 1].t < MINLEN && !out[i].drop && !out[i].burst && !out[i - 1].burst) out.splice(i, 1);
    // the end: no more cuts in the last seconds; one long last shot, begun on a beat (shorter when the song goes out loud)
    if (dur > 45) { const L = clamp(per * (E(dur - 5) > .5 ? 8 : 16), 5, 14); let li = out.length; while (li > 2 && out[li - 1].t > dur - L - per * 2) li--; out.length = li; const [bi] = near(B, dur - L), t = bi >= 0 ? B[bi] : dur - L; if (t - out[li - 1].t > 1) out.push({ t, tier: CALM, e: E(t), last: true, sec: 99, ph: 'last' }); else { out[li - 1].last = true; out[li - 1].ph = 'last'; } }
    // never six cuts of the same length in a row
    for (let i = 0, run = 1; i + 2 < out.length; i++) { const a = out[i + 1].t - out[i].t, b = out[i + 2].t - out[i + 1].t; if (Math.abs(a - b) < a * .07) { run++; if (run >= 6 && !out[i + 2].drop && !out[i + 2].burst && !out[i + 2].last) { out.splice(i + 2, 1); run = 1; } } else run = 1; }
    out.dropT = big >= 0 ? B[big] : -1;
    return lens(out, dur, per);
  }
  function lens(out, dur, per) {
    out.forEach((x, i) => { x.len = (i + 1 < out.length ? out[i + 1].t : Math.max(dur, x.t + 1)) - x.t; x.per = per || .5; });
    // two calm shots in a row melt into each other
    out.forEach((x, i) => { const p = out[i - 1]; x.lead = PRE; x.tail = 0; x.mix = 0; if (p && x.tier === CALM && p.tier === CALM && x.len > 2.4 && p.len > 2.4 && !x.drop) { x.mix = Math.min(1.4, x.len * .3, p.len * .3); x.lead = PRE + x.mix / 2; p.tail = x.mix / 2; } });
    return out;
  }

  /* ---------- the picture ---------- */
  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D A, B, T, G; uniform vec2 res, goff; uniform vec4 fa, fb; uniform vec3 hi, sh;
uniform float band, mixv, dim, sat, con, grain, gsize, titleA, fade, hal;
varying vec2 v; const vec3 LUM = vec3(.299, .587, .114);
vec3 pick(vec2 uv){ vec3 a = texture2D(A, (uv - .5) * fa.xy + .5 + fa.zw).rgb; if (mixv > .002) a = mix(a, texture2D(B, (uv - .5) * fb.xy + .5 + fb.zw).rgb, mixv); return a; }
void main(){
  vec2 uv = vec2(v.x, (v.y - .5) / band + .5); float asp = res.x / (res.y * band);
  vec3 c = pick(uv); float l0 = dot(c, LUM);
  // a lamp in the dark: its light went through the film, came back off the base and exposed it once more, in red. Only around
  // small bright things, and only into what is darker than they are
  vec3 h = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .39, r = mod(float(i), 2.) < .5 ? .0105 : .005; vec3 s = pick(uv + vec2(cos(a), sin(a) * asp) * r); h += s * smoothstep(.84, .99, dot(s, LUM)); }
  c += h * .125 * vec3(1., .3, .1) * hal * (1. - smoothstep(.3, .8, l0));
  // skin, whatever its shade: red-yellow, not gray. It keeps its own color through everything below
  float cb = dot(c, vec3(-.169, -.331, .5)), cr = dot(c, vec3(.5, -.419, -.081));
  float skin = smoothstep(.022, .05, cr) * (1. - smoothstep(.14, .19, cr)) * smoothstep(-.19, -.15, cb) * (1. - smoothstep(-.03, -.006, cb)) * smoothstep(.1, .24, l0) * (1. - smoothstep(.8, .95, l0));
  // the film curve, on light and not on numbers: a shoulder that bends the brightest things over instead of clipping them, then
  // back, and a toe that keeps what's dark apart
  vec3 x = c * c * dim * 1.38; x = x * (1. + x / 2.2) / (1. + x); c = sqrt(x);
  c = mix(c, c * c * (3. - 2. * c), con);
  float l = dot(c, LUM);
  c = mix(vec3(l), c, mix(sat, max(sat, 1.), skin));
  // the song's color: in the shadows and laid thin over everything that isn't a person; highlights lean the other, warm way
  vec3 t = c * mix(vec3(1.), hi, smoothstep(.35, 1., l) * .4) + sh * (1. - smoothstep(0., .5, l)) * .085;
  t = mix(t, vec3(l) * (sh * 1.5 + .25), .13 * (1. - smoothstep(.3, .75, l)));
  c = mix(t, c, skin * .9);
  c = c * .975 + sh * .022;
  vec2 q = (v - .5) * vec2(1., band); c *= 1. - .17 * smoothstep(.3, .85, length(q * vec2(1., asp * .62)));
  c *= fade;
  vec4 tt = texture2D(T, v); c *= 1. - .5 * tt.a * titleA; c = mix(c, vec3(.965, .945, .9), tt.g * tt.a * titleA);
  // grain: fine, a little different in each color, strongest in the middle tones, and it is there in the dark too
  vec2 gp = gl_FragCoord.xy / (256. * gsize) + goff; vec3 g3 = vec3(texture2D(G, gp).r, texture2D(G, gp + vec2(.37, .11)).r, texture2D(G, gp + vec2(.71, .53)).r) - .5;
  l = dot(c, LUM); c += mix(vec3(g3.r), g3, .4) * grain * (.6 + .8 * (1. - abs(l * 2. - 1.)));
  float inb = smoothstep(band * .5 + 1.5 / res.y, band * .5, abs(v.y - .5));
  gl_FragColor = vec4(c * inb, 1.);
}`;

  function create(o) {
    const box = o.box, cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default' });
    if (!gl) return null;
    cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let prog; try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link'); } catch (e) { console.warn('Loudbox, cut to the music: ' + e.message); cv.remove(); return null; }
    gl.useProgram(prog); const U = {}; for (const k of ['A', 'B', 'T', 'res', 'fa', 'fb', 'hi', 'sh', 'band', 'mixv', 'G', 'goff', 'gsize', 'dim', 'sat', 'con', 'grain', 'titleA', 'fade', 'hal']) U[k] = gl.getUniformLocation(prog, k);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; };
    const texs = [tex(0), tex(1), tex(2), tex(3)]; gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.T, 2); gl.uniform1i(U.G, 3);
    { const N = 256, a = new Float32Array(N * N), px = new Uint8Array(N * N * 4), Rg = rng(99); for (let i = 0; i < N * N; i++) a[i] = (Rg() + Rg() + Rg() + Rg() - 2) * .5;   // the grain: noise with a bell shape, a little soft
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = a[y * N + x] * .62 + (a[y * N + (x + 1) % N] + a[(y + 1) % N * N + x] + a[y * N + (x + N - 1) % N] + a[(y + N - 1) % N * N + x]) * .19, i = (y * N + x) * 4; px[i] = px[i + 1] = px[i + 2] = clamp(128 + v * 150, 0, 255); px[i + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); let grainAt = 0, gx = 0, gy = 0;
    let lost = false; const onLost = e => { e.preventDefault(); lost = true; if (o.fail) o.fail(); }; cv.addEventListener('webglcontextlost', onLost);

    // ---- the videos that take turns ----
    const slots = Array.from({ length: POOL }, (_, k) => { const el = document.createElement('video'); el.muted = true; el.defaultMuted = true; el.volume = 0; el.playsInline = true; el.preload = 'auto'; el.disablePictureInPicture = true; const s = { k, el, src: '', item: null, ready: false, rolling: false, base: 0, want: 0, since: 0, tok: 0, blob: '', busy: false, scale: 1 }; el.addEventListener('error', () => { if (s.item && el.getAttribute('src')) failed(s, 'error'); }); return s; });
    let files = [], pool = [], scenes = [], byId = new Map(), song = null, items = [], ix = -1, cur = null, old = null, raf = 0, last = 0, tPrev = -1, t0 = 0, seed = (Date.now() ^ Math.random() * 1e9) | 0, R = rng(seed), W = 0, H = 0, band = 1, bandRest = 1, hasPic = false, picAt = 0, pieceBusy = 0, dead = false, hidden = document.hidden, cutN = 0, drawn = 0;
    const used = new Map(), pieces = new Map(), bad = new Set(), st = { cuts: [], due: 0, missed: 0, frames: 0, late: 0, worst: 0, opened: 0, failed: 0, gaps: [], gestures: [] };
    let story = null, flashes = [], pre = null, short = false, darkAt = .1, lookS = .9, lookC = .3, wide = false, wideUntil = -1, ramp = null, titleLow = false;
    const newStory = () => ({ cur: -1, phr: new Map(), seen: [], climax: null, matched: false, pushed: false, n: new Map() });

    function size() {
      const w = box.clientWidth || 1, h = box.clientHeight || 1, k = Math.min(window.devicePixelRatio || 1, 1920 / w, 1.5); W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k));
      // a wide window gets the cinema's bars; an upright or narrow one is filled, and the picture is cut to where the people are
      const a = W / H, A = a >= 1.6 ? WIDE : a <= 1.3 ? a : mixN(a, WIDE, ease((a - 1.3) / .3)), was = bandRest; bandRest = Math.min(1, (W / A) / H); if (was !== bandRest || band > 1) band = bandRest;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); titleDraw(); }
    }
    const ro = new ResizeObserver(size); ro.observe(box);

    // the opening title, set like in a cinema: the name wide and calm, the artist small under it; in the middle, or in the lower
    // third when somebody's face is in the middle
    function titleDraw() {
      if (lost) return; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
      if (song && song.title && song.showTitle) {
        const fam = getComputedStyle(box).fontFamily || 'sans-serif', words = song.title.toUpperCase().split(/\s+/).filter(Boolean), bh = H * bandRest, top = Math.round(Math.min(bh * .082, W * .05)); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
        const wide = (tx, px) => { g.font = `600 ${px}px ${fam}`; g.letterSpacing = (px * .3).toFixed(1) + 'px'; return g.measureText(tx).width; };
        // a long name takes two or three lines of about the same length instead of getting tiny
        const split = n => { const all = words.join(' ').length, out = []; let line = ''; for (const w of words) { if (line && out.length < n - 1 && (line + ' ' + w).length > all / n + 3) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } out.push(line); return out; };
        let lines = [words.join(' ')], px = top; for (let n = 1; n <= 3; n++) { lines = split(n); px = Math.round(top * [1, .8, .62][n - 1]); while (px > 12 && Math.max(...lines.map(l => wide(l, px))) > W * .8) px -= 1; if (px >= top * [.72, .6, 0][n - 1]) break; }
        const lh = px * 1.42, mid = titleLow ? H / 2 + bh * .27 : H / 2, y0 = mid + px * .18 - (lines.length - 1) * lh / 2, p2 = Math.max(11, Math.round(Math.max(px, top * .7) * .3));
        // twice: first soft and red (the shader darkens the picture there, so the name can be read over anything), then the letters
        for (const soft of [true, false]) { g.filter = soft ? `blur(${Math.round(px * .45)}px)` : 'none'; g.fillStyle = soft ? '#f00' : '#fff'; g.globalAlpha = 1; wide('', px); lines.forEach((l, i) => g.fillText(l, W / 2 + px * .15, y0 + i * lh));
          if (song.artist) { g.font = `500 ${p2}px ${fam}`; g.letterSpacing = (p2 * .42).toFixed(1) + 'px'; g.globalAlpha = soft ? 1 : .86; g.fillText(song.artist.toUpperCase(), W / 2 + p2 * .21, y0 + (lines.length - 1) * lh + p2 * 2.7, W * .8); } }
        g.filter = 'none';
      }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texs[2]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }

    // ---- which shots there are, and which of them are a scene ----
    const tint = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b), people = s => s.sk > .02 ? clamp(s.sk * 5, 0, 1) * .6 + s.cl * .4 : s.cl * .25;
    function setShots(list) {
      const was = new Map(files.map(f => [f.id, f])); files = list.map(f => { const w = was.get(f.id); return Object.assign(w && w.url === f.url ? w : { strikes: 0, dead: false }, f); }); pool = []; scenes = []; byId = new Map();
      let off = 0; const tot = files.reduce((a, f) => a + (f.dur || 0), 0) || 1;
      files.forEach((f, fi) => { f.off = off; off += f.dur || 0; if (f.dead) return; const talk = f.talk || [], skip = f.skip || []; f.view = view(f);
        for (const s of f.shots || []) { const a = s[0], b = s[0] + s[1]; if (s[1] < .9 || s[12] || bad.has(f.id + '@' + a) || skip.some(x => a < x[1] && b > x[0])) continue; let sp = 0; for (const x of talk) sp += Math.max(0, Math.min(b, x[1]) - Math.max(a, x[0]));
          pool.push({ f: fi, id: f.id + '@' + s[0], t: a, len: s[1], mv: Math.sqrt(s[2]), peak: s[3], l: s[4], r: s[5], g: s[6], b: s[7], cl: s[8], sp: clamp(sp / s[1], 0, 1), dx: s[10] || 0, dy: s[11] || 0, sk: s[13] || 0, cx: s[14] == null ? .5 : s[14], cy: s[15] == null ? .5 : s[15], rest: s[16] == null ? 1 : s[16] }); } });
      // a scene: shots that follow each other closely and look like one of the last few (two people talking are two pictures, one scene)
      let sc = null; for (const s of pool) { byId.set(s.id, s); const p = sc && sc.shots[sc.shots.length - 1];
        if (!(p && sc.f === s.f && s.t - (p.t + p.len) < 4 && sc.shots.length < 14 && sc.shots.slice(-4).some(q => tint(q, s) < .15 && Math.abs(q.l - s.l) < .13))) { sc = { f: s.f, shots: [], id: s.id }; scenes.push(sc); } sc.shots.push(s); s.sc = sc; }
      for (const c of scenes) { let n = 0, mv = 0, l = 0, pp = 0, top = 0; for (const s of c.shots) { const w = s.len; n += w; mv += s.mv * w; l += s.l * w; pp = Math.max(pp, people(s)); top = Math.max(top, s.mv); } c.t = c.shots[0].t; c.room = n - c.shots.length * 2 * MARGIN; c.mv = mv / n; c.top = top; c.l = l / n; c.pp = pp; c.pos = (files[c.f].off + c.t) / tot; c.first = c.shots[0]; }
      if (story) { const again = c => { const s = c && byId.get(c.id); return s ? s.sc : null; }; story.climax = again(story.climax); story.seen = story.seen.map(again).filter(Boolean); }
      const ls = pool.map(s => s.l).sort((a, b) => a - b); darkAt = Math.min(.11, (ls[ls.length >> 1] || .2) * .55); thin();
    }
    // where the picture of a file is: inside its black bars, and without the strip that holds a logo if that costs less than a fifth
    function view(f) {
      const b = Array.isArray(f.box) && f.box.length === 4 && f.box[2] - f.box[0] > .5 && f.box[3] - f.box[1] > .4 ? f.box.slice() : [0, 0, 1, 1], L = Array.isArray(f.logo) && f.logo.length === 4 ? f.logo : null; if (!L) return b;
      const ba = WIDE / (16 / 9), area = v => { const w = v[2] - v[0], h = v[3] - v[1]; return w <= 0 || h <= 0 ? 0 : Math.min(w, h * ba) * Math.min(h, w / ba); }, full = area(b); let best = null, ba2 = 0;
      for (const v of [[b[0], Math.max(b[1], L[3]), b[2], b[3]], [b[0], b[1], b[2], Math.min(b[3], L[1])], [Math.max(b[0], L[2]), b[1], b[2], b[3]], [b[0], b[1], Math.min(b[2], L[0]), b[3]]]) { const a = area(v); if (a > ba2) { ba2 = a; best = v; } }
      return best && ba2 >= full * .66 ? best : b;
    }
    // little to cut from: fewer cuts, so that every shot can stay for a while
    function thin() {
      const tot = files.reduce((a, f) => a + (f.dead ? 0 : f.dur || 0), 0); short = files.length > 0 && tot < 420; if (!short || !song || items.length < 3) return;
      const gap = clamp((song.dur || 180) / Math.max(6, tot / 3.2), 2.5, 24); let n = 0;
      for (let i = Math.max(ix + 2, 1); i < items.length; i++) { const x = items[i], p = items[i - 1]; if (x.slot || x.shot || x.drop || x.last || x.t - p.t >= gap) continue; items.splice(i--, 1); n++; }
      if (n) lens(items, song.dur, items[0].per);
    }

    // ---- the story: which scene a phrase of the song gets ----
    const seenN = c => story.n.get(c.id) || 0;
    // where in the video the song is at t (0 to 1): its beginning at the beginning, the scene of the biggest drop on the drop, its end at the end
    function where(t) {
      const d = song.dur > 0 ? song.dur : 240, u = clamp(t / d, 0, 1), c = story.climax, ud = items.dropT > 0 ? clamp(items.dropT / d, .08, .92) : -1;
      return c && ud > 0 ? u < ud ? u / ud * c.pos : c.pos + (u - ud) / (1 - ud) * (1 - c.pos) : u;
    }
    // the scene in which most happens, not too early in the video: it is kept for the biggest drop
    function climax() {
      if (story.climax && seenN(story.climax)) return; if (!(items.dropT > 0)) { story.climax = null; return; }
      if (ramp && ramp.id) { const s = byId.get(ramp.id); if (s) { story.climax = s.sc; return; } }   // the slow-down is being made of this one
      const ud = clamp(items.dropT / (song.dur || 240), .08, .92); let best = null, bs = -1;
      for (const c of scenes) { if (c.pos <= story.cur + .02 || c.pos < .22 || c.pos > .93 || seenN(c) || files[c.f].dead) continue; const k = c.top * 1.2 + c.mv + Math.min(c.room, 8) * .04 + c.pp * .25 - Math.abs(c.pos - Math.max(ud, .55)) * .5 - (c.l < darkAt ? .4 : 0); if (k > bs) { bs = k; best = c; } }
      story.climax = best;
    }
    // how well shot b carries on what shot a was doing: the same movement (direction and speed), or the same shape in the same place
    function carries(a, b) {
      const sa = Math.hypot(a.dx, a.dy), sb = Math.hypot(b.dx, b.dy); let m = 0;
      if (sa > .06 && sb > .06) m = (a.dx * b.dx + a.dy * b.dy) / (sa * sb) * Math.min(sa, sb) / Math.max(sa, sb) * 1.25;
      if (a.sk > .03 && b.sk > .03) m = Math.max(m, 1.05 - Math.abs(a.cx - b.cx) * 5 - Math.abs(a.cy - b.cy) * 4 - Math.abs(a.cl - b.cl) * 2);
      return m;
    }
    function sceneFor(it, prev) {
      if (!scenes.length) return null; climax();
      const want = it.drop ? .9 : it.tier === CALM ? .15 : it.tier === MOVING ? .36 : .62, T = it.open ? 0 : it.last ? 1 : where(it.t), ok = c => !files[c.f].dead && c.shots.some(s => !bad.has(s.id));
      if (it.drop && it.big && story.climax && ok(story.climax) && !seenN(story.climax)) return take(story.climax, it, true);
      const fresh = scenes.filter(c => ok(c) && !seenN(c) && c !== story.climax); let list, back = false;
      if (it.open) list = fresh.filter(c => c.pos < .25);
      else if (it.last) list = scenes.filter(c => ok(c) && c.pos > .72 && c.pos > story.cur - .001);
      else if (it.bridge && story.seen.length > 3) { list = story.seen.slice(0, -2).filter(ok); back = true; }   // the bridge remembers
      else { const lim = story.climax && !seenN(story.climax) ? story.climax.pos : 2; list = fresh.filter(c => c.pos > story.cur && c.pos < lim); if (!list.length) list = fresh.filter(c => c.pos > story.cur); }
      if (!list || !list.length) list = fresh.length ? fresh : scenes.filter(ok); if (!list.length) return null;
      const far = short ? 1.5 : 7, lenWant = Math.min(it.plen || it.len, 9); let best = null, bs = -1e9, bm = 0;
      for (const c of list) {
        let k = back ? c.pp * 1.4 - c.mv : -Math.abs(c.pos - T) * far - Math.max(0, c.pos - T - .12) * 6;
        k -= Math.abs((it.drop ? c.top : c.mv) - want) * 2; k += c.pp * (it.tier === LOUD ? .35 : .9);
        if (c.l < darkAt) k -= it.tier === LOUD ? 1.6 : it.tier === MOVING ? .8 : -.2;
        if (c.room < lenWant * .5) k -= .8; if (it.open) k += (c.first.len > 5 ? .5 : 0) - c.first.sk * 4 - c.first.cl * .4 - c.pos * 4; if (it.last) k += c.pos * 2 + (c.shots.some(s => s.len > 7) ? .8 : 0) - c.mv;
        if (seenN(c) && !back) k -= 3;
        // one cut a song that carries a movement or a shape over into another place
        let m = 0; if (prev && !story.matched && !back && !it.open && !it.last && !it.drop && it.t > 12) { m = carries(prev, c.first); if (m > .8) k += 1.1; }
        k += (R() - .5) * .5; if (k > bs) { bs = k; best = c; bm = m; }
      }
      if (bm > .8) { story.matched = true; it.match = true; }
      return take(best, it, !back && !it.last && !it.open);
    }
    function take(c, it, forward) { story.n.set(c.id, seenN(c) + 1); if (forward || it.open) { story.cur = Math.max(story.cur, c.pos); story.seen.push(c); } return c; }

    // ---- the shot for a cut: the next one of its scene ----
    const need = it => it.len + it.lead + it.tail;
    function choose(it, prev) {
      if (!pool.length) return false; it.r1 = it.r1 == null ? R() : it.r1; it.rate = 1; const key = it.ph == null ? 't' + it.t : it.ph;
      let P = story.phr.get(key); if (!P) { story.phr.set(key, P = { sc: null, at: -1e9, back: !!it.bridge }); }
      // what is known grows while the song plays: the scene is found again by one of its shots
      if (P.sc && scenes.indexOf(P.sc) < 0) { const s = byId.get(P.sid); P.sc = s ? s.sc : null; }
      if (!P.sc && it.drop && it.big && ramp && ramp.id) { const s = byId.get(ramp.id); if (s && s.sc.pos >= story.cur && !seenN(s.sc)) P.sc = take(s.sc, it, true); }
      if (!P.sc) { P.sc = sceneFor(it, prev); if (!P.sc) return false; P.at = -1e9; }
      let fl = 0; for (const x of flashes) if (x > it.t - 1 && x <= it.t + .001) fl++; const calmEyes = o.reduced || fl >= 2;
      const idx = items.indexOf(it), same = []; for (let i = idx + 1; i > 0 && i < items.length && items[i].ph === it.ph && !items[i].drop && !items[i].burst && !items[i].last && !items[i].shot && !items[i].slot; i++) same.push(items[i]);
      let best = null, bs = -1e9, want = need(it) + .08;
      const tryScene = (c, any) => { let n = 0; for (const s of c.shots) { if (bad.has(s.id) || s.t <= P.at && !any && !it.drop) continue; const u = used.get(s.id), mine = u && u.song === cutN; if (mine && !any) continue; const room = s.len - 2 * MARGIN; let k = -n * (it.drop ? 0 : .5), slow = 1;
          if (room < want) { slow = room / want; if (slow < (any ? .45 : .62)) continue; k -= (1 - slow) * 6; }
          k += people(s) * .7; if (it.drop) k += s.mv * 3 + (it.big && ramp && ramp.id === s.id ? 6 : 0); if (it.open) k -= s.sk * 4 + s.cl * .5; if (it.last) k += s.len > 7 ? 1 : 0; if (mine) k -= 2 + u.n;
          if (prev && calmEyes && s.l - prev.l > .15) k -= 9; if (prev && s.sc === prev.sc && s.t < prev.t) k -= 1.5;
          if (k > bs) { bs = k; best = s; } n++; if (n >= 4 && !it.drop) break; } };
      tryScene(P.sc, false);
      // this scene has no shot left for it: the story goes on in the next scene (a look back takes another memory), then anything that fits
      for (let n = 0; !best && n < 3; n++) { const i = scenes.indexOf(P.sc), nx = !P.back && scenes[i + 1] && scenes[i + 1].f === P.sc.f && !seenN(scenes[i + 1]) && scenes[i + 1] !== story.climax ? scenes[i + 1] : null; const c = nx ? take(nx, it, true) : sceneFor(it, prev); if (!c || c === P.sc) break; P.sc = c; P.at = -1e9; tryScene(c, false); }
      if (!best) tryScene(P.sc, true);
      if (!best) { for (const c of scenes) { if (files[c.f].dead) continue; tryScene(c, true); } if (best) P.sc = best.sc; }
      if (!best) return false; const s = best, room = s.len - 2 * MARGIN, u = used.get(s.id); P.at = s.t; P.sid = s.id;
      // the scene has fewer shots left than this phrase has cuts: the shot simply stays, as long as it can
      { const left = P.sc.shots.filter(x => x.t > s.t && !bad.has(x.id) && !(used.get(x.id) && used.get(x.id).song === cutN) && x.len - 2 * MARGIN >= MINLEN).length; let k = same.length - left;
        while (k > 0 && same.length && !it.drop && !it.burst && room >= want + same[0].len) { const nx = same.shift(), j = items.indexOf(nx); if (j < 0) break; items.splice(j, 1); it.len += nx.len; it.tail = nx.tail; want = need(it) + .08; k--; } }
      if (room < want) it.rate = Math.max(.45, room / want); const src = Math.min(want * it.rate, room);
      // where in the shot: so that its movement is seen whole and has come to rest when the cut comes
      const lo = s.t + MARGIN, hi = s.t + s.len - MARGIN - src, pk = s.t + s.peak * s.len, rs = s.rest < 1 ? s.t + s.rest * s.len : -1;
      let a = s.mv < .12 || it.open || it.last ? lo : rs > 0 ? Math.min(rs + .3 - src, pk - .35) : pk - src * .45; a = clamp(a, lo, Math.max(lo, hi)) + it.lead * it.rate;
      // a shot that has to come back in the same song shows another part of its picture, then its mirror
      const again = u && u.song === cutN ? u.n : 0, sg = it.r1 < .5 ? 1 : -1; it.fr = again ? [{ z: 1.3, ax: .7 * sg, ay: 0, flip: false }, { z: 1.3, ax: -.7 * sg, ay: 0, flip: true }, { z: 1.62, ax: 0, ay: -.3, flip: false }, { z: 1.12, ax: 0, ay: 0, flip: true }][(again - 1) % 4] : { z: P.back ? 1.12 : 1, ax: null, ay: null, flip: false };
      if (again) a = clamp(lo + ((u.a - lo + src + (room - src) * .5) % Math.max(.01, room - src)), lo, Math.max(lo, hi)) + it.lead * it.rate;
      if (prev && s.l - prev.l > .2 && !it.pre) { flashes.push(it.t); if (flashes.length > 60) flashes.splice(0, 30); }
      if (it.open) { const low = s.sk > .03 && Math.abs(s.cy - .5) < .22; if (low !== titleLow) { titleLow = low; titleDraw(); } }
      it.back = P.back; it.shot = s; it.in = a; it.out = s.t + s.len - MARGIN * .5; const us = u || { n: 0 }; us.n = us.song === cutN ? us.n + 1 : 1; us.a = a; us.song = cutN; used.set(s.id, us); if (used.size > 6000) used.clear();
      return true;
    }

    // ---- getting a shot ready ----
    function release(s) { s.tok++; s.item = null; s.ready = s.rolling = false; s.scale = 1; try { s.el.pause(); } catch (e) {} }
    function failed(s, why) {
      const it = s.item; if (!it) return; st.failed++; const f = files[it.shot.f]; bad.add(it.shot.id); if (bad.size > 3000) bad.clear(); if (f && ++f.strikes >= 3) { f.dead = true; pool = pool.filter(x => files[x.f] !== f); }
      it.shot = null; it.slot = null; release(s); if (s.blob) { const p = pieces.get(s.blob); if (p) { URL.revokeObjectURL(p.url); pieces.delete(s.blob); } s.blob = ''; } s.src = ''; s.el.removeAttribute('src'); try { s.el.load(); } catch (e) {}
    }
    function prepare(s, it, now) {
      const f = files[it.shot.f], el = s.el, at = Math.max(0, it.in - it.lead * it.rate), tok = ++s.tok; s.item = it; it.slot = s; s.ready = s.rolling = false; s.since = now; s.scale = 1;
      el.pause();
      // the drop's shot, slowed down by the helper with real pictures in between: SLOW seconds of it for every second of the video
      if (it.drop && ramp && ramp.url && ramp.id === it.shot.id) { it.in = ramp.a + PRE; it.out = ramp.a + ramp.d; it.ramp = true; s.blob = 'ramp'; s.src = ramp.url; s.scale = SLOW; s.base = ramp.a; s.want = 0; el.src = ramp.url; try { el.currentTime = 0; } catch (e) {} el.playbackRate = SLOW; return; }
      if (f.needs) {   // Edge can't open this one: the helper hands over the shot (of a long one, just these seconds) as a small video, kept for a while
        const sh = it.shot, whole = sh.len <= 14, a = whole ? Math.max(0, sh.t - .04) : at, d = whole ? sh.len + .04 : need(it) + .7, key = f.id + '@' + a.toFixed(2), put = p => { s.blob = key; s.src = p.url; s.base = a; s.want = at - a; el.src = p.url; try { el.currentTime = s.want; } catch (e) {} el.playbackRate = clamp(it.rate, .07, 4); s.since = performance.now(); };
        const have = pieces.get(key); if (have) { pieces.delete(key); pieces.set(key, have); put(have); return; }
        s.base = a; s.want = at - a; s.src = ''; s.blob = ''; pieceBusy++; s.busy = true;
        Promise.resolve(o.piece ? o.piece(f.id, a, d) : null).then(url => { pieceBusy--; s.busy = false; if (dead) { if (url) URL.revokeObjectURL(url); return; } if (!url) { if (s.tok === tok) failed(s, 'piece'); return; }
          const p = { url }; pieces.set(key, p); for (const [k, q] of pieces) { if (pieces.size <= 14) break; if (!slots.some(x => x.blob === k)) { URL.revokeObjectURL(q.url); pieces.delete(k); } }
          if (s.tok === tok) put(p); }, () => { pieceBusy--; s.busy = false; if (s.tok === tok) failed(s, 'piece'); });
        return;
      }
      s.blob = '';
      if (s.src !== f.url) { s.src = f.url; el.src = f.url; }
      s.base = 0; s.want = at; try { el.currentTime = at; } catch (e) {} el.playbackRate = clamp(it.rate, .07, 4);
    }
    const isReady = s => { const el = s.el; return !s.busy && !el.seeking && el.readyState >= 2 && Math.abs(el.currentTime - s.want) < .5 + (s.rolling ? 2 : 0); };
    function reach(t, now) {   // shots for the cuts that come next, as far as there are free videos
      let prev = cur ? cur.shot : null; const want = [], me = items[ix], nx = items[ix + 1];
      if (me && me !== cur && (!cur || cur.stale) && (!nx || nx.t - t > .7)) want.push(me);   // the cut we are in only needs a shot when nothing of this song is showing
      for (let i = ix + 1; i < items.length && want.length < POOL - 2; i++) { const it = items[i]; if (it.t - t > 12 && want.length >= 2) break; if (it.t - t > .05) want.push(it); }
      for (const it of want) {
        if (items.indexOf(it) < 0) continue;   // it became part of the shot before it
        if (!it.shot && !choose(it, prev)) break;
        if (!it.slot) { if (files[it.shot.f].needs && pieceBusy >= 2 && !pieces.has(files[it.shot.f].id + '@' + Math.max(0, it.shot.t - .04).toFixed(2))) break; const free = slots.filter(s => !s.item && s !== (cur && cur.slot) && s !== (old && old.slot)); if (!free.length) break; if (short && cur && cur.shot === it.shot && free.length > 1) free.reverse(); prepare(free.find(s => s.src === files[it.shot.f].url) || free.find(s => !s.src) || free[0], it, now); }
        prev = it.shot;
      }
      for (const s of slots) if (s.item && !s.ready && !s.rolling) { if (isReady(s)) s.ready = true; else if (now - s.since > 5000 && !s.busy) failed(s, 'slow'); }
      rampAsk(t);
    }
    // the one slow-down of the song, on its biggest drop: asked of the helper well before it is needed and never together with the
    // song's start. If it isn't there in time, the drop plays at its own speed.
    function rampAsk(t) {
      if (ramp || o.reduced || !o.piece || !o.slow || !(items.dropT > 0) || t < 6 || items.dropT - t < 4 || scenes.length < 4) return; const it = items.find(x => x.drop && x.big); if (!it || it.shot || it.len < 2.2) return;
      climax(); const c = story.climax; if (!c) return; const s = c.shots.filter(x => !bad.has(x.id) && !files[x.f].needs).sort((a, b) => b.mv - a.mv)[0]; if (!s || s.len < 1.4 || s.mv < .2) { ramp = { none: true }; return; }
      const d = clamp(Math.min(s.len - 2 * MARGIN, 2.2), 1, 2.2), a = clamp(s.t + s.peak * s.len - .45, s.t + MARGIN, s.t + s.len - MARGIN - d), r = ramp = { id: s.id, a, d, url: '', cut: cutN };
      Promise.resolve(o.piece(files[s.f].id, a, d, SLOW)).then(url => { if (dead || ramp !== r) { if (url) URL.revokeObjectURL(url); return; } if (!url) { r.none = true; return; } r.url = url;
        const it = items.find(x => x.drop && x.big); if (it && it.slot && it !== cur && !it.slot.rolling && it.shot && it.shot.id === r.id && it.t - tPrev > 1.5) prepare(it.slot, it, performance.now()); }, () => { r.none = true; });
    }

    // ---- a new song, a jump, a new start ----
    // keep: the shots that already stand on their first picture go to the next cuts of the new plan (the beat map came, a new cut was asked for), so no cut is lost
    function lay(map, keep) {
      if (!song) return; const t = tPrev, stand = keep ? slots.filter(s => s.item && s.item !== cur && s.item !== pre && s.item.shot && !s.rolling && !(old && old.slot === s)).sort((a, b) => a.item.t - b.item.t) : [];
      song.map = map || null; items = grid(song.map, song.dur, R); ix = -1; tPrev = -1; if (cur) cur.stale = true;
      if (!keep || !story) { story = newStory(); flashes = []; } else { story.phr = new Map(); story.climax = null; }
      if (ramp && ramp.url) URL.revokeObjectURL(ramp.url); ramp = null; wide = false; wideUntil = -1;
      for (const x of items) if (x.ph != null) { const g = items.filter(y => y.ph === x.ph); x.plen = g.reduce((a, y) => a + y.len, 0); }
      for (const s of slots) if (s.item && s.item !== cur && s.item !== pre && !stand.includes(s)) { s.item.slot = null; release(s); }
      let i = items.findIndex(x => x.t > t + .05); for (const s of stand) { const was = s.item, x = i >= 0 ? items[i++] : null; if (!x || x.drop || x.burst || x.last) { was.slot = null; release(s); continue; } x.shot = was.shot; x.in = was.in; x.out = was.out; x.rate = was.rate; x.r1 = was.r1; x.fr = was.fr; x.lead = was.lead; x.mix = 0; x.slot = s; s.item = x; story.phr.set(x.ph, { sc: was.shot.sc, at: was.shot.t, sid: was.shot.id, back: false }); }
      // the first shot of this song was made ready while the last one ended
      if (pre) { const a = items[0], s = pre.slot; if (a && s && pre.shot && !keep) { a.shot = pre.shot; a.in = pre.in; a.out = pre.out; a.rate = pre.rate; a.r1 = pre.r1; a.fr = pre.fr; a.slot = s; s.item = a; const u = used.get(a.shot.id); if (u) { u.song = cutN; u.n = 1; } const c = a.shot.sc; if (c) { take(c, a, false); story.phr.set(a.ph, { sc: c, at: a.shot.t, sid: a.shot.id, back: false }); } } else if (s) { s.item = null; release(s); } pre = null; }
      thin();
    }
    function setSong(sg) {
      cutN++; song = Object.assign({ showTitle: true }, sg); t0 = performance.now(); R = rng(seed += 7919); titleLow = false; lay(sg.map);
      tone(sg.mood); titleDraw();
    }
    // the song's color, for the shadows; the highlights lean a little the other way (a gray cover gives the old teal and warm)
    function tone(m) { if (!song) return; m = m || [.4, .6, .9]; const mx = Math.max(m[0], m[1], m[2], .01), mn = Math.min(m[0], m[1], m[2]), c = mx - mn < .08 * mx ? [.42, .72, 1] : m.map(v => v / mx), l = .299 * c[0] + .587 * c[1] + .114 * c[2]; song.sh = c.map(v => clamp(.5 + (v - l) * .9, 0, 1)); song.hi = c.map(v => clamp(1 - (v - l) * .16, .86, 1.1)); }
    function seat(t) {   // after a jump: the cut we are in, and nothing prepared for the old place
      ix = lastLE(items.map(x => x.t), t); if (cur && cur !== items[ix]) cur.stale = true; const keep = items.slice(Math.max(0, ix), ix + 5);   // what stands ready for the next cuts stays
      for (const s of slots) if (s.item && s.item !== cur && s.item !== pre && s.item !== (old && old.item) && !keep.includes(s.item)) { s.item.slot = null; if (s.item.t < t - .05) s.item.shot = null; release(s); }
    }

    // ---- one picture ----
    function show(it, t, now, kind) {
      if (old && old.slot !== it.slot) { release(old.slot); old = null; }
      if (cur && cur.slot && cur.slot !== it.slot) { if (it.mix && kind === 'cut') old = { slot: cur.slot, item: cur, until: it.t + it.mix / 2 }; else release(cur.slot); }
      const was = cur && cur.shot; cur = it; it.shownAt = t; const s = it.slot; files[it.shot.f].strikes = 0;
      if (!s.rolling && o.playing()) { s.rolling = true; const p = s.el.play(); if (p && p.catch) p.catch(() => {}); }
      if (!hasPic) { hasPic = true; picAt = now; }
      // the gestures of this song: the frame opens on the biggest drop and closes when the loud part is over; the last shot is walked into
      if (it.drop && it.big && !o.reduced && bandRest < .999) { wide = true; let j = items.indexOf(it) + 1; while (j < items.length && items[j].tier === LOUD && items[j].t - it.t < 40) j++; wideUntil = items[j] ? items[j].t : 1e9; st.gestures.push({ t: +t.toFixed(2), what: 'the frame opens' }); }
      if (it.ramp) st.gestures.push({ t: +t.toFixed(2), what: 'slow motion' }); if (it.match && kind === 'cut') st.gestures.push({ t: +t.toFixed(2), what: 'match cut' });
      if (it.last && !o.reduced && !story.pushed) { story.pushed = true; it.push = true; st.gestures.push({ t: +t.toFixed(2), what: 'push in' }); }
      if (kind === 'cut') { const m = song.map, bt = m && m.beats ? near(m.beats, it.t)[1] : null, sh = it.shot; st.cuts.push({ t: +it.t.toFixed(3), ms: +((t - it.t) * 1000).toFixed(1), beat: it.beat, off: bt == null ? null : +(bt * 1000).toFixed(1), tier: it.tier, len: +it.len.toFixed(2), kind: it.drop ? 'drop' : it.burst ? 'burst' : it.last ? 'last' : it.mix ? 'dissolve' : 'cut', shot: sh.id, at: +it.in.toFixed(2), scene: sh.sc ? sh.sc.id : '', pos: sh.sc ? +sh.sc.pos.toFixed(3) : 0, ph: it.ph, back: !!it.back, l: sh.l, dl: was ? +(sh.l - was.l).toFixed(3) : 0, pp: +people(sh).toFixed(2), mv: +sh.mv.toFixed(2), rate: +(+it.rate).toFixed(2), ready: s.el.readyState }); if (st.cuts.length > 5000) st.cuts.splice(0, 1000); } else st.opened++;
    }
    // how fast the drop's slowed shot runs, as a share of its own speed: it comes in at full speed, sinks into slow motion, and comes back
    const rampRate = u => u < .07 ? 1 : u < .3 ? mixN(1, .25, ease((u - .07) / .23)) : u < .72 ? .25 : mixN(.25, 1, ease((u - .72) / .28));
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
          cutNow = true; ix++; st.due++; if (nx.slot && (nx.slot.ready || nx.slot.rolling) && nx.slot.el.readyState >= 2) show(nx, t, now, t - nx.t < .25 ? 'cut' : 'open'); else { st.missed++; if (nx.slot) { const s = nx.slot; nx.slot = null; nx.shot = null; release(s); } if (cur && !cur.stale) cur.len += nx.len; if (nx.len > 2.6 && !nx.again) { const m = song.map, bi = m && m.beats ? lastLE(m.beats, t + 1.1) + 1 : -1, at = bi > 0 && bi < m.beats.length ? m.beats[bi] : t + 1.2; if (nx.t + nx.len - at > 1.2) { const re = Object.assign({}, nx, { t: at, len: nx.t + nx.len - at, again: true, mix: 0, lead: PRE, drop: false, burst: false, big: false, shot: null, slot: null }); if (cur && !cur.stale) cur.len -= re.len; items.splice(ix + 1, 0, re); } } }
          nx = items[ix + 1];
        }
        if (old && t >= old.until) { release(old.slot); old = null; }
      }
      // how fast each video runs, and that none of them runs out of its shot
      for (const s of slots) { const it = s.item, el = s.el; if (!it || !s.rolling) continue; if (!playing || hidden) { if (!el.paused) el.pause(); continue; } if (el.paused && !el.ended) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
        const u = clamp((t - it.t) / it.len, 0, 1); let r = it.ramp && s.scale > 1 ? rampRate(u) : it.rate; const left = it.out - (el.currentTime / s.scale + s.base), time = it.stale ? 1 : it.t + it.len + it.tail - t;
        if (left < r * Math.max(.05, time)) r = Math.max(.07, left / Math.max(.05, time)); r = clamp(r * s.scale, .07, 4); if (Math.abs(el.playbackRate - r) > .02) el.playbackRate = r; }
      // the bars: they open fast and close slowly
      { const want = wide && t < wideUntil && t >= 0 ? 1 : bandRest; if (wide && t >= wideUntil) wide = false; if (Math.abs(band - want) > .0005) band += (want - band) * (1 - Math.exp(-dt / (want > band ? 110 : 900))); else band = want; }
      // a screen that shows 144 or 240 pictures a second gets 60 of them drawn; a cut is drawn at once
      if (cutNow || now - drawn > 15.4) { drawn = now; draw(now, t, playing); if (o.frame) o.frame(now, cv); }
    }
    // which part of a video's frame is shown: inside the file's own picture (no bars, no logo), as wide as ours, closer by z, and where
    // something has to go, it's not the people: the shot knows where the eye goes
    const fit = (el, z, it) => { const sh = it && it.shot, f = sh && files[sh.f], v = f && f.view || [0, 0, 1, 1], fr = it && it.fr || {}, va = (el.videoWidth || 16) / (el.videoHeight || 9), ba = W / (H * band), bw = v[2] - v[0], bh = v[3] - v[1], pa = va * bw / bh; z *= fr.z || 1;
      const ww = (pa > ba ? bw * ba / pa : bw) / z, wh = (pa > ba ? bh : bh * pa / ba) / z, ex = sh ? (sh.cx - v[0]) / bw : .5, ey = sh ? (sh.cy - v[1]) / bh : .5;
      const ax = fr.ax != null ? fr.ax : ww < bw * .97 ? clamp((ex - .5) * bw / Math.max(.001, bw - ww) * 2, -1, 1) * (ww < bw * .8 ? 1 : .6) : 0, ay = fr.ay != null ? fr.ay : wh < bh * .97 ? clamp((ey - .42) * bh / Math.max(.001, bh - wh) * 2, -1, 1) * .5 : 0;
      const cx = v[0] + bw / 2 + (bw - ww) / 2 * ax, cy = v[1] + bh / 2 + (bh - wh) / 2 * ay; return [fr.flip ? -ww : ww, wh, cx - .5, .5 - cy]; };
    function draw(now, t, playing) {
      const it = cur, s = it && it.slot, tt = (now - t0) / 1000; let zoom = 1, dim = 1, mixv = 0, fb = [1, 1];
      if (it && s && s.el.readyState >= 2) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[0]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.el); } catch (e) {}
        const u = clamp((t - it.t) / it.len, 0, 1);
        if (it.push) zoom += .16 * (u < .15 ? u * u / .3 : u - .075) / .925;   // one long slow walk in: it starts softly and never stops
        if (old && old.slot.el.readyState >= 2 && it.mix) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, old.slot.el); } catch (e) {} mixv = 1 - ease(clamp((t - (it.t - it.mix / 2)) / it.mix, 0, 1)); fb = fit(old.slot.el, old.item.z || 1, old.item); }
        it.z = zoom; const f = fit(s.el, zoom, it); gl.uniform4f(U.fa, f[0], f[1], f[2], f[3]);
      }
      // a dissolve begins before its beat: the coming shot shows through the one on screen
      const nx = items[ix + 1]; if (it && nx && nx.mix && nx.slot && nx.slot.rolling && nx.slot.el.readyState >= 2 && t > nx.t - nx.mix / 2) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nx.slot.el); } catch (e) {} mixv = ease(clamp((t - (nx.t - nx.mix / 2)) / nx.mix, 0, 1)); fb = fit(nx.slot.el, 1, nx); }
      const ta = song && song.showTitle ? ease(clamp((tt - .35) / 1.1, 0, 1)) * (1 - ease(clamp((tt - 4.6) / 1.2, 0, 1))) : 0, out = it && it.last && song && song.dur > 0 ? 1 - ease(clamp((t - (song.dur - 2.6)) / 2.2, 0, 1)) : 1, fade = (hasPic ? ease(clamp((now - picAt) / 900, 0, 1)) : 0) * out;
      // one grade for the whole song; the loud parts have a little more color and a harder curve, what is remembered in the bridge is pale
      { const ws = !it ? .92 : it.back ? .5 : it.tier === LOUD ? 1 : it.tier === MOVING ? .92 : .84, wc = !it ? .3 : it.tier === LOUD ? .4 : it.tier === MOVING ? .3 : .22; lookS += (ws - lookS) * .04; lookC += (wc - lookC) * .04; }
      gl.uniform4f(U.fb, fb[0], fb[1], fb[2] || 0, fb[3] || 0); gl.uniform2f(U.res, W, H); gl.uniform1f(U.band, band); gl.uniform1f(U.mixv, mixv); if (playing && now - grainAt > 41) { grainAt = now; gx = Math.random(); gy = Math.random(); } gl.uniform2f(U.goff, gx, gy); gl.uniform1f(U.gsize, Math.max(.75, W / 2100));
      gl.uniform1f(U.dim, dim * (1 - .3 * ta)); gl.uniform1f(U.sat, lookS); gl.uniform1f(U.con, lookC); gl.uniform1f(U.grain, .05); gl.uniform1f(U.hal, 1.6); gl.uniform1f(U.titleA, ta); gl.uniform1f(U.fade, fade);
      const hi = song ? song.hi : [1, 1, 1], sd = song ? song.sh : [.5, .5, .5]; gl.uniform3f(U.hi, hi[0], hi[1], hi[2]); gl.uniform3f(U.sh, sd[0], sd[1], sd[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const onHide = () => { hidden = document.hidden; last = 0; }; document.addEventListener('visibilitychange', onHide);
    size(); raf = requestAnimationFrame(frame);
    return {
      canvas: cv, shots: setShots, song: setSong, mood: tone,
      // the beat map came after the song began: the cuts are laid out anew, the shot on screen stays and becomes the one the new plan has here
      map(m, d) { if (!song || !m || song.map === m) return; if (d > 0) song.dur = d; const c = cur && !cur.stale ? cur : null, t = tPrev; lay(m, true); if (!c || t < 0) return; const i = lastLE(items.map(x => x.t), t), p = items[i]; if (!p) return; c.stale = false; c.t = p.t; c.len = p.len; c.tail = p.tail; c.tier = p.tier; c.per = p.per; c.beat = p.beat; c.open = p.open; c.sec = p.sec; c.bridge = p.bridge; c.last = p.last; c.ph = p.ph; c.plen = p.plen; c.drop = c.burst = c.big = false; c.mix = 0; if (p.slot) { p.slot.item = null; release(p.slot); } items[i] = c; if (c.shot && c.shot.sc) story.phr.set(c.ph, { sc: c.shot.sc, at: c.shot.t, sid: c.shot.id, back: false }); },
      // the song is about to end: the first shot of the next one is made ready now, so it's there on its first note
      ahead() { if (pre || !song || !pool.length) return; const keepS = story, keepT = titleLow; story = newStory(); const it = { t: 0, len: 6, tier: MOVING, e: .5, open: true, pre: true, lead: PRE, tail: 0, per: .5, sec: -1, ph: 'open' }, ok = choose(it, null); story = keepS; titleLow = keepT; if (!ok) return; const u = used.get(it.shot.id); if (u) u.song = cutN + 1; const free = slots.filter(s => !s.item && s !== (cur && cur.slot) && s !== (old && old.slot)); if (!free.length) { it.shot = null; return; } prepare(free[0], it, performance.now()); pre = it; },
      again() { if (!song) return; R = rng(seed += 104729); cutN++; lay(song.map); },
      plan: () => items.map(x => ({ t: +x.t.toFixed(3), len: +x.len.toFixed(3), tier: x.tier, sec: x.sec, ph: x.ph, kind: x.drop ? 'drop' : x.burst ? 'burst' : x.last ? 'last' : x.build ? 'build' : x.mix ? 'dissolve' : 'cut' })),
      stats: () => Object.assign({}, st, { short, pre: !!pre, band: +band.toFixed(3), views: files.map(f => f.view), cutsPlanned: items.length, shots: pool.length, scenes: scenes.length, climax: story && story.climax ? +story.climax.pos.toFixed(3) : null, dropT: items.dropT, ramp: ramp ? (ramp.url ? 'ready' : ramp.none ? 'none' : 'asked') : '', now: ix, tier: cur ? cur.tier : -1, pic: hasPic, files: files.length, dead: files.filter(f => f.dead).map(f => f.id), slots: slots.map(s => (s.item ? (s.rolling ? 'r' : s.ready ? 'k' : 's') : '-') + s.el.readyState).join(' ') }),
      destroy() {
        dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', onHide); cv.removeEventListener('webglcontextlost', onLost);
        for (const s of slots) { s.tok++; try { s.el.pause(); } catch (e) {} s.el.removeAttribute('src'); try { s.el.load(); } catch (e) {} s.item = null; } for (const p of pieces.values()) URL.revokeObjectURL(p.url); pieces.clear(); if (ramp && ramp.url) URL.revokeObjectURL(ramp.url); ramp = null;
        for (const t of texs) gl.deleteTexture(t); gl.deleteBuffer(quad); gl.deleteProgram(prog); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.remove(); items = []; pool = []; scenes = []; byId = new Map(); files = []; cur = old = null; story = null;
      },
    };
  }
  return { create, grid, rng };
})();
if (typeof module !== 'undefined') module.exports = Fanedit;
