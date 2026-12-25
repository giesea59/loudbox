/* fanedit.js: your films and shows, cut to the song that's playing (loaded by index.html when "Cut it to the music" is opened, see
   "cut to the music" there). Nothing here knows the player: index.html hands over the song's beat map and the shots the helper found
   in the videos, and this file is the director and the cutting room.
     const f = Fanedit.create({ box, clock: now => seconds of the song as you hear them, playing: () => bool, reduced, piece: (id, t, d) => a
                                promise of { url, from } for a few seconds of a video Edge can't open (from: where in the video it begins), frame: (now, canvas) => after every picture,
                                every: () => true: draw sixty pictures a second whether something changed or not (somebody records them) })
     f.shots([{ id, url, needs, w, h, dur, shots, talk, act, say, hit, skip, more }])   what can be shown, in the order of the story; call again whenever more is known
     f.song({ title, artist, map, dur, mood: [r, g, b], title: bool })   a new edit; f.map(map) when the beat map came later
     f.mood([r, g, b])  f.again()  f.ahead()  f.stay(yes: no song comes after this one, the last picture stays)  f.drive() (how hard the song drives, 0 to 1)  f.stats()  f.destroy()
   How it cuts. The song is laid out first: phrases of four bars, each calm, moving or loud by the song's own measure. A calm phrase is
   one shot or two, a verse gets a cut every four to eight beats, a chorus every two to four; single beats only right before the
   biggest drop. Nothing is shorter than 0.7 seconds but those two.
   What it tells. The video is told in its own order: the song's beginning is its beginning, its end the end, and the scene in which most
   happens waits for the biggest drop (plot() lays all of it out at once and does so again whenever more of the video is known). Shots that follow each other in the same place and light are a scene; a phrase of the song stays in
   one scene and shows two to four shots of it in their order, each until its movement has come to rest. Only the bridge looks back.
   How much has to happen comes from the song: drive() measures how hard it is (tempo, hits, loudness), and the helper heard in the
   sound of the video where much goes on (act), where somebody talks (say) and when something hits (hit). A hard song wants chases and
   fights in its loud parts and leaves a place after a quarter of a minute, a calm one wants people and looks and stays. Talking is for
   nobody. No picture comes twice while there is one nobody has seen, and the same view not within ten seconds.
   With little to cut from (a clip) there are fewer, longer shots.
   A drop gets the strongest single picture there is around it (power()), its hit on the beat. It's kept for it, and loaded into a video
   of its own up to a minute before. A cut that is due always comes: if its shot isn't there, the next one that stands ready takes its
   place, or the running picture jumps closer (standIn()).
   What it does to the picture: one grade (a film curve with a soft shoulder, the song's color in the shadows and around people but not
   on their skin, fine grain, a red rim around lamps) and few gestures a song: the picture holds its breath on the last beat before the
   first drop; the frame opens from its bars on the biggest drop, where the shot also slows down over real in-between pictures (made on the graphics card, see FLOW); one cut that carries a
   movement or a shape across; one long slow walk towards the last shot.
   Several silent <video> elements take turns. The next shots already stand on their first picture, the next one is already rolling
   when its beat comes, so a cut is only a change of which picture is drawn. */
const Fanedit = (() => {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mixN = (a, b, t) => a + (b - a) * t, ease = u => u * u * (3 - 2 * u);
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lastLE = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  const near = (a, t) => { const i = lastLE(a, t); let b = -1, d = 1e9; for (const j of [i, i + 1]) if (j >= 0 && j < a.length && Math.abs(a[j] - t) < d) { d = Math.abs(a[j] - t); b = j; } return [b, d]; };
  const POOL = 6, PRE = .1, MARGIN = .13, CALM = 0, MOVING = 1, LOUD = 2, MINLEN = .7, WIDE = 2.35, TV = 2, RAMP = .494, SAME = .79;

  /* ---------- the plan: where the cuts of this song are ---------- */
  // how hard a song drives, 0 (a lullaby) to 1: how fast it is, how often it's struck, how loud it was made. It decides how much has to
  // happen in the pictures, in the verses too
  const drive = (map, dur, lu) => map && map.bpm && dur > 0 ? clamp(clamp((map.bpm - 75) / 70, 0, 1) * .45 + clamp(((map.kicks || []).length / dur + (map.snares || []).length / dur - 3) / 4.5, 0, 1) * .35 + clamp(((lu || -11) + 13) / 6, 0, 1) * .35, 0, 1) : .4;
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
    // the biggest moment is the one the song rises to most: a drop, or the beginning of a loud part. One in the first quarter hardly
    // counts, because the story has to have begun by then. Towards it: two shots of two bars and one, then two single beats (the only
    // short shots of the song), and the moment itself stays for two bars. The other drops are just the first cut of their bar.
    let big = -1, rise = -1; for (const [d, w] of [...[...dropAt].map(d => [d, 1.25]), ...ph.filter((p, k) => k && p.tier === LOUD && ph[k - 1].tier !== LOUD).map(p => [p.a, 1])]) { const u = B[d] / dur, r = (E(B[d] + 1) - E(B[d] - per * 6) + E(B[d] + 1) * .3) * w * (u < .25 ? .3 : u > .93 ? .3 : u > .4 ? 1.15 : 1); if (r > rise) { rise = r; big = d; } }
    if (big > 0) dropAt.add(big);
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
    // and every shot long enough to see who does what: eight beats where it's calm, four in a verse, two in a chorus. What a drop cut short goes to the shot before it
    for (let i = out.length - 2; i > 0; i--) { const x = out[i], L = out[i + 1].t - x.t; if (!x.drop && !x.burst && !x.build && L < per * [7.5, 3.5, 1.8][x.tier]) out.splice(i, 1); }
    // the end: no more cuts in the last seconds; one long last shot, begun on a beat (shorter when the song goes out loud)
    if (dur > 45) { const L = clamp(per * (E(dur - 5) > .5 ? 8 : 16), 5, 14); let li = out.length; while (li > 2 && out[li - 1].t > dur - L - per * 2) li--; out.length = li; const [bi] = near(B, dur - L), t = bi >= 0 ? B[bi] : dur - L; if (t - out[li - 1].t > 1) out.push({ t, tier: CALM, e: E(t), last: true, sec: 99, ph: 'last' }); else { out[li - 1].last = true; out[li - 1].ph = 'last'; } }
    // never six cuts of the same length in a row
    for (let i = 0, run = 1; i + 2 < out.length; i++) { const a = out[i + 1].t - out[i].t, b = out[i + 2].t - out[i + 1].t; if (Math.abs(a - b) < a * .07) { run++; if (run >= 6 && !out[i + 2].drop && !out[i + 2].burst && !out[i + 2].last) { out.splice(i + 2, 1); run = 1; } } else run = 1; }
    out.dropT = big >= 0 ? B[big] : -1;
    // the first drop: the shot before it holds its breath for its last beat
    { const i = out.findIndex(x => x.drop && !x.big && x.t > 8); if (i > 0 && (out.dropT < 0 || out[i].t < out.dropT)) { out[i - 1].hold = true; out[i].land = true; } }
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
  // Slow motion over real in-between pictures: for two pictures of the video that follow each other, where did everything go? Three small
  // copies of each are compared, the smallest first; for a point halfway, the movement that makes both pictures agree there is kept,
  // then made finer and smoother. The grade then takes both pictures along that movement to where they'd be at any moment between them.
  const HP = 'precision highp float; varying vec2 v; uniform sampler2D A, B, P; uniform vec2 px, pp; uniform vec4 two;',
    COST = 'float cost(vec2 x, vec2 m){ float s = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = x + vec2(float(i), float(j)) * px, a = o - m * .5, b = o + m * .5; vec4 q = step(vec4(a, b), vec4(0.)) + step(vec4(1.), vec4(a, b)); s += dot(q, vec4(1.)) > .5 ? .16 : dot(abs(texture2D(A, a).rgb - texture2D(B, b).rgb), vec3(1.)); } return s; }',
    VOTE = step => HP + COST + 'void main(){ vec2 b = vec2(0.), w[9]; vec3 c0; float s[9], c = 1e9; w[8] = texture2D(P, v).xy; s[8] = 0.; c0 = texture2D(A, v - w[8] * .5).rgb; for (int n = 0; n < 8; n++) { float i = float(n) + step(4., float(n)); vec2 o = v + (vec2(mod(i, 3.), floor(i / 3.)) - 1.) * px * ' + step + '; w[n] = texture2D(P, o).xy; s[n] = .25 + .75 * exp(-dot(abs(texture2D(A, o - w[n] * .5).rgb - c0), vec3(1.)) * 6.); } for (int n = 0; n < 9; n++) { vec2 m = w[n]; float k = cost(v, m); for (int i = 0; i < 9; i++) k += .16 * s[i] * min(length((w[i] - m) / px), 3.); if (k < c) { c = k; b = m; } } gl_FragColor = vec4(b, 0., 1.); }',
    FLOW = {
      small: HP + 'void main(){ vec3 s = vec3(0.); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) s += texture2D(A, v + (vec2(float(i), float(j)) - 1.5) * .25 * px).rgb; gl_FragColor = vec4(s / 16., 1.); }',
      find: HP + COST + 'void main(){ vec2 b = vec2(0.); float c = 1e9; for (int j = -4; j <= 4; j++) for (int i = -6; i <= 6; i++) { vec2 m = vec2(float(i), float(j)) * px; float k = cost(v, m) + .6 * min(1., min(length((m - two.xy) / px), length((m - two.zw) / px) + .4) / 1.6); if (k < c) { c = k; b = m; } } gl_FragColor = vec4(b, 0., 1.); }',
      fine: HP + COST + 'void main(){ vec2 b = vec2(0.), g = texture2D(P, v).xy; float c = 1e9; for (int n = 0; n < 7; n++) { vec2 o = n == 1 ? vec2(1., 0.) : n == 2 ? vec2(-1., 0.) : n == 3 ? vec2(0., 1.) : n == 4 ? vec2(0., -1.) : vec2(0.); vec2 q = n == 5 ? two.xy : n == 6 ? two.zw : texture2D(P, v + o * pp).xy; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 m = q + vec2(float(i), float(j)) * px; float k = cost(v, m) + min(.16 * length((m - g) / pp), .5); if (k < c) { c = k; b = m; } } } gl_FragColor = vec4(b, 0., 1.); }',
      part: HP + COST + 'void main(){ vec2 b = texture2D(P, v).xy, g = b, h = px * .5; float c = cost(v, b); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 m = g + vec2(float(i), float(j)) * h; float k = cost(v, m) + .004; if (k < c) { c = k; b = m; } } h *= .6; if (cost(v, vec2(0.)) < c + .05) { gl_FragColor = vec4(0., 0., 0., 1.); return; } float l = cost(v, b - vec2(h.x, 0.)), r = cost(v, b + vec2(h.x, 0.)), d = cost(v, b - vec2(0., h.y)), u = cost(v, b + vec2(0., h.y)); b += h * .5 * vec2(clamp((l - r) / max(l - 2. * c + r, .003), -1., 1.), clamp((d - u) / max(d - 2. * c + u, .003), -1., 1.)); gl_FragColor = vec4(b, 0., 1.); }',
      // everybody listens to the neighbours: of the movements found next door the one is taken that fits the two pictures and most of those
      // around it (neighbours of the same color count most, so edges stay). A few rounds of this, and single wrong patches are gone
      vote: VOTE('1.'), far: VOTE('2.5'),
      even: HP + COST + 'void main(){ vec2 m0 = texture2D(P, v).xy, s = vec2(0.); vec3 c0 = texture2D(A, v - m0 * .5).rgb; float n = 0.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 o = v + vec2(float(i), float(j)) * px, m = texture2D(P, o).xy; float w = exp(-dot(abs(texture2D(A, o - m * .5).rgb - c0), vec3(1.)) * 9. - float(i * i + j * j) * .18); s += m * w; n += w; } s /= n; float wild = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; wild += min(length((texture2D(P, v + vec2(cos(a), sin(a)) * px * 5.).xy - s) / px), 12.); } gl_FragColor = vec4(s, cost(v, s) / 27. + max(0., wild / 8. - WILD0) * WILD1, 1.); }'.replace('WILD0', '3.').replace('WILD1', '.008'),
    };
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D A, B, T, G, N, F; uniform vec2 res, goff, between; uniform vec4 fa, fb; uniform vec3 hi, sh;
uniform float band, mixv, dim, sat, con, grain, gsize, titleA, fade, hal;
varying vec2 v; const vec3 LUM = vec3(.299, .587, .114);
vec3 pick(vec2 uv){ vec2 q = (uv - .5) * fa.xy + .5 + fa.zw; vec3 a;
  // between two pictures: each is carried along its movement; where they don't agree (something came out from behind something) the nearer one counts
  if (between.y > .5) { vec3 m = texture2D(F, q).xyz; a = texture2D(A, q - m.xy * between.x).rgb; vec3 n = texture2D(N, q + m.xy * (1. - between.x)).rgb; a = mix(a, n, mix(between.x, smoothstep(.3, .7, between.x), smoothstep(.15, .5, dot(abs(a - n), vec3(1.)))));
    a = mix(a, mix(texture2D(A, q).rgb, texture2D(N, q).rgb, between.x), smoothstep(.022, .06, m.z)); }   // nothing fits here (a reflection, spray): one simply melts into the other
  else a = texture2D(A, q).rgb;
  if (mixv > .002) a = mix(a, texture2D(B, (uv - .5) * fb.xy + .5 + fb.zw).rgb, mixv); return a; }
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
    const box = o.box, cv = document.createElement('canvas'), glo = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default' }, gl2 = cv.getContext('webgl2', glo), gl = gl2 || cv.getContext('webgl', glo);
    if (!gl) return null;
    cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let prog; try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link'); } catch (e) { console.warn('Loudbox, cut to the music: ' + e.message); cv.remove(); return null; }
    gl.useProgram(prog); const U = {}; for (const k of ['A', 'B', 'T', 'res', 'fa', 'fb', 'hi', 'sh', 'band', 'mixv', 'G', 'goff', 'gsize', 'dim', 'sat', 'con', 'grain', 'titleA', 'fade', 'hal', 'N', 'F', 'between']) U[k] = gl.getUniformLocation(prog, k);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; };
    const texs = [tex(0), tex(1), tex(2), tex(3)]; gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.T, 2); gl.uniform1i(U.G, 3); gl.uniform1i(U.N, 4); gl.uniform1i(U.F, 5);
    { const N = 256, a = new Float32Array(N * N), px = new Uint8Array(N * N * 4), Rg = rng(99); for (let i = 0; i < N * N; i++) a[i] = (Rg() + Rg() + Rg() + Rg() - 2) * .5;   // the grain: noise with a bell shape, a little soft
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = a[y * N + x] * .62 + (a[y * N + (x + 1) % N] + a[(y + 1) % N * N + x] + a[y * N + (x + N - 1) % N] + a[(y + N - 1) % N * N + x]) * .19, i = (y * N + x) * 4; px[i] = px[i + 1] = px[i + 2] = clamp(128 + v * 150, 0, 255); px[i + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); let grainAt = 0, gx = 0, gy = 0;   // (the grain changes with the film's pictures)
    // ---- the pictures between the pictures (see FLOW): the last pictures of one slowed-down video, small copies of them, and how things moved between two ----
    const tw = { ok: !!gl2 && !!gl.getExtension('EXT_color_buffer_float'), made: false, pg: null, todo: null, vs: null, slot: null, tok: 0, ring: [], k: 0, seen: -1, was: -1, wait: [], n: 0, pair: '', step: .042, usual: 0, stepAt: 0, twice: false, twiceAt: -1e9, m: -1, at: 0, px: null, two: [0, 0, 0, 0], cb: 0 };
    // its programs are made while the song runs, by the browser's own helpers and one after the other, long before the drop needs them: made on the spot they would cost a third of a second
    const par = gl.getExtension('KHR_parallel_shader_compile'), twDone = p => !par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR);
    function twMake() {
      if (tw.made || !tw.ok) return tw.made; try {
        if (!tw.pg) { tw.pg = {}; tw.todo = Object.keys(FLOW); tw.vs = sh(gl.VERTEX_SHADER, VS); }
        const k = tw.todo[0], was = tw.pg[k];
        if (k && !was) { const p = gl.createProgram(), f = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(f, FLOW[k]); gl.compileShader(f); gl.attachShader(p, tw.vs); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); gl.deleteShader(f); tw.pg[k] = { p }; return false; }
        if (k) { const p = was.p; if (!twDone(p)) return false; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + k); gl.useProgram(p); gl.uniform1i(gl.getUniformLocation(p, 'A'), 6); gl.uniform1i(gl.getUniformLocation(p, 'B'), 7); gl.uniform1i(gl.getUniformLocation(p, 'P'), 5); for (const u of ['px', 'pp', 'two']) was[u] = gl.getUniformLocation(p, u); gl.useProgram(prog); tw.todo.shift(); return false; }
        const plain = (w, h, half) => { const t = tex(6); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); return t; };
        tw.lv = [[160, 90], [80, 45], [40, 23]]; tw.fb = gl.createFramebuffer(); tw.ring = Array.from({ length: 6 }, () => ({ t: -1, due: -1, sync: null, pb: gl.createBuffer(), tx: tex(6), sm: tw.lv.map(l => plain(l[0], l[1])) })); tw.fl = [plain(40, 23, true), plain(80, 45, true), plain(160, 90, true), plain(160, 90, true), plain(40, 23, true), plain(80, 45, true)]; tw.px = new Uint8Array(40 * 23 * 4); for (const r of tw.ring) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pb); gl.bufferData(gl.PIXEL_PACK_BUFFER, tw.px.length, gl.STREAM_READ); } gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); tw.made = true;
        gl.bindFramebuffer(gl.FRAMEBUFFER, tw.fb); twFlow(tw.ring[0], tw.ring[1]); twPass('small', tw.fl[2], 160, 90, tw.ring[0].tx); twEnd();   // once dry: the first use of a program is slow
      } catch (e) { console.warn('Loudbox, slow motion: ' + e.message); tw.ok = false; gl.useProgram(prog); } return tw.made;
    }
    const twBind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
    function twPass(k, out, w, h, a, b, p, pw, ph) { const g = tw.pg[k]; gl.useProgram(g.p); if (p) twBind(5, p); if (b) twBind(7, b); twBind(6, a); gl.uniform2f(g.px, 1 / w, 1 / h); if (g.pp) gl.uniform2f(g.pp, 1 / (pw || w), 1 / (ph || h)); if (g.two) gl.uniform4f(g.two, tw.two[0], tw.two[1], tw.two[2], tw.two[3]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    const twEnd = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(prog); };
    // a slowed-down shot begins to roll: from now on every picture the video shows is kept. What the smallest copy of it looks like is asked
    // for and read a moment later, when the graphics card has it: waiting for it on the spot cost the page a fifth of its time
    const twDrop = () => { for (const r of tw.wait) if (r.sync) { gl.deleteSync(r.sync); r.sync = null; } tw.wait.length = 0; };
    function twFor(s) {
      if (!s.el.requestVideoFrameCallback || !tw.made) return; tw.slot = s; tw.tok = s.tok; tw.pair = ''; tw.n = 0; tw.usual = 0; tw.m = -1; tw.seen = tw.was = -1; tw.twice = false; tw.twiceAt = -1e9; for (const r of tw.ring) r.t = -1; twDrop(); const el = s.el, tok = s.tok;
      const got = (now, md) => { if (dead || lost || tw.slot !== s || s.tok !== tok) return; tw.cb = el.requestVideoFrameCallback(got); twRead(now); if (md.mediaTime <= tw.seen || tw.wait.length > 3) return; tw.seen = md.mediaTime;
        const r = tw.ring[tw.k++ % tw.ring.length]; r.t = -1; r.due = md.mediaTime; twBind(6, r.tx); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); } catch (e) { return; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, tw.fb); let from = r.tx; tw.lv.forEach(([w, h], i) => { twPass('small', r.sm[i], w, h, from); from = r.sm[i]; });
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pb); gl.readPixels(0, 0, 40, 23, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); twEnd(); gl.flush(); if (r.sync) tw.wait.push(r); };   // (none: the graphics just stopped)
      tw.cb = el.requestVideoFrameCallback(got);
    }
    function twRead(now) {   // the pictures whose small copy has arrived, in their order: now they can be used
      while (tw.wait.length) {
        const r = tw.wait[0], w = gl.clientWaitSync(r.sync, 0, 0); if (w === gl.TIMEOUT_EXPIRED) return; tw.wait.shift(); gl.deleteSync(r.sync); r.sync = null; if (w === gl.WAIT_FAILED) continue;
        const px = new Uint8Array(tw.px.length); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pb); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); tw.n++; let d = 0; for (let i = 0; i < px.length; i += 4) d += Math.abs(px[i] - tw.px[i]) + Math.abs(px[i + 1] - tw.px[i + 1]) + Math.abs(px[i + 2] - tw.px[i + 2]); d /= px.length * .75 * 255;
        // many videos hold a picture twice now and then (film made into 30 a second): the second one is left out, and what's drawn runs a little further behind
        if (tw.n > 2 && !tw.twice && d < .0025 && d < tw.usual * .12) { tw.n--; tw.twice = true; tw.twiceAt = now; continue; }
        // a hidden cut (the finder can miss one between two views of the same thing): nothing is ever put in between those two
        tw.twice = false; tw.px = r.px = px; r.d = tw.n > 1 ? d : 0; r.cut = tw.n > 3 && d > .03 && d > tw.usual * 2.6; if (!r.cut) tw.usual = tw.n > 2 ? mixN(tw.usual, d, .3) : d; if (tw.was >= 0 && r.due - tw.was < .12) tw.step = r.due - tw.was; tw.was = r.t = r.due;
      }
    }
    // the two movements most of a picture is made of (what's behind, and who is in front of it), from the smallest copies: they keep the
    // search from getting lost in things that look alike (trees, windows)
    function twTwo(A, B) {
      const W = 40, H = 23, out = [0, 0, 0, 0]; let list = null;
      for (let k = 0; k < 2; k++) { let bs = 1e9, bx = 0, by = 0; for (let sy = -4; sy <= 4; sy++) for (let sx = -7; sx <= 7; sx++) { let e = 0, n = 0; for (let q = 0, m = list ? list.length : W * H; q < m; q++) { const i = list ? list[q] : q, x = i % W + sx, y = (i / W | 0) + sy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const a = i * 4, b = (y * W + x) * 4, d = Math.abs(A[a] - B[b]) + Math.abs(A[a + 1] - B[b + 1]) + Math.abs(A[a + 2] - B[b + 2]); e += d < 70 ? d : 70; n++; } if (n < 12) continue; e = e / n + Math.hypot(sx, sy) * .25; if (e < bs) { bs = e; bx = sx; by = sy; } }
        out[k * 2] = bx / W; out[k * 2 + 1] = by / H; if (k) break; list = []; for (let i = 0; i < W * H; i++) { const x = i % W + bx, y = (i / W | 0) + by; if (x < 0 || y < 0 || x >= W || y >= H) continue; const a = i * 4, b = (y * W + x) * 4; if (Math.abs(A[a] - B[b]) + Math.abs(A[a + 1] - B[b + 1]) + Math.abs(A[a + 2] - B[b + 2]) > 36) list.push(i); } if (list.length < 24) { out[2] = out[0]; out[3] = out[1]; break; } }
      return out;
    }
    // how everything moved between two pictures, from the smallest copies to the biggest (into the first texture named in draw())
    function twFlow(a, b) {
      const [L0, L1, L2] = tw.lv, f = tw.fl; const small = [L2[0], L2[1], a.sm[2], b.sm[2]], mid = [L1[0], L1[1], a.sm[1], b.sm[1]], big = [L0[0], L0[1], a.sm[0], b.sm[0]]; gl.bindFramebuffer(gl.FRAMEBUFFER, tw.fb); twPass('find', f[0], ...small); twPass('far', f[4], ...small, f[0]); twPass('vote', f[0], ...small, f[4]); twPass('vote', f[4], ...small, f[0]); twPass('fine', f[1], ...mid, f[4], L2[0], L2[1]); twPass('far', f[5], ...mid, f[1]); twPass('vote', f[1], ...mid, f[5]); twPass('vote', f[5], ...mid, f[1]); twPass('fine', f[3], ...big, f[5], L1[0], L1[1]); twPass('far', f[2], ...big, f[3]); twPass('vote', f[3], ...big, f[2]); twPass('part', f[2], ...big, f[3]); twPass('even', f[3], ...big, f[2]); twEnd(); }
    // the two pictures around this moment of the video, and how far it is from one to the other (0 to 1); null: just draw the video
    function twNow(s, rate) {
      if (tw.slot !== s || tw.tok !== s.tok) return null; // what's drawn has a clock of its own, two pictures behind the video (three where pictures come twice); it goes a little slower or faster until that's right, it never jumps
      const nw = performance.now(); twRead(nw); const ct = s.el.currentTime, lag = (ct - tw.m) / tw.step, c = clamp(1 + (lag - (nw - tw.twiceAt < 1200 ? 2.9 : 2)) * .8, .55, 1.45); if (tw.m < 0 || lag < -.5 || lag > 6 || nw - tw.at > 200) tw.m = ct - tw.step * 2; else tw.m += (nw - tw.at) / 1000 * s.el.playbackRate * c; tw.at = nw; const m = tw.m; let a = null, b = null, top = null; for (const r of tw.ring) { if (r.t < 0) continue; if (!top || r.t > top.t) top = r; if (r.t <= m && (!a || r.t > a.t)) a = r; if (r.t > m && (!b || r.t < b.t)) b = r; }
      if (!top) return null; if (!a || !b || b.t - a.t > .13) return { a: a && !b ? a : b || top, b: null, u: 0 }; const k = clamp((.97 - rate) / .2, 0, 1); let u = (m - a.t) / (b.t - a.t); u = mixN(u < .5 ? 0 : 1, u, k); if (b.cut) return { a, b: null, u: 0 }; if (u < .02) return { a, b: null, u: 0 }; if (u > .98) return { a: b, b: null, u: 0 };
      const key = a.t + '|' + b.t; if (tw.pair !== key) { tw.pair = key; tw.two = twTwo(a.px, b.px); twFlow(a, b); }
      return { a, b, u };
    }
    let lost = false; const onLost = e => { e.preventDefault(); lost = true; if (o.fail) o.fail(); }; cv.addEventListener('webglcontextlost', onLost);

    // ---- the videos that take turns ----
    const slots = Array.from({ length: POOL }, (_, k) => { const el = document.createElement('video'); el.muted = true; el.defaultMuted = true; el.volume = 0; el.playsInline = true; el.preload = 'auto'; el.disablePictureInPicture = true; const s = { k, el, src: '', item: null, ready: false, rolling: false, base: 0, want: 0, since: 0, tok: 0, blob: '', busy: false, vn: 0, vat: 0 }; const seen = () => { s.vn++; s.vat = performance.now(); if (!dead) el.requestVideoFrameCallback(seen); }; if (el.requestVideoFrameCallback) el.requestVideoFrameCallback(seen); el.addEventListener('error', () => { if (s.item && el.getAttribute('src')) failed(s, 'error'); }); return s; });
    let files = [], pool = [], scenes = [], byId = new Map(), song = null, items = [], ix = -1, cur = null, old = null, raf = 0, last = 0, tPrev = -1, t0 = 0, seed = (Date.now() ^ Math.random() * 1e9) | 0, R = rng(seed), W = 0, H = 0, band = 1, bandRest = 1, hasPic = false, picAt = 0, anew = true, shownN = -1, opening = false, pieceBusy = 0, dead = false, hidden = document.hidden, cutN = 0, drawn = 0;
    const used = new Map(), pieces = new Map(), bad = new Set(), st = { cuts: [], due: 0, missed: 0, taken: 0, lost: [], standins: 0, closer: 0, frames: 0, late: 0, worst: 0, opened: 0, failed: 0, gaps: [], gestures: [] };
    let stays = false, story = null, flashes = [], pre = null, short = false, darkAt = .1, lookS = .9, lookC = .3, wide = false, wideUntil = -1, titleLow = false, lookAt = 0, lookD = 0;
    const newStory = () => ({ phr: new Map(), plan: new Map(), seen: [], recent: [], end: '', front: -1, climax: null, top: '', keep: new Map(), talks: 0, matched: false, pushed: false, at: null, since: 0, n: new Map() });

    // how wide the picture is between its bars: as wide as cinema if the video is; a TV picture would lose a quarter of its height that way (and
    // people their foreheads), so its bars are thin
    const shape = () => { let a = 9; for (const f of files) if (!f.dead && f.w > 0 && f.h > 0) { const v = f.view || [0, 0, 1, 1]; a = Math.min(a, f.w * (v[2] - v[0]) / (f.h * (v[3] - v[1]))); } return a < 1.95 ? TV : WIDE; };
    // how far a video may be shown closer before it gets soft: a third more than one of its points to one of the screen's
    const closer = f => clamp((f && f.w || 1280) * (f && f.view ? f.view[2] - f.view[0] : 1) * 1.3 / W, 1, 2);
    function size(soft) {
      const w = box.clientWidth || 1, h = box.clientHeight || 1, k = Math.min(window.devicePixelRatio || 1, 1920 / w, 1.5); W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k));
      // a wide window gets the cinema's bars; an upright or narrow one is filled, and the picture is cut to where the people are
      const a = W / H, w0 = shape(), A = a >= 1.6 ? Math.max(a, w0) : a <= 1.3 ? a : mixN(a, w0, ease((a - 1.3) / .3)), was = bandRest; bandRest = Math.min(1, (W / A) / H); if (was !== bandRest || band > 1) band = bandRest;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; anew = true; gl.viewport(0, 0, W, H); titleDraw(); }
    }
    const ro = new ResizeObserver(() => size()); ro.observe(box);

    // the opening title, set like in a cinema: the name wide and calm, the artist small under it; in the middle, or in the lower
    // third when somebody's face is in the middle
    function titleDraw() {
      if (lost) return; anew = true; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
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
    const tint = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b), people = s => s.sk > .012 ? clamp(s.sk * 8, 0, 1) * .65 + s.cl * .35 : s.cl * .25,
    // the same view once more: light and dark in the same places (a small picture of eight by five says so; without it, color and where the people are)
    // how strong a single picture is, for a drop: much happens, something hits, people are in it, and it can be made out
    power = (s, need) => s.hot * 2 + s.mv * .6 + s.hs * .5 + people(s) * .7 - s.tk * 2 - Math.max(0, 6.5 - s.see) * .3 - Math.max(0, .21 - s.l) * 9 - Math.max(0, need + PRE + .1 + 2 * MARGIN - s.len) * 1.5;
    const alike = (a, b) => { if (!a.sg || !b.sg) return tint(a, b) < .04 && Math.abs(a.cl - b.cl) < .05 && Math.abs(a.cx - b.cx) < .07 && Math.abs(a.cy - b.cy) < .1; if (tint(a, b) > .16) return false; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < 40; i++) { ab += a.sg[i] * b.sg[i]; aa += a.sg[i] * a.sg[i]; bb += b.sg[i] * b.sg[i]; } return ab > SAME * Math.sqrt(aa * bb); };
    // how much there is to see: the differences between its light and dark places (a bare wall or a black corner has none)
    const sees = h => { if (typeof h !== 'string' || h.length !== 40) return 6; const v = Array.from(h, c => parseInt(c, 36)), m = v.reduce((a, b) => a + b, 0) / 40; return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / 40); };
    const sign = h => { if (typeof h !== 'string' || h.length !== 40) return null; const v = Float32Array.from(h, c => parseInt(c, 36)); let m = 0; for (const x of v) m += x / 40; for (let i = 0; i < 40; i++) v[i] -= m; return v; }, level = (A, a, b) => { let s = 0, n = 0; for (let k = Math.floor(a * 2); k <= Math.floor(b * 2); k++) if (k < A.length) { s += A[k]; n++; } return n ? s / n / 99 : 0; };
    function setShots(list) {
      const was = new Map(files.map(f => [f.id, f])); files = list.map(f => { const w = was.get(f.id); return Object.assign(w && w.url === f.url ? w : { strikes: 0, dead: false }, f); }); pool = []; scenes = []; byId = new Map();
      let off = 0; const tot = files.reduce((a, f) => a + (f.dur || 0), 0) || 1;
      files.forEach((f, fi) => { f.off = off; off += f.dur || 0; if (f.dead) return; const talk = f.talk || [], skip = f.skip || []; f.view = view(f);
        for (const s of f.shots || []) { const a = s[0], b = s[0] + s[1]; if (s[1] < .9 || s[12] || bad.has(f.id + '@' + a) || skip.some(x => a < x[1] && b > x[0])) continue; let sp = 0; for (const x of talk) sp += Math.max(0, Math.min(b, x[1]) - Math.max(a, x[0]));
          // how much is going on in it (0 to 1): what the sound and the packets said about this moment, and how much moves; and how much of it is somebody talking
          const mv = Math.sqrt(s[2]), ac = f.act && f.act.length ? level(f.act, a, b) : -1, tk = clamp(Math.max(level(f.say || [], a, b) * 1.7, sp / s[1]), 0, 1) * (ac > .7 ? .6 : 1), hot = ac < 0 ? clamp(mv - Math.max(0, tk - .3) * .3, 0, 1) : clamp(clamp((ac - .5) / .45, 0, 1) * .5 + mv * .6 - Math.max(0, tk - .15) * .8, 0, 1);
          let hit = -1, hs = 0; for (const x of f.hit || []) { if (x[0] < a + .15) continue; if (x[0] > b - .35) break; if (x[1] > hs) { hs = x[1]; hit = x[0]; } }
          pool.push({ hot, tk, hit, hs: ac < .6 ? 0 : hs / 99, see: sees(s[19]), ht: s[17] == null ? -1 : s[17], hh: s[18] || 0, sg: sign(s[19]), f: fi, id: f.id + '@' + s[0], t: a, len: s[1], mv: Math.sqrt(s[2]), peak: s[3], l: s[4], r: s[5], g: s[6], b: s[7], cl: s[8], sp: clamp(sp / s[1], 0, 1), dx: s[10] || 0, dy: s[11] || 0, sk: s[13] || 0, cx: s[14] == null ? .5 : s[14], cy: s[15] == null ? .5 : s[15], rest: s[16] == null ? 1 : s[16] }); } });
      // a scene: shots that follow each other closely and look like each other, or like one a moment ago (two people talking are two pictures, one scene)
      // a new one begins where nothing of the last four shots comes back in the next four, measured by what is usual in this video
      const br = pool.map((s, i) => { byId.set(s.id, s); const p = pool[i - 1]; if (!p || p.f !== s.f || s.t - p.t - p.len > 5) return 9; let m = 9; for (let a = i - 1; a >= 0 && a > i - 5; a--) { const x = pool[a]; if (x.f !== s.f || s.t - x.t - x.len > 40) break; for (let b = i; b < pool.length && b < i + 4; b++) { const y = pool[b]; if (y.f !== s.f || y.t - s.t > 40) break; m = Math.min(m, tint(x, y) + Math.abs(x.l - y.l) * .8 + Math.abs(x.sk - y.sk) * .2 + (y.t - x.t - x.len) * .001); } } return m; });
      const usual = br.filter(v => v < 9).sort((a, b) => a - b), lim = clamp((usual[usual.length >> 1] || .05) * 1.9, .06, .16); let sc = null;
      pool.forEach((s, i) => { if (br[i] > lim * (s.hot > .6 && i && pool[i - 1].hot > .6 && s.t - pool[i - 1].t - pool[i - 1].len < .5 ? 2.2 : 1) || !sc || sc.shots.length >= 26) {   // (in a chase no two pictures look alike, and it's one scene)
        sc = { f: s.f, shots: [], id: s.id, i: scenes.length }; scenes.push(sc); } sc.shots.push(s); s.sc = sc; });
      // a place: scenes that follow each other without a gap (a quarry seen from two sides is one place)
      { let p = null; for (const c of scenes) { const a = c.shots[0].t, z = c.shots[c.shots.length - 1]; if (!p || p.f !== c.f || a - p.end > 6) p = { f: c.f, t: a, end: 0 }; p.end = z.t + z.len; c.place = p; } }
      for (const c of scenes) { let n = 0, mv = 0, l = 0, pp = 0, tk = 0; for (const s of c.shots) { const w = s.len; n += w; mv += s.mv * w; l += s.l * w; tk += s.tk * w; if (s.tk < .35) pp = Math.max(pp, people(s)); } { const h = c.shots.map(s => s.hot).sort((a, b) => b - a), k = Math.min(5, h.length); c.top = h[0]; c.hot = h.slice(0, k).reduce((a, b) => a + b, 0) / k; c.tk = tk / n; c.pw = Math.max(...c.shots.map(s => power(s, 1.4))); } c.t = c.shots[0].t; c.room = n - c.shots.length * 2 * MARGIN; c.mv = mv / n; c.l = l / n; c.pp = pp; c.pos = (files[c.f].off + c.t) / tot; c.first = c.shots[0]; { const v = []; for (const s of c.shots) if (!v.some(x => alike(x, s))) v.push(s); c.looks = v.length; } c.old = c.shots.some(s => used.has(s.id) && used.get(s.id).song !== cutN) ? 1 : 0; }
      const ls = pool.map(s => s.l).sort((a, b) => a - b); darkAt = Math.min(.11, (ls[ls.length >> 1] || .2) * .55); thin(); { const b = bandRest, was = band; size(true); if (b !== bandRest && hasPic) band = was; }
      if (story && song) { const again = c => { const s = c && byId.get(c.id); return s ? s.sc : null; }; story.climax = again(story.climax); story.seen = story.seen.map(again).filter(Boolean); for (const [k, p] of story.phr) { const s = byId.get(p.sid); p.sc = s ? s.sc : null; if (!p.sc) story.phr.delete(k); }
        // the shot that waits for a drop far ahead: now that more is known, there may be a stronger one
        const far = items.filter(x => x.early && x.shot && x.t - tPrev > 4.2), was = far.map(x => [x, story.phr.get(x.ph)]); for (const x of far) { used.delete(x.shot.id); story.phr.delete(x.ph); x.early = false; } plot();
        for (const [x, p] of was) { if (p && story.keep.get(x.shot.id) === x.ph) { x.early = true; story.phr.set(x.ph, p); used.set(x.shot.id, { n: 1, a: x.in, song: cutN }); continue; } if (x.slot) { const s = x.slot; x.slot = null; release(s); } x.shot = null; x.early = false; } }
    }
    // where the picture of a file is: inside its black bars, and without the strip that holds a logo if that costs less than a fifth
    function view(f) {
      const b = Array.isArray(f.box) && f.box.length === 4 && f.box[2] - f.box[0] > .5 && f.box[3] - f.box[1] > .4 ? f.box.slice() : [0, 0, 1, 1], L = Array.isArray(f.logo) && f.logo.length === 4 ? f.logo : null; if (!L) return b;
      const ba = TV / (16 / 9), area = v => { const w = v[2] - v[0], h = v[3] - v[1]; return w <= 0 || h <= 0 ? 0 : Math.min(w, h * ba) * Math.min(h, w / ba); }, full = area(b); let best = null, ba2 = 0;
      for (const v of [[b[0], Math.max(b[1], L[3]), b[2], b[3]], [b[0], b[1], b[2], Math.min(b[3], L[1])], [Math.max(b[0], L[2]), b[1], b[2], b[3]], [b[0], b[1], Math.min(b[2], L[0]), b[3]]]) { const a = area(v); if (a > ba2) { ba2 = a; best = v; } }
      return best && ba2 >= full * .66 ? best : b;
    }
    // the next song's first scene, before its plan is known: the first one with a long quiet shot
    function plotOpen() { let b = null, bs = -1e9; for (const c of scenes) { if (c.pos > .25 && b) break; if (files[c.f].dead || !c.shots.some(s => !bad.has(s.id))) continue; const k = -c.pos * 5 - c.first.sk * 6 - c.first.cl * .4 + (c.first.len > 5 ? .5 : 0) - c.mv - (c.old + (seenN(c) ? 1 : 0)) * .8; if (k > bs) { bs = k; b = c; } } if (b) story.plan.set('open', b); }
    // little to cut from: fewer cuts, so that every shot can stay for a while
    function thin() {
      const tot = files.reduce((a, f) => a + (f.dead ? 0 : f.dur || 0), 0); short = files.length > 0 && tot < 420; if (!short || !song || items.length < 3) return;
      const gap = clamp((song.dur || 180) / Math.max(6, tot / 3.2), 2.5, 24); let n = 0;
      for (let i = Math.max(ix + 2, 1); i < items.length; i++) { const x = items[i], p = items[i - 1]; if (x.slot || x.shot || x.drop || x.last || x.t - p.t >= gap) continue; items.splice(i--, 1); n++; }
      if (n) lens(items, song.dur, items[0].per);
    }

    // ---- the story: which scene each phrase of the song gets ----
    const seenN = c => story.n.get(c.id) || 0, left = c => c.shots.filter(s => !bad.has(s.id) && !(used.get(s.id) && used.get(s.id).song === cutN));
    // where in the video the song is at t (0 to 1): its beginning at the beginning, the scene of the biggest moment on that moment, its end at the end
    function where(t) {
      const d = song.dur > 0 ? song.dur : 240, u = clamp(t / d, 0, 1), c = story.climax, ud = items.dropT > 0 ? clamp(items.dropT / d, .02, .98) : -1;
      return c && ud > 0 ? u < ud ? u / ud * c.pos : c.pos + (u - ud) / (1 - ud) * (1 - c.pos) : u;
    }
    // the scene in which most happens is kept for the biggest moment of the song
    function climax(from) {
      if (story.climax && seenN(story.climax)) return; story.climax = null; if (!(items.dropT > 0)) return;
      const ud = items.dropT / (song.dur || 240), at = clamp(ud, .3, .85); let best = null, bs = -1e9; const big = (items.find(x => x.big && x.drop) || { len: 4 }).len * RAMP, after = items.filter(x => x.t >= items.dropT).length * .8, at0 = new Map(pool.map((s, i) => [s.id, i])), on = c => { let a = 0, n = 0; for (let i = at0.get(c.id); i < pool.length && n < 18; i++) if (pool[i].len > 1 && pool[i].f === c.f) { a += pool[i].hot; n++; } return n ? a / n : 0; }, tail = new Array(scenes.length); for (let i = scenes.length - 1, n = 0; i >= 0; i--) tail[i] = n += scenes[i].shots.filter(s => s.hot > .5 && s.len > 1.1).length;
      for (const c of scenes) { if (c.i <= from || files[c.f].dead || !c.shots.some(s => !bad.has(s.id)) || c.pos > .97) continue; const k = Math.max(...c.shots.map(s => power(s, big))) * .7 + c.hot * 1.4 + on(c) * 2 + Math.min(c.shots.length, 8) * .05 - c.tk - Math.max(0, after - tail[c.i]) * .1 - Math.max(0, Math.abs(c.pos - at) - .2) * 1.2 - (c.l < darkAt ? .4 : 0) - c.old * .25; if (k > bs) { bs = k; best = c; } }
      story.climax = best;
    }
    // All phrases that have no scene yet get one, together: the scenes keep their order in the video, are spread over the whole of it, the
    // biggest moment gets its scene, and each fits its phrase as well as that allows: how much has to happen comes from the song (its loud
    // parts and drops want the fights and chases, its verses people and looks, a hard song wants more of everything), talking is for
    // nobody. Done again whenever more of the video is known. The best way through is found by going through all of them (scenes times phrases).
    const here = c => { const a = story.at; return !!a && a.f === c.f && a.t > c.place.t - .1 && a.t < c.place.end; };
    function plot() {
      story.plan = new Map(); story.keep = new Map(); if (!scenes.length || !items.length) return; const by = new Map(), hard = song.drive; let from = -1;
      for (const it of items) { if (it.ph == null) continue; let g = by.get(it.ph); if (!g) by.set(it.ph, g = { ph: it.ph, t: it.t, len: 0, n: 0, one: it.len, per: it.per, tier: it.tier, open: !!it.open, last: !!it.last, back: !!it.bridge, build: !!it.build, big: false, drop: false }); g.len += it.len; g.n++; if (it.drop) { g.drop = true; g.one = it.len; if (it.big) g.big = true; } if (it.early && it.shot) g.pin = it.shot.sc; }
      for (const [k, p] of story.phr) if (p.sc && !p.back && by.has(k) && !by.get(k).pin) by.delete(k);
      for (const c of scenes) if (files[c.f].off + c.t <= story.front) from = c.i;   // the story has come this far: it never goes back
      const ph = [...by.values()].filter(g => !g.back && g.t > tPrev - .1); if (!ph.length) return; climax(from);
      const list = scenes.filter(c => c.i >= from && !files[c.f].dead && c.shots.some(s => !bad.has(s.id))); if (!list.length) return; const M = list.length, room = list.map(c => { const l = left(c).filter(s => s.tk < .35 && s.len > 1.1 && s.see > 2.4); const v = []; for (const s of l) if (!v.some(x => alike(x, s))) v.push(s); return { n: Math.min(l.length, v.length * 1.15), t: l.reduce((a, s) => a + s.len - 2 * MARGIN, 0) }; }), rich = files.some(f => f.act && f.act.length), more = files.some(f => f.more);
      // while more is still being looked at, what comes much later in the song will have places of its own: it doesn't have to live on what is known now
      const soon = ph.map(g => more ? clamp(1.35 - (g.t - Math.max(tPrev, 0)) / 50, .1, 1) : 1);
      const fits = ph.map(g => { const T = g.open ? 0 : g.last ? 1 : where(g.t), peak = g.big || g.drop, want = g.big ? 1 : g.drop ? .95 : g.tier === LOUD ? .35 + .55 * hard : g.build ? .5 + .35 * hard : g.tier === MOVING ? .2 + .35 * hard : .08 + .2 * hard; return Float64Array.from(list, c => {
        const h = peak ? c.top * .6 + c.hot * .4 : c.hot; let k = -Math.abs(c.pos - T) * (short ? 2 : rich ? g.tier === CALM ? 5 : 3 : g.tier === LOUD ? 6.5 : 9); k -= (h < want ? (want - h) * (g.tier === LOUD ? 6 : 2.8) : (h - want) * (g.tier === LOUD ? 2.4 * Math.max(0, .7 - hard) : g.tier === CALM ? 2.2 : 1.2 + 3 * (1 - hard))) + c.old * .5 + Math.max(0, Math.min(4, g.n) - c.looks) * (g.tier === LOUD ? .55 : .3) + c.tk * (g.tier === LOUD ? 2.6 : 1.8); k += c.pp * (g.tier === LOUD ? .5 : 1);
        // the story isn't run through ahead of the song, least of all while what lies between isn't known yet
        if (!g.big && !g.last && c.pos > T + .1) k -= (c.pos - T - .1) * (more ? 40 : 14); if (c.l < darkAt) k -= g.tier === LOUD ? 1.4 : g.tier === MOVING ? .7 : -.2;
        if (peak) k += (c.pw - 3) * (.6 + hard); if (g.big) k += c === story.climax ? 6 : 0; if (g.open) k -= c.first.sk * 6 + c.first.cl * .4 + c.pos * 5 - (c.first.len > 5 ? .5 : 0); if (g.last) k += c.shots.some(s => s.len > 6 && s.tk < .35) ? 1.6 : 0; if (g.pin && g.pin !== c) k -= 1e4;
        // long enough in one place: a hard song goes on after a quarter of a minute, a calm one stays twice as long
        if (!g.pin && !g.last && here(c)) k -= clamp((g.t - story.since - mixN(34, 15, hard)) / 7, 0, 3.5); return k + (R() - .5) * .3; }); });
      // f[i][j]: the best way to give phrases 0 to i a scene, i being the last one in scene j. A scene can carry several phrases in a row
      // (the way up to a drop belongs to its scene), as long as it has shots enough for all of them together
      const f = ph.map(() => new Float64Array(M).fill(-1e9)), way = ph.map(() => new Array(M));
      for (let i = 0; i < ph.length; i++) {
        for (let j = 0; j < M; j++) { let sum = 0, n = 0, t = 0; for (let p = i; p >= 0 && i - p < 7; p--) { const g = ph[p]; sum += fits[p][j] - (p < i ? ph[p + 1].drop && g.build ? -1.6 : .45 + .3 * (i - p) : 0); n += g.n * soon[p]; t += g.len * soon[p]; const over = 1.9 * Math.max(0, n - room[j].n) + .3 * Math.max(0, t * .9 - room[j].t); if (over > 30) break; let b = 0, q = -1; if (p) { b = -1e9; for (let z = 0; z < j; z++) if (f[p - 1][z] > b) { b = f[p - 1][z]; q = z; } } else if (list[j].i === from) b = -.6; const v = sum - over + b; if (v > f[i][j]) { f[i][j] = v; way[i][j] = [p, q]; } } }
      }
      { let i = ph.length - 1, j = 0; for (let q = 1; q < M; q++) if (f[i][q] > f[i][j]) j = q; if (f[i][j] < -1e8) { for (const g of ph) story.plan.set(g.ph, list[Math.min(M - 1, Math.round(where(g.t) * (M - 1)))]); } else while (i >= 0 && way[i][j]) { const [p, q] = way[i][j]; for (let z = p; z <= i; z++) story.plan.set(ph[z].ph, list[j]); i = p - 1; j = q; if (j < 0) break; } }
      // every drop gets the strongest picture of its scene, and nobody else may have it: something happens in it, it's long enough, and there is a shot or two before it that leads there
      for (const g of ph) if (g.drop) { const c = story.plan.get(g.ph), need = g.big ? g.one * RAMP : Math.min(g.one, g.per * 2); let b = null, bs = -1e9, n = 0; for (const s of left(c)) { n++; if (story.keep.has(s.id)) continue; const k = power(s, need) - Math.max(0, (g.big ? 4 : 2) - n) * .2; if (k > bs) { bs = k; b = s; } } if (b) story.keep.set(b.id, g.ph); }
      // the longest shot of the last scene waits for the last chords
      const z = items[items.length - 1], c = z && z.last && story.plan.get(z.ph); story.end = ''; if (c) { let b = null; for (const s of left(c)) if (!story.keep.has(s.id) && s.tk < .5 && (!b || Math.min(s.len, 14) >= Math.min(b.len, 14) - .3)) b = s; if (b) story.end = b.id; }
    }
    // how well shot b carries on what shot a was doing: the same movement (direction and speed), or the same shape in the same place
    function carries(a, b) {
      const sa = Math.hypot(a.dx, a.dy), sb = Math.hypot(b.dx, b.dy); let m = 0;
      if (sa > .06 && sb > .06) m = (a.dx * b.dx + a.dy * b.dy) / (sa * sb) * Math.min(sa, sb) / Math.max(sa, sb) * 1.25;
      if (a.sk > .015 && b.sk > .015) m = Math.max(m, 1.05 - Math.abs(a.cx - b.cx) * 5 - Math.abs(a.cy - b.cy) * 4 - Math.abs(a.cl - b.cl) * 2);
      return m;
    }
    // the scene of a phrase: the planned one; the bridge remembers one that was there before, with people in it
    function sceneFor(it, early) {
      const ok = c => c && !files[c.f].dead && c.shots.some(s => !bad.has(s.id)); let c = null;
      if (it.bridge && story.seen.length > 3) { let bs = -1e9; for (const x of story.seen.slice(0, -2)) { if (!ok(x) || seenN(x) > 1) continue; const k = x.pp * 1.6 - x.mv + left(x).length * .1 + R() * .4; if (k > bs) { bs = k; c = x; } } if (c) { story.n.set(c.id, seenN(c) + 1); return [c, true]; } }
      // (a phrase that ran out of shots may have gone further than its plan: then the others are planned again, the story doesn't go back)
      c = story.plan.get(it.ph); if (!ok(c) || !it.big && files[c.f].off + c.place.t < story.front - 1 && !here(c)) { plot(); c = story.plan.get(it.ph); }
      if (!ok(c)) { const T = where(it.t); let bs = -1e9; for (const x of scenes) { if (!ok(x)) continue; const k = -Math.abs(x.pos - T) - seenN(x); if (k > bs) { bs = k; c = x; } } }
      if (ok(c)) { if (early) return [c, false]; story.n.set(c.id, seenN(c) + 1); if (story.seen[story.seen.length - 1] !== c) story.seen.push(c); return [c, false]; } return [null, false];
    }

    // ---- the shot for a cut: the next one of its scene ----
    const need = it => it.len + it.lead + it.tail;
    function choose(it, prev, early) {
      if (!pool.length) return false; it.r1 = it.r1 == null ? R() : it.r1; it.rate = 1; const key = it.ph == null ? 't' + it.t : it.ph;
      let P = story.phr.get(key); if (!P) { story.phr.set(key, P = { sc: null, at: -1e9, back: !!it.bridge }); }
      const fresh = !P.sc; if (fresh) { [P.sc, P.back] = sceneFor(it, early); if (!P.sc) { story.phr.delete(key); return false; } P.at = -1e9; }
      let fl = 0; for (const x of flashes) if (x > it.t - 1 && x <= it.t + .001) fl++; const calmEyes = o.reduced || fl >= 2;
      const idx = items.indexOf(it);
      let best = null, bs = -1e9, least = .88, want = need(it) + .08;
      // the shot kept for the drop this phrase leads to: what comes before it in the video leads to it here too
      const lead = it.build ? items.find((x, i) => i > idx && x.drop) : null, goal = lead ? lead.shot || byId.get([...story.keep].filter(k => k[1] === lead.ph).map(k => k[0])[0]) : null, steps = goal ? items.indexOf(lead) - idx : 0, hard = song.drive, soft = closer(files[P.sc.f]) < 1.25;
      const again = s => story.recent.some(x => x.s !== s && Math.abs(it.t - x.t) < 10 && alike(x.s, s) && !(s.hot > .62 && x.s.hot > .62 && Math.abs(it.t - x.t) > 2.6));
      // any: false is what the story wants, 3 a shot nobody has seen in whatever order, true one that was there before, 2 whatever there is
      const tryScene = (c, any) => { let n = 0; const J = goal && goal.sc === c ? c.shots.indexOf(goal) : -1, near = J >= 0 && it.build; for (const s of c.shots) { if (bad.has(s.id) || s === prev && any !== 2 || s.t <= P.at && !any && !it.drop) continue; const kp = story.keep.get(s.id); if (kp && kp !== key && any !== 2 || s.id === story.end && !it.last && any !== 2) continue; const u = used.get(s.id), mine = u && u.song === cutN; if (mine && (!any || any === 3 || any === true && it.t - (u.t || 0) < 25)) continue; const room = s.len - 2 * MARGIN; let k = -n * (it.drop || near ? 0 : .35) - Math.max(0, 3.6 - s.see) * 1.4, slow = 1;
          const w = it.big && it.drop && !o.reduced ? it.len * RAMP + .1 : want; if (room < w) { slow = room / w; if (slow < (it.big ? .6 : it.last ? .55 : it.drop ? .85 : any === 2 ? .45 : least)) continue; k -= (1 - slow) * 5; }
          // nobody talks in a song: not on a drop, not in a loud part, and twice at the most in all of it. The same view again within ten seconds is no cut, unless much happens in it
          if (s.tk > .35) { if (!any || any === 3 || any !== 2 && (it.drop || it.tier === LOUD || story.talks >= 2)) continue; k -= 3 + s.tk; } else k -= s.tk * 2; if (again(s)) { if (any !== 2) continue; k -= 4; }
          // and the same framing doesn't come back in the same scene later on either, if there is anything else
          { let m = 0; for (const x of c.shots) if (x !== s) { const v = used.get(x.id); if (v && v.song === cutN && alike(x, s)) m++; } k -= m * (s.hot > .7 ? 1 : 1.7); }
          // the first look at a place is a wide one, then it goes closer. How much has to happen in it comes from the song
          k += people(s) * (it.tier === LOUD ? .5 : .9) + (fresh && !it.big ? -s.cl : s.cl) * .4 + Math.min(1, s.len / 4) * .3; if (it.drop) k += power(s, 0) + (kp === key ? 6 : 0); else if (it.tier === LOUD && hard > .5 || it.build) k += s.hot * (1 + hard); else k -= Math.abs(s.hot - (it.tier === LOUD ? .5 : it.tier === MOVING ? .15 + .5 * hard : .1)) * (1.8 - hard);
          if (near) { const j = c.shots.indexOf(s); k -= j > J ? 3 : Math.min(8, Math.abs(J - steps - j)) * .22; } if (it.open) k -= s.sk * 8 + s.cl * .5; if (it.last) k += (s.len > 7 ? 1 : 0) + (s.id === story.end ? 4 : 0); if (s === prev) k -= 40; if (mine) k -= (soft ? 5 : 2) + u.n + Math.max(0, (any === 2 ? 60 : 20) - Math.abs(it.t - (u.t || 0))) * .3;
          if (prev && calmEyes && s.l - prev.l > .15) k -= 9; if (prev && s.sc === prev.sc && s.t < prev.t) k -= 1.5;
          // one cut a song carries a movement or a shape over into another place
          if (fresh && prev && !story.matched && !it.open && !it.last && !it.big && it.t > 12 && prev.sc !== s.sc && carries(prev, s) > .8) k += 1.2;
          if (k > bs) { bs = k; best = s; } n++; if (n >= 5 && !it.drop && !near && any !== 3) break; } };
      // a shot that ends before its cut is due: the cut comes earlier, on the last beat of two the shot lasts for, and another shot takes the rest.
      // Nothing is stretched to fill a gap; slow motion is for one moment of the song
      // (four cuts of one length are enough: then a shot may also be slowed down to stay longer)
      const even = idx > 4 && [1, 2, 3].every(j => Math.abs(items[idx - j].len - items[idx - 4].len) < it.per * .2) && it.len > items[idx - 1].len * 1.5;
      const fitScene = (c, any) => { const n = Math.round(it.len / it.per), low = it.tier === LOUD ? 2 : 4; tryScene(c, any); if (!best && (even || n < 2 * low || it.tier === MOVING)) { least = even ? .6 : .72; tryScene(c, any); least = .88; } if (best || it.drop && it.big || it.burst || it.last && !any || it.open && !it.two || idx < 0) return; let k = 0, seen = 0; if (n < 4) return;
        for (const s of c.shots) { if (bad.has(s.id) || s.t <= P.at && !any && !it.drop || story.keep.has(s.id) && story.keep.get(s.id) !== key || s.tk > .35 || again(s)) continue; const u = used.get(s.id); if (u && u.song === cutN && (!any || any === 3)) continue; k = Math.max(k, Math.min(n - 2, Math.floor(((s.len - 2 * MARGIN) / .9 - it.lead - .08) / it.per / 2) * 2)); if (++seen >= 5) break; }
        if (n >= 2 * low && n - k < low) k = n - low; if (k < Math.min(low, n - 2) || k * it.per < MINLEN) return; const B = song.map && song.map.beats, [bi, bd] = B ? near(B, it.t + k * it.per) : [-1, 1], at = bi >= 0 && bd < it.per * .3 ? B[bi] : it.t + k * it.per, rest = it.t + it.len - at; if (rest < MINLEN) return;
        items.splice(idx + 1, 0, Object.assign({}, it, { t: at, len: rest, lead: PRE, mix: 0, beat: it.beat == null ? undefined : it.beat + k, shot: null, slot: null, fr: null, r1: null, match: false, push: false, drop: false, land: false, early: false, open: false, two: false })); it.hold = it.last = false; it.len = at - it.t; it.tail = 0; want = need(it) + .08; tryScene(c, any); };
      fitScene(P.sc, false); if (!best && !it.open) fitScene(P.sc, 3);
      // the song's beginning is the video's beginning: when no shot there is long enough for all of it, two share it
      if (!best && it.open) { it.two = true; fitScene(P.sc, false); if (!best) for (const c of scenes) { if (best || c.pos > .12) break; if (!files[c.f].dead) { fitScene(c, false); if (best) P.sc = c; } } }
      // this scene has no shot left for it: the story goes on in one that comes before the next phrase's, or in one close by that nobody has seen; only then something is shown again
      if (!best && !P.back) { let to = 1e9; const nx = items.slice(idx + 1).find(x => x.ph !== it.ph && story.plan.has(x.ph)), i = P.sc.i, go = c => { if (best || !c || files[c.f].dead || c === story.climax || seenN(c) || files[c.f].off + c.t < story.front - 30) return; fitScene(c, false); if (best) { P.sc = c; P.at = -1e9; story.n.set(c.id, 1); story.seen.push(c); } }; if (nx) to = story.plan.get(nx.ph).i; for (let j = i; scenes[j] && scenes[j].place === P.sc.place; j++) to = Math.max(to, j);
        for (let j = i + 1; j <= to && j < i + 12; j++) go(scenes[j]); if (!it.last) for (let d = 1; d < 7; d++) go(scenes[i - d]);
        // a shot of a scene close by that wasn't used in it
        for (let d = 1; d < 9 && !best; d++) for (const c of [i + d <= to ? scenes[i + d] : null, scenes[i - d]]) if (c && !best && !files[c.f].dead && files[c.f].off + c.t > story.front - 90) { fitScene(c, false); if (best) { P.sc = c; P.at = -1e9; } }
        // all of that is used up: the story goes on ahead of its plan, up to the next scene that is planned after that
        if (!best && !it.last) { let up = 1e9; for (const c of story.plan.values()) if (c.i > to && c.i < up) up = c.i; for (let j = Math.max(i, Math.min(to, scenes.length)) + 1; j <= up && j < i + 20 && scenes[j] && scenes[j].pos < where(it.t) + .04; j++) go(scenes[j]); } }
      if (!best) fitScene(P.sc, true);
      const p0 = idx > 0 && !it.drop && !it.last && !early ? items[idx - 1] : null, goesOn = s => !!(s && p0 && p0.shot === s && p0.slot && !(p0.ramp > 0) && p0.in + (p0.len + it.len) * (p0.rate || 1) < s.t + s.len - MARGIN);
      // the nearest scenes first: the story doesn't jump. When nothing new is left there, what was seen longest ago. What comes much later in the
      // video is left alone while the helper hasn't seen yet what lies between: a chase from the end, in the middle of the beginning, tells nothing
      if (!best) { const more = files.some(f => f.more), edge = Math.max(where(it.t) + .15, P.sc.pos + .08); for (const [any, wide] of more ? [[false, false], [2, false], [false, true], [2, true]] : [[false, true], [2, true]]) { const i = P.sc.i; for (let d = any ? 0 : 1; (any || !best) && d < scenes.length; d++) for (const c of d ? [scenes[i + d], scenes[i - d]] : [P.sc]) if ((any || !best) && c && !files[c.f].dead && (any || c !== story.climax) && (wide || c.pos <= edge)) tryScene(c, any); if (best && any === 2) { const u = used.get(best.id); if (u && u.song === cutN && it.t - (u.t || 0) < 20) { if (goesOn(prev)) best = prev; else if (!wide && it.t - (u.t || 0) < 8) best = null, bs = -1e9; } } if (best) { P.sc = best.sc; break; } } }
      // little is known yet, or there is little: a shot isn't cut to itself, it goes on
      if (best && best === prev && goesOn(prev)) { p0.len += it.len; p0.tail = it.tail; items.splice(idx, 1); if (fresh) story.phr.delete(key); return false; }
      if (!best) return false; if (!early) { if (!here(best.sc)) story.since = it.t; story.at = best; story.recent.push({ s: best, t: it.t }); if (story.recent.length > 14) story.recent.shift(); } if (best.tk > .35) story.talks++; it.early = !!early; const s = best, room = s.len - 2 * MARGIN, u = used.get(s.id); P.at = s.t; P.sid = s.id; if (!P.back && !early) story.front = Math.max(story.front, files[s.f].off + s.sc.t); if (fresh && prev && !story.matched && !items.some(x => x.land) && it.t > 12 && !it.big && !it.last && !P.back && prev.sc !== s.sc && carries(prev, s) > .8) { story.matched = true; it.match = true; }
      // the one slow-down of the song: the shot comes in at its own speed, sinks into slow motion where most happens, and comes back
      it.ramp = 0; if (it.big && it.drop && !o.reduced && it.len > 2 && s.mv > .12) { it.lead = .2; const src = it.len * RAMP, k = Math.min(1, room / src); if (k > .6) { it.ramp = k; it.rate = 1; const a = clamp(s.hs > .3 ? s.hit - src * k * .22 : s.t + s.peak * s.len - src * k * .55, s.t + MARGIN, Math.max(s.t + MARGIN, s.t + s.len - MARGIN - src * k)); it.fr = { z: 1, ax: null, ay: null, flip: false }; it.back = false; it.shot = s; it.in = a; it.out = s.t + s.len - .04; const us = u || { n: 0 }; us.n = 1; us.a = a; us.song = cutN; used.set(s.id, us); if (prev && s.l - prev.l > .2) flashes.push(it.t); return true; } it.lead = PRE; }
      // the scene has fewer shots left than this phrase has cuts: the shot simply stays, as long as it can
      { const same = []; for (let i = idx + 1; i > 0 && i < items.length && items[i].ph === it.ph && !items[i].drop && !items[i].burst && !items[i].last && !items[i].shot && !items[i].slot; i++) same.push(items[i]);
        const left = P.sc.shots.filter(x => x.t > s.t && !bad.has(x.id) && !(used.get(x.id) && used.get(x.id).song === cutN) && x.len - 2 * MARGIN >= MINLEN).length; let k = same.length - left;
        while (k > 0 && same.length && !it.drop && !it.burst && room >= want + same[0].len) { const nx = same.shift(), j = items.indexOf(nx); if (j < 0) break; items.splice(j, 1); it.hold = !!nx.hold; it.len += nx.len; it.tail = nx.tail; want = need(it) + .08; k--; } }
      if (room < want) it.rate = room / want > .97 ? 1 : Math.max(.45, room / want); const src = Math.min(want * it.rate, room);
      // where in the shot: so that its movement is seen whole and has come to rest when the cut comes
      const lo = s.t + MARGIN, hi = s.t + s.len - MARGIN - src, pk = s.t + s.peak * s.len, rs = s.rest < 1 ? s.t + s.rest * s.len : -1;
      let a = s.mv < .12 || it.open || it.last ? lo : rs > 0 ? Math.min(rs + .3 - src, pk - .35) : pk - src * .45;
      // something hits in this shot: on a drop it hits on the drop itself, in a loud part on the cut or on the beat after it
      const onHit = s.hs > .3 && (it.drop || it.tier === LOUD || it.build) && !(u && u.song === cutN) ? it.drop ? s.hit - .03 : s.hit - it.per * it.rate - .03 >= lo ? s.hit - it.per * it.rate - .03 : s.hit - .03 : -1; if (onHit >= lo && onHit <= hi + .12) { a = onHit - it.lead * it.rate; it.hits = true; } else it.hits = false;
      a = clamp(a, lo - it.lead * it.rate * .6, Math.max(lo, hi)) + it.lead * it.rate;
      // a shot that has to come back in the same song shows another part of its picture (never its mirror: signs and faces would be the wrong way round)
      const twice = u && u.song === cutN ? u.n : 0, sg = it.r1 < .5 ? 1 : -1; it.fr = twice ? [{ z: 1.3, ax: .7 * sg, ay: 0, flip: false }, { z: 1.3, ax: -.7 * sg, ay: 0, flip: false }, { z: 1.62, ax: 0, ay: -.3, flip: false }, { z: 1.45, ax: .4 * sg, ay: .3, flip: false }][(twice - 1) % 4] : { z: P.back ? 1.12 : 1, ax: null, ay: null, flip: false };
      // the two single beats before the biggest moment: if the picture hardly changes from one to the next, it steps closer each time instead
      if (it.burst && !twice) { const b = items[idx - 1], z = b && b.fr ? b.fr.z : 1; if (b && b.shot && tint(b.shot, s) < .1 && Math.abs(b.shot.cl - s.cl) < .15) it.fr = { z: Math.min(2, z * 1.36), ax: null, ay: null, flip: false }; }
      if (twice) a = clamp(lo + ((u.a - lo + src + (room - src) * .5) % Math.max(.01, room - src)), lo, Math.max(lo, hi)) + it.lead * it.rate;
      if (prev && s.l - prev.l > .2 && !it.pre) { flashes.push(it.t); if (flashes.length > 60) flashes.splice(0, 30); }
      if (it.open) { const low = s.sk > .015 && Math.abs(s.cy - .5) < .22; if (low !== titleLow) { titleLow = low; titleDraw(); } }
      it.back = P.back; it.shot = s; it.in = a; it.out = s.t + s.len - MARGIN * .5; const us = u || { n: 0 }; us.n = us.song === cutN ? us.n + 1 : 1; us.a = a; us.song = cutN; us.t = it.t; used.set(s.id, us); if (used.size > 6000) used.clear();
      return true;
    }

    // ---- getting a shot ready ----
    function release(s) { s.tok++; s.item = null; s.ready = s.rolling = false; try { s.el.pause(); } catch (e) {} }
    function failed(s, why) {
      const it = s.item; if (!it) return; st.failed++; const f = files[it.shot.f]; bad.add(it.shot.id); if (bad.size > 3000) bad.clear(); if (f && ++f.strikes >= 3) { f.dead = true; pool = pool.filter(x => files[x.f] !== f); }
      it.shot = null; it.slot = null; release(s); if (s.blob) { const p = pieces.get(s.blob); if (p) { URL.revokeObjectURL(p.url); pieces.delete(s.blob); } s.blob = ''; } s.src = ''; s.el.removeAttribute('src'); try { s.el.load(); } catch (e) {}
    }
    function prepare(s, it, now) {
      const f = files[it.shot.f], el = s.el, at = Math.max(0, it.in - it.lead * it.rate), tok = ++s.tok; s.item = it; it.slot = s; s.ready = s.rolling = false; s.since = now;
      el.pause();
      if (f.needs) {   // Edge can't open this one: the helper hands over the shot (of a long one, just these seconds) as a small video, kept for a while
        const sh = it.shot, whole = sh.len <= 14, a = whole ? Math.max(0, sh.t - .04) : at, d = whole ? sh.len + .04 : need(it) + .7, key = f.id + '@' + a.toFixed(2), put = p => { s.blob = key; s.src = p.url; s.base = p.from; s.want = at - p.from; el.src = p.url; try { el.currentTime = s.want; } catch (e) {} el.playbackRate = clamp(it.rate, .07, 4); s.since = performance.now(); };
        const have = pieces.get(key); if (have) { pieces.delete(key); pieces.set(key, have); put(have); return; }
        s.base = a; s.want = at - a; s.src = ''; s.blob = ''; pieceBusy++; s.busy = true;
        Promise.resolve(o.piece ? o.piece(f.id, a, d) : null).then(got => { pieceBusy--; s.busy = false; if (dead) { if (got) URL.revokeObjectURL(got.url); return; } if (!got) { if (s.tok === tok) failed(s, 'piece'); return; }
          const p = { url: got.url, from: got.from == null ? a : got.from }; pieces.set(key, p); for (const [k, q] of pieces) { if (pieces.size <= 14) break; if (!slots.some(x => x.blob === k)) { URL.revokeObjectURL(q.url); pieces.delete(k); } }
          if (s.tok === tok) put(p); }, () => { pieceBusy--; s.busy = false; if (s.tok === tok) failed(s, 'piece'); });
        return;
      }
      s.blob = '';
      if (s.src !== f.url) { s.src = f.url; el.src = f.url; }
      s.base = 0; s.want = at; try { el.currentTime = at; } catch (e) {} el.playbackRate = clamp(it.rate, .07, 4);
    }
    const isReady = s => { const el = s.el; return !s.busy && !el.seeking && el.readyState >= 2 && Math.abs(el.currentTime - s.want) < .5 + (s.rolling ? 2 : 0); };
    // a free video for this cut's shot
    function fill(it, now) {
      const f = files[it.shot.f]; if (f.needs && pieceBusy >= 3 && !pieces.has(f.id + '@' + Math.max(0, it.shot.t - .04).toFixed(2))) return false; const free = slots.filter(s => !s.item && s !== (cur && cur.slot) && s !== (old && old.slot)); if (!free.length) return false;
      if (short && cur && cur.shot === it.shot && free.length > 1) free.reverse(); prepare(free.find(s => s.src === f.url) || free.find(s => !s.src) || free[0], it, now); return true;
    }
    // the shot of a cut that's due isn't there (a jump in the song, a slow disk): the cut comes anyway. The next one that is ready takes its
    // place; if there is none, the picture that's running jumps closer
    function standIn(nx, t) {
      let b = null; for (const s of slots) { const i = s.item; if (i && i !== nx && i !== cur && i !== pre && i !== (old && old.item) && s.ready && s.el.readyState >= 2 && i.t > nx.t && !(i.big && i.drop) && (!b || i.t < b.item.t)) b = s; }
      if (nx.slot) { const s = nx.slot; nx.slot = null; release(s); } if (nx.shot && nx.shot !== (b && b.item.shot)) used.delete(nx.shot.id); nx.ramp = 0; nx.mix = 0;
      if (b) { const i = b.item; for (const k of ['shot', 'in', 'out', 'rate', 'fr', 'back', 'r1']) nx[k] = i[k]; nx.rate = Math.min(1, nx.rate || 1); i.shot = i.slot = null; i.early = false; i.ramp = 0; nx.slot = b; b.item = nx; st.standins++; return true; }
      if (!cur || !cur.slot || cur.slot.item !== cur || cur.slot.el.readyState < 2) return false;
      const c = cur, z = c.fr && c.fr.z > 1.05 ? 1 : 1.24; for (const k of ['shot', 'in', 'out', 'rate', 'back', 'r1']) nx[k] = c[k]; nx.fr = { z, ax: null, ay: null, flip: false }; nx.slot = c.slot; nx.slot.item = nx; nx.near = true; st.closer++; return true;
    }
    // a shot that took another's place can be too short for it: the next one comes on the last beat it lasts for
    function early(nx, t) {
      const has = Math.min((nx.out - nx.slot.el.currentTime - nx.slot.base) / .85, nx.near ? nx.per * 2.2 : 99), m = song.map; if (has >= nx.len || nx.len < 1.3) return; const bi = m && m.beats ? lastLE(m.beats, nx.t + Math.max(.75, has)) : -1, at = bi >= 0 && m.beats[bi] > nx.t + .6 ? m.beats[bi] : nx.t + Math.max(.75, has), rest = nx.t + nx.len - at; if (rest < .6) return;
      items.splice(items.indexOf(nx) + 1, 0, Object.assign({}, nx, { t: at, len: rest, mix: 0, lead: PRE, drop: false, burst: false, big: false, hold: false, land: false, early: false, near: false, beat: undefined, shot: null, slot: null, fr: null, r1: null, ramp: 0 })); nx.len = at - nx.t; nx.tail = 0;
    }
    function reach(t, now) {   // shots for the cuts that come next, as far as there are free videos
      let prev = cur ? cur.shot : null; const want = [], me = items[ix], nx = items[ix + 1];
      // a video that still waits for a cut that is over, or for one that no longer exists, is free again
      for (const s of slots) { const i = s.item; if (i && i !== cur && i !== pre && i !== me && i !== (old && old.item) && (i.t < t - .3 || items.indexOf(i) < 0)) { if (i.slot === s) i.slot = null; release(s); } }
      if (me && me !== cur && (!cur || cur.stale) && (!nx || nx.t - t > .7)) want.push(me);   // the cut we are in only needs a shot when nothing of this song is showing
      // the next drop gets its shot long before its time, in a video of its own: whatever happens until then, it's there
      const dropI = items.findIndex((x, i) => i > ix && x.drop && x.t > t + .05), drop = dropI > 0 && items[dropI].t - t < 60 ? items[dropI] : null, most = POOL - 2;
      for (let i = ix + 1; i < items.length && want.length < most; i++) { const it = items[i]; if (it.t - t > 12 && want.length >= 2) break; if (drop && want.length === most - 1 && i < dropI) break; if (it.t - t > .05) want.push(it); }
      if (drop && !want.includes(drop) && (cur || want[0] && want[0].slot)) { if (!drop.shot && !choose(drop, null, true)) drop.shot = null; if (drop.shot && !drop.slot) fill(drop, now); }
      for (const it of want) {
        if (items.indexOf(it) < 0) continue;   // it became part of the shot before it
        if (it.early && it.shot) { it.early = false; const s = it.shot, c = s.sc; story.front = Math.max(story.front, files[s.f].off + c.t); story.n.set(c.id, seenN(c) + 1); if (story.seen[story.seen.length - 1] !== c) story.seen.push(c); if (!here(c)) story.since = it.t; story.at = s; story.recent.push({ s, t: it.t }); }
        if (!it.shot && !choose(it, prev)) break;
        // the story has gone further than the shot that waits for the next drop: the drop looks again, in the place the story is in now
        if (drop && drop.early && drop.shot && it !== drop && drop.t - t > 3.5 && files[drop.shot.f].off + drop.shot.sc.place.end < story.front) { const s = drop.slot; used.delete(drop.shot.id); story.keep.delete(drop.shot.id); story.phr.delete(drop.ph); drop.slot = drop.shot = null; drop.early = false; if (s) release(s); plot(); }
        if (!it.slot && !fill(it, now)) break;
        prev = it.shot;
      }
      for (const s of slots) if (s.item && !s.ready && !s.rolling) { if (isReady(s)) s.ready = true; else if (now - s.since > 5000 && !s.busy) failed(s, 'slow'); }
    }

    // ---- a new song, a jump, a new start ----
    // keep: the shots that already stand on their first picture go to the next cuts of the new plan (the beat map came, a new cut was asked for), so no cut is lost
    function lay(map, keep) {
      if (!song) return; const t = tPrev, stand = keep ? slots.filter(s => s.item && s.item !== cur && s.item !== pre && s.item.shot && !s.item.early && !s.rolling && !(old && old.slot === s)).sort((a, b) => a.item.t - b.item.t) : [];
      song.map = map || null; song.drive = drive(song.map, song.dur, song.lu); items = grid(song.map, song.dur, R); ix = -1; tPrev = -1; if (cur) cur.stale = true;
      if (!keep || !story) { story = newStory(); flashes = []; } else { story.phr = new Map(); story.climax = null; story.keep = new Map(); }
      wide = false; wideUntil = -1; for (const c of scenes) c.old = c.shots.some(s => used.has(s.id) && used.get(s.id).song !== cutN) ? 1 : 0;
      for (const s of slots) if (s.item && s.item !== cur && s.item !== pre && !stand.includes(s)) { s.item.slot = null; release(s); }
      let i = items.findIndex(x => x.t > t + .05); for (const s of stand) { const was = s.item, x = i >= 0 ? items[i++] : null; if (!x || x.drop || x.burst || x.last) { was.slot = null; release(s); continue; } x.shot = was.shot; x.in = was.in; x.out = was.out; x.rate = was.rate; x.r1 = was.r1; x.fr = was.fr; x.lead = was.lead; x.mix = 0; x.slot = s; s.item = x; story.phr.set(x.ph, { sc: was.shot.sc, at: was.shot.t, sid: was.shot.id, back: false }); }
      // the first shot of this song was made ready while the last one ended
      if (pre) { const a = items[0], s = pre.slot; if (a && s && pre.shot && !keep) { a.shot = pre.shot; a.in = pre.in; a.out = pre.out; a.rate = pre.rate; a.r1 = pre.r1; a.fr = pre.fr; a.slot = s; s.item = a; const u = used.get(a.shot.id); if (u) { u.song = cutN; u.n = 1; } const c = a.shot.sc; if (c) { story.n.set(c.id, 1); story.seen.push(c); story.phr.set(a.ph, { sc: c, at: a.shot.t, sid: a.shot.id, back: false }); } } else if (s) { s.item = null; release(s); } pre = null; }
      thin(); plot();
    }
    function setSong(sg) {
      cutN++; song = Object.assign({ showTitle: true }, sg); t0 = performance.now(); R = rng(seed += 7919); titleLow = false; lay(sg.map);
      tone(sg.mood); titleDraw();
    }
    // the song's color, for the shadows; the highlights lean a little the other way (a gray cover gives the old teal and warm)
    function tone(m) { if (!song) return; anew = true; m = m || [.4, .6, .9]; const mx = Math.max(m[0], m[1], m[2], .01), mn = Math.min(m[0], m[1], m[2]), c = mx - mn < .08 * mx ? [.42, .72, 1] : m.map(v => v / mx), l = .299 * c[0] + .587 * c[1] + .114 * c[2]; song.sh = c.map(v => clamp(.5 + (v - l) * .9, 0, 1)); song.hi = c.map(v => clamp(1 - (v - l) * .16, .86, 1.1)); }
    function seat(t) {   // after a jump: the cut we are in, and nothing prepared for the old place
      ix = lastLE(items.map(x => x.t), t); if (cur && cur !== items[ix]) cur.stale = true; const keep = items.slice(Math.max(0, ix), ix + 5);   // what stands ready for the next cuts stays
      for (const s of slots) if (s.item && s.item !== cur && s.item !== pre && s.item !== (old && old.item) && !keep.includes(s.item)) { s.item.slot = null; if (s.item.t < t - .05) s.item.shot = null; release(s); }
      // back in the song: the story is told again from there, with everything it had
      if (tPrev - t > 1.5 && story) { for (const [k, u] of used) if (u.song === cutN) used.delete(k); for (const x of items) if (x !== cur && x !== pre && x.t > t - 60) { if (x.slot) { const s = x.slot; x.slot = null; release(s); } x.shot = null; x.early = false; } const m = story.matched, p = story.pushed; story = newStory(); story.matched = m; story.pushed = p && t > song.dur - 20; tPrev = t; plot(); }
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
      const slowed = it.ramp || it.rate < .92; if (slowed && !(tw.slot === s && tw.tok === s.tok)) twFor(s); if (it.ramp) st.gestures.push({ t: +t.toFixed(2), what: 'slow motion' }); if (it.match && kind === 'cut') st.gestures.push({ t: +t.toFixed(2), what: 'match cut' });
      if (it.land && !o.reduced && kind === 'cut') st.gestures.push({ t: +t.toFixed(2), what: 'held breath' }); if (it.last && !o.reduced && !story.pushed) { story.pushed = true; it.push = true; st.gestures.push({ t: +t.toFixed(2), what: 'push in' }); }
      if (kind === 'cut') { const m = song.map, bt = m && m.beats ? near(m.beats, it.t)[1] : null, sh = it.shot; st.cuts.push({ t: +it.t.toFixed(3), ms: +((t - it.t) * 1000).toFixed(1), beat: it.beat, off: bt == null ? null : +(bt * 1000).toFixed(1), tier: it.tier, len: +it.len.toFixed(2), kind: it.drop ? 'drop' : it.burst ? 'burst' : it.last ? 'last' : it.mix ? 'dissolve' : 'cut', shot: sh.id, at: +it.in.toFixed(2), scene: sh.sc ? sh.sc.id : '', pos: sh.sc ? +sh.sc.pos.toFixed(3) : 0, ph: it.ph, back: !!it.back, l: sh.l, dl: was ? +(sh.l - was.l).toFixed(3) : 0, pp: +people(sh).toFixed(2), mv: +sh.mv.toFixed(2), hot: +sh.hot.toFixed(2), hs: it.hits ? +sh.hs.toFixed(2) : 0, tk: +sh.tk.toFixed(2), ht: sh.ht, rate: +(+it.rate).toFixed(2), ready: s.el.readyState }); if (st.cuts.length > 5000) st.cuts.splice(0, 1000); } else st.opened++;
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
        if (nx && nx.slot && nx.slot.ready && !nx.slot.rolling && playing && t >= nx.t - nx.lead) { nx.slot.rolling = true; const p = nx.slot.el.play(); if (p && p.catch) p.catch(() => {}); if (nx.ramp || nx.rate < .92 && !(cur && cur.slot === tw.slot && cur.rate < .92)) twFor(nx.slot); }
        while (nx && t >= nx.t - half) {
          cutNow = true; ix++; st.due++; if (nx.slot && (nx.slot.ready || nx.slot.rolling) && nx.slot.el.readyState >= 2) show(nx, t, now, t - nx.t < .25 ? 'cut' : 'open'); else if (standIn(nx, t)) { early(nx, t); show(nx, t, now, t - nx.t < .25 ? 'cut' : 'open'); } else { if (hasPic) { st.missed++; st.lost.push(+nx.t.toFixed(2)); } if (nx.slot) { const s = nx.slot; nx.slot = null; nx.shot = null; release(s); } if (cur && !cur.stale) cur.len += nx.len; if (nx.len > 2.6 && !nx.again) { const m = song.map, bi = m && m.beats ? lastLE(m.beats, t + 1.1) + 1 : -1, at = bi > 0 && bi < m.beats.length ? m.beats[bi] : t + 1.2; if (nx.t + nx.len - at > 1.2) { const re = Object.assign({}, nx, { t: at, len: nx.t + nx.len - at, again: true, mix: 0, lead: PRE, drop: false, burst: false, big: false, hold: false, land: false, early: false, shot: null, slot: null }); if (cur && !cur.stale) cur.len -= re.len; items.splice(ix + 1, 0, re); } } }
          nx = items[ix + 1];
        }
        if (old && t >= old.until) { release(old.slot); old = null; }
      }
      // how fast each video runs, and that none of them runs out of its shot
      for (const s of slots) { const it = s.item, el = s.el; if (!it || !s.rolling) continue; if (!playing || hidden) { if (!el.paused) el.pause(); continue; } if (el.paused && !el.ended) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
        const u = clamp((t - it.t) / it.len, 0, 1); let r = it.ramp ? it === cur ? rampRate(u) * it.ramp : 1 : it.rate; if (it.hold && it === cur && !o.reduced) { const k = it.t + it.len - t; if (k < it.per) r *= mixN(.1, 1, ease(clamp(k / it.per, 0, 1))); } it.now = r; const left = it.out - (el.currentTime + s.base), time = it.stale ? 1 : it.t + it.len + it.tail - t;
        if (left < r * Math.max(.05, time)) r = Math.max(.07, left / Math.max(.05, time)); r = clamp(r, .07, 4); if (Math.abs(el.playbackRate - r) > .02) el.playbackRate = r; }
      // the bars: they open fast and close slowly
      { const want = wide && t < wideUntil && t >= 0 ? 1 : bandRest; if (wide && t >= wideUntil) wide = false; opening = Math.abs(band - want) > .0005; if (opening) band += (want - band) * (1 - Math.exp(-dt / (want > band ? 110 : 900))); else band = want; }
      // a screen that shows 144 or 240 pictures a second gets 60 of them drawn; a cut is drawn at once
      if (!tw.made && tw.ok && hasPic && !cutNow && now - picAt > 4000 && now - tw.stepAt > 250) { tw.stepAt = now; twMake(); }
      if (cutNow || now - drawn > 15.4 && (anew || moves(now, t))) { drawn = now; draw(now, t, playing); if (o.frame) o.frame(now, cv); }
    }
    // A film has 24 pictures a second. Something is drawn when the next one is there, or while something moves by itself: a title, a dissolve,
    // the bars, a gesture, slow motion. That's a third of the work, and other programs need the graphics card too
    function moves(now, t) {
      const it = cur, s = it && it.slot; if (!s || !s.el.requestVideoFrameCallback || o.every && o.every()) return true; if (s.vn !== shownN || now - drawn > 250) return true;
      if (now - picAt < 1000 || now - t0 < 6000 || old || opening || now - lookAt < 2500 || it.ramp || it.rate < .92 || it.push || it.land && t - it.t < .6 || it.hold && it.t + it.len - t < it.per + .05 || it.last && song && t > song.dur - 2.8) return true;
      const nx = items[ix + 1]; return !!(nx && nx.mix && t > nx.t - nx.mix / 2 - .03);
    }
    // which part of a video's frame is shown: inside the file's own picture (no bars, no logo), as wide as ours, closer by z, and where
    // something has to go, it's not the people: the shot knows where the eye goes
    const fit = (el, z, it) => { const sh = it && it.shot, f = sh && files[sh.f], v = f && f.view || [0, 0, 1, 1], fr = it && it.fr || {}, va = (el.videoWidth || 16) / (el.videoHeight || 9), ba = W / (H * band), bw = v[2] - v[0], bh = v[3] - v[1], pa = va * bw / bh; z *= fr.z || 1;
      if (z > 1) z = Math.min(z, Math.max(1, (el.videoWidth || 1280) * bw * 1.36 / W)); const ww = (pa > ba ? bw * ba / pa : bw) / z, wh = (pa > ba ? bh : bh * pa / ba) / z, ex = sh ? (sh.cx - v[0]) / bw : .5, ey = sh ? (sh.cy - v[1]) / bh : .5;
      const ax = fr.ax != null ? fr.ax : ww < bw * .97 ? clamp((ex - .5) * bw / Math.max(.001, bw - ww) * 2, -1, 1) * (ww < bw * .8 ? 1 : .6) : 0;
      // up and down: more is taken away at the bottom than at the top, and never the top of a head
      let y0 = fr.ay != null ? (bh - wh) * (.5 + fr.ay / 2) : mixN((bh - wh) * .25, clamp(ey * bh - wh * .42, 0, bh - wh), .4); if (sh && sh.ht >= 0) y0 = Math.min(y0, Math.max(0, sh.ht - v[1] - .03)); else if (sh && sh.cl > .5) y0 = Math.min(y0, (bh - wh) * .15);
      const cx = v[0] + bw / 2 + (bw - ww) / 2 * ax, cy = v[1] + y0 + wh / 2; return [fr.flip ? -ww : ww, wh, cx - .5, .5 - cy]; };
    // a film has 24 pictures a second and the screen 60: each of them is taken over once, not every time something is drawn
    const held = { s: null, tok: 0, n: -1, k: 0 };
    function take(s, now) {
      gl.bindTexture(gl.TEXTURE_2D, texs[0]); if (held.s === s && held.tok === s.tok && held.n === s.vn && s.vn && (s.el.paused ? held.k > 3 : now - s.vat < 130)) return;
      held.k = held.s === s && held.n === s.vn ? held.k + 1 : 1; held.s = s; held.tok = s.tok; held.n = s.vn; st.taken++; try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.el); } catch (e) {}
    }
    function draw(now, t, playing) {
      const it = cur, s = it && it.slot, tt = (now - t0) / 1000, fresh = anew || !s || s.vn !== shownN; anew = false; shownN = s ? s.vn : -1; let zoom = 1, dim = 1, mixv = 0, fb = [1, 1], tn = null;
      if (it && s && s.el.readyState >= 2) {
        if ((it.ramp || it.rate < .92) && (tn = twNow(s, it.now || 1))) { twBind(0, tn.a.tx); if (tn.b) { twBind(4, tn.b.tx); twBind(5, tw.fl[3]); st.tween = (st.tween || 0) + 1; } }
        else { gl.activeTexture(gl.TEXTURE0); take(s, now); }
        const u = clamp((t - it.t) / it.len, 0, 1);
        if (it.hold && !o.reduced && it.t + it.len - t < it.per) dim = 1 - .3 * ease(clamp(1 - (it.t + it.len - t) / it.per, 0, 1));   // the held breath before the first drop: nearly still, and a little darker
        if (it.land && !o.reduced && t - it.t < .5) zoom += Math.min(.09, closer(files[it.shot.f]) - 1 + .05) * Math.pow(1 - clamp((t - it.t) / .5, 0, 1), 3);   // and the drop lands: close, and settles
        if (it.push) zoom += Math.min(.16, closer(files[it.shot.f]) - 1 + .06) * (u < .15 ? u * u / .3 : u - .075) / .925;   // one long slow walk in: it starts softly and never stops
        if (old && old.slot.el.readyState >= 2 && it.mix) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, old.slot.el); } catch (e) {} mixv = 1 - ease(clamp((t - (it.t - it.mix / 2)) / it.mix, 0, 1)); fb = fit(old.slot.el, old.item.z || 1, old.item); }
        it.z = zoom; const f = fit(s.el, zoom, it); gl.uniform4f(U.fa, f[0], f[1], f[2], f[3]);
      }
      // a dissolve begins before its beat: the coming shot shows through the one on screen
      const nx = items[ix + 1]; if (it && nx && nx.mix && nx.slot && nx.slot.rolling && nx.slot.el.readyState >= 2 && t > nx.t - nx.mix / 2) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1]); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nx.slot.el); } catch (e) {} mixv = ease(clamp((t - (nx.t - nx.mix / 2)) / nx.mix, 0, 1)); fb = fit(nx.slot.el, 1, nx); }
      const ta = song && song.showTitle ? ease(clamp((tt - .35) / 1.1, 0, 1)) * (1 - ease(clamp((tt - 4.6) / 1.2, 0, 1))) : 0, out = it && it.last && song && song.dur > 0 ? 1 - (stays ? .4 : 1) * ease(clamp((t - (song.dur - 2.6)) / 2.2, 0, 1)) : 1, fade = (hasPic ? ease(clamp((now - picAt) / 900, 0, 1)) : 0) * out;
      // one grade for the whole song; the loud parts have a little more color and a harder curve, what is remembered in the bridge is pale
      { const ws = !it ? .92 : it.back ? .5 : it.tier === LOUD ? 1 : it.tier === MOVING ? .92 : .84, wc = !it ? .3 : it.tier === LOUD ? .4 : it.tier === MOVING ? .3 : .22; if (Math.abs(ws - lookS) + Math.abs(wc - lookC) > .004) { if (!lookAt || now - lookAt > 2500) lookAt = now; const k = 1 - Math.exp(-Math.min(100, now - lookD) / 400); lookS += (ws - lookS) * k; lookC += (wc - lookC) * k; } lookD = now; }
      gl.uniform2f(U.between, tn ? tn.u : 0, tn && tn.b ? 1 : 0); gl.uniform4f(U.fb, fb[0], fb[1], fb[2] || 0, fb[3] || 0); gl.uniform2f(U.res, W, H); gl.uniform1f(U.band, band); gl.uniform1f(U.mixv, mixv); if (playing && (fresh && now - grainAt > 30 || now - grainAt > 58)) { grainAt = now; gx = Math.random(); gy = Math.random(); } gl.uniform2f(U.goff, gx, gy); gl.uniform1f(U.gsize, Math.max(.75, W / 2100));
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
      ahead() { if (pre || !song || !pool.length) return; const keepS = story, keepT = titleLow; story = newStory(); plotOpen(); const it = { t: 0, len: 6, tier: MOVING, e: .5, open: true, pre: true, lead: PRE, tail: 0, per: .5, sec: -1, ph: 'open' }, ok = choose(it, null); story = keepS; titleLow = keepT; if (!ok) return; const u = used.get(it.shot.id); if (u) u.song = cutN + 1; const free = slots.filter(s => !s.item && s !== (cur && cur.slot) && s !== (old && old.slot)); if (!free.length) { it.shot = null; return; } prepare(free[0], it, performance.now()); pre = it; },
      stay(yes) { stays = !!yes; },
      drive: () => song ? song.drive : .4,
      again() { if (!song) return; R = rng(seed += 104729); cutN++; lay(song.map); },
      plan: () => items.map(x => ({ t: +x.t.toFixed(3), len: +x.len.toFixed(3), tier: x.tier, sec: x.sec, ph: x.ph, kind: x.drop ? 'drop' : x.burst ? 'burst' : x.last ? 'last' : x.build ? 'build' : x.mix ? 'dissolve' : 'cut' })),
      stats: () => Object.assign({}, st, { short, pre: !!pre, band: +band.toFixed(3), views: files.map(f => f.view), cutsPlanned: items.length, shots: pool.length, scenes: scenes.length, climax: story && story.climax ? +story.climax.pos.toFixed(3) : null, dropT: items.dropT, plot: story ? [...story.plan].map(([k, c]) => k + ':' + c.t.toFixed(0)).join(' ') : '', list: scenes.map(c => [+c.t.toFixed(0), c.shots.length, c.looks, +c.hot.toFixed(2), +c.top.toFixed(2), +c.tk.toFixed(2), +c.pos.toFixed(3)]), between: tw.ok ? tw.made ? 'on' : 'ready' : 'no', now: ix, tier: cur ? cur.tier : -1, pic: hasPic, files: files.length, drive: song ? +(song.drive || 0).toFixed(2) : 0, talks: story ? story.talks : 0, dead: files.filter(f => f.dead).map(f => f.id), slots: slots.map(s => (s.item ? (s.rolling ? 'r' : s.ready ? 'k' : 's') : '-') + s.el.readyState).join(' ') }),
      destroy() {
        dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', onHide); cv.removeEventListener('webglcontextlost', onLost);
        for (const s of slots) { s.tok++; try { s.el.pause(); } catch (e) {} s.el.removeAttribute('src'); try { s.el.load(); } catch (e) {} s.item = null; } for (const p of pieces.values()) URL.revokeObjectURL(p.url); pieces.clear(); tw.slot = null; if (tw.made) { twDrop(); for (const r of tw.ring) { gl.deleteBuffer(r.pb); gl.deleteTexture(r.tx); r.sm.forEach(t => gl.deleteTexture(t)); } tw.fl.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(tw.fb); for (const k in tw.pg) gl.deleteProgram(tw.pg[k].p); }
        for (const t of texs) gl.deleteTexture(t); gl.deleteBuffer(quad); gl.deleteProgram(prog); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.remove(); items = []; pool = []; scenes = []; byId = new Map(); files = []; cur = old = null; story = null;
      },
    };
  }
  return { create, grid, rng };
})();
if (typeof module !== 'undefined') module.exports = Fanedit;
