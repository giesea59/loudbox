/* sky.js: the library as a night sky you fly through (loaded by index.html when the theme The Sky is on, see "songs like this, and the sky").
   Every song is a star. Songs that sound alike stand close together, so the music forms clusters, bands and dark gaps; the glow and
   the dust between them are made from how dense the music is there. An artist with enough songs is a sun in the middle of them, the
   albums are its planets and their songs the moons; songs you always skip circle a black hole, new ones are comets, two versions of
   one song a double star. Everything is drawn into one picture with real brightness, and only then exposed like a photograph: so a
   sun's glare is the lens's, and it goes when a planet moves in front. Nothing here knows the player: index.html hands over the
   songs as numbers and gets told what was picked.
     const s = Sky.create({ box, reduced, accent: [r, g, b], play: i => …, playAll: (indexes, name) => …, hole: indexes => …, card: (i, what) => html,
                            say: text => …, beat: (now, dt) => beatState, name: i => text, title: i => text, drifting: on => …, place: level => …,
                            hand: the element that takes the mouse (else the canvas), menu: (thing, x, y) => …, quiet: () => true while something covers it,
                            due: () => milliseconds this screen has for a picture })
     s.set(data, glide)   data: { n, D, X (n rows of D numbers: where each song is in the room of sounds), heat, lum (0 to 1 a song),
                                  tint (r, g, b a song, or -1), group (a number a song), groupName, and for the universe: album, albumName,
                                  plays, skip (1: always skipped), age (days since it was added), bpm, loud (0 to 1), secs, twin (the other
                                  version's index or -1), lists [{ name, ids }], radio }
     s.now(i, jump, stay)  s.thread(past, ahead)  s.find(indexes or null)  s.go(i)  s.point(i)  s.drift(on)  s.back()  s.lines(on)  s.lit(i)  s.destroy()
     s.frameOn(indexes): fly to where all of these are in view   s.toSun(group)  s.toPlanet(album): false when there is none
     s.zone({ l, t, r, b })  the part of the picture that nothing lies over: names and the card stay in there
     s.front(on)  false: only a picture behind something else, without names, card and hand, and drawn half as often
     s.off(on)  stops and starts drawing   s.wake()  it goes to sleep by itself 90 seconds after the music stopped */
const Sky = (() => {
  'use strict';
  const LIFT = 1.4, SPREAD = 1, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mixN = (a, b, t) => a + (b - a) * t;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(TAU * R());

  /* Where every star stands. The room of sounds has dozens of directions; the three in which the library differs most become the
     sky's space (the third one flattened, so the music lies like a galaxy, not a ball). Then songs are gathered into groups of
     neighbors and each group is drawn together a little: that is what opens the dark gaps between kinds of music. */
  function layout(X, n, D) {
    const pos = new Float32Array(n * 3), cl = new Int16Array(n);
    if (n < 4) { for (let i = 0; i < n; i++) { pos[i * 3] = Math.cos(i * 2.1) * 2; pos[i * 3 + 1] = (i - 1) * .4; pos[i * 3 + 2] = Math.sin(i * 2.1) * 2; } return { pos, cl, k: n ? 1 : 0, cen: new Float32Array(4), cnt: [n] }; }
    const mean = new Float64Array(D), C = new Float64Array(D * D), Q = Math.min(6, D), step = Math.max(1, Math.floor(n / 4000));
    for (let i = 0; i < n; i++) for (let d = 0; d < D; d++) mean[d] += X[i * D + d]; for (let d = 0; d < D; d++) mean[d] /= n;
    const row = new Float64Array(D); let used = 0;
    for (let i = 0; i < n; i += step) { for (let d = 0; d < D; d++) row[d] = X[i * D + d] - mean[d]; for (let a = 0; a < D; a++) { const ra = row[a]; if (ra) for (let b = a; b < D; b++) C[a * D + b] += ra * row[b]; } used++; }
    for (let a = 0; a < D; a++) for (let b = a; b < D; b++) C[b * D + a] = C[a * D + b] /= used;
    const E = [], R = rng(7);
    for (let q = 0; q < Q; q++) {   // the strongest directions, one after the other
      let v = Float64Array.from({ length: D }, () => R() - .5), w = new Float64Array(D);
      for (let it = 0; it < 60; it++) {
        for (let a = 0; a < D; a++) { let s = 0; for (let b = 0; b < D; b++) s += C[a * D + b] * v[b]; w[a] = s; }
        for (const e of E) { let s = 0; for (let a = 0; a < D; a++) s += w[a] * e[a]; for (let a = 0; a < D; a++) w[a] -= s * e[a]; }
        let l = 0; for (let a = 0; a < D; a++) l += w[a] * w[a]; l = Math.sqrt(l) || 1; for (let a = 0; a < D; a++) v[a] = w[a] / l;
      }
      let big = 0; for (let a = 0; a < D; a++) if (Math.abs(v[a]) > Math.abs(v[big])) big = a; if (v[big] < 0) for (let a = 0; a < D; a++) v[a] = -v[a];   // the same way round every time
      E.push(v);
    }
    const Y = new Float32Array(n * Q), sd = new Float64Array(Q);
    for (let i = 0; i < n; i++) for (let q = 0; q < Q; q++) { let s = 0; const e = E[q]; for (let d = 0; d < D; d++) s += (X[i * D + d] - mean[d]) * e[d]; Y[i * Q + q] = s; sd[q] += s * s; }
    for (let q = 0; q < Q; q++) sd[q] = Math.sqrt(sd[q] / n) || 1;
    // groups of neighbors: start from songs far from each other, then a few rounds of "each song to its nearest middle"
    const k = clamp(Math.round(Math.sqrt(n) / 1.5), 3, 40), M = new Float32Array(k * Q), far = new Float32Array(n).fill(Infinity), cnt = new Array(k).fill(0);
    let pick = 0; { let b = Infinity; for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < Q; q++) s += Y[i * Q + q] ** 2; if (s < b) { b = s; pick = i; } } }
    for (let c = 0; c < k; c++) { for (let q = 0; q < Q; q++) M[c * Q + q] = Y[pick * Q + q]; let b = -1; for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < Q; q++) s += (Y[i * Q + q] - M[c * Q + q]) ** 2; if (s < far[i]) far[i] = s; if (far[i] > b) { b = far[i]; pick = i; } } }
    for (let it = 0; it < 9; it++) {
      const sum = new Float64Array(k * Q); cnt.fill(0);
      for (let i = 0; i < n; i++) { let bc = 0, bd = Infinity; for (let c = 0; c < k; c++) { let s = 0; for (let q = 0; q < Q; q++) s += (Y[i * Q + q] - M[c * Q + q]) ** 2; if (s < bd) { bd = s; bc = c; } } cl[i] = bc; cnt[bc]++; for (let q = 0; q < Q; q++) sum[bc * Q + q] += Y[i * Q + q]; }
      for (let c = 0; c < k; c++) if (cnt[c]) for (let q = 0; q < Q; q++) M[c * Q + q] = sum[c * Q + q] / cnt[c];
    }
    // into the sky: wide, deep, and flat; every group pulled toward its own middle
    const sc = 9 / sd[0], ax = [sc, sc * .5, sc * Math.min(1, .82 * sd[0] / sd[1] + .25)], cen = new Float32Array(k * 4), J = rng(n * 31 + 5);
    for (let i = 0; i < n; i++) { const c = cl[i], mx = M[c * Q] * ax[0], mz = M[c * Q + 1] * ax[2], my = M[c * Q + 2] * ax[1];
      pos[i * 3] = mx * 1.12 + (Y[i * Q] * ax[0] - mx) * .68 + gauss(J) * .1; pos[i * 3 + 1] = my * 1.12 + (Y[i * Q + 2] * ax[1] - my) * .68 + gauss(J) * .1; pos[i * 3 + 2] = mz * 1.12 + (Y[i * Q + 1] * ax[2] - mz) * .68 + gauss(J) * .1; }
    for (let i = 0; i < n; i++) { const c = cl[i] * 4; cen[c] += pos[i * 3]; cen[c + 1] += pos[i * 3 + 1]; cen[c + 2] += pos[i * 3 + 2]; }
    for (let c = 0; c < k; c++) if (cnt[c]) { cen[c * 4] /= cnt[c]; cen[c * 4 + 1] /= cnt[c]; cen[c * 4 + 2] /= cnt[c]; }
    for (let i = 0; i < n; i++) { const c = cl[i] * 4; cen[c + 3] += (pos[i * 3] - cen[c]) ** 2 + (pos[i * 3 + 1] - cen[c + 1]) ** 2 + (pos[i * 3 + 2] - cen[c + 2]) ** 2; }
    for (let c = 0; c < k; c++) cen[c * 4 + 3] = Math.max(.7, Math.sqrt(cen[c * 4 + 3] / Math.max(1, cnt[c])));
    return { pos, cl, k, cen, cnt };
  }
  // a star's color from how bright the song sounds: embers for the dark and warm ones, white in the middle, blue for the bright
  const NEB = [[.8, .27, .2], [1, .42, .46], [.74, .44, .95], [.3, .58, 1], [.24, .88, .84]];
  const RAMP = [[1, .56, .34], [1, .76, .52], [1, .9, .76], [1, .97, .93], [.86, .91, 1], [.68, .79, 1], [.58, .7, 1]];
  function heatColor(h, out, o, ramp) { const T = ramp || RAMP, x = clamp(h, 0, 1) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)), f = x - i; for (let c = 0; c < 3; c++) out[o + c] = mixN(T[i][c], T[i + 1][c], f); }  const hsv = (h, s, v) => { const f = k => { const x = (k + h * 6) % 6; return v - v * s * Math.max(0, Math.min(x, 4 - x, 1)); }; return [f(5), f(3), f(1)]; };
  const toHsv = c => { const mx = Math.max(c[0], c[1], c[2]), d = mx - Math.min(c[0], c[1], c[2]); let h = 0; if (d > 1e-5) h = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; return [h / 6, mx ? d / mx : 0, mx]; };
  const mix3 = (a, b, t) => [mixN(a[0], b[0], t), mixN(a[1], b[1], t), mixN(a[2], b[2], t)], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // a sun's color from how hot the music is: deep red for the soft and slow, white in the middle, blue-white for the fast and loud
  const SUNS = [[1, .3, .1], [1, .46, .18], [1, .68, .36], [1, .86, .62], [1, .96, .88], [.82, .9, 1], [.62, .76, 1]];
  const KINDS = ['gas', 'sea', 'rock', 'ice', 'lava'];
  const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return Math.imul(h, 2246822519) >>> 0; };   // one number for a name, the same every day

  /* Who is what. Every artist is a sun or a planet: the fifth of them you have the most songs by are suns, the others are planets, lit by the sun next to them.
     Every song goes round its artist. The songs of one album share one orbit, single songs share the orbits outside. Songs always skipped circle the black hole
     instead, songs added in the last two weeks are comets on a long path round their artist, and two versions of one song go round each other on the way.
     role: 1 on an orbit, 2 in the hole, 3 a comet. */
  function artists(data, L) {
    const n = data.n, pos = L.pos, role = new Uint8Array(n), hostOf = new Array(n).fill(null), slot = new Int32Array(n), cold = new Uint8Array(n), U = { suns: [], planets: [], all: [], comets: [], hole: null, role, hostOf, slot, cold, lamp: new Float32Array(n), orb: new Array(n).fill(null), dim: 1, fresh: [] };
    if (!n || !data.group) return U;
    const plays = data.plays || new Float32Array(n).fill(1), P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; let never = 0; const any = data.plays && data.plays.some(v => v > 0); /* (in a library nobody has played yet the lights are on) */ if (any) for (let i = 0; i < n; i++) if (!plays[i]) { cold[i] = 1; never++; } U.any = any; for (let i = 0; i < n; i++) U.lamp[i] = cold[i] ? 0 : 1;
    if (data.skip) for (let i = 0; i < n; i++) if (data.skip[i]) role[i] = 2;
    if (data.age) { const f = []; for (let i = 0; i < n; i++) if (!role[i] && data.age[i] < 14) f.push(i); f.sort((a, b) => data.age[a] - data.age[b]); U.fresh = f.slice(0, 24); for (const i of U.fresh) role[i] = 3; }
    // everybody's songs, and what they have together
    const by = new Map(); for (let i = 0; i < n; i++) { const g = data.group[i]; let a = by.get(g); if (!a) by.set(g, a = []); a.push(i); }
    for (const [g, ids] of by) { let c = [0, 0, 0], use = ids; for (let it = 0; it < 3; it++) { c = [0, 0, 0]; for (const i of use) { c[0] += pos[i * 3]; c[1] += pos[i * 3 + 1]; c[2] += pos[i * 3 + 2]; } c = c.map(v => v / use.length); if (ids.length > 4) use = ids.slice().sort((a, b) => len(sub(P(a), c)) - len(sub(P(b), c))).slice(0, Math.ceil(ids.length * .6)); else break; }
      let pl = 0, bp = 0, ld = 0, ht = 0, nb = 0, secs = 0, nt = 0; const tint = [0, 0, 0], m = ids.length; for (const i of ids) { pl += data.plays ? plays[i] : 3; ht += data.heat[i]; if (data.bpm && data.bpm[i]) { bp += data.bpm[i]; nb++; } ld += data.loud ? data.loud[i] : .5; secs += data.secs ? data.secs[i] || 210 : 210; if (data.tint && data.tint[i * 3] >= 0) { nt++; for (let k = 0; k < 3; k++) tint[k] += data.tint[i * 3 + k]; } }
      const name = data.groupName[g], id = hash(name), Q = rng(id); U.all.push({ kind: 'planet', g, name, ids, p: c, plays: pl, loud: ld / m, heat: ht / m, secs, tint: nt ? tint.map(v => v / nt) : null, raw: .45 * clamp(((nb ? bp / nb : 115) - 75) / 95, 0, 1) + .3 * ld / m + .25 * ht / m, id, seed: Q(), Q, lanes: [], songs: [], open: 0, was: 0, flare: -1, d: 1e9, hits: null, amb: null }); }
    const all = U.all, m = all.length, rank = all.slice().sort((a, b) => b.ids.length - a.ids.length || b.plays - a.plays || (a.name < b.name ? -1 : 1)), want = clamp(Math.round(m * .2), Math.min(m, 6), 320), top = Math.log(1 + rank[0].ids.length);
    rank.forEach((h, r) => { h.rank = r; if (r < want && (h.ids.length > 2 || !r) && !(data.noSun && data.noSun[h.g])) { h.kind = 'sun'; U.suns.push(h); } else U.planets.push(h); });
    // the suns: how hot, how big
    { const S = U.suns, q = S.length; S.slice().sort((a, b) => a.raw - b.raw).forEach((s, r) => { s.hot = q > 2 ? .3 * s.raw + .7 * (.04 + .94 * r / (q - 1)) : s.raw; s.col = [0, 0, 0]; heatColor(s.hot, s.col, 0, SUNS); s.rad = .06 + .06 * Math.pow(Math.log(1 + s.ids.length) / top, 1.6); }); }
    // the planets: gas for the loudest, water for the quietest; between them ice, rock and lava, by how bright the music is
    { const S = U.planets, q = S.length, mid = []; S.slice().sort((a, b) => a.loud - b.loud).forEach((p, r) => { const x = q > 1 ? r / (q - 1) : p.loud; if (x > .7) p.k = 0; else if (x < .32) p.k = 1; else mid.push(p); }); mid.sort((a, b) => a.heat - b.heat).forEach((p, r) => { p.k = mid.length === 1 ? 2 : [4, 2, 3, 2, 3][Math.min(4, Math.floor(r / mid.length * 5))]; });
      for (const p of S) { const Q = p.Q, kind = p.k, base = p.tint || hsv(Q(), .45 + .3 * Q(), .8), hv = toHsv(base), hue = hv[0], sat = Math.max(.25, hv[1]);
        p.rad = (.034 + .03 * Math.min(1, Math.log(1 + p.ids.length) / 2.4)) * (kind === 0 ? 1.28 : 1); p.ring = kind === 0 && Q() < .5 || Q() < .1 ? 1.75 + .5 * Q() : 0;
        p.pal = kind === 0 ? [hsv(hue, sat * .75, .78), hsv(hue + .03, sat * .35, .95), hsv(hue + (Q() < .5 ? .08 : -.1), Math.min(1, sat * 1.1), .55)] : kind === 1 ? [mix3([.03, .16, .42], hsv(hue, .8, .5), .4), mix3([.2, .36, .14], hsv(hue + .1, .6, .5), .45), mix3([.5, .42, .3], hsv(hue, .4, .7), .35)]
          : kind === 2 ? [mix3([.46, .43, .4], hsv(hue, sat, .6), .4), mix3([.25, .23, .22], hsv(hue + .05, sat, .35), .4), hsv(hue, .3, .8)] : kind === 3 ? [hsv(hue, sat * .5, .95), mix3([.08, .25, .45], hsv(hue, .8, .5), .4), hsv(hue + .1, .3, .9)] : [mix3([.25, .12, .1], hsv(hue, sat, .4), .35), mix3([1, .4, .08], hsv(hue, 1, 1), .2), [1, .8, .4]];
        const air = kind === 0 ? [mix3(p.pal[1], [1, 1, 1], .3), .55] : kind === 1 ? [mix3([.3, .56, 1], hsv(hue, .5, 1), .25), 1] : kind === 2 ? [[.7, .75, .85], Q() < .4 ? .22 : 0] : kind === 3 ? [[.6, .82, 1], .4] : [[1, .42, .2], .45];
        p.frozen = U.any && !p.plays ? 1 : 0; p.air = air[0]; p.airK = p.frozen ? .12 : air[1]; p.bands = 9 + Math.floor(Q() * 14); p.clouds = .35 + .3 * Q(); p.sea = .44 + .12 * Q(); p.cities = p.frozen || kind === 0 || kind === 4 ? 0 : clamp((p.plays / p.ids.length - 1) / 6, 0, 1); p.col = mix3(kind === 4 ? p.pal[1] : kind === 1 ? mix3(p.pal[0], [.5, .7, 1], .4) : p.pal[0], [1, 1, 1], .15); } }
    // the orbits: an album each, the biggest outside, where there is room for it
    for (const h of all) { const Q = h.Q, a = Q() * TAU, tl = h.kind === 'sun' ? .12 + Q() * .3 : .1 + Q() * .4; h.ax = norm([Math.sin(tl) * Math.cos(a), Math.cos(tl), Math.sin(tl) * Math.sin(a)]); h.e1 = norm(cross(h.ax, [Math.sin(a + 1.3), .2, Math.cos(a + 1.3)])); h.e2 = cross(h.ax, h.e1); h.ex = h.e1; h.ez = h.e2; h.spin = h.kind === 'sun' ? 70 * Math.pow(2.2, Q()) : 44 * Math.pow(3.6, Q()) * (h.k === 0 ? .7 : 1);
      { /* it stands askew in its own way, not straight up from the plane its songs go round in (only a planet with rings does: they lie round its middle), and like a top it sways a little */ const b2 = Q() * TAU, t2 = h.ring ? 0 : h.kind === 'sun' ? .08 + .3 * Q() : .12 + .62 * Q(), u = Math.cos(b2), w = Math.sin(b2), c = Math.cos(t2), s = Math.sin(t2); h.sx = norm([0, 1, 2].map(k => h.ax[k] * c + (h.e1[k] * u + h.e2[k] * w) * s)); h.s1 = norm(cross(h.sx, h.e2)); h.s2 = cross(h.sx, h.s1); h.sway = h.ring ? 0 : .03 + .05 * Q(); h.swayT = 90 + 90 * Q(); }
      const on = h.ids.filter(i => role[i] < 2), al = new Map(), one = [], row = []; h.songs = on; for (const i of on) { const k = data.album ? data.album[i] : -1; if (k < 0) one.push(i); else { let v = al.get(k); if (!v) al.set(k, v = []); v.push(i); } }
      for (const [k, ids] of al) if (ids.length < 2) one.push(...ids); else row.push({ al: k, name: data.albumName ? data.albumName[k] : '', ids }); row.sort((x, y) => x.ids.length - y.ids.length);
      const per = Math.max(7, Math.ceil(one.length / 6)); for (let j = 0; j < one.length; j += per) row.push({ al: -1, name: row.length || one.length > per ? 'Singles' : '', ids: one.slice(j, j + per) });
      /* room between them: two songs on neighboring orbits pass each other with space to spare, and the first orbit keeps well away from the fire */ const gap = row.length <= 7 ? .078 : Math.max(.037, .546 / row.length), size = .0172 * Math.pow(gap / .078, .7); let r = Math.max(h.rad * (h.kind === 'sun' ? 2.6 : 1.9), h.rad * (h.ring || 0) + .016) + .042; h.lanes = row; h.size = size; const had = new Map();
      for (const l of row) { l.kind = 'lane'; l.host = h; l.a = r; const az = Q() * TAU, t = .01 + .05 * Math.pow(Q(), 1.4), s = Math.sin(t); l.n = norm([0, 1, 2].map(k => h.ax[k] * Math.cos(t) + (h.e1[k] * Math.cos(az) + h.e2[k] * Math.sin(az)) * s)); l.e1 = norm(cross(l.n, h.e2)); l.e2 = cross(l.n, l.e1); l.T = 205 * Math.pow(r / .25, 1.5); /* as Kepler has it: the nearer, the faster */ l.p = h.p; r += gap;
        const ph = Q() * TAU, mate = new Map(); if (data.twin) for (const i of l.ids) { const j = data.twin[i]; if (j > i && hostOf[j] == null && role[j] < 2 && data.group[j] === h.g && !mate.has(i)) mate.set(j, i); }
        const go = l.ids.filter(i => !mate.has(i)), last = []; go.forEach((i, j) => song(i, l, ph + (j + .5 + (rng(hash(data.id ? data.id[i] : i))() - .5) * .5) / go.length * TAU, last)); for (const [j, i] of mate) { const q = U.orb[i]; if (!q) { song(j, l, Q() * TAU, last); continue; } song(j, l, q.ph, last); const w = U.orb[j]; w.dr = q.dr; w.dy = q.dy; w.nd = q.nd; q.pair = 1; w.pair = -1; } }
      h.ext = r - gap + .045; if (!row.length) h.ext = r + .02; h.sep = h.ext * 1.08 + (h.kind === 'sun' ? .32 : .2);
      function song(i, l, ph, last) { const q = make(i, h, size), F = q.R; /* what it sounds like gives a few to choose from; taken is the one that is rarest round this artist and unlike the ones before it on its orbit */ if (typeof SkySongs !== 'undefined') { let best = q.type, bs = 1e9; for (let k = 0; k < 6; k++) { const ty = k ? kindFor(i, F) : q.type, at = last.lastIndexOf(ty), s = (had.get(ty) || 0) * .6 + k * .2 + (at >= 0 ? 6 + at : 0) + (last.slice(-2).some(x => SkySongs.kin(x) === SkySongs.kin(ty)) ? 4 : 0); if (s < bs) { bs = s; best = ty; } } q.rad *= SkySongs.KINDS[best].size / SkySongs.KINDS[q.type].size; q.type = best; had.set(best, (had.get(best) || 0) + 1); } last.push(q.type); if (last.length > 6) last.shift(); q.lane = l; q.ph = ph; q.dr = (F() - .5) * gap * .2; q.dy = (F() - .5) * gap * .7; q.nd = F() * TAU; role[i] = 1; delete q.R; } }
    function kindFor(i, R) { return typeof SkySongs === 'undefined' ? 'rock' : SkySongs.kindOf({ loud: data.loud ? data.loud[i] : .5, bpm: data.bpm && data.bpm[i] || 112, heat: data.heat[i] }, R); }
    function make(i, h, size) { const id = hash(data.id ? data.id[i] : i), R = rng(id), kind = role[i] === 3 ? 'ice' : kindFor(i, R), K = typeof SkySongs === 'undefined' ? null : SkySongs.KINDS[kind], c = data.tint && data.tint[i * 3] >= 0 ? toHsv([data.tint[i * 3], data.tint[i * 3 + 1], data.tint[i * 3 + 2]]) : [R(), .6, .8], v = hsv(c[0], c[1] < .08 ? c[1] : clamp(c[1] * 1.15, .42, .9), clamp(c[2], .62, .95));
      hostOf[i] = h; return U.orb[i] = { kind: 'song', i, id, host: h, lane: null, p: [0, 0, 0], type: kind, R, seed: id >>> 8, tint: v.map(x => Math.round(x * 255)), rad: size * (K ? K.size : 1) * (.86 + .3 * clamp(((data.secs ? data.secs[i] || 210 : 210) - 120) / 300, 0, 1)), ph: 0, dr: 0, dy: 0, nd: 0, own: .55 + 1.1 * R(), yaw: R() * TAU, tip: (R() - .5) * .9, tum: norm([gauss(R), gauss(R), gauss(R)]), pair: 0, pl: 0 }; }
    for (const i of U.fresh) make(i, all.find(h => h.g === data.group[i]), .012); for (let i = 0; i < n; i++) if (role[i] === 2) make(i, by.has(data.group[i]) ? all.find(h => h.g === data.group[i]) : all[0], .009);
    place(U, L, n); return U;
  }
  // where they stand: by how their songs sound, wide enough apart that every one has its own room
  function place(U, L, n) {
    const H = U.all, m = H.length, R = rng(m * 31 + 9); if (!m) return; const c = [0, 0, 0]; for (const h of H) for (let k = 0; k < 3; k++) c[k] += h.p[k] / m; let sq = 0; for (const h of H) { h.p = sub(h.p, c); sq += h.p[0] ** 2 + h.p[2] ** 2; }
    const want = clamp(1.32 * Math.sqrt(m), 4.2, 32), f = m > 1 ? want / (1.75 * Math.sqrt(sq / m) || 1) : 0; for (const h of H) { h.p = [h.p[0] * f, h.p[1] * f * .9, h.p[2] * f]; }
    let big = 0; for (const h of H) big = Math.max(big, h.sep); const cell = 2 * big, X = new Float64Array(m), Y = new Float64Array(m), Z = new Float64Array(m), W = new Float64Array(m), next = new Int32Array(m), cx = new Int32Array(m), cy = new Int32Array(m), cz = new Int32Array(m), BN = 1 << Math.max(6, Math.ceil(Math.log2(m * 2))), head = new Int32Array(BN), bucket = (x, y, z) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & BN - 1; H.forEach((h, j) => { X[j] = h.p[0]; Y[j] = h.p[1]; Z[j] = h.p[2]; W[j] = h.sep; });
    for (let it = 0, most = m > 1500 ? 22 : 36; it < most; it++) { let any = false; head.fill(-1); for (let j = 0; j < m; j++) { cx[j] = Math.floor(X[j] / cell); cy[j] = Math.floor(Y[j] / cell); cz[j] = Math.floor(Z[j] / cell); const b = bucket(cx[j], cy[j], cz[j]); next[j] = head[b]; head[b] = j; }
      for (let j = 0; j < m; j++) for (let x = cx[j] - 1; x <= cx[j] + 1; x++) for (let y = cy[j] - 1; y <= cy[j] + 1; y++) for (let z = cz[j] - 1; z <= cz[j] + 1; z++) for (let o = head[bucket(x, y, z)]; o >= 0; o = next[o]) { if (o <= j || cx[o] !== x || cy[o] !== y || cz[o] !== z) continue; let dx = X[o] - X[j], dz = Z[o] - Z[j]; const dy = Y[o] - Y[j], w = W[j] + W[o]; let l = Math.sqrt(dx * dx + dy * dy * 1.5625 + dz * dz); if (l >= w) continue; any = true; if (l < 1e-3) { dx = R() - .5; dz = R() - .5; l = Math.hypot(dx, dz) || 1; } const k = (w - l) / l * .52; X[j] -= dx * k; X[o] += dx * k; Y[j] -= dy * k * .45; Y[o] += dy * k * .45; Z[j] -= dz * k; Z[o] += dz * k; } if (!any) break; }
    H.forEach((h, j) => { h.p = [X[j], Y[j], Z[j]]; });
    for (const h of H) for (const l of h.lanes) l.p = h.p; for (const p of U.planets) { let b = null, bd = 1e9; for (const s of U.suns) { const d = len(sub(s.p, p.p)); if (d < bd) { bd = d; b = s; } } p.sun = b; }
    // the glow of the dust belongs to the songs: it stands where they are now
    const J = rng(n * 5 + 3); for (let i = 0; i < n; i++) { const h = U.hostOf[i]; if (!h) continue; for (let k = 0; k < 3; k++) L.pos[i * 3 + k] = h.p[k] + gauss(J) * h.ext * (k === 1 ? .3 : .6); }
    L.cen.fill(0); const cnt = new Float64Array(L.k); for (let i = 0; i < n; i++) { const q = L.cl[i]; cnt[q]++; for (let k = 0; k < 3; k++) L.cen[q * 4 + k] += L.pos[i * 3 + k]; } for (let q = 0; q < L.k; q++) if (cnt[q]) for (let k = 0; k < 3; k++) L.cen[q * 4 + k] /= cnt[q]; for (let i = 0; i < n; i++) { const q = L.cl[i] * 4; L.cen[q + 3] += (L.pos[i * 3] - L.cen[q]) ** 2 + (L.pos[i * 3 + 1] - L.cen[q + 1]) ** 2 + (L.pos[i * 3 + 2] - L.cen[q + 2]) ** 2; } for (let q = 0; q < L.k; q++) L.cen[q * 4 + 3] = Math.max(.7, Math.sqrt(L.cen[q * 4 + 3] / Math.max(1, cnt[q])));
  }
  // what goes its own way: the black hole out at the rim, where the fewest artists are, and the comets
  function rest(U, data, L, ext, mid) {
    const n = data.n, R = rng(n * 13 + 77), ids = []; for (let i = 0; i < n; i++) if (U.role[i] === 2) ids.push(i);
    if (ids.length) { let best = null, bd = -1e9; for (let k = 0; k < 60; k++) { const a = k / 60 * TAU + .3, r = Math.max(2.4, ext * (k % 2 ? .95 : .72)), c = [mid[0] + Math.cos(a) * r, -ext * .05, mid[1] * .5 + Math.sin(a) * r * .8]; let d = 1e9; for (const h of U.all) d = Math.min(d, len(sub(h.p, c)) - h.ext); d = Math.min(d, 3) - Math.abs(Math.sin(a)) * .3; if (d > bd) { bd = d; best = c; } }
      const rs = .035, hx = norm([.3, 1, .18]), h1 = norm(cross(hx, [0, 0, 1])); U.hole = { kind: 'hole', p: best, rs, rad: rs * 2.6, ids, ax: hx, e1: h1, e2: cross(hx, h1), gulp: -99, next: 14, eat: -1, eatAt: 0, orb: ids.map((i, k) => { U.slot[i] = k; const a = rs * (11 + 15 * R()); return { i, a, ph: R() * TAU, inc: gauss(R) * .22, node: R() * TAU, T: 15 * Math.pow(a / (rs * 11), 1.5) }; }) }; }
    for (const i of U.fresh) { const h = U.hostOf[i], u = norm([gauss(R), gauss(R) * .35, gauss(R)]), v = norm(cross(u, [gauss(R) * .35, 1, gauss(R) * .35])), q = Math.max(h.rad * 2.3, h.ext * .55), Q = h.ext * 1.25 + .3 + .35 * R(), a = (q + Q) / 2, e = (Q - q) / (Q + q);
      U.slot[i] = U.comets.length; U.comets.push({ kind: 'comet', i, host: h, f: h.p, sun: h.kind === 'sun' ? h : h.sun, ex: [-u[0], -u[1], -u[2]], ey: v, a, e, T: 260 * Math.pow(a / .5, 1.35), ph: R(), p: h.p.slice(), v: [0, 0, 0], days: data.age[i] }); }
  }
  // where a song is on its orbit at time t; out is its place, and R, T, N the way out, the way it goes and up from there
  const wayR = [0, 0, 0], wayT = [0, 0, 0];
  function songAt(q, t, out) { const l = q.lane, h = q.host.p, th = q.ph + t / l.T * TAU, c = Math.cos(th), s = Math.sin(th), a = l.a + q.dr, y = q.dy * Math.sin(th + q.nd); for (let k = 0; k < 3; k++) { wayR[k] = l.e1[k] * c + l.e2[k] * s; wayT[k] = l.e2[k] * c - l.e1[k] * s; out[k] = h[k] + wayR[k] * a + l.n[k] * y; } /* (its own small tilt: half the way round above the others, half below, always round the middle of the sun) */
    if (q.pair) { const w = t / 38 * TAU + l.a * 40, r = q.rad * 1.55 * q.pair, x = Math.cos(w) * r, y = Math.sin(w) * r; for (let k = 0; k < 3; k++) out[k] += wayT[k] * x + (wayR[k] * .6 + l.n[k] * .8) * y; } return out; }

  const NOISE = `precision highp int; float h3(vec3 p){uvec3 q=uvec3(ivec3(floor(p+.0005)))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n>>8)/16777215.;}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/.97;}`;
  // the eye: every body is drawn on a flat piece that covers it, and each of its points asks where its own line of sight goes
  // light that is added on top asks first what stands before it: the balls in the window, seen from the eye. hid: 1 where nothing does, 0 behind one of them
  const HID = `uniform vec4 Bl[10];uniform int nB;
float hid(vec3 p){float L=length(p),m=1.;vec3 d=p/L;for(int i=0;i<10;i++){if(i>=nB)break;vec4 s=Bl[i];float b=dot(s.xyz,d);if(b<=0.)continue;float q=dot(s.xyz,s.xyz)-b*b,r2=s.w*s.w;if(q<r2&&b-sqrt(r2-q)<L)m*=1.-smoothstep(s.w,s.w*.975,sqrt(max(q,0.)));}return m;}
`;
  const EYE = `uniform vec3 R,U,F;uniform vec2 tanH,res;
vec3 ray(){vec2 v=gl_FragCoord.xy/res*2.-1.;return normalize(R*v.x*tanH.x+U*v.y*tanH.y+F);}`;
  const FULLV = `#version 300 es
layout(location=0) in vec2 q; out vec2 v; void main(){v=q;gl_Position=vec4(q,0.,1.);}`;
  const SH = {
    // the dust, painted once on the inside of a cube: r soft clouds, g the dark lanes, b fine wisps, a a second cloud layer
    bakeV: FULLV,
    bakeF: `#version 300 es
precision highp float; in vec2 v; uniform mat3 face; out vec4 o; ${NOISE}
uniform int what;
// every finer layer is turned against the one before: laid square on each other their cells made small clouds into boxes
const mat3 TW=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float turned(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=TW*p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/.97;}
void main(){vec3 d=normalize(face*vec3(v,1.));vec3 r=TW*d;vec3 w=d+.3*(vec3(vn(d*1.9+11.),vn(d*1.9+23.),vn(d*1.9+37.))+.5*vec3(vn(r*4.1+5.),vn(r*4.1+9.),vn(r*4.1+13.))-.75)+.05*vec3(vn(r.zxy*8.7+3.),vn(r.zxy*8.7+29.),vn(r.zxy*8.7+51.))-.025;
vec3 q=what==0?TW*w*2.1+3.:what==1?w*2.9+vec3(5.,1.,8.):what==2?w*7.5+17.:d*1.1+41.;float x=turned(q);if(what==1)x=1.-abs(2.*x-1.);
o=vec4(x);}`,
    // the same clouds looked at from close by, on a second, finer cube: r threads and folds of gas, g dark dust with knotted edges
    deepV: `#version 300 es
layout(location=0) in vec2 q; uniform vec3 part; out vec2 v; void main(){v=q*part.z+part.xy;gl_Position=vec4(q,0.,1.);}`,
    deepF: `#version 300 es
precision highp float; in vec2 v; uniform mat3 face; out vec4 o; ${NOISE}
const mat3 TW=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
// slopes instead of heights on the grid: folds of heights run along the grid and make boxes and curtains out of clouds
vec3 g3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return vec3(uvec3(n>>22,n>>12,n>>2)&1023u)/511.5-1.;}
float gn(vec3 x){vec3 i=floor(x),r=x-i,f=r*r*r*(r*(r*6.-15.)+10.);vec4 a,b;for(int k=0;k<4;k++){vec3 c=vec3(k&1,k>>1,0.);a[k]=dot(g3(i+c),r-c);c.z=1.;b[k]=dot(g3(i+c),r-c);}a=mix(a,b,f.z);a.xy=mix(a.xz,a.yw,f.x);return 1.5*mix(a.x,a.y,f.y);}
void main(){vec3 d=normalize(face*vec3(v,1.));vec3 w=d+.3*(vec3(vn(d*1.9+11.),vn(d*1.9+23.),vn(d*1.9+37.))+.5*vec3(vn(d*4.1+5.),vn(d*4.1+9.),vn(d*4.1+13.))-.75);
{vec3 z=TW*w;w+=.055*vec3(gn(z*5.3+3.),gn(z*5.3+19.),gn(z*5.3+31.))+.015*vec3(gn(z.yzx*13.+7.),gn(z.yzx*13.+27.),gn(z.yzx*13.+47.));}vec3 p=TW*w*3.1;float a=.5,s=0.,k=1.;for(int i=0;i<7;i++){float n=1.-abs(gn(p));n*=n;s+=n*a*k;k=min(1.,n*1.5);p=TW*p*2.13+vec3(3.1,7.7,1.3);a*=.56;}
p=TW*w*2.3+vec3(9.,4.,2.);a=.5;float t=0.;for(int i=0;i<7;i++){t+=a*abs(gn(p));p=TW*p*2.09+vec3(1.9,5.3,8.1);a*=.55;}o=vec4(s-.107,1.61*t+.026,0.,1.);}`,
    // the glow of the music: one soft cloud for every handful of songs, added up on a small canvas
    puffV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 c;
uniform mat4 vp; uniform vec3 cam; uniform vec2 res; uniform float foc; out vec2 uv; out vec4 col;
void main(){vec4 h=vp*vec4(a.xyz,1.);float d=distance(a.xyz,cam);float px=min(a.w*foc/max(d,.001),res.y*1.2);
uv=q;col=vec4(c.rgb,c.a*mix(.3,1.,smoothstep(.15,1.3,d/a.w))*step(.0,h.w));gl_Position=h.w>0.?vec4(h.xy+q*px/res*2.*h.w,h.zw):vec4(2.,2.,2.,1.);}`,
    puffF: `#version 300 es
precision highp float; in vec2 uv; in vec4 col; out vec4 o;
void main(){float r=dot(uv,uv);if(r>1.)discard;float f=exp(-r*3.2)*(1.-r)*(1.-r);o=vec4(col.rgb*col.a*f,1.);}`,
    // space and the glow shaped by the dust, exposed like a long photograph (these are display values: the suns and planets come
    // on top far brighter, and the last pass burns them out). A drop's shock wave runs through as a thin shell, bright where the clouds are
    skyV: FULLV,
    skyF: `#version 300 es
precision highp float; in vec2 v; uniform samplerCube dust,deepT; uniform float fk,lo; uniform sampler2D glow; uniform vec3 R,U,F,accent,deep,nowC; uniform vec2 tanH; uniform vec4 wave,nowS; uniform float expo,gain,wk; out vec4 o;
void main(){vec3 d=normalize(R*v.x*tanH.x+U*v.y*tanH.y+F);vec4 n=texture(dust,d);vec3 g=texture(glow,v*.5+.5).rgb;float l0=dot(g,vec3(.3,.5,.2));
if(nowS.w>0.){vec2 nd=(v-nowS.xy)*vec2(tanH.x/tanH.y,1.)/nowS.z;float nr=dot(nd,nd);if(nr<1.)g+=nowC*nowS.w*exp(-nr*3.2)*(1.-nr)*(1.-nr);}g*=gain;
g*=1.75/pow(1.+.95*max(g.r,max(g.g,g.b)),.9);float l=dot(g,vec3(.3,.5,.2));float cloud=smoothstep(.28,.74,n.r);float lane=smoothstep(.62,.9,n.g)*smoothstep(.3,.62,n.a);
float wisp=smoothstep(.3,.72,n.b);vec3 c=g*(.23+1.5*cloud*cloud+.9*n.b*cloud)*(.5+1.05*wisp);c*=mix(1.,.16,lane);
c+=accent*l*l*smoothstep(.45,.8,n.b)*.16;c+=g.bgr*l*.25*smoothstep(.5,.85,n.a)*cloud;
float band=exp(-d.y*d.y/.045),wide=exp(-d.y*d.y/.4);vec3 b0=vec3(0.);if(fk<1.)b0=(vec3(.085,.082,.1)*(.2+1.6*n.r*n.a)+vec3(.09,.06,.05)*n.b*n.b*n.r)*band*(1.-.9*lane)+vec3(.022,.018,.034)*wide*n.a;
if(fk>0.){vec2 m=texture(deepT,d).rg;float th=smoothstep(.3,.86,m.r),fold=m.r*m.r*m.r;
// where the light of the clouds comes from, on the picture: dust is lit on the side that looks there
float rel=0.;if(l>.006){vec2 uv=v*.5+.5;const vec3 L=vec3(.3,.5,.2);vec2 e=vec2(.03,0.);vec2 gr=vec2(dot(textureLod(glow,uv+e.xy,0.).rgb,L)-l0,dot(textureLod(glow,uv+e.yx,0.).rgb,L)-l0);vec3 to=(R*gr.x+U*gr.y)*inversesqrt(dot(gr,gr)+1e-9);rel=(textureLod(deepT,d,4.).g-textureLod(deepT,d+to*.011,4.).g)*13.+(m.g-textureLod(deepT,d+to*.004,lo).g)*2.6;rel=rel/(1.+abs(rel))*smoothstep(.006,.02,l);}
float hot=.13*min(l,1.);float T=smoothstep(.44+hot,.7+hot,m.g+.3*(n.g-.5)+.16*(n.a-.5));float edge=T*(1.-T)*4.;
vec3 q=c*(.5+1.05*th)+g*(.6*fold*cloud+.26*fold*fold)+(g*.55+g.gbr*.4+accent*(.14*l))*(fold*fold*(.25+cloud)*1.05);
q*=1.-vec3(.765,.835,.878)*(T*(1.84-.84*T));q+=(g*.95+l*vec3(.16,.09,.05))*(max(rel,0.)*(.2+1.25*edge)*(.25+cloud))+g*vec3(.12,.07,.05)*(T*(.6+.4*rel));
float T2=smoothstep(.36,.62,m.g+.2*(n.g-.5));{float hi=max(q.r,max(q.g,q.b)),ov=max(hi-.55,0.)*.75;q*=1.-ov*ov/((.75+.75*ov)*max(hi,.55));}
float wm=n.r*n.r*1.69;wm=min(wm*wm,1.);float t2=th*th,f2=fold*n.r,k1=(.08+1.45*t2)*band,k2=wide*(1.25-.25*wide)*(.25+1.3*t2)*(1.-.6*T2);vec3 b1=(vec3(.12,.066,.036)*(wm*k1)+vec3(.024,.034,.09)*(n.a*(1.-.8*wm)*k1)+vec3(.15,.1,.075)*(fold*f2*band))*(1.-vec3(.817,.889,.939)*(T2*(2.-T2)))+vec3(.016,.017,.042)*(n.a*k2)+vec3(.03,.012,.03)*(f2*k2);
c=mix(c,q,fk);b0=mix(b0,b1,fk);}c+=b0;
c+=deep*(.5+.9*n.a*n.r)+deep*l*2.;
if(wk>0.){float b=dot(wave.xyz,d),q2=dot(wave.xyz,wave.xyz)-b*b,r1=wave.w;if(r1*r1>q2){float h=sqrt(r1*r1-q2),dn=4.+13.*n.a*n.a+3.*n.r,w=.35+.05*dn,e=0.;
float s1=b+h,s0=b-h;if(s1>0.)e+=exp(-(s1-dn)*(s1-dn)/(w*w));if(s0>0.)e+=exp(-(s0-dn)*(s0-dn)/(w*w));e*=wk*(.25+.75*wisp)*(.4+.6*cloud);c+=(c*2.6+g*.9+vec3(.01,.012,.02)*n.b)*e;}}
float top=max(c.r,max(c.g,c.b))+1e-5;float tm=1.-exp(-top*expo);c=c/top*tm;c=mix(c,vec3(tm),smoothstep(.86,1.,tm)*.3);c=mix(c,c*c*(3.-2.*c),.35*smoothstep(.05,.45,tm));c*=1.-.15*dot(v,v);
o=vec4(c,1.);}`,
    // the photograph: what is brighter than white spreads a little in the lens (so a covered sun loses its glare), then one exposure
    downF: `#version 300 es
precision highp float; in vec2 v; uniform sampler2D src; uniform vec2 px; uniform float th; out vec4 o;
void main(){vec2 uv=v*.5+.5;vec3 s=vec3(0.);float ws=0.;for(int i=0;i<4;i++){vec3 c=texture(src,uv+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*px).rgb;float w=1.;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/(l+1e-4);w=1./(1.+l*.15);}s+=c*w;ws+=w;}o=vec4(s/ws,1.);}`,
    upF: `#version 300 es
precision highp float; in vec2 v; uniform sampler2D src; uniform vec2 px; uniform float k; out vec4 o;
void main(){vec2 uv=v*.5+.5;o=vec4((texture(src,uv+px*vec2(-1.,-1.)).rgb+texture(src,uv+px*vec2(1.,-1.)).rgb+texture(src,uv+px*vec2(-1.,1.)).rgb+texture(src,uv+px).rgb)*.25*k,1.);}`,
    finalF: `#version 300 es
precision highp float; in vec2 v; uniform sampler2D hdr,bloom; uniform float expo,t,bk; out vec4 o;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){vec2 uv=v*.5+.5;vec3 c=texture(hdr,uv).rgb;if(bk>0.)c+=texture(bloom,uv).rgb*bk;c*=expo;
float top=max(c.r,max(c.g,c.b))+1e-5;float tm=top<.8?top:.8+.2*(1.-exp(-(top-.8)*5.));vec3 pc=c/top*tm;c=mix(pc,1.-exp(-c*1.25),smoothstep(.7,2.6,top));{float L=max(c.r,max(c.g,c.b));c*=1.+(.35+1.7*(1.-min(expo,1.)))*exp(-L*9.);}
vec2 g0=gl_FragCoord.xy+fract(t)*61.;c+=(vec3(hash(g0),hash(g0+17.3),hash(g0+41.7))+vec3(hash(g0+71.9),hash(g0+103.1),hash(g0+139.7))-1.)/255.;o=vec4(c,1.);}`,
    // the far stars: thousands of pinpoints that only turn with you
    farV: `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform mat4 rot; uniform float t,dpr,tw,gain; out vec4 col;
void main(){vec4 h=rot*vec4(a.xyz,1.);float s=a.w*dpr;float k=1.+tw*.3*sin(t*(2.+c.a*5.)+c.a*40.)*sin(t*(.7+c.a*2.3)+c.a*91.);
gl_PointSize=max(1.,s*2.4);col=vec4(c.rgb*k*min(1.,s*s)*.9*gain,1.);gl_Position=vec4(h.xy,h.w*.9999,h.w);}`,
    // galaxies too far away for arms one could count: an oval, a haze, a thread of dust; and the glow in the middle of a heap of stars
    tinyV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec3 c; uniform mat4 rot; uniform vec2 tanH; out vec2 uv; out vec3 col; flat out vec2 k;
void main(){vec4 h=rot*vec4(a.xyz,1.);float s=sin(b.y),e=cos(b.y);uv=q*1.5;vec2 p=uv*vec2(1.,b.x<.5||b.z>1.5?1.:b.z+.12);p=vec2(p.x*e-p.y*s,p.x*s+p.y*e);k=b.xz;col=c;gl_Position=h.w>.1?vec4(h.xy+p*a.w/tanH*h.w,h.w*.9999,h.w):vec4(2.,2.,2.,1.);}`,
    tinyF: `#version 300 es
precision highp float; in vec2 uv; in vec3 col; flat in vec2 k; uniform float gain; out vec4 o;
void main(){vec2 p=uv;if(k.x>.5&&k.y<1.5)p.y*=(k.y+.12)/k.y;float r=length(p);if(r>1.5)discard;float f=exp(-r*r*30.)*1.1+exp(-r*4.2)*.5;
if(k.x>.5){float a=atan(p.y,p.x)*2.+log(r+.06)*5.*(k.x>1.5?-1.:1.);f+=exp(-r*2.6)*.32*(.35+pow(.5+.5*cos(a),1.6))*smoothstep(.05,.3,r);if(k.y<.3)f*=1.-.6*exp(-uv.y*uv.y*60.)*smoothstep(1.2,.2,r);}
else f=k.y>1.5?exp(-r*r*5.)*.55+exp(-r*3.)*.3:f;o=vec4(mix(col.bgr*.8+.15,col,exp(-r*2.5))*f*smoothstep(1.5,.7,r)*gain,1.);}`,
    farF: `#version 300 es
precision mediump float; in vec4 col; out vec4 o; void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);o=vec4(col.rgb*exp(-r*3.5),1.);}`,
    // the songs. A star moves from where it was to where it is (a song just heard finds its place; a moon follows its planet),
    // twinkles a little, and the playing one lights the stars around it with every kick. e: its own phase, its rate (2 and more: a
    // pulsar, blinking that many times a second), found by the search, never played (a cold dark world with a thin rim of light).
    // d1: where it is now, and how much of it this sprite shows (0 when a ball is drawn in its place)
    starV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec3 p0; layout(location=2) in vec4 c; layout(location=3) in vec4 e; layout(location=4) in vec4 d1;
uniform mat4 vp; uniform vec3 cam; uniform vec2 res; uniform vec4 now,wave,lit; uniform float t,mixT,dpr,tw,flareT,search,hail,fall,wk,ex;
out vec2 uv; out vec4 col; out vec3 sc;
void main(){vec3 p=mix(p0,d1.xyz,mixT);vec4 h=vp*vec4(p,1.);float d=distance(p,cam);float lum=c.a*d1.w;
float nd=distance(p,now.xyz);float near=exp(-nd*nd/7.);float me=step(nd,.0004);lum*=1.+now.w*(near*1.5+me*3.)+me*5.;
float m=e.z;lum*=mix(1.,mix(.12,1.35+hail*(.85+.35*sin(t*5.+e.x))+3.*exp(-flareT*2.5),m),search);
float pul=step(1.5,e.y),ey=mix(e.y,.5,pul);float k=1.+tw*(.16*sin(t*(3.1+ey*3.)+e.x)*sin(t*(1.3+ey)+e.x*1.7)+.07*sin(t*(7.+ey*4.)+e.x*2.3))*(1.-pul);
float ph=fract(t*(e.y-2.)+e.x);k*=mix(1.,.25+4.*exp(-pow(min(ph,1.-ph)*7.,2.)),pul*tw);
float wd=(distance(p,wave.xyz)-wave.w*.95)/(.12+wave.w*.05);lum*=1.+wk*6.*exp(-wd*wd);
float ld=distance(p,lit.xyz);lum*=1.+step(ld,.0004)*14.*exp(-lit.w*.8);
float flux=max(lum*k/(d*d*fall+.053),me*mix(30.+22.*now.w,3.5,smoothstep(5.,34.,d)));/* the one you hear is always the one you see first, among five thousand too */float s=sqrt(flux)*dpr;s=mix(s,max(s,mix(1.25,2.7,hail)*dpr)*(1.+mix(.4,.9,hail)*exp(-flareT*2.2)),m*search);float core=clamp(s,.0,26.*dpr);
float half_=max(core*9.,4.*dpr);float fade=smoothstep(.004,.05,d)*min(1.,s*s/(.2*dpr*dpr));
uv=q;col=vec4(c.rgb,fade);sc=vec3(max(max(smoothstep(2.2,7.,s/dpr),m*search*.85*hail),me*(.9+.5*now.w)),e.w*smoothstep(2.6,4.2,s/dpr)*(1.-me),ex*ex);
gl_Position=h.w>.002&&fade>.002?vec4(h.xy+q*half_/res*2.*h.w,h.zw):vec4(2.,2.,2.,1.);}`,
    starF: `#version 300 es
precision highp float; in vec2 uv; in vec4 col; in vec3 sc; out vec4 o;
void main(){float r=dot(uv,uv);if(r>1.)discard;float edge=(1.-r)*(1.-r);float core=exp(-r*95.);float halo=(.085/(1.+r*60.)+.016/(1.+r*8.))*sc.z;
vec2 a=abs(uv);float sp=sc.x*(exp(-a.y*85.)*exp(-a.x*5.)+exp(-a.x*85.)*exp(-a.y*5.))*.32;
vec3 sat=col.rgb*col.rgb;vec3 k=mix(col.rgb,sat,.6)*(halo+sp)*edge+mix(col.rgb,vec3(1.),.5)*core*1.5;
if(sc.y>0.){float rr=sqrt(r)/.115;float rim=exp(-pow((rr-1.)*5.5,2.))*smoothstep(-.9,.75,dot(uv,vec2(.62,.78))/max(sqrt(r),1e-4));vec3 kc=col.rgb*(rim*1.25+halo*.35*edge);k=mix(k,kc,sc.y);}
o=vec4(k*col.a,1.);}`,
    // a planet from far away: a small ball, lit from where its sun stands, never less than a point you can see
    dotV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 p; layout(location=2) in vec4 c; layout(location=3) in vec3 s;
uniform mat4 vp; uniform vec3 R,U,F; uniform vec2 res; uniform float dpr,foc,search,gain; out vec2 uv; out vec3 l; out vec4 col; out float sz,dp;
void main(){dp=dpr;vec4 h=vp*vec4(p.xyz,1.);float px=p.w*foc/max(h.w,1e-4),m=mix(2.1,1.15,smoothstep(12.,34.,h.w))*dpr,z=max(px,m);vec3 d=normalize(s-p.xyz);l=vec3(dot(d,R),dot(d,U),-dot(d,F));uv=q*(1.+1.2/z);sz=z;
float k=mix(.62,1.,smoothstep(.15,1.,px/m))*mix(1.,.5,smoothstep(14.,60.,h.w))*mix(1.,mix(.16,1.5,c.a),search);col=vec4(c.rgb*k*gain,smoothstep(3.,8.,px/dpr));
gl_Position=h.w>.01&&px<26.*dpr?vec4(h.xy+q*(z+1.2)/res*2.*h.w,h.zw):vec4(2.,2.,2.,1.);}`,
    dotF: `#version 300 es
precision highp float; in vec2 uv; in vec3 l; in vec4 col; in float sz,dp; out vec4 o;
void main(){float r=length(uv);float a=clamp((1.-r)*sz+.5,0.,1.);if(a<=0.)discard;vec3 n=vec3(uv,sqrt(max(0.,1.-min(r*r,1.))));float d=max(dot(n,normalize(l)),0.);d=mix(.55+.3*d,.05+1.05*d,col.a);float s=smoothstep(1.6,3.4,sz/dp);   /* far away it is a point of light, not a hole in the clouds */ o=vec4(col.rgb*d*a*mix(1.25,1.,s),a*s);}`,
    /* rings of light round one thing. For the song that plays: a dial that shows how far it is, and with the beat wave after wave runs out from it over the plane it flies in.
       For what a search found: a quiet ring. half: only the part behind the thing, or only the part before it, so the thing itself stands in the middle of its rings */
    ringV: `#version 300 es
layout(location=0) in vec2 q; uniform mat4 vp; uniform highp vec3 ctr,A,B; uniform float rad; out vec2 uv; out vec3 rel; void main(){uv=q*4.;rel=(A*q.x+B*q.y)*rad*4.;gl_Position=vp*vec4(ctr+rel,1.);}`,
    ringF: `#version 300 es
precision highp float; ${HID}
in vec2 uv; in vec3 rel; uniform vec3 ctr; uniform vec3 F,tint; uniform vec4 M; /* what, clock, beat, how far */ uniform float side,k; out vec4 o;
void main(){if(side!=0.&&dot(rel,F)*side<0.)discard;float r=length(uv),w=max(fwidth(r)*.9,.011),a=0.;if(r>4.)discard;
if(M.x<.5){for(int j=0;j<2;j++){float p=fract(M.y*.3+float(j)*.5),c=1.5+1.9*p,g=(r-c)/w,h=(r-c)/.09;a+=(exp(-g*g)*.5+step(r,c)*exp(h*1.6)*.12)*pow(1.-p,2.2)*smoothstep(0.,.1,p)*(.3+1.2*M.z);}
float an=fract(atan(uv.x,uv.y)/6.28318531),on=smoothstep(M.w+.002,M.w-.002,an);float g=(r-1.36)/(w*.8);a+=exp(-g*g)*mix(.2,1.2+.6*M.z,on);float e=abs(an-M.w);e=min(e,1.-e);a+=exp(-pow(length(vec2(e*8.5,r-1.36))/max(w*2.2,.045),2.))*1.8;
a+=exp(-pow((r-1.36)/.075,2.))*mix(.03,.16+.12*M.z,on);}
else{float g=(r-1.5-.12*sin(M.y*2.6))/max(w,.02);a=exp(-g*g)*(.8+.35*sin(M.y*2.6));g=(r-1.95)/max(w,.02);a+=exp(-g*g)*.22;}
o=vec4(tint*a*k*hid(ctr+rel),1.);}`,
    /* The dust round an artist: a wide thin disc in which every album has swept its own road clear. Between the roads it carries the colours of the covers, and the
       sun shines through it: brightest where the light runs on towards you. lane: what there is at every distance from the middle, chance: loose noise */
    discV: `#version 300 es
layout(location=0) in vec2 q; uniform mat4 vp; uniform vec3 ctr,A,B; uniform float rad; out vec2 uv; out vec3 rel; void main(){uv=q;rel=(A*q.x+B*q.y)*rad;gl_Position=vp*vec4(ctr+rel,1.);}`,
    discF: `#version 300 es
precision highp float; in vec2 uv; in vec3 rel; uniform vec3 ctr,F,N,Ld,col; uniform vec4 M; /* half, time, strength, radius of the ball */ uniform float rad,gain,ball; uniform sampler2D lane,chance; out vec4 o;
vec4 n4(vec2 k,float r,float a,vec2 gx,vec2 gy){return textureGrad(chance,vec2(a*k.x,r*k.y),vec2(gx.x*k.x,gx.y*k.y),vec2(gy.x*k.x,gy.y*k.y));}
void main(){float r=length(uv);if(r>1.||M.x!=0.&&dot(rel,F)*M.x<0.)discard;vec3 v=ctr+rel;float ds=length(v);v/=ds;
vec2 dx=dFdx(uv),dy=dFdy(uv);float ir=1./(r*r*6.2831853+1e-5);vec2 gx=vec2((uv.x*dx.y-uv.y*dx.x)*ir,dot(uv,dx)/max(r,1e-4)),gy=vec2((uv.x*dy.y-uv.y*dy.x)*ir,dot(uv,dy)/max(r,1e-4));
vec4 L=textureGrad(lane,vec2(r,.5),vec2(gx.y,0.),vec2(gy.y,0.));if(L.a<.004)discard;float a=atan(uv.y,uv.x)/6.2831853,om=.16/pow(r+.12,1.5),n=0.,big=0.,sp=0.;
/* the inner parts go round faster than the outer ones: two layers take turns, so nothing ever winds itself up */
for(int i=0;i<2;i++){float ph=fract(M.y/90.+float(i)*.5),w=1.-abs(2.*ph-1.),b=a-om*(ph-.5)*2.6-M.y*.0011+float(i)*.37;vec4 p=n4(vec2(2.,1.6),r+.03*sin(b*12.566),b,gx,gy),q=n4(vec2(2.,9.),r,b+.13,gx,gy),s=n4(vec2(3.,37.),r,b+.61,gx,gy);n+=w*(q.y*.55+s.z*.45);big+=w*p.x;sp+=w*smoothstep(.965,1.,n4(vec2(19.,9.),r,b,gx,gy).w);}
float d=L.a*(.25+1.9*smoothstep(.12,.9,n))*(.35+1.3*smoothstep(.2,.85,big)),I,ph;vec3 e=rel/max(length(rel),1e-5);
if(ball>0.){/* a planet: light from one side, and its shadow lies across the dust */float al=dot(rel,Ld);vec3 pp=rel-Ld*al;I=al<0.?mix(.04,1.,smoothstep(ball*.94,ball*1.06,length(pp))):1.;ph=.5+1.5*pow(max(dot(-Ld,-v),0.),3.);}
else{float q=r*rad/M.w;I=9.5/(1.+.4*q*q)+.34;ph=.55+1.5*pow(max(dot(e,-v),0.),2.5)+.35*pow(max(-dot(e,-v),0.),2.);}
float path=min(1./max(abs(dot(v,N)),.12),3.4),al=(1.-exp(-d*path*.34))*M.z*smoothstep(.03,.3,ds/rad);
vec3 c=mix(L.rgb*L.rgb,vec3(1.),.1+.35*smoothstep(1.5,9.,I))*col*I*ph*(.6+.8*big);c+=col*sp*(I+.6)*3.*L.a;o=vec4(c*al*gain,al*.62);}`,
    // the thread: where tonight has been (a line that fades with age) and where the queue goes (a dotted one)
    lineV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec2 al;
uniform mat4 vp; uniform vec2 res; uniform float w,nf; out float side; out float u; out float alpha;
void main(){vec4 A=vp*vec4(a.xyz,1.),B=vp*vec4(b.xyz,1.);float mw=min(.06,nf*.35);if(A.w<mw||B.w<mw){gl_Position=vec4(2.,2.,2.,1.);return;}
vec2 sa=A.xy/A.w*res,sb=B.xy/B.w*res;vec2 dir=normalize(sb-sa+vec2(1e-5));vec2 nrm=vec2(-dir.y,dir.x);
vec4 P=mix(A,B,q.x);vec2 s=mix(sa,sb,q.x)+nrm*q.y*w;side=q.y;u=mix(a.w,b.w,q.x);alpha=mix(al.x,al.y,q.x)*smoothstep(.4*nf,3.5*nf,P.w);gl_Position=vec4(s/res*P.w,P.z,P.w);}`,
    lineF: `#version 300 es
precision highp float; in float side; in float u; in float alpha; uniform vec3 tint; uniform float dash,t; out vec4 o;
void main(){float e=1.-side*side;float d=dash>0.?.5+2.2*pow(max(0.,1.-abs(fract(u*dash-t)-.5)*2.),18.):1.;o=vec4(tint*alpha*e*e*d,1.);}`,
    // a body's piece of the picture
    bodyV: `#version 300 es
layout(location=0) in vec2 q; uniform vec4 rect; void main(){gl_Position=vec4(rect.xy+q*rect.zw,0.,1.);}`,
    /* A sun, the way a solar telescope sees one in the light of one colour. Three sizes of pattern, none with an outline: soft grains
       that well up and are gone in seconds, a wide bright lace over them, and active regions: a big spot and a group of small ones, each
       with a frayed ring of fine rays, bright patches around them, and threads that all bend along the lines between the two poles like
       iron filings round a magnet. The rim is darker and deeper in colour; on it a thin layer burns like grass, arcs of fire of very
       different heights stand on it, each a bundle of thin threads, some only one leg that falls back. The corona has a few long uneven
       streamers that taper and bend. One family of colour per star (B.z: 0 deep red to orange, .5 gold, 1 blue-white), dark parts deep,
       bright ones toward white. From far away (B.w = 0) there is no disc and no surface: a burnt-out point and the soft fall a lens gives it.
       A: seed, time, detail, pulse of the music   B: flare (0 to 1, below 0: none), fade, heat, how near (0 a point, 1 a surface) */
    sunF: `#version 300 es
precision highp float; ${EYE} ${NOISE}
uniform vec3 ctr; uniform float rad,gain; uniform mat3 rot; uniform vec4 A,B; out vec4 o;   // gain: the disc never burns out flat, its middle goes white and its rim keeps the star's colour, whatever the lens is set to
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
uniform vec4 rect;
vec3 rayB(){vec3 e=ray();float zc=dot(ctr,F),big=rad/max(zc,1e-5)/tanH.y;if(zc<=0.||big>1.2)return e;vec2 dv=(gl_FragCoord.xy/res*2.-1.)*tanH-vec2(dot(ctr,R),dot(ctr,U))/zc;vec3 c=normalize(ctr);float k=dot(c,F);vec3 r1=normalize(R-c*dot(R,c)),u1=normalize(U-c*dot(U,c));u1=normalize(u1-r1*dot(u1,r1)*.5);r1=normalize(r1-u1*dot(u1,r1));
return normalize(mix(normalize(c+(r1*dv.x+u1*dv.y)*k),e,smoothstep(.45,1.15,big)));}
float fb(vec3 p){float a=.5,s=0.,n=0.;for(int i=0;i<5;i++){if(float(i)>=A.z)break;s+=a*vn(p);n+=a;p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/n;}
vec3 fam(float x){float h=B.z,k=h<.5?h*2.:h*2.-1.,k1=min(1.,k*2.),k2=smoothstep(.55,.75,k);vec3 e=h<.5?mix(vec3(1.,2.6,4.6),vec3(1.,2.,4.),k):mix(mix(vec3(1.,2.,4.),vec3(1.,1.75,3.4),k1),vec3(2.9,1.7,1.),k2);
vec3 hi=h<.5?mix(vec3(1.,.4,.09),vec3(1.,.74,.3),k):mix(mix(vec3(1.,.74,.3),vec3(1.,.88,.66),k1),vec3(.55,.76,1.),k2);return hi*pow(vec3(max(x,1e-4)),e);}
// grains: each wells up bright and soft, wanders, fades; their sum has no edges
float grain(vec3 p,float t){vec3 i=floor(p),f=fract(p);float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),k=i+g;vec3 q=vec3(h3(k),h3(k+17.3),h3(k+41.7));
float ph=t*(.35+.5*q.x)+q.y*6.2832;vec3 c=g+.5+.4*sin(ph*.31+6.2832*q)-f;s+=(.5+.5*sin(ph))*exp(-dot(c,c)*4.2);}return s/(s+.5);}
// the active regions. um: dark middles, pen: their frayed rings (and ry the rays in them), pl: bright patches, fb/fd: bright and dark threads along the field
float um,pen,ry,pl,fbr,fdk;
void regions(vec3 nl,float sd,float t){um=pen=pl=fbr=fdk=0.;ry=1.;
for(int i=0;i<7;i++){float fi=float(i)*7.3+sd;float lat=(.1+.3*h1(fi))*(h1(fi+1.)<.5?-1.:1.),lon=h1(fi+2.)*6.2832;vec3 c=vec3(cos(lat)*cos(lon),sin(lat),cos(lat)*sin(lon));float r0=.05+.11*h1(fi+3.)*h1(fi+3.5);
if(dot(nl,c)>cos(min(r0*4.6,1.5))){vec3 e=normalize(cross(vec3(0.,1.,0.),c)),nn=cross(c,e);float tl=(h1(fi+4.)-.5)*.9,ct=cos(tl),sn=sin(tl);vec2 w=vec2(dot(nl,e),dot(nl,nn))/r0;w=vec2(ct*w.x-sn*w.y,sn*w.x+ct*w.y);
vec2 a=w-vec2(1.,0.),b=w+vec2(1.,0.);float la=length(a),lb=length(b),near=min(la,lb),env=smoothstep(4.4,1.4,length(w));
float psi=atan(a.y,a.x)-atan(b.y,b.x),wob=vn(nl*13.+fi)*3.4+vn(nl*31.+fi)*1.8,amp=.3+.7*vn(nl*7.+fi+7.);
float th=sin(psi*19.+wob*1.7+fi);fbr+=env*amp*pow(max(th,0.),3.)*smoothstep(.25,.8,near);
float sl=1.-sin(psi*3.+wob*.5+fi*2.),sg=fwidth(sl)+1e-4,dk=smoothstep(sg*2.6,sg*.7,sl)*smoothstep(.002,.02,sg)*smoothstep(.4,.62,vn(nl*5.+fi+3.))+.5*pow(max(-th,0.),6.)*amp;fdk+=env*dk*smoothstep(.5,1.1,near);
pl+=env*smoothstep(3.2,.9,near)*smoothstep(.42,.72,vn(nl*12.+fi)*.6+vn(nl*29.+vec3(fi,t*.01,0.))*.4);
for(int j=0;j<4;j++){float fj=fi+float(j)*1.9;vec2 pp=j==0?vec2(1.,0.):vec2(-1.,0.)+(vec2(h1(fj+5.),h1(fj+6.))-.5)*vec2(1.3,1.);float rs=j==0?.5+.45*h1(fi+8.):.16+.3*h1(fj+7.);
vec2 v=w-pp;float dd=length(v)/rs;if(dd<1.6){vec2 u=v/(length(v)+1e-5);dd*=1.+.3*(vn(vec3(u*1.6,fj))-.5)+.08*(vn(vec3(u*4.,fj+2.))-.5);
float edge=.84+.2*vn(vec3(u*11.,fj+4.));um=max(um,smoothstep(.47,.36,dd));float pm=smoothstep(edge,edge-.14,dd);if(pm>pen){pen=pm;ry=vn(vec3(u*9.,dd*.7+fj))*.6+vn(vec3(u*21.,dd*.4+fj))*.4;}}}}}}
void main(){vec3 d=rayB();float b=dot(ctr,d),cc=dot(ctr,ctr),q2=cc-b*b,rr=sqrt(max(q2,0.))/rad;if(rr>5.2||b<0.&&cc>rad*rad){o=vec4(0.);return;}
float t=A.y,sd=A.x*31.,nr=B.w;vec3 c=vec3(0.);float al=0.,tS=1e9,ew=fwidth(rr);
if(rr<1.&&nr>0.){float h=sqrt(rad*rad-q2);tS=b-h;vec3 n=(d*tS-ctr)/rad,nl=rot*n;float mu=max(dot(n,-d),0.);
float fw=ew/max(mu,.12);vec3 q=nl+.01*vec3(vn(nl*5.+vec3(t*.03,0.,sd)),vn(nl*5.+vec3(7.,t*.03,sd)),vn(nl*5.+vec3(13.,sd,t*.03)));
float k1=smoothstep(1.1,.35,fw*54.),k3=smoothstep(1.,.3,fw*10.),gr=1.,net=0.;
if(A.z>=4.&&k1>0.)gr=mix(1.,(.9+.27*grain(q*54.,t))*mix(1.,.93+.14*vn(q*190.+vec3(0.,t*.4,sd)),smoothstep(1.,.3,fw*170.)),k1);
if(A.z>=3.){float nn=1.-abs(2.*fb(q*5.5+vec3(sd,t*.012,0.))-1.);net=pow(nn,7.)*k3;}
float sup=fb(nl*2.6+vec3(0.,t*.02,sd));um=pen=pl=fbr=fdk=0.;ry=1.;if(A.z>=3.){regions(nl,sd,t);um*=k3;pen*=k3;pl*=k3;fbr*=k1;fdk*=k3*smoothstep(.12,.4,mu);}
float I=gr*(.9+.2*sup)*(1.+.2*net);I+=pl*(.17+.45*(1.-mu))+fbr*.34;I*=1.-min(.62,fdk*.7);I=mix(I,(.36+.42*ry)*(.8+.2*gr),pen);I=mix(I,.035+.03*ry,um);
float ld=.33+.67*pow(mu,.72);al=clamp((1.-rr)/max(ew,1e-5),0.,1.);c=fam(I*ld)*gain*(1.+.3*A.w)*al;}
if(rr>.97&&nr>0.){vec3 pc=normalize(d*b-ctr),pl=rot*pc;/*corona*/float hg=max(rr-1.,0.);
// the corona: a few long streamers of different length that taper and bend, short fine plumes between them, far fainter than the disc
vec3 bend=vec3(vn(pl*1.6+sd),vn(pl*1.6+sd+9.),vn(pl*1.6+sd+19.))-.5;vec3 ps=normalize(pl+bend*hg*.3);
float lobe=smoothstep(.44,.8,fb(ps*1.45+sd*3.)),tap=pow(lobe,1.+hg*1.5),fine=vn(ps*21.+sd)*vn(ps*6.5+sd*2.)*2.6,hair=smoothstep(.45,.95,vn(ps*57.+sd));
float k=(.03*pow(rr,-9.)+.05*pow(rr,-2.2)*tap*(.25+fine)+.014*pow(rr,-5.5)*(1.-lobe)*hair*(.3+fine))*smoothstep(5.2,3.,rr)*smoothstep(.02,.6,b/sqrt(cc))*(1.+.7*A.w);
// the burning layer: tufts of thin hairs that lean together
vec3 pt=pl+hg*1.6*bend.zxy;float tuft=vn(pt*64.+vec3(0.,t*.22,sd)),hr=vn(pt*170.+vec3(t*.35,0.,sd));float hh=.004+.034*tuft*tuft*(.35+.65*hr),ch=exp(-hg/hh)*(.45+.55*hr);
c+=(mix(vec3(1.),fam(1.)/max(fam(1.).r,fam(1.).b),.45)*k*26.+fam(.62)*ch*3.4)*(1.-al)*nr;}
// the glare: so much light that the air in front of the lens would burn. It lies over the rim too, so no line cuts the sun out of its sky
if(nr>0.){float hg=max(rr-1.,0.),in1=smoothstep(.55,1.,rr);vec3 g0=mix(vec3(1.),fam(1.)/max(fam(1.).r,fam(1.).b),.7);c+=g0*(1.2*exp(-hg*3.)+.62*exp(-hg*.95)*smoothstep(4.2,0.,hg))*(1.+.35*A.w)*nr*in1*smoothstep(.02,.6,b/sqrt(cc));}
if(rr<3.&&A.z>2.5&&nr>0.){for(int i=0;i<9;i++){float fi=float(i)*3.7+sd;bool fl=i==8;if(fl&&B.x<0.)break;
vec3 c0=normalize(vec3(h1(fi)-.5,(h1(fi+1.)-.5)*.7,h1(fi+2.)-.5))*rot;vec3 tg=normalize(cross(c0,normalize(vec3(h1(fi+3.)-.5,h1(fi+4.)-.5,h1(fi+5.)-.5)+1e-3)));vec3 pn=cross(c0,tg);
float life=.5+.5*sin(t*(.04+.05*h1(fi+6.))+fi*9.),tall=h1(fi+7.),el=1.+3.2*tall*tall*tall;float rho=rad*(fl?.2+1.2*B.x:(.03+.15*h1(fi+8.))*(.4+.6*life));
vec3 C=ctr+c0*rad*.965;float dn=dot(d,pn);if(abs(dn)<1e-4)continue;float tp=dot(C,pn)/dn;if(tp<=0.||tp>tS)continue;vec3 w=d*tp-C;float up=dot(w,c0),wr=up/el,wt=dot(w,tg);
float wd=rad*(fl?.03*(1.+B.x):.011+.016*h1(fi+9.)),an=atan(wr,wt),x=(length(vec2(wr,wt))-rho*(1.+.16*sin(an*2.+fi)+.09*sin(an*5.+fi*2.)))/wd*mix(1.,abs(dn),.5);
float rn=vn(vec3(x*1.5+fi,an*2.1,fi+t*.03)),thr=pow(1.-abs(2.*rn-1.),5.)*1.7,knot=vn(vec3(abs(an-1.5708)*(4.+3.*el)+t*(fl?2.:.2+.3*tall),fi,x*.5));
float leg=h1(fi+10.)<.34?smoothstep(.9,2.1,h1(fi+11.)<.5?an:3.1416-an)*(.5+.5*knot):1.;
float em=exp(-x*x*.3)*(.08+.92*thr)*(.12+1.3*knot*knot)*leg*smoothstep(-.02,.03,up/rad);em*=(fl?(1.-B.x)*(1.-B.x)*8.:(.4+life)*1.7)*smoothstep(.06,.3,abs(dn));
if(rr<1.)c*=1.-min(.5,em*.3);else c+=fam(.66)*em*2.6*nr;}}
// from far away: no disc, a point burnt out in the middle, and the light a lens lets fall around it, coloured toward its edge
if(nr<1.){float x=rr/.36,pt=1./pow(1.+x*x,1.7)+.012*pow(rr+.4,-3.)*smoothstep(5.2,2.6,rr);vec3 hue=fam(1.)/max(fam(1.).r,fam(1.).b);vec3 cf=mix(vec3(1.),hue*hue,smoothstep(.1,1.2,rr)*.9)*pt*44.*(1.+.3*A.w);c=mix(cf,c,nr);al*=nr;}
if(isnan(c.r+c.g+c.b+al)){o=vec4(0.);return;}o=vec4(c,al)*B.y;}`,
    /* A planet, lit by its sun. Five kinds of surface, each from noise on the ball itself: storm bands that drift at different speeds
       (0), seas and land under moving clouds (1), cratered rock (2), ice with dark cracks (3), a crust with glowing cracks (4).
       Air glows at the rim (redder where the day ends, strongest when you look past the edge toward the sun), rings lie in the
       planet's equator, throw their shadow on it and stand in its shadow behind it, towns light up on the night side.
       A: kind, seed, detail, outer edge of the ring in radii (0: none)   B: time, towns, frozen, bands   C: clouds, sea level, air, fade */
    planetF: `#version 300 es
precision highp float; ${EYE} ${NOISE}
uniform vec3 shine,ctr,sunD,sunC,c1,c2,c3,air; uniform float rad,lit; uniform mat3 rot; uniform vec4 A,B,C; out vec4 o;
float fb(vec3 p){float a=.5,s=0.,n=0.;for(int i=0;i<6;i++){if(float(i)>=A.z)break;s+=a*vn(p);n+=a;p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/n;}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);}
float crat(vec3 p){vec3 i=floor(p),f=fract(p);float h=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 g=vec3(x,y,z),k=i+g;float r0=.1+.36*h3(k+3.1)*h3(k+5.9);float e=length(g+(vec3(h3(k),h3(k+7.3),h3(k+13.7))-.5)*.6-f)/r0;h+=r0*(-.9*(1.-smoothstep(0.,.9,e))+.5*exp(-(e-1.)*(e-1.)*22.));}return h;}
float hgt(vec3 p,vec3 sd){return .9*fb(p*2.6+sd)+.55*crat(p*2.1+sd)+.34*crat(p*4.7+sd.yzx)+(A.z>3.5?.2*crat(p*10.3+sd.zxy):0.)+(A.z>4.5?.1*crat(p*23.+sd):0.);}
float ring(float r,float fw){float x=(r-1.28)/(A.w-1.28);if(x<=0.||x>=1.)return 0.;float s=A.y*17.,lod=smoothstep(.003,.03,fw/(A.w-1.28));float n1=vn(vec3(x*5.+s,s,0.)),n2=vn(vec3(x*19.+s,1.,s)),n3=vn(vec3(x*61.,s,2.)),n4=vn(vec3(x*173.,3.,s));
float dn=(smoothstep(.2,.6,n1)*.75+.25)*(.5+.5*n2)*mix((.4+.6*n3)*(.55+.7*n4),.78,lod);float g1=.36+.28*fract(s*.37),g2=.12+.14*fract(s*.71);float fx=fw/(A.w-1.28);dn*=mix(smoothstep(0.,.016+fx*2.,abs(x-g1)-.012),1.,.4*lod)*(.35+.65*smoothstep(0.,.01+fx*2.,abs(x-g2)-.004));dn*=mix(.3,1.,smoothstep(.08,.2,x));
return clamp(dn*1.25,0.,1.)*smoothstep(0.,.02,x)*smoothstep(1.,1.-clamp(2.5*fw/(A.w-1.28),.03,.3),x);}
float thick(float r,float fw){float x=ring(r,fw);return x*(.06+4.6*x*x);}
uniform float sunS;
uniform vec4 rect;
vec3 rayB(){vec3 e=ray();if(rect.w>.99)return e;vec2 dv=(gl_FragCoord.xy/res*2.-1.-rect.xy)*tanH;vec3 c=normalize(ctr);float k=dot(c,F);vec3 r1=normalize(R-c*dot(R,c)),u1=normalize(U-c*dot(U,c));u1=normalize(u1-r1*dot(u1,r1)*.5);r1=normalize(r1-u1*dot(u1,r1));
return normalize(mix(normalize(c+(r1*dv.x+u1*dv.y)*k),e,smoothstep(.35,.95,rect.w)));}
void main(){vec3 d=rayB();float b=dot(ctr,d),cc=dot(ctr,ctr),q2=cc-b*b,rr=sqrt(max(q2,0.))/rad,ew=fwidth(rr);
vec3 ax=vec3(rot[0].y,rot[1].y,rot[2].y),sd=vec3(A.y*13.,A.y*29.,A.y*7.),col=vec3(0.);float al=0.,tS=1e9;int kind=int(A.x+.5);
if(rr<1.&&b>0.){tS=b-sqrt(rad*rad-q2);vec3 p=d*tS-ctr,n=p/rad,nl=rot*n,sl=rot*sunD;float mu=max(dot(n,-d),0.),ndl=dot(n,sunD),night=1.-smoothstep(-.18,.02,ndl);
vec3 alb=vec3(.5),emi=vec3(0.);float spec=0.,bump=0.,cs=1.;
if(kind==0){vec3 pp=ry(nl,B.x*.02*sin(nl.y*B.w*1.3+sd.x));float w=fb(pp*vec3(1.5,4.5,1.5)+sd)-.5,tu=fb(pp*vec3(3.5,11.,3.5)+sd.yzx)-.5;
float ed=fb(pp*vec3(6.,15.,6.)+sd*1.7+w*4.+tu*2.)-.5,lat=nl.y+w*.24+tu*.13+ed*.07,f=mix(.5+.5*sin(lat*B.w),smoothstep(.2,.8,vn(vec3(lat*B.w*1.1+sd.x*3.,3.,sd.y))),.7),f2=.5+.5*sin(lat*B.w*2.7+sd.y);alb=mix(c1,c2,smoothstep(.15,.85,f));alb=mix(alb,c3,smoothstep(.55,.9,fb(pp*vec3(2.,13.,2.)+sd.zxy))*.55);alb*=.86+.22*f2;
float ov=0.;for(int i=0;i<3;i++){float fi=float(i)*5.1+sd.z;vec3 oc=normalize(vec3(cos(fi*2.4),(h3(vec3(fi,1.,2.))-.5)*1.1,sin(fi*2.4)));vec3 dv=pp-oc;float e=length(dv*vec3(1.,2.3,1.))/(.07+.09*h3(vec3(fi,4.,7.)));ov=max(ov,smoothstep(1.,.55,e)*(.6+.4*sin(e*9.-atan(dv.z,dv.x)*2.)));}
alb=mix(alb,c3*1.2+.06,ov*.8);alb*=.8+.4*fb(pp*vec3(8.,44.,8.)+sd+w*7.+ed*3.);alb*=(.72+.28*(1.-nl.y*nl.y))*(.5+.5*pow(mu,.45));}
else if(kind==1){float h=fb(nl*1.9+sd)+.16*(fb(nl*6.3+sd.yzx)-.5),land=smoothstep(C.y,C.y+.015,h),mt=smoothstep(C.y+.05,C.y+.2,h);vec3 sea=c1*mix(.28,.95,smoothstep(C.y-.2,C.y,h));
vec3 low=mix(c2,c2*vec3(1.25,1.02,.62)+.04,smoothstep(.35,.7,vn(nl*3.7+sd.zxy)));vec3 gd=mix(low,c3,mt)*(.68+.6*vn(nl*12.+sd))*(.84+.32*vn(nl*47.+sd.yzx));if(A.z>=5.){vec3 tg=normalize(sl-nl*dot(sl,nl)+1e-4);float hs=fb(normalize(nl+tg*.012)*1.9+sd)+.16*(fb(normalize(nl+tg*.012)*6.3+sd.yzx)-.5);bump=clamp((h-hs)/.012*.07,-.5,.5)*land*smoothstep(-.1,.25,ndl);}gd=mix(gd,vec3(.9),smoothstep(C.y+.24,C.y+.31,h));
float ice=smoothstep(.72,.8,abs(nl.y)+(h-.5)*.32+.1*(vn(nl*13.+sd.zxy)-.5)+.04*(vn(nl*41.+sd)-.5));alb=mix(mix(sea,gd,land),vec3(.86,.91,.96),ice);spec=(1.-land)*(1.-ice);
vec3 cp=ry(nl,B.x*.012);cp+=.05*(vec3(vn(cp*5.+sd),vn(cp*5.+sd.yzx),vn(cp*5.+sd.zxy))-.5);vec3 cw=cp*vec3(1.,1.9,1.);float cl=fb(cw*2.6+sd.zyx+.8*fb(cw*1.5+sd))+.22*(fb(cp*11.+sd.yzx)-.5)+.1*(vn(cp*37.+sd)-.5);float lo=.6-(C.x-.35)*.5,cd=smoothstep(lo,lo+.26,cl);cd*=.6+.4*smoothstep(lo+.08,lo+.34,cl);
if(A.z>=4.5){vec3 cq=normalize(cp+sl*.03)*vec3(1.,1.9,1.);float c2s=fb(cq*2.6+sd.zyx+.8*fb(cq*1.5+sd));cs=1.-.5*smoothstep(lo,lo+.2,c2s)*(1.-cd);}
alb=mix(alb*cs,vec3(.96)*(.78+.22*smoothstep(lo,lo+.4,cl)),cd*.94);spec*=1.-cd;
emi=vec3(1.,.7,.36)*pow(vn(nl*75.+sd),5.)*smoothstep(.48,.7,vn(nl*6.+sd.yxz))*land*(1.-ice)*(1.-cd*.85)*B.y*night*5.;}
else if(kind==2){vec3 tg=normalize(sl-nl*dot(sl,nl)+1e-4);float h0=hgt(nl,sd),hs=hgt(normalize(nl+tg*.01),sd);bump=clamp((h0-hs)/.01*.17,-.7,.7)*smoothstep(-.12,.25,ndl);
float mare=smoothstep(.42,.6,fb(nl*1.7+sd.zxy));alb=mix(c1,c2,mare)*(.62+.62*h0)*(.85+.3*vn(nl*31.+sd));alb=mix(vec3(dot(alb,vec3(.33))),alb,.6);emi=vec3(1.,.72,.38)*pow(vn(nl*80.+sd),6.)*smoothstep(.55,.75,vn(nl*5.+sd.yxz))*B.y*night*4.;}
else if(kind==3){float f=fb(nl*2.8+sd);alb=mix(mix(vec3(.74,.84,.94),c1,.3),vec3(.95),smoothstep(.38,.7,f));float r1=1.-abs(2.*vn(nl*4.6+sd)-1.),r2=1.-abs(2.*vn(nl*10.3+sd.yzx)-1.),r3=1.-abs(2.*vn(nl*23.+sd.zxy)-1.);
alb=mix(alb,c2*.4,max(pow(r1,18.),max(.6*pow(r2,22.),.35*pow(r3,26.)))*.85);alb*=.86+.2*vn(nl*40.+sd);spec=.4;emi=vec3(1.,.72,.38)*pow(vn(nl*80.+sd),6.)*smoothstep(.55,.75,vn(nl*5.+sd.yxz))*B.y*night*3.;}
else{float f=fb(nl*2.4+sd),r1=1.-abs(2.*f-1.),f2=fb(nl*7.+sd.zxy),r2=1.-abs(2.*f2-1.),thin=smoothstep(.36,.72,fb(nl*1.3+sd.yzx));float gl=pow(r1,15.)*(.3+.7*thin)+.5*pow(r2,24.)*thin;
alb=mix(vec3(.04,.034,.036),c1*.2+.03,fb(nl*9.+sd))*(.55+.9*f2);bump=(f2-.5)*.5*smoothstep(-.1,.2,ndl);
emi=(mix(vec3(1.,.14,.02),vec3(1.,.6,.16),clamp(gl*1.5,0.,1.))*gl*2.1+vec3(.8,.1,.02)*thin*thin*pow(r1,3.)*.12)*(.72+.28*sin(B.x*.5+f*30.));}
if(B.z>0.){alb=mix(alb,vec3(.5,.57,.7)*(.45+.9*fb(nl*4.+sd)),B.z*.72);emi*=1.-B.z;spec*=.3;}
float day=clamp(ndl+bump,0.,1.);day=mix(day,smoothstep(-.14,.62,ndl+bump)*.82,.45*C.z);day=pow(day,.52);float open=max(sunC.r,max(sunC.g,sunC.b))/1.3;
float sh=1.;if(A.w>0.){float da=dot(sunD,ax);if(abs(da)>1e-4){float ts=-dot(p,ax)/da;if(ts>0.)sh=exp(-thick(length(p+sunD*ts)/rad,.004)/max(abs(da),.12));}}
float sk=length(shine);vec3 c=alb*sunC*day*sh+emi+(sk>0.?(alb*.8+.05)*(sunC*sk*(.35+1.3*max(dot(n,shine/sk),0.))+vec3(.17,.185,.26)*(.75+.5*n.y)*(1.+1.1*pow(1.-mu,2.))):vec3(0.))+alb*(vec3(.1,.105,.15)*(.55+pow(1.-mu,2.)*1.5)*open+(A.w>0.?sunC*.13*pow(max(dot(n,ax)*sign(dot(sunD,ax))*.92+.08,0.),.8)*(.35+.65*smoothstep(-.95,.1,ndl)):vec3(0.)));vec3 hv=normalize(sunD-d);c+=sunC*(pow(max(dot(n,hv),0.),420.)*1.1*(.35+.65*vn(nl*140.+sd))+pow(max(dot(n,hv),0.),24.)*.06)*spec*step(0.,ndl)*sh;
float fr=pow(1.-mu,3.);c=c*(1.-.4*C.z*fr)+mix(vec3(1.,.4,.14),air,smoothstep(-.12,.4,ndl))*sunC*fr*smoothstep(-.28,.3,ndl)*C.z*.6+air*sunC*day*C.z*.045;
al=clamp((1.-rr)/max(ew,1e-5),0.,1.);col=c*al;}
if(C.z>0.&&rr>1.-2.*ew&&rr<1.6&&b>0.){vec3 pc=normalize(d*b-ctr);float ndl=dot(pc,sunD),fwd=pow(max(dot(d,sunD),0.),5.);float g=exp(-max(rr-1.,0.)/(.01+.018*C.z));
float L=smoothstep(-.32,.22,ndl)*(.45+1.6*fwd)+fwd*fwd*smoothstep(-.75,-.2,ndl)*2.;col+=mix(vec3(1.,.4,.14),air,smoothstep(-.2,.35,ndl))*sunC*g*L*C.z*.5*(1.-al);}
if(A.w>0.){float dn=dot(d,ax);dn=abs(dn)<1e-5?1e-5:dn;float tr=dot(ctr,ax)/dn,rw=min(fwidth(length(d*tr-ctr)/rad),1.);{if(tr>0.&&tr<length(ctr)+rad*A.w*1.1){vec3 pr=d*tr-ctr;float r=length(pr)/rad;float dens=thick(r,rw);if(dens>0.){
float open=max(sunC.r,max(sunC.g,sunC.b))/1.3;float bb=dot(pr,sunD),sh=1.;if(bb<0.){float qd=sqrt(max(dot(pr,pr)-bb*bb,0.)),wd=max(-bb*sunS,rad*.006);sh=smoothstep(rad-wd,rad+wd,qd);}
float sl=dot(sunD,ax),same=step(0.,-sl*dn),fwd=pow(max(dot(d,sunD),0.),4.);float rx=(r-1.28)/(A.w-1.28);vec3 rc=mix(mix(c2,c3,vn(vec3(rx*4.,A.y,3.))),vec3(.9,.83,.7),.5)*(.72+.5*vn(vec3(rx*13.,5.,A.y)))*mix(.86+.28*vn(vec3(rx*97.,A.y,8.)),1.,smoothstep(.0015,.012,rw/(A.w-1.28)));
float m0=max(abs(sl),.05),m1=max(abs(dn),.05),dm=m0-m1;float ra=1.-exp(-dens/m1),sc=same>.5?m0/(m0+m1)*(1.-exp(-dens*(1./m0+1./m1))):mix(dens/m0*exp(-dens/m0),m0/(abs(dm)<.002?.002:dm)*(exp(-dens/m0)-exp(-dens/m1)),step(.02,abs(dm)));
vec3 rp=rc*sunC*sh*sc*(same>.5?1.65+.45*fwd:1.0+2.6*fwd)+rc*vec3(.05,.056,.08)*open*ra;
if(tr<tS){col=rp+col*(1.-ra);al=ra+al*(1.-ra);}else{col+=rp*(1.-al);al+=ra*(1.-al);}}}}}
if(isnan(col.r+col.g+col.b+al)){o=vec4(0.);return;}o=vec4(col*lit,al)*C.w;}`,
    /* The black hole. Every line of sight that passes it is bent toward it, so the picture behind it (painted before, and handed in
       as bg) is pulled round into a ring; inside 2.6 radii nothing comes back. Round it lies a thin hot disc: seen straight where it
       is in front, and a second time, lifted over and under the shadow, where its far side shines round the hole. The side that turns
       toward you is brighter and whiter. A: time, fade, a swallow just happened (1 fading to 0) */
    holeF: `#version 300 es
precision highp float; ${EYE} ${NOISE}
uniform sampler2D bg; uniform vec3 ctr; uniform float rs; uniform mat3 rot; uniform vec4 A; out vec4 o;
vec3 bgAt(vec3 dir){float z=dot(dir,F);vec2 uv=vec2(dot(dir,R)/tanH.x,dot(dir,U)/tanH.y)/max(z,1e-3);vec2 e=abs(uv);return texture(bg,clamp(uv,-1.,1.)*.5+.5).rgb*step(.02,z)*mix(.3,1.,smoothstep(1.3,.95,max(e.x,e.y)));}
// the glow of hot gas by its heat: ember, orange, gold, nearly white
vec3 heat(float t){return mix(mix(vec3(1.,.17,.02),vec3(1.,.42,.12),smoothstep(0.,.34,t)),mix(vec3(1.,.70,.36),vec3(1.,.87,.64),smoothstep(.62,1.35,t)),smoothstep(.26,.74,t));}
vec4 disc(vec3 hit,vec3 dir,float lod,float ft){vec3 q=rot*hit;float r=length(q.xz);if(r<1.3||r>10.5)return vec4(0.);float an=atan(q.z,q.x)+1.7*pow(max(3.1-r,0.),1.4),w=3./pow(max(r,2.2),1.5),n=0.,t=A.x;ft/=max(abs(dot(dir,vec3(rot[0].y,rot[1].y,rot[2].y))),.05);float mid=(1.-lod)*smoothstep(.20,.05,ft),fine=(1.-lod)*smoothstep(.06,.015,ft);   /* ft: how much of the disc one dot covers; threads thinner than that would sparkle */
for(int k=0;k<2;k++){float ph=fract(t*.03+float(k)*.5),wt=1.-abs(ph*2.-1.),a2=an-w*ph*30.;vec2 s=vec2(cos(a2),sin(a2))*r;n+=wt*(.5*vn(vec3(s*.9,r*1.7+t*.22))+.3*mix(.5,vn(vec3(s*2.3,r*6.+t*.4)),mid)+.2*mix(.5,vn(vec3(s*3.7,r*19.-t*.3)),fine));}n=mix(n,.46,lod);
// inside three radii nothing circles any more: the gas falls in, thinner and redder the nearer it comes, down to the edge of the shadow
float inn=smoothstep(1.35,3.7,r),prof=mix(inn*inn,1.35*smoothstep(2.4,5.2,r),lod)*pow(3.4/max(r,3.),2.1)*smoothstep(10.5,6.5,r),red=sqrt(max(1.-1./r,.02));vec3 ax=vec3(rot[0].y,rot[1].y,rot[2].y);float dop=1.+.58*dot(normalize(cross(ax,hit)),-dir);
float g=dop*red*1.22,I=prof*(.16+2.1*n*n)*g*g*g*(1.+A.z*3.*smoothstep(4.6,2.,r)),L=I*3.3;L=2.15*(1.-exp(-L/2.15))*(.50+1.0*n);   /* the bright side keeps its threads: it is compressed like film, not cut off */
float a=clamp(prof*2.6*(.3+n),0.,1.)*.95;return vec4(heat(pow(3.4/max(r,2.9),1.3)*g*(.42+.62*n)*.80*mix(.3,1.,smoothstep(1.5,3.4,r)))*L*a,a*mix(.12,1.,smoothstep(8.2,4.2,r)));}
void main(){vec3 d=ray();float tc=dot(ctr,d)/rs;vec3 c0=ctr/rs;float D=length(c0),b2=D*D-tc*tc,fw=clamp(fwidth(sqrt(max(b2,0.))),.004,.6);const float RM=26.;if(b2>RM*RM||tc<0.&&D>RM){o=vec4(0.);return;}
vec3 x=d*(D>RM?tc-sqrt(RM*RM-b2):0.)-c0,v=d,ax=vec3(rot[0].y,rot[1].y,rot[2].y),hc=cross(x,v);float h2=dot(hc,hc);vec4 acc=vec4(0.);bool dead=false;float rm=1e9;vec3 xp=x,h2c=vec3(0.),v2=v;int nc=0;
for(int i=0;i<96;i++){float r2=dot(x,x),r=sqrt(r2);if(r<rm){rm=r;xp=x;}if(r<1.){dead=true;break;}if(r>RM*1.01&&dot(x,v)>0.)break;float ds=clamp(r*(r<4.?.1:.13),.035,2.4);
v=normalize(v-1.5*h2*x/(r2*r2*r)*exp(-r2/170.)*ds);vec3 xn=x+v*ds;float s0=dot(x,ax),s1=dot(xn,ax);if(s0*s1<0.){vec3 hit=mix(x,xn,s0/(s0-s1));if(nc==0){vec4 c=disc(hit,v,clamp((fw-.025)*9.,0.,.85),fw);acc.rgb+=(1.-acc.a)*c.rgb;acc.a+=(1.-acc.a)*c.a;}else if(nc==1){h2c=hit;v2=v;}nc++;}x=xn;}
{float ok=nc>1?1.:0.,lone=min(fwidth(ok),1.);vec3 q2=rot*h2c;float dr=fwidth(length(q2.xz));if(nc>1&&lone<1.){vec4 c=disc(h2c,v2,1.,1.)*(1.-lone)*smoothstep(4.5,1.8,dr);acc.rgb+=(1.-acc.a)*c.rgb;acc.a+=(1.-acc.a)*c.a;}}   // the second picture of the disc, under the hole, with soft edges: where it grows as thin as a pixel it fades out, and the ring of light takes over
float bm=sqrt(h2)-2.598,edge=dead?0.:clamp(bm/fw*.8,0.,1.);vec3 gx=dFdx(v),gy=dFdy(v);float gm=max(length(gx),length(gy));if(gm>.03){gx*=.03/gm;gy*=.03/gm;}
vec3 back=dead?vec3(0.):.25*(bgAt(v+gx*.375+gy*.125)+bgAt(v-gx*.125+gy*.375)+bgAt(v-gx*.375-gy*.125)+bgAt(v+gx*.125-gy*.375))*edge*mix(smoothstep(-.1,.55,dot(v,d)),1.,smoothstep(.06,.25,fw));
float dop=1.+.5*dot(normalize(cross(ax,xp)+1e-5),-d),rw=max(fw*.9,.012),tail=.055+fw,out1=smoothstep(-rw,rw,bm),ringL=out1*(exp(-max(bm,0.)/max(rw*1.6,.02))*min(1.,.03/rw+.3)+.30*exp(-max(bm,0.)/tail)+.07*exp(-max(bm,0.)/.34)),th=atan(dot(xp,cross(ax,d)),dot(xp,ax));ringL*=.72+.5*vn(vec3(cos(th)*2.1,sin(th)*2.1,A.x*.35));ringL*=1.-.9*smoothstep(.02,.30,max(acc.r,acc.a));back+=heat(.30+.42*dop*dop*exp(-max(bm,0.)/.2))*ringL*dop*dop*dop*(1.05+A.z*3.);   // light that went round the hole: it lies against the shadow, sharp inside, fading outward into the falling gas
vec3 col=acc.rgb+(1.-acc.a)*back;if(isnan(col.r+col.g+col.b)){o=vec4(0.);return;}o=vec4(mix(bgAt(d),col,A.y),1.);}`,
    /* A comet's tail: a ribbon from the head, away from the nearest sun. Two of them: the gas tail, thin, straight and blue, in
       threads with knots that run outward; and the dust tail, broad and pale, that lags behind along the path. A: length, width, which, brightness */
    cometV: `#version 300 es
layout(location=0) in vec2 q; uniform mat4 vp; uniform vec3 head,dir,bend,cam; uniform vec2 res; uniform vec4 A; uniform float foc; out vec2 uv; out vec3 rel;
void main(){float u=q.x,v=u+.02;vec4 a=vp*vec4(head+(dir*u+bend*u*u)*A.x,1.),b=vp*vec4(head+(dir*v+bend*v*v)*A.x,1.);if(a.w<.004||b.w<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
vec2 sa=a.xy/a.w*res,sb=b.xy/b.w*res,t=normalize(sb-sa+vec2(1e-5));float hw=max(1.5,A.y*(.1+.9*pow(u,.7))*foc/a.w);uv=q;rel=head+(dir*u+bend*u*u)*A.x-cam;gl_Position=vec4((sa+vec2(-t.y,t.x)*q.y*hw)/res*a.w,a.z,a.w);}`,
    cometF: `#version 300 es
precision highp float; in vec2 uv; in vec3 rel; uniform vec4 A; uniform float t,seed; out vec4 o; ${NOISE} ${HID}
void main(){float u=uv.x,s=uv.y,e=(1.-s*s);e*=e;vec3 c;float I;
if(A.z<.5){float f=vn(vec3(s*7.+seed*9.,u*2.2-t*.3,seed)),g=vn(vec3(s*19.,u*5.-t*.5,seed+4.));I=(exp(-s*s*36.)*.8+pow(f,3.)*2.4*exp(-s*s*4.)*(.5+g))*pow(1.-u,1.6)*smoothstep(0.,.02,u)*(.65+.6*vn(vec3(u*8.-t*.6,seed,2.)));c=vec3(.42,.62,1.);}
else{float f=vn(vec3(s*3.+u*2.,u*4.,seed)),g=vn(vec3(s*11.-u*6.,u*9.,seed+7.));I=exp(-s*s*2.6)*pow(1.-u,2.3)*smoothstep(0.,.03,u)*(.55+.5*f+.35*g*f);c=vec3(1.,.87,.68);}
o=vec4(c*I*e*A.w*hid(rel),1.);}`,
    /* A galaxy far away: a warm middle, arms that wind out of it with dust between them and pink knots where stars are born.
       A: size, how tightly it winds, seed, brightness   B: time */
    galF: `#version 300 es
precision highp float; ${EYE} ${NOISE}
uniform vec3 c,e1,e2,nrm,c1,c2; uniform vec4 A,B; out vec4 o;
void main(){vec3 d=ray();float ang=acos(clamp(dot(d,c),-1.,1.))/A.x;if(ang>1.5){o=vec4(0.);return;}vec3 col=c1*(exp(-ang*ang*42.)*1.2+exp(-ang*8.)*.1);float dn=dot(d,nrm);
if(abs(dn)>1e-4){float t=dot(c,nrm)/dn;if(t>0.){vec3 p=(d*t-c)/A.x;float x=dot(p,e1),y=dot(p,e2),r=length(vec2(x,y));if(r<1.3){float th=atan(y,x)+log(r+.05)*A.y-B.x;float n1=vn(vec3(x,y,A.z)*9.),n2=vn(vec3(x,y,A.z)*27.);
float arm=pow(.5+.5*cos(th*2.+n1*1.4),2.4);float dust=1.-.65*smoothstep(.4,.75,vn(vec3(x*6.,y*6.,A.z+3.)))*arm;col+=(c2*exp(-r*3.1)*(.22+arm*(.7+.9*n1))*dust+vec3(1.,.45,.55)*pow(n2,6.)*arm*exp(-r*2.)*2.5)*smoothstep(1.3,.75,r)*min(1.,abs(dn)*5.+.35);}}}
o=vec4(col*A.w,1.);}`,
    /* The night radio's old satellite: a foil-wrapped box, two wings of solar cells, a dish, a mast with a red lamp. Found by
       walking along the line of sight until it touches. A: time, lamp, fade */
    satF: `#version 300 es
precision highp float; ${EYE} ${NOISE}
uniform vec3 ctr,sunD,sunC; uniform float rad; uniform mat3 rot; uniform vec4 A; out vec4 o;
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float cyl(vec3 p,float r,float h){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
vec2 map(vec3 p){vec2 r=vec2(box(p,vec3(.15,.19,.15))-.014,0.);vec3 q=p;q.x=abs(q.x)-.64;float pn=box(q,vec3(.4,.007,.17));if(pn<r.x)r=vec2(pn,1.);float st=cyl(vec3(p.y,abs(p.x)-.2,p.z),.011,.06);if(st<r.x)r=vec2(st,3.);
vec3 dp=p-vec3(0.,.25,0.);float ds=max(abs(length(dp-vec3(0.,.27,0.))-.3)-.006,dp.y-.1);if(ds<r.x)r=vec2(ds,2.);float fd=cyl(dp-vec3(0.,.1,0.),.008,.1);if(fd<r.x)r=vec2(fd,3.);
float ms=cyl(p-vec3(.06,-.36,.05),.007,.17);if(ms<r.x)r=vec2(ms,3.);float lp=length(p-vec3(.06,-.55,.05))-.028;if(lp<r.x)r=vec2(lp,4.);return r;}
void main(){vec3 d=ray();float b=dot(ctr,d),q2=dot(ctr,ctr)-b*b;if(q2>rad*rad*1.25||b<0.){o=vec4(0.);return;}vec3 ro=rot*(-ctr)/rad,rd=rot*d;float t=max(0.,b/rad-1.15),m=-1.;
for(int i=0;i<56;i++){vec2 h=map(ro+rd*t);if(h.x<.0015){m=h.y;break;}t+=h.x*.9;if(t>b/rad+1.2)break;}if(m<0.){o=vec4(0.);return;}
vec3 p=ro+rd*t;vec2 e=vec2(.003,0.);vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)),l=rot*sunD;vec3 alb=vec3(.6),emi=vec3(0.);float sp=.2,sh=24.;
if(m<.5){n=normalize(n+.35*(vec3(vn(p*38.),vn(p*38.+7.),vn(p*38.+13.))-.5));alb=vec3(.82,.6,.24)*(.55+.5*vn(p*9.));sp=1.1;sh=30.;}
else if(m<1.5){vec2 g=abs(fract(vec2(p.x*9.,p.z*6.))-.5);float ln=smoothstep(.44,.48,max(g.x,g.y));alb=mix(vec3(.03,.05,.16),vec3(.5,.52,.55),ln)*(.8+.4*h3(floor(vec3(p.x*9.,p.z*6.,1.))));sp=mix(1.4,.3,ln);sh=90.;}
else if(m<2.5){alb=vec3(.78,.77,.74)*(.7+.3*vn(p*14.));}
else if(m<3.5){alb=vec3(.4,.41,.44);sp=.6;}
else{alb=vec3(.25,.02,.02);emi=vec3(1.,.07,.04)*(.12+A.y*7.);}
float nl=max(dot(n,l),0.);vec3 hv=normalize(l-rd);vec3 c=alb*sunC*nl+sunC*pow(max(dot(n,hv),0.),sh)*sp*step(0.,dot(n,l))+alb*vec3(.1,.115,.16)*(.55+.45*n.y)+alb*vec3(.16,.15,.14)*pow(max(dot(n,-rd),0.),2.)+emi;
c+=vec3(1.,.08,.04)*A.y*.5*exp(-length(p-vec3(.06,-.55,.05))*9.)*max(dot(n,normalize(vec3(.06,-.55,.05)-p)),0.);o=vec4(c,1.)*A.z;}`,
  };

  const later = [];   // skies that are closed but whose graphics card is still busy with their shaders
  function create(o) {
    const born = performance.now();
    const box = o.box, host = box.querySelector('.skyview'), cv = document.createElement('canvas'), labels = box.querySelector('.skynames'), card = box.querySelector('.skycard'), ring = box.querySelector('.skyring');
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    gl.getExtension('OES_texture_float_linear'); const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); host.prepend(cv);
    const hand = o.hand || cv, calm = !!o.reduced, off = [], on = (el, ev, f, opt) => { el.addEventListener(ev, f, opt); off.push(() => el.removeEventListener(ev, f, opt)); };
    const par = gl.getExtension('KHR_parallel_shader_compile'), CUBE = gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE), line = []; for (const x of ['EXT_texture_filter_anisotropic', 'EXT_disjoint_timer_query_webgl2']) gl.getExtension(x);   // whatever has to be asked is asked now: once the driver builds programs, every question waits until it is through with them, and the window with it
    const progLater = (v, f, name) => { const pr = { p: null, u: {}, eye: -1, wait: true, name, go() { const p = pr.p = gl.createProgram(), sh = pr.sh = []; for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); sh.push(s); } gl.linkProgram(p); },
      ready: () => !!pr.p && (!par || gl.getProgramParameter(pr.p, par.COMPLETION_STATUS_KHR)),
      done() { if (!pr.p) pr.go(); const p = pr.p, sh = pr.sh; did(name + ' built'); pr.wait = false; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = sh.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p); for (const s of sh) gl.deleteShader(s); throw Error(log.slice(0, 900)); } for (const s of sh) gl.deleteShader(s); for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; pr.u[name] = gl.getUniformLocation(p, name); } } }; if (par) line.push(pr); else pr.go(); return pr; };
    const pump = () => { const pr = line.shift(); if (pr && !pr.p) { pr.go(); did(pr.name + ' given'); } };
    // what happened in the last pictures, and which of them came late: state().slow tells it, for whoever looks for a standstill
    const deeds = [], slow = []; const did = what => { deeds.push([what, performance.now()]); if (deeds.length > 6) deeds.shift(); };
    // all of them are given to the driver, one a picture. The dust and the stars are waited for; the big ones (planets take a small graphics chip five seconds the very first time) come in when they are ready, and until then a sun is its star
    const LATE = ['deep', 'disc', 'sun', 'planet', 'hole', 'comet', 'gal', 'tiny', 'sat'], up = {}; let P, first; try { P = { bake: progLater(SH.bakeV, SH.bakeF, 'bake'), puff: progLater(SH.puffV, SH.puffF, 'puff'), sky: progLater(SH.skyV, SH.skyF, 'sky'), down: progLater(FULLV, SH.downF, 'down'), up: progLater(FULLV, SH.upF, 'up'), final: progLater(FULLV, SH.finalF, 'final'), far: progLater(SH.farV, SH.farF, 'far'), star: progLater(SH.starV, SH.starF, 'star'), line: progLater(SH.lineV, SH.lineF, 'line'), dot: progLater(SH.dotV, SH.dotF, 'dot'), ring: progLater(SH.ringV, SH.ringF, 'ring') }; first = Object.values(P); for (const k of LATE) { P[k] = progLater(SH[k + 'V'] || SH.bodyV, SH[k + 'F'], k); up[k] = 0; } if (!par) for (const p of first) p.done(); if (!par) for (const k of LATE) { P[k].done(); up[k] = 1; } } catch (e) { console.warn('Loudbox sky: ' + e.message); cv.remove(); return null; }
    const bufs = [], buf = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); bufs.push(b); return b; }, unbuf = b => { if (b) { gl.deleteBuffer(b); bufs.splice(bufs.indexOf(b), 1); } };
    const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), seg = buf(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]));
    // a set of arrays to draw from: [buffer, [location, size, stride, offset, per star?]…]
    const vao = (...parts) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [b, ...at] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [loc, size, stride, offs, inst] of at) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offs * 4); gl.vertexAttribDivisor(loc, inst ? 1 : 0); } } gl.bindVertexArray(null); return v; };
    const vFull = vao([quad, [0, 2, 0, 0]]), starVao = (a, d) => vao([quad, [0, 2, 0, 0]], [a, [1, 3, 11, 0, 1], [2, 4, 11, 3, 1], [3, 4, 11, 7, 1]], [d, [4, 4, 4, 0, 1]]);
    const tex2 = (t, w, h, half) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    // the dust, baked once
    let deepT = null, deepN = 0, deepK = 0; const cube = gl.createTexture(), CS = Math.min(1024, CUBE), fb = gl.createFramebuffer(), fb2 = gl.createFramebuffer();
    const faces = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
    { gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, CS, CS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    // the first pictures: nobody waits for the driver, the window stays awake. As soon as it has understood the dust and the stars the dust is painted, a side a picture, and then the sky opens
    const bornT = performance.now(); let stage = 0, stageAt = performance.now(); const bearing = () => {
      if (!stage) { for (const p of first) if (p.wait) { if (performance.now() - stageAt < 15000 && !p.ready()) return false; p.done(); return false; } stage = 1; return false; }
      const f = stage - 1; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); gl.useProgram(P.bake.p); gl.bindVertexArray(vFull); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, CS, CS); gl.disable(gl.BLEND); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, cube, 0); gl.uniformMatrix3fv(P.bake.u.face, false, faces[f]);
      for (let w = 0; w < 4; w++) { gl.colorMask(w === 0, w === 1, w === 2, w === 3); gl.uniform1i(P.bake.u.what, w); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.colorMask(true, true, true, true); gl.bindVertexArray(null); if (++stage <= 6) return false;
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); st.last = 0; st.fresh = performance.now(); return true; };
    // the fine cube, 512 points square at a time; when the last piece is there it comes up slowly
    function deepStep(dt) { if (deepN < 0) { deepK = calm ? 1 : Math.min(1, deepK + dt / 1.6); st.bgOk = false; return; }
      const DS = Math.min(W > 1400 ? 2048 : 1024, CUBE), m = DS / 512, all = 6 * m * m; gl.activeTexture(gl.TEXTURE0);
      if (!deepT) { deepT = gl.createTexture(); deepT.s = DS; gl.bindTexture(gl.TEXTURE_CUBE_MAP, deepT); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(DS) + 1, gl.RG8, DS, DS); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
      const D = deepT.s, M = D / 512, A = 6 * M * M; gl.disable(gl.BLEND); gl.useProgram(P.deep.p); gl.bindVertexArray(vFull); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      for (let j = 0; j < 3 && deepN < A; j++, deepN++) { const f = Math.floor(deepN / (M * M)), x = deepN % M, y = Math.floor(deepN / M) % M; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, deepT, 0); gl.viewport(x * 512, y * 512, 512, 512); gl.uniformMatrix3fv(P.deep.u.face, false, faces[f]); gl.uniform3f(P.deep.u.part, (2 * x + 1) / M - 1, (2 * y + 1) / M - 1, 1 / M); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (deepN >= A) { gl.bindTexture(gl.TEXTURE_CUBE_MAP, deepT); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); deepN = -1; } }
    let chance = null; const discs = new Map(), dropDiscs = () => { for (const d of discs.values()) gl.deleteTexture(d.t); discs.clear(); };
    const glowTex = gl.createTexture(), hdrTex = gl.createTexture(), copyTex = gl.createTexture(), bgTex = gl.createTexture(), BL = Array.from({ length: 6 }, () => ({ t: gl.createTexture(), w: 0, h: 0 })); let GW = 0, GH = 0, W = 0, H = 0, dpr = 1;
    // the far stars: most of them along the band the music lies in
    const FAR = 14000, farB = (() => { const a = new Float32Array(FAR * 8), R = rng(99); for (let i = 0; i < FAR; i++) { let x, y, z; if (i % 10 < 3) { const u = R() * 2 - 1, p = R() * TAU, s = Math.sqrt(1 - u * u); x = s * Math.cos(p); y = u; z = s * Math.sin(p); } else { const p = R() * TAU, lat = gauss(R) * (i % 2 ? .1 : .24); x = Math.cos(p) * Math.cos(lat); y = Math.sin(lat); z = Math.sin(p) * Math.cos(lat); }
      const m = Math.pow(R(), 5), o8 = i * 8, h = R(); a[o8] = x; a[o8 + 1] = y; a[o8 + 2] = z; a[o8 + 3] = .45 + m * 1.9; heatColor(.15 + h * .8, a, o8 + 4); const dim = .34 + .66 * m + .34 * R() * R(); a[o8 + 4] *= dim; a[o8 + 5] *= dim; a[o8 + 6] *= dim; a[o8 + 7] = R(); } return buf(a); })(), vFar = vao([farB, [0, 4, 8, 0], [1, 4, 8, 4]]);
    // two dozen heaps of stars, one behind the other: old round ones, yellow and packed, and young loose ones, blue; between them a hundred galaxies the size of a grain
    let nHeap = 0; const HEAP = [], heapB = (() => { const R = rng(4242), v = []; for (let k = 0; k < 26; k++) { const y = (k % 3 ? .55 : 1) * (R() * 2 - 1), a = k * 2.399 + R(), s = Math.sqrt(1 - y * y), c = [s * Math.cos(a), y, s * Math.sin(a)], old = k % 5 < 2, e1 = norm(cross(c, [.3, 1, .2])), e2 = cross(c, e1), big = old ? .007 + .022 * Math.pow(R(), 2) : .016 + .03 * R(), n = old ? Math.floor(big * 13000) : 14 + Math.floor(26 * R()), q = [0, 0, 0, 0]; if (old) HEAP.push([...c, big * .8, 0, 0, 2, 0, .2, .16, .11]);
      for (let i = 0; i < n; i++) { const r = big * (old ? .16 * Math.pow(R(), -.42) * R() * 2.4 : Math.sqrt(R()) * (.4 + R())), t = R() * TAU, d = norm([0, 1, 2].map(j => c[j] + (e1[j] * Math.cos(t) + e2[j] * Math.sin(t)) * r)); heatColor(old ? .2 + .3 * R() : .75 + .25 * R(), q, 0); const m = Math.pow(R(), old ? 6 : 3), dim = (old ? .3 : .45) + .5 * m; v.push(...d, (old ? .36 : .42) + m * (old ? .62 : .95), q[0] * dim, q[1] * dim, q[2] * dim, R()); } } nHeap = v.length / 8; return buf(new Float32Array(v)); })(), vHeap = vao([heapB, [0, 4, 8, 0], [1, 4, 8, 4]]);
    { const R = rng(77); for (let i = 0; i < 110; i++) { const y = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - y * y), t = R(), l = .1 + .3 * R() * R(), w = R(); HEAP.push([s * Math.cos(a), y, s * Math.sin(a), .0017 + .0068 * Math.pow(R(), 2.4), t < .4 ? 0 : t < .7 ? 1 : 2, R() * TAU, t < .4 ? .55 + .45 * R() : .1 + .85 * R(), 0, l, l * (.74 + .16 * w), l * (.5 + .42 * w)]); } }
    const tinyB = buf(new Float32Array(HEAP.flat())), vTiny = vao([quad, [0, 2, 0, 0]], [tinyB, [1, 4, 11, 0, 1], [2, 4, 11, 4, 1], [3, 3, 11, 8, 1]]);
    let S = null, fieldB = null, fieldD = null, vField = null, nField = 0, glA = new Float32Array(2600 * 11), glD = new Float32Array(2600 * 4), glB = buf(glA, gl.DYNAMIC_DRAW), glE = buf(glD, gl.DYNAMIC_DRAW), vGl = starVao(glB, glE), nGl = 0, dotB = null, vDot = null, sunB = null, sunD = null, vSun = null, puffB = null, vPuff = null, nPuff = 0, lineB = null, vLine = null, nPast = 0, nAhead = 0, nowB = buf(new Float32Array(8), gl.DYNAMIC_DRAW), vNow = vao([quad, [0, 2, 0, 0]], [nowB, [1, 4, 8, 0, 1], [2, 4, 8, 4, 1]]);
    const cam = { p: [0, 14, 44], v: [0, 0, 0], yaw: 0, pitch: -.3, vyaw: 0, vpitch: 0, tp: [0, 4, 24], tyaw: 0, tpitch: -.15, rate: 1.2, ref: null, refP: [0, 0, 0] };
    const st = { t: 0, tu: 40, last: 0, raf: 0, mixT: 1, mixAt: 0, now: -1, pulse: 0, idle: performance.now(), drift: false, orbit: 0, anchor: [0, 0, 0], hover: null, focus: null, found: null, flareAt: -99, frames: 0, dead: false, down: null, names: [], tour: 0, ex: 1, at: null, look: null, follow: null, wave: null, lit: null, bodies: [], hot: false, det: 5, ms: 8, mx: -1, my: -1, rise: null, front: true, z: null, hitL: [], miss: 0, due: 16.7, handAt: -9e9, models: [], vis: [], openL: [], scrOn: [], laneP: [], mu: { kick: 0, bass: 0, loud: 0 } };
    const accent = o.accent || [.5, .9, .85], vpM = new Float32Array(16), rotM = new Float32Array(16), bas = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, FOV = 58 * Math.PI / 180, TH = Math.tan(FOV / 2), tmp = [0, 0, 0], tmp2 = [0, 0, 0], m3 = new Float32Array(9);
    const TH3 = typeof SkyThings !== 'undefined' ? SkyThings.make({ gl, compile: (v, f, name) => progLater(v, f, name), did, calmNow: () => (st.still || 0) > .2 || performance.now() - (st.fresh || 0) < 1500, calm, dust: cube, tones: o.tones, back: () => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(vFull); } }) : null;   // the odd places, the station and the ships (sky-things.js)
    const SG = typeof SkySongs !== 'undefined' ? SkySongs.make({ gl, compile: (v, f, name) => progLater(v, f, name), did, calmNow: () => (st.still || 0) > .2 || performance.now() - (st.fresh || 0) < 1500, calm, dust: cube, cover: o.cover, back: () => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hdrTex, 0); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(vFull); } }) : null;   // the songs themselves (sky-songs.js)
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

    function size() {
      const r = host.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; dpr = Math.min(2, devicePixelRatio || 1) * (st.scale || 1); const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr)); if (w === W && h === H) return; W = w; H = h; cv.width = W; cv.height = H; st.cw = r.width; st.ch = r.height;
      GW = Math.max(2, W >> 3); GH = Math.max(2, H >> 3); st.glowOld = true; tex2(glowTex, GW, GH, true); tex2(hdrTex, W, H, true); tex2(copyTex, W, H, true); tex2(bgTex, W, H, true); st.bgOk = st.blOk = false; let bw = W, bh = H; for (const b of BL) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); b.w = bw; b.h = bh; tex2(b.t, bw, bh, true); }
    }
    const fit = () => { if (!W) size(); st.last = 0; wake(); };
    const posOf = (i, out) => { const a = S.pos, b = i * 3; out[0] = a[b]; out[1] = a[b + 1]; out[2] = a[b + 2]; return out; };

    /* New songs, or the same ones heard better: lay the sky out again. With glide the stars travel from their old places. */
    // a new layout knows no left and no right: it may come out turned or mirrored. It is laid over the old one the way the songs in both fit best, so the sky keeps its shape
    function settle(L, data, old) {
      let a = 0, b = 0, c = 0, d = 0, y = 0; const P = L.pos, Q = old.base; for (let i = 0; i < data.n; i++) { const j = old.at.get(data.id[i]); if (j == null) continue; const x = P[i * 3], z = P[i * 3 + 2], u = Q[j * 3], w = Q[j * 3 + 2]; a += u * x + w * z; b += w * x - u * z; c += u * x - w * z; d += w * x + u * z; y += P[i * 3 + 1] * Q[j * 3 + 1]; }
      const m = Math.hypot(c, d) > Math.hypot(a, b) ? -1 : 1, t = m > 0 ? Math.atan2(b, a) : Math.atan2(d, c), cs = Math.cos(t), sn = Math.sin(t), up = y < 0 ? -1 : 1, turn = (A, k) => { const x = A[k], z = A[k + 2] * m; A[k] = x * cs - z * sn; A[k + 1] *= up; A[k + 2] = x * sn + z * cs; };
      for (let i = 0; i < data.n; i++) turn(P, i * 3); for (let k = 0; k < L.k; k++) turn(L.cen, k * 4);
    }
    function set(data, glide, laid) {
      wake(); const L = laid || layout(data.X, data.n, data.D), n = data.n, old = S, R = rng(4242); if (old && old.at && data.id && n > 3) settle(L, data, old); const U = artists(data, L);
      const colr = new Float32Array(n * 3), lumA = new Float32Array(n);
      // the glow: a few clouds for every group of songs, as bright as the group is dense, in the color its stars have together
      const puffs = [], PR = rng(n + 17), tot = Math.max(1, n), thin = clamp(.72 + n / 3000, .72, 1);   // a handful of songs is a thin veil, thousands a thick cloud
      for (let c = 0; c < L.k; c++) { const cnt = L.cnt[c]; if (!cnt) continue; const mine = []; for (let i = 0; i < n && mine.length < 4000; i++) if (L.cl[i] === c) mine.push(i);
        const col = [0, 0, 0]; let heat = 0; for (const i of mine) heat += data.heat[i] / mine.length; heatColor(clamp(.5 + (heat - .5) * 1.5 + (PR() - .5) * .16, 0, 1), col, 0, NEB); for (let q = 0; q < 3; q++) col[q] = mixN(col[q], accent[q], .08);
        const rad = L.cen[c * 4 + 3], m = clamp(Math.round(3 + Math.sqrt(cnt) * 1.6), 4, 22), dens = Math.min(1.05, Math.pow(cnt / tot * L.k, .5)) * thin * clamp(rad / 1.7, .32, 1);
        const sp = Math.max(rad, SPREAD), ang = PR() * TAU, ax = [Math.cos(ang), (PR() - .5) * .5, Math.sin(ang)], tight = clamp(1.7 - rad, .2, 1), R0 = rad * 3.4 + 1.2;   // a tight group gets its clouds laid along a line of its own: a wisp, not a ball
        for (const [along, size, a] of [[-1.25, .62, .6], [.15, .82, .7], [1.5, .5, .55]]) { const w = along * sp * tight * (.7 + PR() * .6); puffs.push(L.cen[c * 4] + ax[0] * w + gauss(PR) * sp * .3 * tight, L.cen[c * 4 + 1] + ax[1] * w + gauss(PR) * sp * .15 * tight, L.cen[c * 4 + 2] + ax[2] * w + gauss(PR) * sp * .3 * tight, R0 * size, col[0], col[1], col[2], .2 * dens * a); }
        for (let j = 0; j < m; j++) { const i = mine[Math.floor(PR() * mine.length)], r = rad * (.9 + PR() * 1.3) + .5, w = gauss(PR) * sp * .85 * tight * (rad < SPREAD ? 1 : .35); const hc = [0, 0, 0]; heatColor(clamp(.5 + (data.heat[i] - .5) * 1.5, 0, 1), hc, 0, NEB); puffs.push(L.pos[i * 3] + gauss(PR) * rad * .5 + ax[0] * w, L.pos[i * 3 + 1] + gauss(PR) * rad * .3 + ax[1] * w, L.pos[i * 3 + 2] + gauss(PR) * rad * .5 + ax[2] * w, r * (rad < SPREAD ? .75 + PR() * .7 : 1), mixN(col[0], hc[0], .5), mixN(col[1], hc[1], .5), mixN(col[2], hc[2], .5), (.66 + .5 * PR()) * dens * Math.pow(3.2 / m, .9)); } }
      // and a thin haze over the whole band, so the gaps between the groups are dark but not empty
      { let ex = 0, ez = 0; for (let i = 0; i < n; i++) { ex += L.pos[i * 3] ** 2; ez += L.pos[i * 3 + 2] ** 2; } ex = Math.sqrt(ex / tot) + 2; ez = Math.sqrt(ez / tot) + 2; for (let j = 0; j < 26; j++) puffs.push(gauss(PR) * ex * .9, gauss(PR) * .6, gauss(PR) * ez * .9, 4 + PR() * 5, .5 + accent[0] * .3, .55 + accent[1] * .3, .7 + accent[2] * .3, .055); const far = Float32Array.from({ length: n }, (_, i) => Math.max(Math.abs(L.pos[i * 3]), Math.abs(L.pos[i * 3 + 2]) * 1.5)).sort(); st.ext = Math.max(ex, ez, n ? far[Math.floor((n - 1) * .97)] * .8 : 0); let x0 = 0, x1 = 0, z0 = 0, z1 = 0; for (let i = 0; i < n; i++) { const x = L.pos[i * 3], z = L.pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } st.mid = [(x0 + x1) / 2, (z0 + z1) / 2]; st.ext = Math.max(st.ext, (x1 - x0) * .44); }
      // the black hole, the comets, and every song at its artist until somebody comes near
      rest(U, data, L, st.ext, st.mid); const base = new Float32Array(n * 3), pos = new Float32Array(n * 3), at = data.id ? new Map(Array.from(data.id, (v, i) => [v, i])) : null;
      // laid out again while somebody looks: what is open stays open, by name, and artists and the hole glide to their new places
      const was = glide && old ? old.U : null, byName = was ? new Map(U.all.map(s => [s.name, s])) : null, twin = o => { if (!o || !was) return null; if (o.kind === 'thing') return o; if (o.kind === 'hole') return U.hole; if (o.kind === 'song') { const j = at && at.get(old.data.id[o.i]); return j == null ? null : U.orb[j]; } return byName.get(o.name) || null; };
      if (was) { for (const s0 of was.all) { const s = byName.get(s0.name); if (!s) continue; s.open = s0.open; s.was = s0.was; s.flare = s0.flare; if (dist(s.p, s0.p) > 1e-4) { s.to = s.p.slice(); for (let k = 0; k < 3; k++) s.p[k] = s0.p[k]; } } const h = U.hole, h0 = was.hole; if (h && h0) { h.gulp = h0.gulp; h.next = h0.next; if (dist(h.p, h0.p) > 1e-4) { h.to = h.p; h.p = h0.p.slice(); } } }
      for (let i = 0; i < n; i++) { const h = U.hostOf[i], q = U.role[i] === 2 ? U.hole.p : h ? h.to || h.p : [L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]]; for (let k = 0; k < 3; k++) { base[i * 3 + k] = q[k]; pos[i * 3 + k] = h && U.role[i] !== 2 ? h.p[k] : q[k]; } const o2 = U.orb[i]; if (o2) o2.p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
        const p = i * 3; heatColor(data.heat[i], colr, p); if (data.tint && data.tint[p] >= 0) for (let c = 0; c < 3; c++) colr[p + c] = mixN(colr[p + c], .35 + .65 * data.tint[p + c], .4); lumA[i] = .3 + data.lum[i]; }
      // faint stars between the songs, so the space has depth when you fly
      const NF = Math.min(2600, 900 + (n >> 1)), field = new Float32Array(NF * 11), fd = new Float32Array(NF * 4), FR = rng(n * 7 + 3);
      for (let j = 0; j < NF; j++) { const b = j * 11; let x, y, z; if (n && j % 4) { const i = Math.floor(FR() * n), rad = L.cen[L.cl[i] * 4 + 3] * 1.7 + 1.2; x = base[i * 3] + gauss(FR) * rad; y = base[i * 3 + 1] + gauss(FR) * rad * .6; z = base[i * 3 + 2] + gauss(FR) * rad; } else { x = gauss(FR) * st.ext * 1.6; y = gauss(FR) * st.ext * .35; z = gauss(FR) * st.ext * 1.6; }
        field[b] = fd[j * 4] = x; field[b + 1] = fd[j * 4 + 1] = y; field[b + 2] = fd[j * 4 + 2] = z; fd[j * 4 + 3] = 1; heatColor(.1 + FR() * .85, field, b + 3); field[b + 6] = .006 + .03 * Math.pow(FR(), 4); field[b + 7] = FR() * TAU; field[b + 8] = FR(); }
      // every sun is also a star: that is what you see of it from far away. And every planet a small ball
      const m = U.suns.length, sunS = new Float32Array(Math.max(1, m) * 11), sunDy = new Float32Array(Math.max(1, m) * 4), dots = new Float32Array(Math.max(1, U.planets.length) * 11);
      U.suns.forEach((s, k) => { const b = k * 11, q = s.to || s.p; s.ix = k; sunS[b] = s.p[0]; sunS[b + 1] = s.p[1]; sunS[b + 2] = s.p[2]; sunDy[k * 4] = q[0]; sunDy[k * 4 + 1] = q[1]; sunDy[k * 4 + 2] = q[2]; sunDy[k * 4 + 3] = 1; sunS[b + 3] = mixN(s.col[0], 1, .25); sunS[b + 4] = mixN(s.col[1], 1, .25); sunS[b + 5] = mixN(s.col[2], 1, .25); sunS[b + 6] = s.lum = .55 + 7 * Math.pow(clamp((s.rad - .06) / .06, 0, 1), 1.35); sunS[b + 7] = s.seed * TAU; sunS[b + 8] = .3; });
      U.planets.forEach((p, k) => { p.ix = k; const b = k * 11; dots.set([p.p[0], p.p[1], p.p[2], p.rad, p.col[0], p.col[1], p.col[2], 0, 0, 0, 0], b); });
      for (const b of [puffB, fieldB, fieldD, sunB, sunD, dotB]) unbuf(b); for (const v of [vPuff, vField, vSun, vDot]) if (v) gl.deleteVertexArray(v);
      fieldB = buf(field); fieldD = buf(fd); nField = NF; vField = starVao(fieldB, fieldD); sunB = buf(sunS, gl.DYNAMIC_DRAW); sunD = buf(sunDy, gl.DYNAMIC_DRAW); vSun = starVao(sunB, sunD); dotB = buf(dots, gl.DYNAMIC_DRAW); vDot = vao([quad, [0, 2, 0, 0]], [dotB, [1, 4, 11, 0, 1], [2, 4, 11, 4, 1], [3, 3, 11, 8, 1]]); st.dotOld = true;
      puffB = buf(new Float32Array(puffs)); nPuff = puffs.length / 8; st.glowOld = true; vPuff = vao([quad, [0, 2, 0, 0]], [puffB, [1, 4, 8, 0, 1], [2, 4, 8, 4, 1]]);
      dropDiscs(); S = { n, base, pos, cl: L.cl, k: L.k, cen: L.cen, cnt: L.cnt, sunS, sunDy, dots, lum: lumA, col: colr, data, U, at, puffs, scr: new Float32Array(n * 3), hs: new Float32Array(U.all.length * 3) }; U.all.forEach((h, k) => { h.no = k; }); st.vis = []; st.scrOn = [];
      { const rows = figures(); if (consB) { unbuf(consB); gl.deleteVertexArray(vCons); } nCons = rows.length / 10; consB = buf(new Float32Array(rows.length ? rows : 10)); vCons = vao([seg, [0, 2, 0, 0]], [consB, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]); }
      st.lift = LIFT * clamp(1.15 - n / 400, 0, 1); st.fall = .00085 * Math.min(1, (10 / Math.max(1, st.ext)) ** 2); st.expo = 1.3 * clamp(1.24 - n / 9000, .8, 1.24) * clamp(st.ext / 13, .42, 1) * mixN(1, .34, smooth(10, 34, st.ext)); st.mixT = glide && old ? 0 : 1; st.mixAt = performance.now(); st.hover = st.focus = null; st.rise = null;
      { const a0 = st.at && st.at.o, a = twin(a0);
        if (a) { const p0 = a0.p.slice(); if (a.kind === 'song') { a.host.open = a.host.was = 1; placeOf(a); } if (a !== a0) { for (let c = 0; c < 3; c++) { const d = a.p[c] - p0[c]; cam.p[c] += d; cam.tp[c] += d; } st.look = st.look ? () => a.p : null; } st.at = { k: a.kind, o: a }; cam.ref = a.kind === 'song' || a.kind === 'thing' ? a : null; if (cam.ref) cam.refP = a.p.slice(); st.follow = null; }
        else { st.at = null; cam.ref = null; st.follow = null; if (glide) st.look = null; } }
      if (TH3) TH3.lay(U, st.ext, st.mid, n, new Float32Array(puffs));
      if (st.found) find(st.foundIds, true); name(); thread(st.pastIds || [], st.aheadIds || []);
      if (!old) { const c = home(); cam.tp = c.p; cam.tyaw = c.yaw; cam.tpitch = c.pitch; if (calm) { cam.p = c.p.slice(); cam.yaw = c.yaw; cam.pitch = c.pitch; } else { cam.p = [c.p[0] * 1.9, c.p[1] * 1.9 + 10, c.p[2] * 1.9 + 16]; cam.yaw = c.yaw; cam.pitch = c.pitch - .22; cam.rate = .75; } st.fresh = performance.now(); }
    }
    const away = () => { let b = 1e9; for (let c = 0; c < S.k; c++) if (S.cnt[c]) b = Math.min(b, Math.hypot(cam.p[0] - S.cen[c * 4], cam.p[1] - S.cen[c * 4 + 1], cam.p[2] - S.cen[c * 4 + 2])); return b; };   // how far the nearest group of songs is
    // the view of everything: from outside the band, a little above it
    const home = () => { const d = (st.ext || 9) * 1.2 + 1.4, m = st.mid || [0, 0]; return { p: [m[0], d * .24, m[1] * .5 + d], yaw: 0, pitch: -.22 }; };
    /* Names: suns and planets carry their artist's name, the biggest and nearest first. Inside a system the songs say theirs and the orbits the albums'; the song that plays always says its own. */
    const span = cls => { const el = document.createElement('span'); if (cls) el.className = cls; labels.append(el); return el; };
    function name() {
      labels.textContent = ''; st.pool = []; st.hostL = []; st.laneL = []; st.hTop = []; if (!S || !S.data.group) return; const some = (k, cls) => Array.from({ length: k }, () => ({ el: span(cls), o: -1, own: null, text: '', seen: 0 }));
      st.hostL = some(26); st.pool = some(34, 'near'); st.laneL = some(9, 'list'); st.nowL = some(1, 'near hit')[0]; st.nowL.el.style.color = `rgb(${accent.map(v => Math.round(255 * mixN(v, 1, .35))).join()})`; st.consL = (st.cons || []).map(c => { const el = span('list'); el.textContent = c.name; return { el, p: c.p, o: -1 }; });
    }
    // a label from a pool for this thing: the one it has, or one nobody uses
    const label = (pool, own, text) => { let L = pool.find(q => q.own === own) || pool.find(q => !q.own || q.seen < st.frames - 14 && !q.o); if (!L) return null; if (L.own !== own) { L.own = own; } if (L.text !== text) { L.text = text; L.el.textContent = text; } L.seen = st.frames; return L; };
    /* The thread through the stars, bent softly from one to the next. */
    function thread(past, ahead) {
      st.pastIds = past; st.aheadIds = ahead; if (!S) return; const rows = [], pt = i => S.U.orb[i] ? placeOf(S.U.orb[i]).slice() : [S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]];
      const run = (ids, fade) => { const pts = ids.filter(i => i >= 0 && i < S.n).map(pt); if (pts.length < 2) return 0; let u = 0, made = 0; const N = pts.length - 1;
        for (let k = 0; k < N; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(N, k + 2)]; let prev = p1;
          for (let s = 1; s <= 14; s++) { const x = s / 14, x2 = x * x, x3 = x2 * x, h1 = 2 * x3 - 3 * x2 + 1, h2 = x3 - 2 * x2 + x, h3 = -2 * x3 + 3 * x2, h4 = x3 - x2, q = [0, 1, 2].map(c => h1 * p1[c] + h2 * .28 * (p2[c] - p0[c]) + h3 * p2[c] + h4 * .28 * (p3[c] - p1[c])); const len = Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]);
            const a0 = fade((k + (s - 1) / 14) / N), a1 = fade((k + x) / N); rows.push(prev[0], prev[1], prev[2], u, q[0], q[1], q[2], u + len, a0, a1); u += len; prev = q; made++; } } return made; };
      nPast = run(past, x => .41 * Math.pow(x, 2.2)); /* the oldest end fades to nothing */ nAhead = run(ahead, x => .34 * (1 - x) * (1 - x) + .05);
      const data = new Float32Array(rows.length ? rows : 10); if (lineB && st.lineN === data.length) { gl.bindBuffer(gl.ARRAY_BUFFER, lineB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); return; }
      if (lineB) { unbuf(lineB); gl.deleteVertexArray(vLine); } st.lineN = data.length; lineB = buf(data, gl.DYNAMIC_DRAW); vLine = vao([seg, [0, 2, 0, 0]], [lineB, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]);
    }
    function find(ids, quiet) { wake(); st.foundIds = ids; st.found = ids ? new Set(ids) : null; if (!S) return; for (const h of S.U.all) h.hits = null; if (ids) for (const i of ids) { const h = S.U.hostOf[i]; if (h) (h.hits || (h.hits = [])).push(i); }
      for (const s of S.U.suns) S.sunS[s.ix * 11 + 9] = s.hits ? 1 : 0; for (const p of S.U.planets) S.dots[p.ix * 11 + 7] = p.hits ? 1 : 0; gl.bindBuffer(gl.ARRAY_BUFFER, sunB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.sunS); st.dotOld = true; if (!quiet) st.flareAt = st.t; }
    // the eye turns so that what it looks at stands in the middle of the free part of the picture, which is not always the middle of the window
    const aside = () => { const z = zone(); return [((z.l + z.r) / st.cw - 1) * TH * st.cw / st.ch, (1 - (z.t + z.b) / st.ch) * TH]; };
    const look = (s, from, plain) => { const d = [s[0] - from[0], s[1] - from[1], s[2] - from[2]], a = plain ? [0, 0] : aside(), l = Math.hypot(...d) || 1, n = Math.hypot(a[1], 1), p = Math.asin(clamp(d[1] / l * Math.hypot(a[0], a[1], 1) / n, -1, 1)) - Math.atan(a[1]); cam.tpitch = clamp(p, -1.45, 1.45); cam.tyaw = Math.atan2(d[0], -d[2]) - Math.atan2(a[0], Math.max(.1, Math.cos(p) - a[1] * Math.sin(p))); };
    // glide to where all of these are in view: from the side you are on, a little above, as near as they allow. A few far away from the rest don't push you back for all
    function frameOn(ids) {
      if (!S || !ids || !ids.length) return; touched(); if (ids.length === 1) return go(ids[0]); { const h = S.U.hostOf[ids[0]]; if (h && ids.every(i => S.U.hostOf[i] === h)) return goHost(h); }
      const B = S.base, c = [0, 0, 0], some = ids.length > 400 ? ids.filter((_, k) => !(k % Math.ceil(ids.length / 400))) : ids; for (let turn = 0; turn < 2; turn++) { const from = c.slice(), all = some.map(i => [turn ? Math.hypot(B[i * 3] - from[0], B[i * 3 + 1] - from[1], B[i * 3 + 2] - from[2]) : 0, i]); if (turn) all.sort((a, b) => a[0] - b[0]); const mine = turn ? all.slice(0, Math.max(2, Math.ceil(all.length * .85))) : all; c.fill(0); for (const [, i] of mine) for (let k = 0; k < 3; k++) c[k] += B[i * 3 + k] / mine.length; }
      const v = sub(cam.p, c), flat = norm([v[0], 0, v[2] || .01]), el = .3, dir = [flat[0] * Math.cos(el), Math.sin(el), flat[2] * Math.cos(el)], rt = norm(cross([-dir[0], -dir[1], -dir[2]], [0, 1, 0])), up2 = cross(rt, [-dir[0], -dir[1], -dir[2]]), z = zone(), hw = TH * st.cw / st.ch, ty = TH * clamp((z.b - z.t) / st.ch, .3, 1) * .8, tx = hw * clamp((z.r - z.l) / st.cw, .3, 1) * .84;
      const h = home(), far = Math.hypot(h.p[0] - st.mid[0], h.p[1], h.p[2] - st.mid[1]) * 1.15, oy = TH * (1 - (z.t + z.b) / st.ch), ox = hw * ((z.l + z.r) / st.cw - 1), rel = i => { const q = [B[i * 3] - c[0], B[i * 3 + 1] - c[1], B[i * 3 + 2] - c[2]]; return [dot(q, rt), dot(q, up2), dot(q, dir)]; }, part = (a, p) => a[Math.round((a.length - 1) * p)]; let d = 2;
      // as near as they allow; then the middle of what the eye sees (not of the space) is moved to the middle of the free part of the picture, and once more
      for (let turn = 0; turn < 4; turn++) { const Q = some.map(rel); d = clamp(part(Q.map(q => q[2] + Math.max(Math.abs(q[0]) / tx, Math.abs(q[1]) / ty)).sort((a, b) => a - b), .95) + .8, 1.6, far); if (turn === 3) break;
        const see = k => { const s = Q.map(q => q[k] / Math.max(.6, d - q[2])).sort((a, b) => a - b); return clamp((part(s, .07) + part(s, .93)) / 2, -hw, hw); }, sx = (see(0) - ox) * d, sy = (see(1) - oy) * d; for (let k = 0; k < 3; k++) c[k] += rt[k] * sx + up2[k] * sy; }
      st.follow = null; st.look = null; st.rise = null; st.at = null; cam.ref = null; cam.tp = [0, 1, 2].map(k => c[k] + dir[k] * d); look(c, cam.tp, true); cam.rate = calm ? 30 : 1.7; st.anchor = c;
    }
    const zone = () => st.z || { l: 0, t: 60, r: st.cw, b: st.ch - 78 };
    // to a song: close enough that it fills the picture, from the side where its sun lights it well, with the planet it goes round behind it. The view then goes along with it
    const placeOf = q => { const r = S.U.role[q.i], b = q.i * 3; if (r === 1) { songAt(q, st.tu, q.p); for (let k = 0; k < 3; k++) S.pos[b + k] = q.p[k]; } else for (let k = 0; k < 3; k++) q.p[k] = S.pos[b + k]; return q.p; };
    const reachOf = q => q.rad * (q.type === 'meteor' ? 6.4 : q.type === 'beacon' || q.type === 'freighter' || q.type === 'courier' ? 4.6 : 3.7) * Math.max(1, 1.35 * st.ch / st.cw);
    const sunFor = h => h.kind === 'sun' ? h : h.sun;
    function go(i, slow) {
      if (!S || i < 0 || i >= S.n) return; const U = S.U, q = U.orb[i]; if (!q) return; const h = q.host; if (U.role[i] === 3) { goComet(U.comets[U.slot[i]], slow); return; }
      if (U.role[i] === 1) h.open = h.was = 1; const p = placeOf(q), sun = U.role[i] === 2 ? null : sunFor(h), L = sun ? norm(sub(sun.p, p)) : [.5, .6, .6], N = q.lane ? q.lane.n : [0, 1, 0], from = norm(sub(cam.p, p)), D = reachOf(q), core = U.role[i] === 2 ? U.hole : h, to = norm(sub(core.p, p)), fresh = st.fresh && performance.now() - st.fresh < 3000, top = /city|garden|beacon|outpost|telescope|saucer|monolith|yard/.test(q.type) ? frameOfSong(q)[1] : null; let best = null, bs = -1e9; const behind = h.kind === 'sun' && U.role[i] === 1;   /* (round a sun the picture is taken against the light: the sun at one side behind it, the coloured dust all the way across, and a bright edge on everything) */
      for (let j = 0; j < 160; j++) { const y = 1 - 2 * (j + .5) / 160, a = j * 2.39996, r = Math.sqrt(1 - y * y), d = [r * Math.cos(a), y, r * Math.sin(a)], e = [0, 1, 2].map(k => p[k] + d[k] * D - core.p[k]), an = Math.acos(clamp(-dot(d, to), -1, 1)); let s = -Math.abs(dot(d, L) - (behind ? -.4 : .42)) * (behind ? .5 : 1.7) - Math.abs(dot(d, N) - .3) * .75 + dot(d, from) * .3 - Math.max(0, Math.abs(d[1]) - .7) * 2; if (top) s -= Math.abs(dot(d, top) - .36) * 1.6; if (h.kind === 'planet' || U.role[i] === 2) s += .75 * Math.exp(-(((an - .56) / .24) ** 2)); if (behind) s += 1.5 * Math.exp(-(((an - .7) / .2) ** 2)) + .25 * (dot(d, bas.r) > 0 ? 1 : 0); if (q.type === 'meteor' || q.type === 'courier' || q.type === 'freighter' || q.type === 'sailer') s += q.lane ? -.5 * Math.abs(dot(d, wayT) - .45) : 0; if (len(e) < (core.rs ? core.rs * 6 : core.rad * 1.5)) s -= 9; if (s > bs) { bs = s; best = d; } }
      st.follow = null; st.rise = null; cam.ref = q; cam.refP = p.slice(); cam.tp = [0, 1, 2].map(k => p[k] + best[k] * D); st.look = () => q.p;
      if (fresh) { const far = (st.ext || 6) * 1.5, v = norm([best[0], best[1] * .4 + .25, best[2]]); cam.p = [0, 1, 2].map(k => p[k] + v[k] * far); cam.v = [0, 0, 0]; look(p, cam.p); cam.yaw = cam.tyaw; cam.pitch = cam.tpitch; cam.vyaw = cam.vpitch = 0; } st.fresh = 0;
      look(p, cam.tp); cam.rate = calm ? 30 : slow ? .95 : 2; st.anchor = p.slice(); if (!st.at || st.at.o !== q) { st.at = { k: 'song', o: q }; if (o.place) o.place('song'); }
    }
    // beside a comet: the tail (it points away from its sun) runs across the picture from the head at one side
    const tailOf = (c, out) => { const sp = c.sun ? c.sun.p : c.f, v = sub(c.p, sp), ds = len(v) || 1, L = .5 * clamp(1.2 / (ds + .4), .5, 1.8) * .42; for (let k = 0; k < 3; k++) out[k] = c.p[k] + v[k] / ds * L * .25; return L; };
    function goComet(c, slow) { const q = S.U.orb[c.i], m = [0, 0, 0], L = tailOf(c, m), dir = norm(sub(m, c.p)), v = sub(cam.p, c.p), a = dot(v, dir), side = norm([0, 1, 2].map(k => v[k] - dir[k] * a)), up = Math.abs(side[1]) > .8 ? norm(cross(dir, [0, 1, 0])) : side, w = norm([up[0] - dir[0] * .55, up[1] * .55 + .2, up[2] - dir[2] * .55]), d = Math.max(q.rad * 5, L * .55) * Math.max(1, 1.5 * st.ch / st.cw);
      st.rise = null; st.follow = null; placeOf(q); st.look = () => { tailOf(c, tmp2); return tmp2; }; cam.ref = q; cam.refP = q.p.slice(); cam.tp = [0, 1, 2].map(k => m[k] + w[k] * d); look(m, cam.tp); cam.rate = calm ? 30 : slow ? .7 : 1.8; st.anchor = c.p.slice(); st.fresh = 0; if (!st.at || st.at.o !== q) { st.at = { k: 'song', o: q }; if (o.place) o.place('song'); } }
    // to an artist: far enough to see all the orbits, from a little above the plane they lie in, on the side you came from, a planet from where its sun lights it
    function goHost(s, slow) {
      const v = sub(cam.p, s.p), up = dot(v, s.ax); let pl = norm(sub(v, s.ax.map(x => x * up))); if (s.kind === 'planet' && s.sun) { let L = sub(s.sun.p, s.p); const k = dot(L, s.ax); L = norm(sub(L, s.ax.map(x => x * k))); const w = cross(s.ax, L), sg = dot(pl, w) < 0 ? -1 : 1; pl = [0, 1, 2].map(c => L[c] * .42 + w[c] * sg * .907); }
      const el = .44, dir = norm([0, 1, 2].map(c => pl[c] * Math.cos(el) + s.ax[c] * Math.sin(el))), z = zone(), wide = clamp((z.r - z.l) / st.ch, .5, 2) * TH * 2 * .5, d = Math.max(s.ext * Math.max(1.12, .94 / wide), s.rad * 6);
      st.follow = null; st.rise = null; cam.ref = null; cam.tp = [0, 1, 2].map(c => s.p[c] + dir[c] * d); st.look = () => s.p; cam.rate = calm ? 30 : slow ? .7 : 1.7; st.anchor = s.p.slice(); st.fresh = 0;
    }
    const add3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    // round a planet, for the journey: from its night side, the sun still behind the edge; then on, slowly, until it has risen
    function goPlanet(p, slow) {
      const s = p.sun; if (!s) return goHost(p, slow); const L = norm(sub(s.p, p.p)), side = norm(cross(L, s.ax)), D = p.rad * (p.ring ? p.ring * 2.1 : 4.6), al = Math.asin(Math.min(.9, p.rad / D)), sgn = dot(sub(cam.p, p.p), side) < 0 ? -1 : 1;
      const at = th => [0, 1, 2].map(c => p.p[c] + (-L[c] * Math.cos(th) + side[c] * Math.sin(th) * sgn + s.ax[c] * (p.ring ? .2 : .07)) * D);
      st.follow = null; cam.ref = null; cam.tp = at(calm ? al * 1.9 : al * .55); st.look = () => [0, 1, 2].map(c => p.p[c] + side[c] * sgn * p.rad * .5); cam.rate = calm ? 30 : slow ? .8 : 1.6; st.anchor = p.p;
      st.rise = calm ? null : { p, at, a: al * .55, b: al * 2.3, t: 0, wait: slow ? 5 : 2.6 };
    }
    function goHole(h) { const v = norm(sub(cam.p, h.p)), d = h.rs * 30; st.follow = null; st.rise = null; cam.tp = [h.p[0] + v[0] * d, h.p[1] + Math.abs(v[1]) * d * .4 + d * .16, h.p[2] + v[2] * d]; st.look = () => h.p; cam.rate = calm ? 30 : 1.5; st.anchor = h.p.slice(); }
    function goThing(o2, slow) { const dir = TH3.side(o2, cam.p), d = o2.rad * o2.view * Math.max(1, 1.5 * st.ch / st.cw);
      st.follow = null; st.rise = null; cam.ref = o2; cam.refP = o2.p.slice(); { const m = TH3.mid(o2); cam.tp = [0, 1, 2].map(c => m[c] + dir[c] * d); } st.look = () => TH3.mid(o2); cam.rate = calm ? 30 : slow ? .8 : 1.7; st.anchor = o2.p; }
    function now(i, jump, stay) { const was = st.now; st.now = i; if (was !== i) wake(); if (was !== i && TH3) TH3.song(i >= 0); if (stay) return; if (i >= 0 && S && i < S.n && (was !== i || jump) && !st.down) { if (st.drift && st.trip) st.trip.song = true; else go(i, !jump); st.idle = Math.min(st.idle, performance.now() - 2000); } }
    const touched = () => { wake(); st.idle = performance.now(); if (st.drift) { st.drift = false; st.trip = null; if (o.drifting) o.drifting(false); } st.follow = null; st.rise = null; cam.rate = 9; };
    function drift(v) { if (calm) v = false; st.drift = v; if (v) { st.trip = { seen: new Set(), n: 0, kind: '', o: null, t: 0, dur: 0, song: st.now >= 0 }; st.follow = null; st.rise = null; } else { st.trip = null; st.idle = performance.now(); } if (o.drifting) o.drifting(v); }
    // one step back: from a song to its artist, from an artist to everything. false when there is nowhere further back
    function back() { touched(); const a = st.at; if (a && a.k === 'song') { cam.ref = null; if (S.U.role[a.o.i] === 2) goHole(S.U.hole); else goHost(a.o.host); return true; } if (a && a.o || S && away() < 3.5 && dist(cam.tp, home().p) > 6) { goHome(); return true; } return false; }
    function goHome() { const c = home(); st.look = null; st.follow = null; st.rise = null; cam.ref = null; cam.tp = c.p; const a = aside(); cam.tyaw = c.yaw - Math.atan(a[0]); cam.tpitch = c.pitch - Math.atan(a[1]); cam.rate = calm ? 30 : 1.6; }

    /* Where everything is right now. An artist's system opens when you come near: the songs are on their orbits already and come up out of the dark, each where it is: nothing springs out of a sun or falls back into it. Songs of artists far away stand
       still at their artist: nobody could tell them apart from here, and twenty thousand of them would cost a picture its time. */
    function move(dt) {
      const U = S.U, pos = S.pos, t = st.tu; let any = false; const openL = st.openL = [];
      for (const s of U.hole ? [U.hole, ...U.all] : U.all) if (s.to) { if (!s.fr) s.fr = s.p.slice(); const m = st.mixT, e = m * m * (3 - 2 * m), mine = st.at && (st.at.o === s || st.at.o.host === s && !cam.ref); for (let c = 0; c < 3; c++) { const v = s.fr[c] + (s.to[c] - s.fr[c]) * e, d = v - s.p[c]; s.p[c] = v; if (mine) { cam.p[c] += d; cam.tp[c] += d; } } if (m >= 1) s.to = s.fr = null; if (s.songs && !s.open) for (const i of s.songs) for (let c = 0; c < 3; c++) pos[i * 3 + c] = s.p[c]; any = st.dotOld = true; }
      for (const h of U.all) { h.d = dist(cam.p, h.p); const far3 = h.open > 0 ? 1.18 : 1, want = h.d < (h.ext * 3.4 + .45) * far3 || dist(cam.tp, h.p) < h.ext * 2.6 ? 1 : 0; if (h.open !== want) { h.open = clamp(h.open + (want ? 1 : -1.6) * dt / (calm ? .05 : 2.2), 0, 1); any = true; } if (!h.open && !h.was) continue; h.was = h.open; any = true; openL.push(h);
        for (const i of h.songs) { const q = U.orb[i], b = i * 3; if (h.open) songAt(q, t, q.p); for (let k = 0; k < 3; k++) pos[b + k] = q.p[k] = h.open ? q.p[k] : h.p[k]; } }
      if (st.now >= 0 && U.role[st.now] === 1) placeOf(U.orb[st.now]);
      const h = U.hole; if (h) for (const q of h.orb) { const th = q.ph + t / q.T * TAU, r = q.a * (q.fall != null ? q.fall : 1), x = Math.cos(th) * r, z = Math.sin(th) * r, cn = Math.cos(q.node), snn = Math.sin(q.node), y = z * q.inc, b = q.i * 3, o2 = U.orb[q.i]; pos[b] = h.p[0] + x * cn - z * snn; pos[b + 1] = h.p[1] + y; pos[b + 2] = h.p[2] + x * snn + z * cn; for (let k = 0; k < 3; k++) o2.p[k] = pos[b + k]; }
      for (const c of U.comets) { const M = (c.ph + t / c.T) * TAU; let E = M; for (let k = 0; k < 5; k++) E -= (E - c.e * Math.sin(E) - M) / (1 - c.e * Math.cos(E)); const x = c.a * (Math.cos(E) - c.e), y = c.a * Math.sqrt(1 - c.e * c.e) * Math.sin(E), b = c.i * 3, old = c.p.slice(), o2 = U.orb[c.i]; for (let k = 0; k < 3; k++) { c.p[k] = c.f[k] + c.ex[k] * x + c.ey[k] * y; pos[b + k] = o2.p[k] = c.p[k]; if (dt > 0) c.v[k] = (c.p[k] - old[k]) / dt; } }
      if (st.lamps) { for (const i of st.lamps) { U.lamp[i] = Math.min(1, U.lamp[i] + dt / 3); if (U.lamp[i] >= 1) st.lamps.delete(i); } any = true; }
      return any;
    }

    /* What is under a point of the window: a song first (it is the small one), then an artist, then an album's orbit. A thing is { k: 'song' | 'sun' | 'planet' | 'lane' | 'hole' | 'thing' | 'sat', i or o }. */
    const same = (a, b) => a === b || !!a && !!b && a.k === b.k && a.i === b.i && a.o === b.o;
    function pick(x, y) {
      if (!S) return null; let hit = null, hd = 1e9; for (const b of st.bodies) { const r = Math.max(b.r, 9), dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy < r * r && b.d < hd) { hd = b.d; hit = b; } }
      let song = null, bd = 1e9; for (const v of st.vis) { const dx = v.x - x, dy = v.y - y, r = clamp(v.r * 1.15, 12, 4000), d = (dx * dx + dy * dy) / (r * r); if (d > 1 || hit && hit.r > 9 && v.d > hit.d && (hit.x - v.x) ** 2 + (hit.y - v.y) ** 2 < hit.r * hit.r) continue; const c = d + v.d * .2; if (c < bd) { bd = c; song = v; } }
      if (song && !(hit && hit.k === 'thing' && hit.r > 60 && hit.d < song.d)) return { k: 'song', i: song.q.i }; if (hit && (hit.k !== 'thing' || hit.r > 60)) return { k: hit.k, o: hit.o };
      let best = null, b2 = 1e9; const hs = S.hs, H = S.U.all; for (let k = 0; k < H.length; k++) { if (!(hs[k * 3 + 2] > 0)) continue; const dx = hs[k * 3] - x, dy = hs[k * 3 + 1] - y, d = dx * dx + dy * dy, r = H[k].kind === 'sun' ? 20 : 14; if (d < r * r) { const c = d / (r * r) + hs[k * 3 + 2] * .01 - (H[k].kind === 'sun' ? .15 : 0) - (H[k].hits ? 1 : 0); if (c < b2) { b2 = c; best = H[k]; } } }
      if (best) return { k: best.kind, o: best }; if (hit) return { k: hit.k, o: hit.o }; let ln = null, ld = 49; for (const v of st.laneP || []) for (let j = 2; j < v.p.length; j += 2) { const a = v.p[j - 2], b = v.p[j - 1], dx = v.p[j] - a, dy = v.p[j + 1] - b; if (!(dx * dx + dy * dy < 4e4)) continue; const t = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1), d = (a + dx * t - x) ** 2 + (b + dy * t - y) ** 2; if (d < ld) { ld = d; ln = v.l; } } return ln && ln.name ? { k: 'lane', o: ln } : null;
    }
    // moons travel: one that was just pointed at still counts when it has slipped away a little under the hand
    const beside = (x, y) => { const w = st.hover && where(st.hover); return w && Math.hypot(w[0] - x, w[1] - y) < w[2] + 24 ? st.hover : null; };
    const many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
    function what(th) {   // one short line about a thing: [title, line, the song whose cover stands for it]
      const d = S.data, U = S.U, atIt = st.at && st.at.o === th.o; if (th.k === 'sun' || th.k === 'planet') { const s = th.o, al = s.lanes.filter(l => l.al >= 0).length; return [s.name, many(s.ids.length, 'song', 'songs') + (al ? ', ' + many(al, 'album', 'albums') : '') + (s.hits && st.found.size < S.n ? '. ' + (s.hits.length === s.ids.length ? 'All of them found' : many(s.hits.length, 'of them found', 'of them found')) : '') + (s.frozen ? '. Never played' : '') + (atIt && o.playAll ? '. Click to play them' : ''), s.ids[0]]; }
      if (th.k === 'lane') { const l = th.o; return [l.name, l.al >= 0 ? `Album by ${l.host.name}. ${many(l.ids.length, 'song', 'songs')}. Click to play it` : `${many(l.ids.length, 'song', 'songs')} by ${l.host.name}. Click to play them`, l.ids[0]]; }
      if (th.k === 'hole') return ['Black hole', many(th.o.ids.length, 'song', 'songs') + ' you always skip', -1]; if (th.k === 'sat') return ['Old satellite', 'The night radio is on the air', -1]; if (th.k === 'thing') return [th.o.name, TH3.doing(th.o), -1];
      const i = th.i, r = U.role[i], q = U.orb[i], K = typeof SkySongs !== 'undefined' && q ? SkySongs.KINDS[q.type] : null; return [null, i === st.now ? 'Playing now' : r === 2 ? 'Always skipped' : r === 3 ? 'New: added ' + (d.age[i] < 1 ? 'today' : many(Math.floor(d.age[i]), 'day', 'days') + ' ago') : (K ? K.name : '') + (q && q.pair ? '. Two versions of one song' : U.cold[i] ? '. Never played: its lights are out' : ''), i];
    }
    const where = th => { if (th.k === 'song') { const z = S.scr[th.i * 3 + 2]; return z > 0 ? [S.scr[th.i * 3], S.scr[th.i * 3 + 1], Math.max(12, z * 1.05)] : null; } if (th.k === 'lane') return st.mx >= 0 ? [st.mx, st.my, 6] : null; const b = st.bodies.find(b => b.o === th.o); if (b) return [b.x, b.y, Math.max(14, b.r + 5)]; const k = th.o.no * 3; return (th.k === 'sun' || th.k === 'planet') && S.hs[k + 2] > 0 ? [S.hs[k], S.hs[k + 1], 14] : null; };
    function show(th) {
      const w = th && where(th); if (!w) { card.hidden = true; ring.hidden = true; hand.style.cursor = st.down ? 'grabbing' : 'grab'; return; } hand.style.cursor = 'pointer';
      const id = th.k + (th.k === 'song' ? th.i + (th.i === st.now ? '!' : '') : th.o.name || '') + (th.k === 'lane' ? th.o.al + '/' + th.o.a : th.k === 'thing' ? TH3.doing(th.o) : st.at && st.at.o === th.o ? '@' : ''); if (card.dataset.i !== id) { card.dataset.i = id; const [title, line, i] = what(th); card.innerHTML = title == null ? o.card(i, line) : o.info(title, line, i); } card.hidden = false; ring.hidden = false;
      const [x, y, r] = w, z = zone(), cw = card.offsetWidth, ch = card.offsetHeight, g = Math.min(r, 90) + 8; card.style.transform = `translate(${Math.round(clamp(x + g, z.l + 8, z.r - cw - 8))}px,${Math.round(clamp(y + g * .8 + ch > z.b - 8 ? y - ch - g * .8 : y + g * .8, z.t + 8, z.b - ch - 8))}px)`;
      const rr = clamp(r, 14, 400); ring.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(rr / 14).toFixed(3)})`; ring.style.borderWidth = (14 / rr).toFixed(3) + 'px'; ring.hidden = rr > 60 || th.k === 'lane';
    }
    // a click, or Enter: a song plays; an artist is flown to, and plays when you are there already; an album's orbit plays the album
    function act(th) {
      if (!th) return false; st.ringL = null; if (th.k === 'song') o.play(th.i); else if (th.k === 'sun' || th.k === 'planet') { const there = st.at && st.at.o === th.o && !st.glide; touched(); if (there && o.playAll) o.playAll(th.o.ids, th.o.name); else goHost(th.o); } else if (th.k === 'lane') { if (o.playAll) o.playAll(th.o.ids, th.o.al >= 0 ? th.o.name : th.o.host.name); } else if (th.k === 'hole') { touched(); goHole(th.o); if (o.hole) o.hole(th.o.ids); } else if (th.k === 'thing') { touched(); goThing(th.o); } return true;
    }
    const at = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const centre = () => st.at ? st.at.o.p : null;
    if (o.hand) on(hand, 'mousedown', e => e.preventDefault());   // a click in the sky leaves the keyboard where it was
    on(hand, 'contextmenu', e => { e.preventDefault(); e.stopPropagation(); let [x, y] = at(e), th = pick(x, y) || beside(x, y), X = e.clientX, Y = e.clientY; st.down = null; if (st.focus && (!th || e.button !== 2)) { th = st.focus; const w = where(th), r = host.getBoundingClientRect(); if (w) { X = r.left + w[0] + 12; Y = r.top + w[1] + 12; } } if (th && o.menu) o.menu(th, X, Y); });
    on(hand, 'pointerdown', e => { if (e.button) return; st.handAt = performance.now(); const [x, y] = at(e); touched(); const c = centre(); st.down = { x, y, th: pick(x, y) || beside(x, y), yaw: cam.tyaw, pitch: cam.tpitch, moved: 0, t: performance.now(), id: e.pointerId, c, v: c ? sub(cam.tp, c) : null, r: bas.r.slice() }; try { hand.setPointerCapture(e.pointerId); } catch (err) { /* the finger is gone already */ } if (!c) cam.tp = cam.p.slice(); hand.style.cursor = 'grabbing'; });
    on(hand, 'pointermove', e => { const [x, y] = at(e); st.mx = x; st.my = y; st.mvAt = performance.now(); wake(); const d = st.down; if (d) { st.handAt = st.mvAt; const dx = x - d.x, dy = y - d.y; d.moved = Math.max(d.moved, Math.hypot(dx, dy)); if (d.moved > 4) { st.idle = performance.now(); show(null); st.hover = null;
          if (d.c) { const a = -dx * .0075, b = -dy * .0075, ca = Math.cos(a), sa = Math.sin(a); let v = [d.v[0] * ca + d.v[2] * sa, d.v[1], -d.v[0] * sa + d.v[2] * ca]; const r = [d.r[0] * ca + d.r[2] * sa, 0, -d.r[0] * sa + d.r[2] * ca], l = len(v), el = clamp(Math.asin(clamp(v[1] / l, -1, 1)) - b, -1.4, 1.4), fl = norm([v[0], 0, v[2]]); v = [fl[0] * Math.cos(el) * l, Math.sin(el) * l, fl[2] * Math.cos(el) * l]; const c = centre() || d.c; cam.tp = [c[0] + v[0], c[1] + v[1], c[2] + v[2]]; st.look = () => centre() || d.c; cam.rate = 14; }
          else { const k = 2 * TH / st.ch; cam.tyaw = d.yaw - dx * k; cam.tpitch = clamp(d.pitch + dy * k, -1.45, 1.45); cam.rate = 16; st.look = null; } } return; } st.focus = null; st.hover = pick(x, y); });
    on(hand, 'pointerup', e => { const d = st.down; st.down = null; if (!d) return; hand.style.cursor = 'grab'; if (d.moved <= 4 && performance.now() - d.t < 600) { const [x, y] = at(e), th = d.th; if (th) act(th); else { const t = performance.now(), twice = st.tap && t - st.tap[0] < 450 && Math.hypot(x - st.tap[1], y - st.tap[2]) < 10; st.tap = twice ? null : [t, x, y]; if (twice) drift(true); } } });
    on(hand, 'pointercancel', () => { st.down = null; }); on(hand, 'pointerleave', () => { if (!st.down) { st.hover = null; st.mx = -1; } });
    // how near the nearest thing is: that sets how far one roll of the wheel or one moment of a held key carries you
    function room() { let nearest = 30; if (!S) return nearest; for (const v of st.vis) nearest = Math.min(nearest, Math.max(v.d - v.q.rad * 1.2, v.q.rad * .3)); if (cam.ref && cam.ref.kind === 'song') nearest = Math.min(nearest, dist(cam.p, cam.ref.p));
      for (const s of S.U.all) nearest = Math.min(nearest, Math.max(s.d - s.rad * 1.5, s.rad * .2)); if (S.U.hole) nearest = Math.min(nearest, Math.max(dist(cam.p, S.U.hole.p) - S.U.hole.rs * 6, S.U.hole.rs)); if (TH3) for (const th of TH3.list) nearest = Math.min(nearest, Math.max(TH3.gap(th, cam.p), th.rad * .12)); return nearest; }
    on(hand, 'wheel', e => { e.preventDefault(); st.handAt = performance.now(); touched(); const [x, y] = at(e), nx = (x / st.cw * 2 - 1) * TH * st.cw / st.ch, ny = (1 - y / st.ch * 2) * TH, d = [bas.r[0] * nx + bas.u[0] * ny + bas.f[0], bas.r[1] * nx + bas.u[1] * ny + bas.f[1], bas.r[2] * nx + bas.u[2] * ny + bas.f[2]], l = Math.hypot(...d);
      const stepLen = -clamp(e.deltaY, -240, 240) / 100 * clamp(room() * .42, .0015, 7); for (let c = 0; c < 3; c++) cam.tp[c] = clamp(cam.tp[c] + d[c] / l * stepLen, -90, 90); cam.rate = 6; st.look = null; }, { passive: false });
    // the keyboard: arrows turn, W and S fly, comma and period walk from thing to thing (suns, planets, the hole, then the stars), Enter plays or goes there
    const held = new Set();
    function step(dir) { if (!S || !S.n) return; const list = [], z = zone(), hw = st.cw / 2, hh = st.ch / 2, inZ = (x, y) => x > z.l && x < z.r && y > z.t && y < z.b, U = S.U; for (const b of st.bodies) if (b.k !== 'sun' && b.k !== 'planet' && inZ(b.x, b.y)) list.push([(b.x - hw) ** 2 + (b.y - hh) ** 2 - (b.k === 'thing' ? 5e5 : 1e6) - b.r * 500, { k: b.k, o: b.o }]);
      const seen = new Set(); for (const v of st.vis) if (inZ(v.x, v.y) && !(st.found && !st.found.has(v.q.i))) { seen.add(v.q.i); list.push([(v.x - hw) ** 2 + (v.y - hh) ** 2 - v.r * 400 - 3e5, { k: 'song', i: v.q.i }]); } U.all.forEach((h, k) => { const w = S.hs[k * 3 + 2]; if (!(w > 0) || st.found && !h.hits || !inZ(S.hs[k * 3], S.hs[k * 3 + 1])) return; list.push([(S.hs[k * 3] - hw) ** 2 + (S.hs[k * 3 + 1] - hh) ** 2 + w * 4e3 - (h.kind === 'sun' ? 1e5 : 0), { k: h.kind, o: h }]); });
      list.sort((a, b) => a[0] - b[0]); const near = list.slice(0, 40).map(x => x[1]); if (!near.length) return; let k = st.ringL ? st.ringL.findIndex(x => same(x, st.focus)) : -1; if (k < 0) { st.ringL = near; k = dir > 0 ? -1 : 0; } st.focus = st.ringL[(k + dir + st.ringL.length) % st.ringL.length]; st.hover = null; touched();
      const f = st.focus, w = what(f); if (f.k === 'song' || f.k === 'sun' || f.k === 'planet') { const p = f.k === 'song' ? posOf(f.i, [0, 0, 0]) : f.o.p; if (!cam.ref) { look(p, cam.p); cam.tp = cam.p.slice(); st.look = null; cam.rate = calm ? 30 : 5; } } o.say(w[0] == null ? o.name(f.i) + (w[1] ? '. ' + w[1] : '') : w[0] + '. ' + w[1]); }
    function key(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false; wake(); const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === '.' || k === ',') { st.handAt = performance.now(); step(k === '.' ? 1 : -1); return true; }
      if (k === 'Enter') return act(st.focus || st.hover);
      if (k === 'Home') { touched(); if (st.now >= 0) go(st.now); else goHome(); return true; }
      if (k === 'd') { drift(!st.drift); return true; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 's', 'PageUp', 'PageDown'].includes(k)) { held.add(k); st.handAt = performance.now(); touched(); st.focus = null; st.look = null; return true; }
      return false;
    }
    on(window, 'keyup', e => { held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); }); on(window, 'blur', () => held.clear());
    /* (the canvas gets its new size inside the next picture: a canvas that is resized is black until it is painted) */ on(window, 'resize', () => { fit(); });

    // a body's piece of the picture: the window's rectangle that holds a ball of radius R round p (false: it is behind you or off the window)
    const rect = [0, 0, 1, 1];
    function frameOf(p, R, sc) { const cx = p[0] - cam.p[0], cy = p[1] - cam.p[1], cz = p[2] - cam.p[2], z = cx * bas.f[0] + cy * bas.f[1] + cz * bas.f[2], d = Math.hypot(cx, cy, cz); sc[3] = d; if (z < -R) return false; tmp[0] = cx; tmp[1] = cy; tmp[2] = cz;
      if (z < R * 1.4) { rect[0] = rect[1] = 0; rect[2] = rect[3] = 1; const zz = Math.max(z, d * .25, 1e-6); sc[0] = st.cw / 2 * (1 + (cx * bas.r[0] + cy * bas.r[1] + cz * bas.r[2]) / (zz * TH * W / H)); sc[1] = st.ch / 2 * (1 - (cx * bas.u[0] + cy * bas.u[1] + cz * bas.u[2]) / (zz * TH)); sc[2] = st.ch / 2 / TH / zz; return true; }
      const x = (cx * bas.r[0] + cy * bas.r[1] + cz * bas.r[2]) / (z * TH * W / H), y = (cx * bas.u[0] + cy * bas.u[1] + cz * bas.u[2]) / (z * TH), hx = R / (z * TH * W / H) * 1.5, hy = R / (z * TH) * 1.5; if (Math.abs(x) - hx > 1 || Math.abs(y) - hy > 1) return false;
      rect[0] = x; rect[1] = y; rect[2] = hx; rect[3] = hy; sc[0] = (x + 1) * st.cw / 2; sc[1] = (1 - y) * st.ch / 2; sc[2] = st.ch / 2 / TH / z; return true; }
    const eye = pr => { if (pr.eye === st.frames) return; pr.eye = st.frames; gl.uniform3fv(pr.u.R, bas.r); gl.uniform3fv(pr.u.U, bas.u); gl.uniform3fv(pr.u.F, bas.f); gl.uniform2f(pr.u.tanH, TH * W / H, TH); gl.uniform2f(pr.u.res, W, H); };
    const spinM = (ax, ex, ez, a) => { const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { m3[k * 3] = ex[k] * c + ez[k] * s; m3[k * 3 + 1] = ax[k]; m3[k * 3 + 2] = -ex[k] * s + ez[k] * c; } return m3; };
    const detail = rpx => clamp((rpx < 5 ? 2 : rpx < 12 ? 3 : rpx < 28 ? 4 : rpx < 80 ? 5 : 6) - (5 - st.det), 2, 6);   // small balls are cheap: they get detail down to the pixel

    /* How much the computer can draw, by the graphics card's own clock and by whether the pictures come on time (the rule of games/gl3d.js).
       Over 8.5 ms a picture, things go before the smoothness does: detail, the lens, then sharpness; but a small chip slows its own clock down when there is little
       to do, so a high number alone, with every picture on time, takes nothing away. Where there is room everything comes back, one step at a time; a step that was
       too much is tried again later and later, so it doesn't go up and down all evening. The top level is the finest detail on every ball and up to two device
       pixels for every pixel of the window, so rings, orbits and stars are drawn as fine as hairs: only as long as that keeps a card under a fifth of its time. */
    // (it is also called with 99 when the window gets under 48 pictures a second while the card is working: a small chip's clock says less than the wait really is)
    /* While the eye moves nothing is changed that needs new memory on the card (the size of the picture): that costs a hitch. It waits for a still moment; only the fineness goes down at once */
    function level(ms) { const want = window.LOUD_GFX; if (st.gfx !== want) { if (st.gfx === 'smooth') { st.scale = 1; st.det = 5; st.noLens = false; st.holdUp = 0; W = 0; } st.gfx = want; } if (want === 'smooth') { if ((st.scale || 1) > .7 || st.det > 3) { st.scale = Math.min(st.scale || 1, .7); st.det = Math.min(st.det, 3); W = 0; } else if (ms < 8.5) return; } else if (want === 'best' && ms > 8.5 && (st.scale || 1) <= 1 && st.det <= 5 && !st.noLens) return;   // Customize's Graphics
      const calm2 = (st.still || 0) > .5 && !st.drift && !st.glide, top = 2 / Math.min(2, devicePixelRatio || 1), sc = st.scale || 1, was = st.det + '/' + sc + '/' + !!st.noLens;
      if (ms > 8.5 && (st.miss > .06 || ms > st.due * .87)) { if (st.t - (st.rose || -99) < 60) st.wait = Math.min(300, (st.wait || 12) * 2); st.holdUp = st.t + (st.wait || 12); st.miss = 0; if (sc > 1 && (calm2 || st.det < 4)) { st.scale = Math.max(1, sc - .25); W = 0; did('smaller picture'); } else if (st.det > 2) st.det--; else if (!st.noLens) st.noLens = true; else if (sc > .55) { st.scale = sc - .15; W = 0; did('smaller picture'); } }
      else if ((ms < 4.6 || ms < st.due * .6 && st.miss < .02 && st.det < 5) && (st.per || 0) * 1000 < st.due * 1.12 && st.t > (st.holdUp || 0)) { st.rose = st.t; if (sc < 1) { if (calm2) { st.scale = Math.min(1, sc + .15); W = 0; did('bigger picture'); } } else if (st.noLens) st.noLens = false; else if (st.det < 6) st.det++; else if (sc < top - .01 && ms * ((sc + .25) / sc) ** 2 < 3.3) { if (calm2) { st.scale = Math.min(top, sc + .25); W = 0; did('bigger picture'); } } else st.rose = -99; }   // more only while the window really gets its pictures on time
      if (was !== st.det + '/' + (st.scale || 1) + '/' + !!st.noLens || st.gpuN >= 16) { st.gpuN = 0; st.gpu = 0; } }
    // drawing goes on, stops while something covers the sky, and sleeps when the music has been off for a while and nobody touches it
    function again() { if (!st.raf && !st.dead && !st.off && !st.nap) st.raf = requestAnimationFrame(frame); }
    function wake() { st.nap = false; st.woke = performance.now(); if (!st.late) again(); }
    function frame(t) {
      st.raf = 0; if (st.dead || st.off || st.nap) return; if (o.quiet && o.quiet()) { st.last = 0; st.late = setTimeout(() => { st.late = 0; again(); }, 200); return; }
      again(); { /* every picture that came late is written down with what was going on, for state().slow: over 100 ms at any time, over 45 while the eye moves */ const w = st.seenAt ? t - st.seenAt : 0; if (w > 100 && w < 5000 || w > 45 && w < 5000 && !st.rest && stage > 6 && (st.drift || st.glide || t - st.handAt < 900)) { slow.push({ at: Math.round(t - bornT), ms: Math.round(w), in: stage < 7 ? 'opening' : st.down || held.size ? 'steering' : t - st.handAt < 900 ? 'zoom' : st.drift ? 'drift' : st.glide ? 'flight' : 'rest', after: deeds.filter(d => t - d[1] < 1500).map(d => d[0]) }); if (slow.length > 40) slow.splice(10, 1); } } st.seenAt = t; pump(); if (stage < 7) { try { if (!bearing()) return; } catch (e) { console.warn('Loudbox sky: ' + e.message); st.dead = true; if (o.fail) o.fail(); return; } } st.due = o.due ? o.due() : 16.7; const steer = st.down || held.size || performance.now() - st.handAt < 500, gap = st.rest ? 40 : steer ? 7.4 : !st.front && !st.glide || calm ? 31 : Math.min(15.4, st.due * .93);
      if (!st.bench && t - st.last < gap) return;   /* 60 pictures a second are enough while nobody steers (screens ask for up to 240), 120 while somebody does, 30 behind a list */ const t0 = performance.now(), dt = Math.min(.05, Math.max(0, (t - (st.last || t)) / 1000)); st.last = t; st.t += dt; if (!calm && !st.held) st.tu += dt; st.frames++; size(); if (!S) return;
      if (st.mixT < 1) st.mixT = calm ? 1 : Math.min(1, (t - st.mixAt) / 2600);
      const U = S.U, moved = move(dt); st.mv = moved; if (TH3) TH3.move(dt, st.tu); if (cam.ref) { for (let c = 0; c < 3; c++) { const dd = cam.ref.p[c] - cam.refP[c]; cam.p[c] += dd; cam.tp[c] += dd; cam.refP[c] = cam.ref.p[c]; }
        // with a song the view also goes round with its orbit, so the light on it stays as it is
        const q = cam.ref; if (q.kind === 'song' && q.lane && !calm && !st.held) { const a = dt / q.lane.T * TAU, ca = Math.cos(a), sa = Math.sin(a), N = q.lane.n; for (const v of [cam.p, cam.tp]) { const w = sub(v, q.p), x = cross(N, w), y = dot(N, w) * (1 - ca); for (let c = 0; c < 3; c++) v[c] = q.p[c] + w[c] * ca + x[c] * sa + N[c] * y; } } }
      // held keys, then the slow journey when nobody has touched it for a minute
      if (held.size) { const turn = 1.1 * dt, fly = clamp(room() * 1.1, .004, clamp((st.ext || 9) * .5, 3, 9)) * dt; if (held.has('ArrowLeft')) cam.tyaw -= turn; if (held.has('ArrowRight')) cam.tyaw += turn; if (held.has('ArrowUp')) cam.tpitch = Math.min(1.45, cam.tpitch + turn); if (held.has('ArrowDown')) cam.tpitch = Math.max(-1.45, cam.tpitch - turn);
        const f = (held.has('w') || held.has('PageUp') ? 1 : 0) - (held.has('s') || held.has('PageDown') ? 1 : 0); if (f) for (let c = 0; c < 3; c++) cam.tp[c] = clamp(cam.tp[c] + bas.f[c] * fly * f, -90, 90); cam.rate = 8; st.idle = t; }
      if (!calm && st.playing && !st.drift && !st.down && !(st.found && st.found.size) && t - st.idle > 60000) drift(true);
      if (st.drift && !calm) journey(dt);
      if (st.follow) { const f = st.follow, b = f.i * 3; for (let c = 0; c < 3; c++) cam.tp[c] = S.pos[b + c] + f.off[c]; }
      if (st.rise) { const r = st.rise; r.t += dt; const x = smooth(0, 1, (r.t - r.wait) / 16); cam.tp = r.at(r.a + (r.b - r.a) * x); if (r.t > r.wait) cam.rate = 3; if (x >= 1) st.rise = null; }
      // where you are: with a song (the view goes along with it), at an artist, or out among them all
      { let a = null, bd = 1e9; const ref = cam.ref; if (ref && ref.kind === 'song' && dist(cam.tp, ref.p) < Math.max(ref.rad * 16, .06)) a = { k: 'song', o: ref }; else if (ref && ref.kind === 'thing' && TH3 && TH3.list.includes(ref) && dist(cam.tp, ref.p) < ref.rad * ref.view * 2.4) a = { k: 'thing', o: ref }; if (!a) for (const s of U.all) { if (s.d > s.ext * 6 + 4 && s.open < .01) continue; const d = dist(cam.tp, s.p) / s.ext; if (d < 2.4 && d < bd) { bd = d; a = { k: s.kind, o: s }; } } if (!a && U.hole && dist(cam.tp, U.hole.p) < U.hole.rs * 60) a = { k: 'hole', o: U.hole }; if (!a && TH3) for (const th of TH3.list) { if (!TH3.kinds[th.what].place && performance.now() - st.idle > 4000) continue; /* a ship that comes by does not take the view with it */ const d = dist(cam.tp, th.p) / th.rad; if (d < th.view * 2.4 && d < bd) { bd = d; a = { k: 'thing', o: th }; } }
        if (!same(a, st.at)) { st.at = a; if (o.place) o.place(a ? a.k : ''); } const r2 = a && (a.k === 'song' || a.k === 'thing') ? a.o : null; if (r2 !== cam.ref) { cam.ref = r2; if (r2) cam.refP = r2.p.slice(); }
        if (a && a.k === 'thing') TH3.outside(a.o, cam.tp); const off2 = (p, min) => { const d = dist(cam.tp, p); if (d < min) for (let c = 0; c < 3; c++) cam.tp[c] = p[c] + (cam.tp[c] - p[c] || .001) / (d || 1) * min; };
        for (const s of st.openL) off2(s.p, s.rad * (s.kind === 'sun' ? 1.9 : 1.3)); if (cam.ref && cam.ref.kind === 'song') off2(cam.ref.p, cam.ref.rad * 1.35); }
      if (st.follow && cam.rate < 5 && !st.trip && dist(cam.p, cam.tp) < .6) cam.rate = Math.min(5, cam.rate + dt * 2);   // arrived: a moon is not to run away from the eye
      if (st.look && !st.down || st.look && st.down && st.down.c) look(st.look(), cam.p);
      // the view follows its aim like a weight on a spring: it gets going, and it settles
      { const w = cam.rate, e = Math.exp(-w * dt); for (let c = 0; c < 3; c++) { const d = cam.p[c] - cam.tp[c], q = (cam.v[c] + w * d) * dt; cam.v[c] = (cam.v[c] - w * q) * e; cam.p[c] = cam.tp[c] + (d + q) * e; }
        if (Math.abs(cam.p[0] - cam.tp[0]) + Math.abs(cam.p[1] - cam.tp[1]) + Math.abs(cam.p[2] - cam.tp[2]) < 2e-5 && Math.abs(cam.v[0]) + Math.abs(cam.v[1]) + Math.abs(cam.v[2]) < 2e-5) { cam.p[0] = cam.tp[0]; cam.p[1] = cam.tp[1]; cam.p[2] = cam.tp[2]; cam.v[0] = cam.v[1] = cam.v[2] = 0; }
        let d = cam.yaw - cam.tyaw; d -= Math.round(d / TAU) * TAU; const wa = Math.max(w, 2.5 + (st.follow ? 4 * smooth(1.1, .3, Math.abs(d)) : 0)), ea = Math.exp(-wa * dt);   /* what is flown to is held in the middle once it's in view */ let q = (cam.vyaw + wa * d) * dt; cam.vyaw = (cam.vyaw - wa * q) * ea; cam.yaw = cam.tyaw + (d + q) * ea; d = cam.pitch - cam.tpitch; q = (cam.vpitch + wa * d) * dt; cam.vpitch = (cam.vpitch - wa * q) * ea; cam.pitch = cam.tpitch + (d + q) * ea; let dy = cam.yaw - cam.tyaw; dy -= Math.round(dy / TAU) * TAU; if (Math.abs(dy) + Math.abs(cam.pitch - cam.tpitch) < 1e-5 && Math.abs(cam.vyaw) + Math.abs(cam.vpitch) < 1e-5) { cam.yaw = cam.tyaw; cam.pitch = cam.tpitch; cam.vyaw = cam.vpitch = 0; } }
      // the camera
      const cp = Math.cos(cam.pitch), f = bas.f = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp], r = bas.r = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)], u = bas.u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const th = TH, asp = W / H, nearZ = .002, farZ = 400, A = 1 / (th * asp), B = 1 / th, Cc = -(farZ + nearZ) / (farZ - nearZ), Dd = -2 * farZ * nearZ / (farZ - nearZ), e = cam.p, tx = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), ty = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), tz = f[0] * e[0] + f[1] * e[1] + f[2] * e[2];
      vpM.set([A * r[0], B * u[0], -Cc * f[0], f[0], A * r[1], B * u[1], -Cc * f[1], f[1], A * r[2], B * u[2], -Cc * f[2], f[2], A * tx, B * ty, Cc * tz + Dd, -tz]);
      rotM.set([A * r[0], B * u[0], 0, f[0], A * r[1], B * u[1], 0, f[1], A * r[2], B * u[2], 0, f[2], 0, 0, 0, 0]);
      // the beat of the playing song; a drop sends a wave out from its star, and its sun throws a flare
      st.glide = !st.drift && dist(cam.p, cam.tp) > .12; const bs = o.beat ? o.beat(t, dt * 1000) : null; st.playing = !!(bs && bs.playing); let pulse = 0; if (bs && bs.playing) pulse = bs.synced ? Math.max(bs.kick || 0, .55 * (bs.snare || 0), bs.drop || 0) : (bs.pulse || 0); else if (st.now >= 0 && !calm) pulse = .12 + .1 * Math.sin(st.t * 1.6); if (calm) pulse *= .35; st.pulse += (pulse - st.pulse) * (pulse > st.pulse ? .7 : 1 - Math.exp(-dt * 9));
      const np = st.now >= 0 && st.now < S.n, nw = np ? posOf(st.now, [0, 0, 0]) : [0, 0, 0];
      if (np && bs && bs.playing && !calm && (bs.synced ? bs.onDrop : bs.big && bs.level > .5) && (!st.wave || st.t - st.wave.t0 > (bs.synced ? 3 : 14))) wave();
      const wv = st.wave, wAge = wv ? st.t - wv.t0 : 99, wk = wv && wAge < 7 ? Math.exp(-wAge / 2.4) * smooth(0, .25, wAge) : 0, wr = wv ? .15 + wAge * 3.6 + wAge * wAge * .35 : 0; if (wv && wAge >= 7) st.wave = null;
      const nowSun = np ? U.hostOf[st.now] : null;
      // what is big enough to be more than a point of light: suns, the planets and moons of open systems, and how wide the lens must close for them
      { let one = true; for (const k of LATE) { const p = P[k]; if (!p.wait) { if (!p.bad && up[k] < 1) up[k] = Math.min(1, up[k] + dt / .8); } else if (one && p.ready()) { one = false; try { p.done(); } catch (e) { p.bad = true; console.warn('Loudbox sky: ' + k + ': ' + e.message); } } } }
      const bodies = st.bodies = [], sc = [0, 0, 0, 0]; let cov = 0, hot = false, dynDirty = moved;
      { const hs = S.hs, balls = []; U.all.forEach((s, no) => { const j = no * 3; hs[j + 2] = 0; const sun = s.kind === 'sun'; let fade = 0; if (frameOf(s.p, s.rad * (sun ? 5.2 : Math.max(1.6, s.ring || 0)), sc)) { hs[j] = sc[0]; hs[j + 1] = sc[1]; hs[j + 2] = sc[3]; const rpx = s.rad * sc[2] * dpr;
          if (sun) { fade = smooth(2.4, 5.5, rpx) * up.sun; if (fade > 0) { const nx = (sc[0] / st.cw * 2 - 1), ny = (sc[1] / st.ch * 2 - 1); bodies.push({ k: 'sun', o: s, d: sc[3], x: sc[0], y: sc[1], r: s.rad * sc[2], fade, rect: rect.slice(), c: tmp.slice(), cov: fade * Math.min(1.4, (s.rad * sc[2] / (st.ch / 2)) ** 2) * clamp(1.5 - Math.hypot(nx, ny) * .8, 0, 1) }); if (rpx > 6) hot = true; } }
          else { const pf = smooth(2.6, 4.6, rpx) * up.planet; if (pf > 0) balls.push({ k: 'planet', o: s, d: sc[3], x: sc[0], y: sc[1], r: s.rad * sc[2], fade: pf, rect: rect.slice(), c: tmp.slice() }); } }
        if (sun) { const kk = 1 - fade; if (S.sunDy[s.ix * 4 + 3] !== kk) { S.sunDy[s.ix * 4 + 3] = kk; st.sunDirty = true; } } }); if (balls.length > 40) balls.sort((a, b) => b.r - a.r).length = 40; bodies.push(...balls); }
      if (U.hole && frameOf(U.hole.p, U.hole.rs * 30, sc)) { const rpx = U.hole.rs * sc[2] * dpr; if (rpx > 1.5) hot = true; if (rpx > .35 && up.hole > 0) bodies.push({ k: 'hole', o: U.hole, d: sc[3], x: sc[0], y: sc[1], r: U.hole.rs * 3 * sc[2], fade: smooth(.35, 1.2, rpx) * up.hole, rect: rect.slice(), c: tmp.slice() }); }
      if (S.data.radio && !calm) { let sa = st.sat; if (!sa) sa = st.sat = { next: 9, on: false, p: [0, 0, 0], rel: [0, 0, 0], v: [0, 0, 0], rad: .0058, ax: [0, 1, 0], e1: [1, 0, 0], e2: [0, 0, 1], t: 0 }; if (!sa.on) { sa.next -= dt; if (sa.next < 0 && !st.down) { const sd = Math.random() < .5 ? -1 : 1, hgt = (Math.random() - .5) * .05; sa.on = true; sa.t = 0; sa.dur = 30; for (let c = 0; c < 3; c++) { sa.rel[c] = bas.f[c] * .1 - bas.r[c] * .21 * sd + bas.u[c] * hgt; sa.v[c] = bas.r[c] * .0125 * sd - bas.f[c] * .0012 + bas.u[c] * .0008; }
            sa.ax = norm([gauss(Math.random) * .5, 1, gauss(Math.random) * .5]); sa.e1 = norm(cross(sa.ax, [.2, .1, 1])); sa.e2 = cross(sa.ax, sa.e1); } }
        else { sa.t += dt; for (let c = 0; c < 3; c++) { sa.rel[c] += sa.v[c] * dt; sa.p[c] = cam.p[c] + sa.rel[c]; } if (sa.t > sa.dur) { sa.on = false; sa.next = 45 + 50 * Math.random(); } else if (up.sat > 0 && frameOf(sa.p, sa.rad * 1.2, sc)) { const lamp = (sa.t % 1.7) < .11 ? 1 : 0; bodies.push({ k: 'sat', o: sa, d: sc[3], x: sc[0], y: sc[1], r: sa.rad * sc[2] * .8, fade: smooth(0, 1.5, sa.t) * smooth(sa.dur, sa.dur - 2, sa.t), rect: rect.slice(), c: tmp.slice(), lamp }); if (lamp) hot = true; } } }
      if (TH3) { TH3.tick(dt, st.tu, bs, { cam: cam.p.slice(), f: bas.f, r: bas.r, u: bas.u, tan: TH, ch: st.ch, asp: W / H, hand: !!st.down || held.size > 0 || performance.now() - st.idle < 900, mv: performance.now() - (st.mvAt || 0) < 900, gpu: st.gpuN > 1 ? st.gpu : 0, busy: !!st.down, at: st.at && st.at.k === 'thing' ? st.at.o : null, ref: null, star: np ? nw : null }); for (const th of TH3.list) if (th.fade > 0 && frameOf(th.p, th.size, sc)) { const rp = th.rad * sc[2]; bodies.push({ k: 'thing', o: th, d: sc[3], x: sc[0], y: sc[1], r: rp * .8, rpx: rp * dpr, fade: 1, rect: rect.slice(), c: tmp.slice() }); if (th.hot && rp * dpr > 26) hot = true; } }
      bodies.sort((a, b) => b.d - a.d); if (st.noLens) hot = false; st.hot = hot; for (let j = 0; j < bodies.length; j++) { const b = bodies[j]; if (b.k !== 'sun') continue; let see = 1; for (let q = j + 1; q < bodies.length; q++) { const c = bodies[q]; if (c.k !== 'planet' && c.k !== 'moon') continue; const dd = Math.hypot(b.x - c.x, b.y - c.y), ov = clamp((b.r + c.r - dd) / (2 * Math.min(b.r, c.r) + 1e-6), 0, 1); see *= 1 - ov * Math.min(1, (c.r / b.r) ** 2); } cov += b.cov * see; }
      const exT = 1 / (1 + 3.8 * (1 - Math.exp(-Math.pow(cov / .055, 1.4)))); st.ex += (exT - st.ex) * (1 - Math.exp(-dt * (exT < st.ex ? 3 : 1.4))); if (calm) st.ex = exT;
      if (dynDirty && (st.frames & 7) === 0 && nPast + nAhead) thread(st.pastIds, st.aheadIds); if (st.dotOld) { st.dotOld = false; for (const p of U.planets) { const b = p.ix * 11, q = p.sun ? p.sun.p : [p.p[0] + 3, p.p[1] + 4, p.p[2] + 5]; for (let c = 0; c < 3; c++) { S.dots[b + c] = p.p[c]; S.dots[b + 8 + c] = q[c]; } } gl.bindBuffer(gl.ARRAY_BUFFER, dotB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.dots); } if (st.sunDirty) { st.sunDirty = false; gl.bindBuffer(gl.ARRAY_BUFFER, sunD); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.sunDy); }
      // the songs you are near enough to see: which ones, where on the window, how big. What is too small for its shape yet (or has none yet) is a glint of sunlight on metal
      { const scr = S.scr, sp = [0, 0, 0, 0], vis = st.vis = [], one = i => { const q = U.orb[i]; if (!q) return; const h = q.host, r = U.role[i], g = (r === 1 ? 1 - (1 - h.open) ** 3 : 1) * (q.grow == null ? 1 : q.grow), R = q.rad * (i === st.now ? Math.max(g, .02) : g); if (R <= 0 || !frameOf(q.p, R, sp)) return; vis.push({ q, x: sp[0], y: sp[1], r: R * sp[2], d: sp[3], R, c: tmp.slice() }); };
        for (const i of st.scrOn) scr[i * 3 + 2] = 0; st.scrOn = []; for (const h of st.openL) if (h.open > .02) for (const i of h.songs) one(i); for (const c of U.comets) if (dist(c.p, cam.p) < 7) one(c.i); if (U.hole && dist(U.hole.p, cam.p) < 5) for (const q of U.hole.orb) one(q.i); if (np && !vis.some(v => v.q.i === st.now)) one(st.now);
        for (const v of vis) { const i = v.q.i; st.scrOn.push(i); scr[i * 3] = v.x; scr[i * 3 + 1] = v.y; scr[i * 3 + 2] = Math.max(.01, v.r); }
        const use = SG && SG.ok() ? vis.filter(v => v.r * dpr > 1.3 || v.q.i === st.now && v.r > .8).sort((a, b) => b.r - a.r).slice(0, st.det > 3 ? 170 : 90) : [], made = st.models = [], set2 = new Set(); for (const v of use) { const th = modelOf(v); made.push(th); if (SG.has(th)) { set2.add(v); if (v.r * dpr > 9) hot = true; } } made.sort((a, b) => len(b.c) - len(a.c)); if (st.noLens) hot = false; st.hot = hot;
        nGl = 0; const lk = .5 * Math.pow(1 / st.ex, .3); for (const v of vis) { if (set2.has(v) || nGl >= 2600) continue; const q = v.q, b = nGl * 11, f = st.found && st.found.has(q.i) ? 1 : 0, w = .12 + .12 * (q.id % 97) / 97; glA[b] = q.p[0]; glA[b + 1] = q.p[1]; glA[b + 2] = q.p[2]; for (let k = 0; k < 3; k++) glA[b + 3 + k] = mixN(q.tint[k] / 255, 1, .45); glA[b + 6] = w * lk * (U.cold[q.i] ? .6 : 1) * smooth(0, .4, U.role[q.i] === 1 ? q.host.open : 1); glA[b + 7] = q.id % 628 / 100; glA[b + 8] = .4; glA[b + 9] = f; glA[b + 10] = 0; glD[nGl * 4] = q.p[0]; glD[nGl * 4 + 1] = q.p[1]; glD[nGl * 4 + 2] = q.p[2]; glD[nGl * 4 + 3] = 1; nGl++; }
        if (nGl) { gl.bindBuffer(gl.ARRAY_BUFFER, glB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, glA, 0, nGl * 11); gl.bindBuffer(gl.ARRAY_BUFFER, glE); gl.bufferSubData(gl.ARRAY_BUFFER, 0, glD, 0, nGl * 4); } }
      if (tq && !st.q && !st.rest && (st.frames & 3) === 0) { st.q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, st.q); st.qOn = true; }   // now and then the graphics card says how long a picture really took
      if (up.deep > 0 && deepK < 1) deepStep(dt);
      // 1. the glow, small
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const pose = cam.p[0] * 3.1 + cam.p[1] * 7.3 + cam.p[2] * 11.7 + cam.yaw * 17.1 + cam.pitch * 23.9 + GW * 1e-3 + nPuff, still = pose === st.pose; st.pose = pose; st.still = still ? (st.still || 0) + dt : 0;
      if (!still || st.glowOld) { st.glowOld = false; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, glowTex, 0); gl.viewport(0, 0, GW, GH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(P.puff.p); gl.uniformMatrix4fv(P.puff.u.vp, false, vpM); gl.uniform3fv(P.puff.u.cam, cam.p); gl.uniform2f(P.puff.u.res, GW, GH); gl.uniform1f(P.puff.u.foc, GH / 2 / th); gl.bindVertexArray(vPuff); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nPuff); }
      const nS = [0, 0, 1, 0]; if (np) { const x = nw[0] - e[0], y = nw[1] - e[1], z = nw[2] - e[2], w = x * f[0] + y * f[1] + z * f[2], d = Math.hypot(x, y, z), a = 2.6 + st.pulse * .9; if (w > .01) { nS[0] = (x * r[0] + y * r[1] + z * r[2]) / (w * th * asp); nS[1] = (x * u[0] + y * u[1] + z * u[2]) / (w * th); nS[2] = Math.min(a / (d * th), 2.4); nS[3] = (.1 + st.pulse * .5) * mixN(.3, 1, smooth(.15, 1.3, d / a)); } }
      // 2. space and the dust, into the float picture (a small library seen from far away would be a faint smudge: its glow is lifted there)
      const gainNow = (1 + (st.lift || 0) * clamp((away() - 6) / 8, 0, 1)) * Math.pow(1 / st.ex, .42), keep = still && !wv && !nS[3] && gainNow === st.gain; gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      if (keep && st.bgOk) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb2); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bgTex, 0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hdrTex, 0); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); } else {
      const half = !keep && st.det < 6, hw = half ? W >> 1 : W, hh = half ? H >> 1 : H;   // a weaker card paints the clouds at half size while the camera moves (the stars, suns and places on top stay sharp)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, keep || half ? bgTex : hdrTex, 0); if (half) gl.viewport(0, 0, hw, hh); gl.useProgram(P.sky.p); gl.uniform1f(P.sky.u.lo, half ? 1 : 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glowTex); gl.uniform1i(P.sky.u.dust, 0); gl.uniform1i(P.sky.u.glow, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_CUBE_MAP, deepN < 0 ? deepT : cube); gl.uniform1i(P.sky.u.deepT, 2); gl.uniform1f(P.sky.u.fk, deepK); gl.activeTexture(gl.TEXTURE1);
      gl.uniform3fv(P.sky.u.R, r); gl.uniform3fv(P.sky.u.U, u); gl.uniform3fv(P.sky.u.F, f); gl.uniform3fv(P.sky.u.accent, accent); gl.uniform3f(P.sky.u.deep, .012, .016, .034); gl.uniform2f(P.sky.u.tanH, th * asp, th); gl.uniform1f(P.sky.u.expo, st.expo); gl.uniform1f(P.sky.u.gain, st.gain = gainNow);
      gl.uniform4fv(P.sky.u.nowS, nS); if (np) gl.uniform3f(P.sky.u.nowC, S.col[st.now * 3], S.col[st.now * 3 + 1], S.col[st.now * 3 + 2]); gl.uniform1f(P.sky.u.wk, wk); if (wv) gl.uniform4f(P.sky.u.wave, wv.c[0] - e[0], wv.c[1] - e[1], wv.c[2] - e[2], wr); gl.bindVertexArray(vFull); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (keep || half) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb2); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hdrTex, 0); gl.viewport(0, 0, W, H); gl.blitFramebuffer(0, 0, hw, hh, 0, 0, W, H, gl.COLOR_BUFFER_BIT, half ? gl.LINEAR : gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hdrTex, 0); } st.bgOk = keep; }
      // 3. far stars, the thread, the songs
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.far.p); gl.uniformMatrix4fv(P.far.u.rot, false, rotM); gl.uniform1f(P.far.u.t, st.t); gl.uniform1f(P.far.u.dpr, dpr); gl.uniform1f(P.far.u.tw, calm ? 0 : 1); gl.uniform1f(P.far.u.gain, .7 * Math.pow(1 / st.ex, .72)); gl.bindVertexArray(vFar); gl.drawArrays(gl.POINTS, 0, FAR); gl.bindVertexArray(vHeap); gl.drawArrays(gl.POINTS, 0, nHeap);
      if (up.tiny > 0) { gl.useProgram(P.tiny.p); gl.uniformMatrix4fv(P.tiny.u.rot, false, rotM); gl.uniform2f(P.tiny.u.tanH, TH * W / H, TH); gl.uniform1f(P.tiny.u.gain, up.tiny * Math.pow(1 / st.ex, .75)); gl.bindVertexArray(vTiny); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, HEAP.length); }
      if (up.gal > 0) far2(); farOrbits(); orbits();
      if (nPast + nAhead) { gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.vp, false, vpM); gl.uniform2f(P.line.u.res, W / 2, H / 2); gl.uniform1f(P.line.u.w, 1.25 * dpr); gl.uniform1f(P.line.u.nf, 1); gl.bindVertexArray(vLine);
        const lk = st.found ? .45 : 1; if (nPast) { gl.uniform3f(P.line.u.tint, lk, .9 * lk, .74 * lk); gl.uniform1f(P.line.u.dash, 0); gl.uniform1f(P.line.u.t, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nPast); }
        if (nAhead) { gl.uniform3f(P.line.u.tint, (.55 + accent[0] * .45) * lk, (.55 + accent[1] * .45) * lk, (.55 + accent[2] * .45) * lk); gl.uniform1f(P.line.u.dash, .3); gl.uniform1f(P.line.u.t, calm ? 0 : st.t * .35); gl.bindBuffer(gl.ARRAY_BUFFER, lineB); for (const [loc, sz, o2] of [[1, 4, 0], [2, 4, 4], [3, 2, 8]]) gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 40, nPast * 40 + o2 * 4); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nAhead); for (const [loc, sz, o2] of [[1, 4, 0], [2, 4, 4], [3, 2, 8]]) gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 40, o2 * 4); } }
      lines2();
      const Us = P.star.u, lt = st.lit; gl.useProgram(P.star.p); gl.uniformMatrix4fv(Us.vp, false, vpM); gl.uniform3fv(Us.cam, cam.p); gl.uniform2f(Us.res, W, H); gl.uniform4f(Us.now, 1e6, 0, 0, 0); gl.uniform1f(Us.t, st.t); gl.uniform1f(Us.mixT, st.mixT * st.mixT * (3 - 2 * st.mixT)); gl.uniform1f(Us.dpr, dpr); gl.uniform1f(Us.tw, calm ? 0 : 1); gl.uniform1f(Us.flareT, st.t - st.flareAt); gl.uniform1f(Us.search, 0); gl.uniform1f(Us.fall, st.fall); gl.uniform1f(Us.ex, Math.min(1, st.ex * 1.15));
      gl.uniform1f(Us.wk, wk); gl.uniform4f(Us.wave, wv ? wv.c[0] : 0, wv ? wv.c[1] : 0, wv ? wv.c[2] : 0, wr); if (lt && st.t - lt.t0 > 9) st.lit = null; gl.uniform4f(Us.lit, 1e6, 0, 0, 99);
      gl.bindVertexArray(vField); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nField); gl.uniform1f(Us.search, st.found ? 1 : 0); gl.uniform1f(Us.hail, st.found ? .25 : 0); if (U.suns.length) { gl.bindVertexArray(vSun); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, U.suns.length); }
      if (nGl) { gl.uniform1f(Us.tw, 0); gl.uniform1f(Us.mixT, 1); gl.bindVertexArray(vGl); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nGl); }
      if (U.planets.length) { const q = P.dot.u; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.dot.p); gl.uniformMatrix4fv(q.vp, false, vpM); gl.uniform3fv(q.R, r); gl.uniform3fv(q.U, u); gl.uniform3fv(q.F, f); gl.uniform2f(q.res, W, H); gl.uniform1f(q.dpr, dpr); gl.uniform1f(q.foc, H / 2 / th); gl.uniform1f(q.search, st.found ? 1 : 0); gl.uniform1f(q.gain, 1.05 * Math.pow(1 / st.ex, .6)); gl.bindVertexArray(vDot); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, U.planets.length); }
      // 4. the balls, the farthest first, each on its own piece of the picture
      gl.bindVertexArray(vFull);
      st.todo = st.models.slice(); part2 = 0; beatOf(bs);
      for (const h of st.openL) if (!bodies.some(b => b.o === h)) discDraw(h, 0);
      { /* from outside too the biggest near suns stand in their coloured dust, a dozen at most, and never more than one new one a picture */ const l = []; for (const h of U.suns) { h.near = 0; const w = S.hs[h.no * 3 + 2]; if (!(w > 0) || !h.lanes.length || st.mixT < 1) continue; const px = h.ext * st.ch / 2 / TH / w; if (px > 13) l.push([px, h]); } l.sort((a, b) => b[0] - a[0]); let fresh = 1; for (const [px, h] of l.slice(0, 12)) { if (!discs.has(h) && fresh-- <= 0) continue; h.near = smooth(13, 30, px); if (h.open < .02 && !bodies.some(b => b.o === h)) discDraw(h, 0); } } gl.bindVertexArray(vFull);
      for (const b of bodies) { const c = b.c; const hb = (b.k === 'sun' || b.k === 'planet') && b.o.lanes && (b.o.open > .02 || b.o.near > .02); if (hb) discDraw(b.o, 1); layerFor(b);
        if (b.k === 'sun') { const s = b.o, pr = P.sun, q = pr.u; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pr.p); eye(pr); gl.uniform4fv(q.rect, b.rect); gl.uniform3f(q.ctr, c[0], c[1], c[2]); gl.uniform3fv(q.col, s.col); gl.uniform1f(q.rad, s.rad); gl.uniformMatrix3fv(q.rot, false, spinOf(s));
          const fl = s.flare >= 0 ? (st.t - s.flare) / 3.2 : -1; if (fl > 1) s.flare = -1; gl.uniform4f(q.A, s.seed, st.tu, detail(b.r * dpr), s === nowSun ? st.pulse : 0); gl.uniform4f(q.B, fl > 1 ? -1 : fl, b.fade, s.hot, smooth(15, 30, b.r)); gl.uniform1f(q.gain, Math.min(7.5, 2.7 / st.ex) * mixN(.88, .62, smooth(.5, .9, s.hot))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        else if (b.k === 'planet') { const p = b.o, s = p.sun, pr = P.planet, q = pr.u, sd = s ? norm(sub(s.p, p.p)) : [.5, .6, .62], sc3 = s ? s.col : [1, .95, .9]; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pr.p); eye(pr); gl.uniform4fv(q.rect, b.rect); gl.uniform3f(q.ctr, c[0], c[1], c[2]); gl.uniform3fv(q.sunD, sd); { const lk = 1.3 * Math.pow(1 / st.ex, .84); gl.uniform3f(q.sunC, mixN(sc3[0], 1, .6) * lk, mixN(sc3[1], 1, .6) * lk, mixN(sc3[2], 1, .6) * lk); }
          { const v = norm(c); gl.uniform3f(q.shine, -v[0] * .06, -v[1] * .06, -v[2] * .06); } gl.uniform1f(q.sunS, s ? s.rad / dist(s.p, p.p) : .1); gl.uniform1f(q.rad, p.rad); gl.uniform1f(q.lit, 1); gl.uniformMatrix3fv(q.rot, false, spinOf(p)); gl.uniform3fv(q.c1, p.pal[0]); gl.uniform3fv(q.c2, p.pal[1]); gl.uniform3fv(q.c3, p.pal[2]); gl.uniform3fv(q.air, p.air); gl.uniform4f(q.A, p.k, p.seed, detail(b.r * dpr), p.ring); gl.uniform4f(q.B, st.tu, p.cities, p.frozen, p.bands); gl.uniform4f(q.C, p.clouds, p.sea, p.airK, b.fade);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        else if (b.k === 'hole') holeDraw(b);
        else if (b.k === 'thing') TH3.draw(b, { ex: st.ex, dpr, W, H, det: st.det, r: bas.r, u: bas.u, f: bas.f, tx: TH * W / H, ty: TH });
        else if (b.k === 'sat') { const sa = b.o, pr = P.sat, q = pr.u; let ns = null, nd = 1e9; for (const s of U.suns) if (s.d < nd) { nd = s.d; ns = s; } const sd = ns ? norm(sub(ns.p, sa.p)) : [.5, .6, .62]; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pr.p); eye(pr); gl.uniform4fv(q.rect, b.rect); gl.uniform3f(q.ctr, c[0], c[1], c[2]); gl.uniform3fv(q.sunD, sd); gl.uniform3f(q.sunC, 1.15, 1.08, .98); gl.uniform1f(q.rad, sa.rad); gl.uniformMatrix3fv(q.rot, false, spinM(sa.ax, sa.e1, sa.e2, .6 + sa.t * .05)); gl.uniform4f(q.A, st.tu, b.lamp, b.fade, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        if (hb) discDraw(b.o, -1); }
      extras(dt); if (st.models.length || np || st.found) songsDraw(bs, np);
      // 5. the lens and the exposure
      gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
      if (hot && !(st.rest && st.blOk && st.frames % 4)) { st.blOk = true; gl.useProgram(P.down.p); gl.uniform1i(P.down.u.src, 0); let src = hdrTex, sw = W, sh = H; BL.forEach((b, k) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(P.down.u.px, .5 / sw, .5 / sh); gl.uniform1f(P.down.u.th, k ? 0 : 1.5 / st.ex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); src = b.t; sw = b.w; sh = b.h; });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.up.p); gl.uniform1i(P.up.u.src, 0); for (let k = BL.length - 1; k > 0; k--) { const a = BL[k], b = BL[k - 1]; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(P.up.u.px, .5 / a.w, .5 / a.h); gl.uniform1f(P.up.u.k, .8); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(P.final.p); gl.bindTexture(gl.TEXTURE_2D, hdrTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, BL[0].t); gl.uniform1i(P.final.u.hdr, 0); gl.uniform1i(P.final.u.bloom, 1); gl.uniform1f(P.final.u.expo, st.ex); gl.uniform1f(P.final.u.t, st.t); gl.uniform1f(P.final.u.bk, hot ? .8 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null); if (window.clipPic) clipPic(cv, t);
      if (st.qOn) { gl.endQuery(tq.TIME_ELAPSED_EXT); st.qOn = false; } else if (st.q && gl.getQueryParameter(st.q, gl.QUERY_RESULT_AVAILABLE)) { const bad = gl.getParameter(tq.GPU_DISJOINT_EXT), ms = gl.getQueryParameter(st.q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(st.q); st.q = null; if (!bad && ms > 0 && ms < 500) { st.gpu = st.gpuN ? st.gpu * .75 + ms * .25 : ms; st.gpuN = (st.gpuN || 0) + 1; st.gpuSeen = true; if (!st.pin && st.t > 3) { if (ms > 16 && st.gpuN >= 2) level(ms); else if (st.gpuN >= 4 && st.gpu > 8.5 || st.gpuN >= 16) level(st.gpu); } } }
      // names: at most eight at once, and they never touch. Each asks for a place with a weight (near and big first, what you point at before all, albums quieter than artists); one that is showing keeps its place a little longer, so nothing flickers; none lies on a sun or a planet
      const put = (L, x, y, op) => { const oq = Math.round(op * 20) / 20; if (oq !== L.o) { L.o = oq; L.el.style.opacity = oq; } if (oq) L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; };
      if (st.front) { const Z = zone(), cands = [], hov = st.focus || st.hover, ho = hov && hov.o, over = (x, y, hw, own) => bodies.some(b => b.r > 9 && b.o !== own && b.k !== 'hole' && Math.abs(b.x - x) < b.r + hw && Math.abs(b.y - y) < b.r + 11);
      const room2 = st.at && st.at.k !== 'song' ? 20 : st.found || !st.at && U.all.length > 200 ? 18 : 11, vw = p => vpM[3] * p[0] + vpM[7] * p[1] + vpM[11] * p[2] + vpM[15], here = st.at ? st.at.o.host || st.at.o : null, inS = st.at && st.at.k === 'song';
      const ask = (L, x, y, op, sc, hw, own) => { const mine = ho && own === ho; if (op > .02 && x > Z.l + hw + 14 && x < Z.r - hw - 14 && y > Z.t + 12 && y < Z.b - 12 && !over(x, y, hw, own)) cands.push({ L, x, y, op: mine ? Math.max(op, .95) : op, sc: sc * (L.o > 0 ? 1.4 : 1) + (mine ? 100 : 0), hw }); else put(L, x, y, 0); };
      // the artists: which of them get a label is looked at a few times a second, where the labels stand in every picture
      const hs = S.hs, fk = st.ch / 2 / th; if ((st.frames & 7) === 0 || !st.hTop || st.at !== st.hAt) { st.hAt = st.at; const l = []; for (const h of U.all) { const w = hs[h.no * 3 + 2]; if (!(w > 0) || st.found && !h.hits) continue; const sun = h.kind === 'sun', far = sun ? 1 : smooth(15, 8, w); if (far <= 0 && !st.found && h !== nowSun) continue; l.push([(sun ? 1.7 : 1) * (1 + Math.log(1 + h.ids.length) + .35 * Math.sqrt(h.ids.length)) * (st.found ? 1 : far) / (1 + Math.max(0, w - st.ext * .25) * .16 * 7 / Math.max(7, st.ext)) + (h === here ? 50 : 0) + (h === nowSun ? 3 : 0), h]); } l.sort((a, b) => b[0] - a[0]); st.hTop = l.slice(0, 24); }
      for (const [sc2, h] of st.hTop) { const f = st.found && h.hits && st.found.size < S.n * .5 && h !== here ? h.name + ': ' + (h.hits.length === 1 ? o.title(h.hits[0]) : h.hits.length + ' songs') : h.name, L = label(st.hostL, h, f), w = hs[h.no * 3 + 2]; if (!L) continue; if (!(w > 0)) { put(L, 0, 0, 0); continue; } const k = fk / w, sun = h.kind === 'sun', y = hs[h.no * 3 + 1] - Math.min(st.ch * .3, h.rad * (sun ? 1.5 : 1.12) * k) - 15, op = clamp((w - h.rad * 2.2) / (h.rad * 2.4), 0, 1) * (inS ? h === here ? .7 : .45 : here && h !== here ? .62 : 1) * (sun || st.found ? 1 : mixN(.75, 1, smooth(14, 5, w))) * smooth(Math.max(75, st.ext * 2.8), Math.max(40, st.ext * 1.7), w); const hw = f.length * 5.9 + 8, k0 = cands.length; if (st.vis.some(b => b.r > 12 && (b.d < w || b.q.host === h && b.r > 20) && Math.abs(b.x - hs[h.no * 3]) < b.r + hw && Math.abs(b.y - y) < b.r + 10)) { put(L, 0, 0, 0); continue; } ask(L, st.found ? clamp(hs[h.no * 3], Z.l + hw + 16, Z.r - hw - 16) : hs[h.no * 3], y, op, sc2 * (here && h !== here && !st.found ? .3 : 1.5), hw, h); if (cands.length > k0 && (st.found || h === here)) cands[k0].y2 = hs[h.no * 3 + 1] + Math.max(h.rad * k * 1.1, 13) + 12; }
      for (const L of st.hostL) if (L.own && L.seen !== st.frames && L.o) put(L, 0, 0, 0);
      for (const L of st.consL) { const p = L.p, w = vw(p); if (st.linesOn && w > .5) { const x = st.cw / 2 + (vpM[0] * p[0] + vpM[4] * p[1] + vpM[8] * p[2] + vpM[12]) / w * st.cw / 2, y = st.ch / 2 - (vpM[1] * p[0] + vpM[5] * p[1] + vpM[9] * p[2] + vpM[13]) / w * st.ch / 2, op = clamp((w - 1) / 2, 0, 1) * clamp((60 - w) / 30, 0, 1) * .8; ask(L, x, y, op, 1.6 * op, L.el.textContent.length * 5.6 + 8, null); } else put(L, 0, 0, 0); }
      // a song's name stands under it, or over it where something else is in the way; where neither is free it has none. A thing at the side of a wide picture is drawn taller than in the middle: its name keeps clear of that too
      const big = st.vis.filter(b => b.r > 7), tall = v => { const a = (v.x - st.cw / 2) / fk, b = (v.y - st.ch / 2) / fk; return v.r * Math.sqrt(1 + b * b) * (v.R < v.d * .6 ? 1 / Math.sqrt(1 - (v.R / v.d) ** 2) : 1.25) * (1 + .06 * a * a); };
      const clear = (v, y, hw) => y > Z.t + 13 && y < Z.b - 13 && !big.some(b => b !== v && Math.abs(b.x - v.x) < b.r * .9 + hw && Math.abs(b.y - y) < b.r * .9 + 7), beneath = (v, hw, L) => { const h = tall(v) + 13, a = v.y + h, b = v.y - h, up = L.over ? [b, a] : [a, b]; for (let k = 0; k < 2; k++) if (clear(v, up[k], hw)) { if (k) L.over = !L.over; return up[k]; } return null; };
      // the songs here, the biggest in the window first; what was found before the others. The one that plays has a label of its own, which it never loses
      { const l = st.vis.filter(v => v.q.i !== st.now && (v.q.host === here && v.r > 2 || v.r > 14 || U.role[v.q.i] === 2 && here === U.hole)).sort((a, b) => b.r - a.r).slice(0, 60); for (const v of l) { const i = v.q.i, f = st.found ? st.found.has(i) : null, few = f && !many2(v.q.host); if (behind(v.x, v.y, v.d - v.R) || f === false && v.r < 20 || st.vis.some(b => b.d < v.d && b.r > 24 && Math.abs(b.x - v.x) < b.r && Math.abs(b.y - v.y - v.r) < b.r + 14)) continue; const L = label(st.pool, v.q, o.title(i)); if (!L) break; L.el.classList.toggle('hit', !!few); const own = hov && hov.k === 'song' && hov.i === i; const hw = L.text.length * 3.5 + 6, y = beneath(v, hw, L); if (y == null) { put(L, 0, 0, 0); continue; } ask(L, v.x, y, own ? 0 : few ? 1 : (U.cold[i] ? .8 : 1) * (inS ? .75 : 1), (few ? 30 : 1) + Math.min(v.r, 60) * .06, hw, null); }
        for (const L of st.pool) if (L.own && L.seen !== st.frames && L.o) put(L, 0, 0, 0);
        const L = st.nowL; if (np) { const t = o.title(st.now), v = st.vis.find(v => v.q.i === st.now); if (L.text !== t) { L.text = t; L.el.textContent = t; } if (v) { const r = Math.max(v.r * mixN(1.75, 1.08, smooth(30, 160, v.r)), 13, v.q.lane ? 20 * (1 - v.q.host.open) : 0); const tl = Math.max(r, tall(v)); let x = v.x, y = v.y + tl + 16, no = false; if (y > Z.b - 14) { y = v.y - tl - 14; no = y < Z.t + 14; } /* (it fills the window: then its name is in the bar below, and nowhere on the thing itself) */ x = clamp(x, Z.l + t.length * 3.6 + 16, Z.r - t.length * 3.6 - 16); cands.push({ L, x, y: clamp(y, Z.t + 14, Z.b - 14), op: no || behind(v.x, v.y, v.d - v.R) || hov && hov.k === 'song' && hov.i === st.now ? 0 : 1, sc: 1e3, hw: t.length * 3.6 + 8 }); } else put(L, 0, 0, 0); } else if (L) put(L, 0, 0, 0); }
      // the albums, on their orbits: where the line runs lowest and farthest out in the window
      { for (const v of st.laneP) { if (!v.l.name || v.l.host !== here || inS || v.l.al < 0) continue; let bx = 0, by = 0, bs2 = -1e9; const wide = v.l.name.length * 5.2 + 8, before = st.vis.filter(b => b.r > 9); for (let j = 0; j < v.p.length; j += 4) { const x = v.p[j], y = v.p[j + 1]; if (!(x > Z.l + 90 && x < Z.r - 90 && y > Z.t + 20 && y < Z.b - 24)) continue; const q = y * .8 + Math.abs(x - st.cw / 2) * (v.l.host.lanes.indexOf(v.l) & 1 ? .5 : -.1) - (v.l === st.laneOn && before.some(b => Math.abs(b.x - x) < b.r + wide && Math.abs(b.y - y) < b.r + 9) ? 1e5 : 0); if (q > bs2) { bs2 = q; bx = x; by = y; } } if (bs2 < -1e8 || v.l !== st.laneOn && before.some(b => Math.abs(b.x - bx) < b.r + wide && Math.abs(b.y - by) < b.r + 9)) continue; const L = label(st.laneL, v.l, v.l.name); if (!L) break; ask(L, bx, by + 1, .95 * smooth(.4, .8, v.l.host.open), v.l === st.laneOn || hov && hov.o === v.l ? 200 : 4, wide, v.l); }
        for (const L of st.laneL) if (L.own && L.seen !== st.frames && L.o) put(L, 0, 0, 0); }
      cands.sort((a, b) => b.sc - a.sc); { const ok = [], free = (c, y) => !ok.some(q => Math.abs(q.x - c.x) < q.hw + c.hw + 12 && Math.abs(q.y - y) < 21); for (const c of cands) { if (ok.length < room2 && (free(c, c.y) || c.y2 && free(c, c.y2) && (c.y = c.y2))) { ok.push(c); put(c.L, c.x, c.y, c.op); } else put(c.L, c.x, c.y, 0); } st.shown = ok.length; }
      if (!st.down && st.mx >= 0 && !st.focus && (st.frames & 3) === 0) st.hover = pick(st.mx, st.my) || beside(st.mx, st.my);
      show(st.focus || st.hover); }
      if (!st.seen1 && S && stage > 6) { st.seen1 = t; if (o.first) o.first(); }
      // one small picture of the whole sky is kept: the next time it stands there from the first moment, until the graphics card is ready
      if (o.keep && !st.kept && st.seen1 && t - st.seen1 > 5000 && !st.at && !cam.ref && !st.down && !st.found && dist(cam.p, home().p) < 1.5) { st.kept = true; try { const c = document.createElement('canvas'); c.width = 720; c.height = Math.max(2, Math.round(720 * H / W)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, c.width, c.height); c.toBlob(b => { if (b && !st.dead) o.keep(b); }, 'image/jpeg', .72); } catch (e) { /* no picture then */ } }
      { /* how fast the quickest thing in the window moves, in points a second: a planet's face, a song on its way. Few pictures are enough only where nobody can see the steps between them */ let q = 0; if (!calm) { for (const b of bodies) if (b.k === 'planet' || b.k === 'sun') q = Math.max(q, b.r * TAU / b.o.spin); for (const v of st.vis) if (v.r > 1 && v.q.lane) q = Math.max(q, v.r / v.R * v.q.lane.a * TAU / v.q.lane.T, v.r * .1); } st.flow = q; }
      st.rest = st.still > 1.2 && st.flow < 5 && !(bs && bs.playing) && !st.wave && !st.down && !held.size && st.mixT >= 1 && !(st.sat && st.sat.on) && !bodies.some(b => b.k === 'thing' && b.rpx > 40) && performance.now() - (st.mvAt || 0) > 1500 && !(SG && st.models.length && SG.busy());
      if (!st.playing && !st.bench && performance.now() - Math.max(st.idle, st.woke || 0, st.mvAt || 0) > 90000) st.nap = true;
      if (!st.rest && gap < 16 && dt > 0 && dt < .05) { st.miss += ((dt * 1000 > st.due * 1.25 ? 1 : 0) - st.miss) * .02; st.slowN = (st.slowN || 0) + 1; st.slowT = (st.slowT || 0) + dt; if (st.slowT > 1) { const per = st.per = st.slowT / st.slowN; if (per * 1000 > Math.max(21, st.due * 1.25) && st.t > 3 && !st.pin && (!st.gpuSeen || st.gpuN < 2 || st.gpu > 3)) level(99); st.slowN = st.slowT = 0; } }
      st.ms += (performance.now() - t0 - st.ms) * .05;
    }
    function wave() { if (!S || st.now < 0) return; st.wave = { c: posOf(st.now, [0, 0, 0]), t0: st.t }; const s = S.U.hostOf[st.now]; if (s && s.kind === 'sun') s.flare = st.t; }
    // a song played for the first time: its lights go on
    function lit(i) { if (!S || i < 0 || i >= S.n || !S.U.cold[i]) return; S.U.cold[i] = 0; (st.lamps || (st.lamps = new Set())).add(i); wake(); }
    // the light an artist's songs get from the dust round them, from six sides
    function ambOf(h) { if (h.amb) return h.amb; const A = new Float32Array(18), out = new Float32Array(18), pf = S.puffs; for (let i = 0; i < pf.length; i += 8) { const x = pf[i] - h.p[0], y = pf[i + 1] - h.p[1], z = pf[i + 2] - h.p[2], d = Math.hypot(x, y, z) || 1e-3, w = pf[i + 3], om = Math.min(1, w * w / (d * d) * .5) * pf[i + 7]; if (om < 1e-3) continue; const e = d < w ? .5 * (1 - d / w) : 0; for (let k = 0; k < 6; k++) { const c1 = [x, y, z][k >> 1] / d * (k & 1 ? -1 : 1), q = om * (Math.max(0, c1) ** 1.5 + e); for (let j = 0; j < 3; j++) A[k * 3 + j] += pf[i + 4 + j] * q; } }
      for (let k = 0; k < 6; k++) { const m = Math.max(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]) + 1e-4, g = m * 1.5 / (1 + 1.5 * m) * .5 + .3; for (let j = 0; j < 3; j++) out[k * 3 + j] = Math.pow(mixN(A[k * 3 + j] / m, [.62, .72, 1][j], .3) * g, 2.2) * 2.3; } return h.amb = out; }
    // and a little of it from where you are, so the side of a song that is turned to you never drowns in its own night
    function fillOf(h) { if (h.fillAt === st.frames) return h.fill; h.fillAt = st.frames; const a = ambOf(h), f = h.fill || (h.fill = new Float32Array(18)), v = norm(sub(cam.p, h.p)), g = h.kind === 'sun' ? .62 : .16; for (let k = 0; k < 6; k++) { const e = Math.max(0, v[k >> 1] * (k & 1 ? -1 : 1)); for (let j = 0; j < 3; j++) f[k * 3 + j] = a[k * 3 + j] + e * g * [1, .95, .92][j]; } return f; }
    /* How a song hangs in space: ships go nose first, houses stand on their orbit a little askew, rocks tumble. */
    const turnBy = (v, ax, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(ax, v), d = dot(ax, v) * (1 - c); return [0, 1, 2].map(k => v[k] * c + x[k] * s + ax[k] * d); };
    function frameOfSong(q) {
      const i = q.i, U = S.U, r = U.role[i], K = SkySongs.KINDS[q.type], t = st.tu; let X, Y; if (r === 1) { songAt(q, t, tmp2); X = wayT.slice(); Y = q.lane.n; } else if (r === 3) { X = norm(U.comets[U.slot[i]].v); Y = norm(cross(X, [.2, 1, .1])); } else { X = norm(cross([0, 1, 0], sub(q.p, U.hole.p))); Y = U.hole.ax; }
      if (q.type === 'rock' || q.type === 'crystal' || q.type === 'ice') { const a = q.yaw + t * .1 * q.own; X = turnBy(X, q.tum, a); Y = turnBy(Y, q.tum, a); { /* and it nods as it tumbles: nothing out there is round */ const w = .22 * Math.sin(t * .13 * q.own + q.yaw * 3), v = norm(cross(q.tum, [.3, 1, .2])); X = turnBy(X, v, w); Y = turnBy(Y, v, w); } }
      else if (K.fly) { /* a hand is at the helm: it leans, looks a little left and right, and lifts its nose */ const b = q.yaw * 5, w = t * q.own, side = cross(X, Y); X = turnBy(X, Y, .05 * Math.sin(w * .19 + b) + .025 * Math.sin(w * .47 + b * 2)); X = turnBy(X, side, .035 * Math.sin(w * .23 + b * 3)); Y = turnBy(Y, X, q.tip * .7 + .16 * Math.sin(w * .16 + b) + .05 * Math.sin(w * .41 + b * 2)); }
      else { /* a house turns slowly, each at its own pace, and sways like something with weight */ const b = q.yaw * 5, w = t * q.own, side = cross(X, Y); X = turnBy(X, Y, q.yaw + w * .034 * (q.id & 1 ? 1 : -1)); Y = turnBy(Y, X, q.tip * .5 + .045 * Math.sin(w * .15 + b) + .02 * Math.sin(w * .37 + b * 2)); Y = turnBy(Y, side, .035 * Math.sin(w * .12 + b * 3)); }
      const Z = norm(cross(X, Y)); return [X, cross(Z, X), Z]; }
    function modelOf(v) {
      const q = v.q, i = q.i, U = S.U, h = q.host, r = U.role[i], K = SkySongs.KINDS[q.type], [X, Y, Z] = frameOfSong(q), s = r === 2 ? null : sunFor(h), sd = s ? norm(sub(s.p, q.p)) : [.45, .6, .66], sc3 = s ? s.col : [1, .92, .84], me = i === st.now, kk = h.kind === 'sun' && r !== 2 ? 5 : 3.2; q.pl += ((me && st.playing ? 1 : me ? .35 : 0) - q.pl) * .06;
      return { x: v.x, y: v.y, d: v.d, id: (S.data.id ? S.data.id[i] : i) + q.type, i, kind: q.type, seed: q.seed, tint: q.tint, c: v.c, ex: X, ay: Y, ez: Z, rad: v.R, px: v.r, sunD: sd, sunC: [mixN(sc3[0], 1, .5) * kk, mixN(sc3[1], 1, .5) * kk, mixN(sc3[2], 1, .5) * kk], hostP: r === 2 ? sub(U.hole.p, cam.p) : sub(h.p, cam.p), hostR: r === 2 ? U.hole.rs : h.rad, hostC: h.kind === 'sun' ? h.col : r === 2 ? [.5, .3, .15] : h.col.map(c => c * .5), sunHost: h.kind === 'sun' && r !== 2, amb: fillOf(h), on: U.cold[i] && !me ? .04 : Math.max(U.lamp[i], me ? 1 : 0), pl: q.pl, push: K.fly ? me ? .85 + .4 * st.pulse : .55 : 0 };
    }
    // how a sun or a planet stands right now: turned round its own axis, and the axis itself goes round slowly, as a top's does
    const spinOf = h => { let a = h.ring ? h.ax : h.sx, e = h.ring ? h.ex : h.s1, f = h.ring ? h.ez : h.s2; if (h.sway && !calm) { const w = st.tu / h.swayT * TAU + h.seed, x = Math.cos(w) * h.sway, y = Math.sin(w) * h.sway; a = norm([0, 1, 2].map(k => h.sx[k] + h.s1[k] * x + h.s2[k] * y)); e = norm(cross(a, h.s2)); f = cross(a, e); } return spinM(a, e, f, st.tu / h.spin * TAU); };
    // what stands before other things: the biggest balls in the window, and the odd places as a rough ball
    const hidA = new Float32Array(40), hides = q => { let n = 0; for (const b of st.bodies.filter(b => b.r > 5 && /sun|planet|thing|hole/.test(b.k)).sort((a, b) => b.r - a.r).slice(0, 10)) { hidA.set([b.c[0], b.c[1], b.c[2], b.k === 'thing' ? b.o.rad * .62 : b.k === 'hole' ? b.o.rs * 1.1 : b.o.rad], n * 4); n++; } if (n) gl.uniform4fv(q['Bl[0]'] || q.Bl, hidA); gl.uniform1i(q.nB, n); };
    const behind = (x, y, d) => st.bodies.some(b => b.d < d && b.r > 5 && b.k !== 'sat' && Math.hypot(b.x - x, b.y - y) < b.r * (b.k === 'thing' ? .75 : .98));
    // the songs in layers: whatever is farther away than something big it lies behind is painted before that, so nothing shines through what stands before it
    const beatOf = bs => { st.mu.kick = bs && bs.playing ? st.pulse : 0; st.mu.bass = bs && bs.playing ? bs.bass == null ? st.pulse * .8 : bs.bass : 0; st.mu.loud = bs && bs.playing ? bs.level == null ? .5 : bs.level : 0; };
    let part2 = 0; const songLayer = list => { if (!list.length || !SG.ok()) return; SG.draw(list, { more: part2++ > 0, all: st.models, r: bas.r, u: bas.u, f: bas.f, tx: TH * W / H, ty: TH, W, H, dpr, ex: st.ex, det: st.det, T: st.tu, mu: st.mu, balls: st.bodies.filter(b => (b.k === 'sun' || b.k === 'planet') && b.r > 1.5).map(b => ({ c: b.c, rad: b.o.rad })) }); };
    const layerFor = b => { if (!st.todo || !st.todo.length || b.k === 'sat' || b.k === 'thing' && b.r < 4) return; const w = b.k === 'planet' ? b.r * (b.o.ring || 0) /* (the ball itself hides them anyway: their picture knows how deep it is) */ : b.k === 'hole' ? b.r * 6 : b.k === 'thing' ? b.r * 1.5 : 0, back = w ? st.todo.filter(t => t.d > b.d && Math.hypot(t.x - b.x, t.y - b.y) < w + t.px * 1.3) : []; if (!back.length) return; const s2 = new Set(back); st.todo = st.todo.filter(t => !s2.has(t)); songLayer(back); gl.bindVertexArray(vFull); };
    // the songs, and the rings of light round the one that plays and round what was found: first the half of a ring that lies behind, then the songs, then the half before them
    const many2 = h => h && h.hits && (h.hits.length > 16 || h.hits.length > 5 && h.hits.length > h.songs.length * .6);   // so much of an artist was found that rings round every song would only be a tangle: there what was not found steps back, and that says it
    const ringOf = (p, A, B, rad, mode, side, k, prog, tint) => { const q = P.ring.u; gl.uniform3fv(q.ctr, p); gl.uniform3fv(q.A, A); gl.uniform3fv(q.B, B); gl.uniform1f(q.rad, rad); gl.uniform4f(q.M, mode, st.t % 3600, calm ? .3 : st.pulse, prog); gl.uniform1f(q.side, side); gl.uniform1f(q.k, k * Math.pow(1 / st.ex, .75)); gl.uniform3fv(q.tint, tint); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    function songsDraw(bs, np) {
      const U = S.U, hd = np ? st.vis.find(v => v.q.i === st.now) : null, L = [], tint = accent.map(c => mixN(c * c, 1, .12)); 
      if (hd) { const q = hd.q, foc = st.ch / 2 / TH / Math.max(.001, dot(hd.c, bas.f)), shut = q.lane ? 1 - q.host.open : 0, px = Math.max(hd.r, 6.5, shut * Math.max(12, q.host.rad * foc * 1.8)), R = px / foc, flat = smooth(9, 22, hd.r), n0 = q.lane ? q.lane.n : [0, 1, 0], vd = norm(hd.c), N = norm([0, 1, 2].map(k => mixN(-vd[k], n0[k] * (dot(n0, vd) > 0 ? -1 : 1), flat * .86))), A = norm(cross(q.lane ? wayOf(q) : bas.r, N)), B = cross(N, A); L.push([hd.c, A, B, R, 0, o.part ? clamp(o.part() || 0, 0, 1) : 0, mixN(.95 + .75 * shut, .42, smooth(50, 220, hd.r))]); }
      if (st.found && st.found.size < S.n * .9) { let left = 40; for (const h of U.all) if (h.hits && left-- > 0 && h.open < .3) { const j = h.no * 3, w = S.hs[j + 2]; if (!(w > 0)) continue; const c = sub(h.p, cam.p), foc = st.ch / 2 / TH / Math.max(.001, dot(c, bas.f)); L.push([c, bas.r, bas.u, Math.max(h.rad * 1.2, 7 / foc), 1, 0, .5 * (1 - h.open / .3)]); } for (const v of st.vis) if (left-- > 0 && st.found.has(v.q.i) && v.q.i !== st.now && !many2(v.q.host)) { const foc = st.ch / 2 / TH / Math.max(.001, dot(v.c, bas.f)); L.push([v.c, bas.r, bas.u, Math.max(v.R, 6 / foc), 1, 0, .62]); } }
      const go = side => { if (!L.length) return; gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.ring.p); gl.bindVertexArray(vFull); vpR.set(vpM); for (let c = 0; c < 4; c++) vpR[12 + c] = vpM[c] * cam.p[0] + vpM[4 + c] * cam.p[1] + vpM[8 + c] * cam.p[2] + vpM[12 + c]; gl.uniformMatrix4fv(P.ring.u.vp, false, vpR); gl.uniform3fv(P.ring.u.F, bas.f); hides(P.ring.u); for (const [c, A, B, R, mode, prog, k] of L) if (mode === 0 || side < 0) ringOf(c, A, B, R, mode, mode ? 0 : side, k, prog, mode ? [.75, .85, 1] : tint); };
      // what is nearer than the song that plays and lies over its rings comes after them
      const mine = hd ? st.todo.filter(t => t.i !== st.now && t.d < hd.d && Math.hypot(t.x - hd.x, t.y - hd.y) < Math.max(hd.r, 6.5) * 3.6 + t.px) : [], over = new Set(mine); go(1); songLayer(over.size ? st.todo.filter(t => !over.has(t)) : st.todo); go(-1); songLayer(mine); st.todo = [];
    }
    const eyeVp = u => { vpR.set(vpM); for (let c = 0; c < 4; c++) vpR[12 + c] = vpM[c] * cam.p[0] + vpM[4 + c] * cam.p[1] + vpM[8 + c] * cam.p[2] + vpM[12 + c]; gl.uniformMatrix4fv(u, false, vpR); };
    // what there is at every distance from an artist: the dust, the roads the albums have swept, their colours, and a bright hem on both sides of each road
    function laneTex(h) {
      let d = discs.get(h); const hov = st.focus || st.hover, on = hov && hov.k === 'lane' && hov.o.host === h ? hov.o : st.laneOn && st.laneOn.host === h ? st.laneOn : null; if (d && d.on === on) { d.used = st.frames; return d; }
      if (!d) { if (discs.size > 17) { let old = null; for (const e of discs) if (!old || e[1].used < old[1].used) old = e; gl.deleteTexture(old[1].t); discs.delete(old[0]); } d = { t: gl.createTexture(), R: h.ext * 1.2 + .02 }; discs.set(h, d); for (const l of h.lanes) if (!l.col) { const c = [0, 0, 0]; for (const i of l.ids) { const q = S.U.orb[i]; if (q) for (let k = 0; k < 3; k++) c[k] += q.tint[k] / 255 / l.ids.length; } const v = toHsv(c); l.col = hsv(v[0], clamp(v[1] * 1.5, .25, .8), 1); } }
      d.on = on; d.used = st.frames; const n = 512, a = new Uint8Array(n * 4), R = rng(h.id ^ 77), in0 = h.rad * (h.kind === 'sun' ? 1.55 : Math.max(1.3, (h.ring || 0) + .08)), gap = h.lanes.length > 1 ? h.lanes[1].a - h.lanes[0].a : .07, groove = Array.from({ length: 26 }, () => [mixN(in0, d.R, R()), .004 + .02 * R(), R() * .8 - .35]), own = h.kind === 'sun' ? h.col : mix3(h.col, [1, 1, 1], .4);
      for (let i = 0; i < n; i++) { const r = (i + .5) / n * d.R; let k = smooth(in0, in0 + h.rad * .9, r) * smooth(d.R, h.ext * .9, r), w = .9, c = [own[0] * w, own[1] * w, own[2] * w], glow = 0; for (const [g, b, s] of groove) k *= 1 + s * Math.exp(-(((r - g) / b) ** 2));
        for (const l of h.lanes) { const q = (r - l.a) / gap, near = Math.exp(-q * q * 1.1); for (let j = 0; j < 3; j++) c[j] += l.col[j] * near * (l === on ? 7 : 2.6); w += near * (l === on ? 7 : 2.6); k *= 1 - .86 * Math.exp(-((q / .2) ** 4)); glow += (l === on ? 1.7 : .34) * Math.exp(-(((Math.abs(q) - .3) / .1) ** 2)); if (l === on) glow += 1.1 * Math.exp(-((q / .5) ** 2)); }
        if (on) k *= .34 + 2.1 * Math.exp(-(((r - on.a) / gap / .62) ** 4)); k = clamp(k * .52 * (1 + glow), 0, 1); for (let j = 0; j < 3; j++) a[i * 4 + j] = 255 * clamp(c[j] / w, 0, 1); a[i * 4 + 3] = 255 * k; }
      gl.bindTexture(gl.TEXTURE_2D, d.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return d;
    }
    function discDraw(h, side) {
      if (!(up.disc > 0) || !h.lanes.length || h.open < .02 && !(h.near > .02)) return; const k = Math.max(h.open * smooth(h.ext * 9, h.ext * 5, h.d), h.near || 0) * up.disc * (st.found && !h.hits ? .35 : 1) * (st.at && st.at.k === 'song' ? .85 : 1); if (k < .01) return; const pr = P.disc, q = pr.u; gl.activeTexture(gl.TEXTURE0); const d = laneTex(h);
      if (!chance) { const R = rng(4411), a = new Uint8Array(256 * 256 * 4), f = new Float32Array(65536);
        for (let ch = 0; ch < 3; ch++) { f.fill(0); let sum = 0; for (let o2 = 0, w = 1; o2 < 5; o2++, w *= .56) { const m = 8 << o2, g = Float32Array.from({ length: m * m }, R), q = 256 / m; sum += w; for (let y = 0; y < 256; y++) { const v = y / q, y0 = v | 0, fy = v - y0, sy = fy * fy * (3 - 2 * fy), a0 = y0 * m, a1 = (y0 + 1) % m * m; for (let x = 0; x < 256; x++) { const u = x / q, x0 = u | 0, fx = u - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % m; f[y * 256 + x] += w * mixN(mixN(g[a0 + x0], g[a0 + x1], sx), mixN(g[a1 + x0], g[a1 + x1], sx), sy); } } } for (let i = 0; i < 65536; i++) a[i * 4 + ch] = 255 * clamp((f[i] / sum - .5) * 1.9 + .5, 0, 1); }
        for (let i = 3; i < a.length; i += 4) a[i] = R() * 256; chance = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, chance); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
      const c = sub(h.p, cam.p), sun = h.kind === 'sun', e = sun ? 1 : 1 - (1 - h.open) ** 3; gl.useProgram(pr.p); gl.bindVertexArray(vFull); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); eyeVp(q.vp); gl.bindTexture(gl.TEXTURE_2D, d.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chance); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(q.lane, 0); gl.uniform1i(q.chance, 1);
      const far = norm(sub(c, h.ax.map(x => x * dot(c, h.ax)))), L = sun ? [0, 0, 1] : h.sun ? norm(sub(h.sun.p, h.p)) : [.5, .6, .62], lc = sun ? h.col : h.sun ? h.sun.col : [1, .95, .9]; gl.uniform3fv(q.ctr, c); gl.uniform3fv(q.A, h.e1); gl.uniform3fv(q.B, h.e2); gl.uniform3fv(q.N, h.ax); gl.uniform3fv(q.F, far); gl.uniform3fv(q.Ld, L); gl.uniform3f(q.col, mixN(lc[0], 1, .35), mixN(lc[1], 1, .35), mixN(lc[2], 1, .35));
      gl.uniform1f(q.rad, d.R * e); gl.uniform1f(q.ball, sun ? 0 : h.rad); gl.uniform4f(q.M, side, st.tu % 36000, k, h.rad); gl.uniform1f(q.gain, (sun ? .5 : .62) * Math.pow(1 / st.ex, .8) * (h === (S.U.hostOf[st.now] || 0) ? 1 + .25 * st.pulse : 1)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const vpR = new Float32Array(16), wayOf = q => { songAt(q, st.tu, tmp2); return wayT.slice(); };
    let far2 = null, lines2 = null, holeDraw = null, extras = null, orbits = null, consB = null, vCons = null, nCons = 0, farOrbits = null, farB2 = null, vFarO = null, nFarO = 0;
    // the far galaxies: a handful, away from the band the music lies in, each with its own tilt, each turning
    // a system's orbits: hair-thin circles of dust, one for every album. The one the playing song is on shows in light how far the song has come; the one under the mouse stands out
    { let orbB = null, vOrb = null, rows = new Float32Array(16 * 96 * 10); const N = 96;
      // behind every song a tail of light on its road, longer where it goes fast: one sees at once what moves, and which way
      const TK = 14, tailA = new Float32Array(160 * TK * 10), tailB = buf(tailA, gl.DYNAMIC_DRAW), vTail = vao([seg, [0, 2, 0, 0]], [tailB, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]), tp = [0, 0, 0];
      const tails = (h, k, mine) => { let n = 0; const e = 1 - (1 - h.open) ** 3, len = clamp(h.ext * .34, .06, .24), list = st.vis.filter(v => v.q.host === h && v.q.lane && v.r > .7).sort((a, b) => b.r - a.r).slice(0, 160); for (const v of list) { const q = v.q, l = q.lane, me = q.i === st.now, dT = len * (me ? 1.6 : 1) / (l.a * TAU) * l.T, dim = (st.found && !st.found.has(q.i) ? .2 : 1) * e; let x0 = 0, y0 = 0, z0 = 0;
          for (let j = 0; j <= TK; j++) { const u = j / TK, w = (1 - u) ** 2.2 * k * (me ? 1.1 : .62) * dim * (j ? 1 : .6); songAt(q, st.tu - dT * u * (.35 + .65 * u), tp); const x = tp[0], y = tp[1], z = tp[2]; if (j) { const b = n++ * 10; tailA[b] = x0; tailA[b + 1] = y0; tailA[b + 2] = z0; tailA[b + 4] = x; tailA[b + 5] = y; tailA[b + 6] = z; tailA[b + 8] = j > 1 ? tailA[b - 1] : k * (me ? 1.1 : .62) * dim; tailA[b + 9] = w; } x0 = x; y0 = y; z0 = z; } }
        if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, tailB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tailA, 0, n * 10); const t = h.kind === 'sun' ? h.col : [.8, .9, 1]; gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.vp, false, vpM); gl.uniform2f(P.line.u.res, W / 2, H / 2); gl.uniform1f(P.line.u.w, 1.5 * dpr); gl.uniform1f(P.line.u.nf, .012); gl.uniform3f(P.line.u.tint, mixN(t[0], 1, .4), mixN(t[1], 1, .4), mixN(t[2], 1, .4)); gl.uniform1f(P.line.u.dash, 0); gl.uniform1f(P.line.u.t, 0); gl.bindVertexArray(vTail); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      orbits = () => { st.laneP = []; const hov = st.focus || st.hover, part = o.part && st.now >= 0 ? clamp(o.part() || 0, 0, 1) : 0; for (const h of st.openL) { if (h.open < .05 || !h.lanes.length) continue; const k = h.open * smooth(h.ext * 5.5, h.ext * 2.8, h.d) * Math.pow(1 / st.ex, .7); if (k < .01) continue; const need = h.lanes.length * N * 10; if (rows.length < need) { rows = new Float32Array(need); if (orbB) { unbuf(orbB); gl.deleteVertexArray(vOrb); orbB = null; } } let n = 0; const e = 1 - (1 - h.open) ** 3, mine = st.at && (st.at.o === h || st.at.o.host === h);
          for (const l of h.lanes) { const q = st.now >= 0 && S.U.orb[st.now], me = q && q.lane === l, th0 = me ? q.ph + st.tu / l.T * TAU : 0, on = hov && hov.k === 'lane' && hov.o === l || st.laneOn === l, P2 = mine ? new Float32Array(N * 2 + 2) : null, a = (me ? l.a + q.dr : l.a) * e; let x0 = 0, y0 = 0, z0 = 0;
            for (let j = 0; j <= N; j++) { const u = j / N, an = th0 - u * TAU, c = Math.cos(an) * a, s = Math.sin(an) * a, dy = me ? q.dy * e : 0, x = h.p[0] + l.e1[0] * c + l.e2[0] * s + l.n[0] * dy, y = h.p[1] + l.e1[1] * c + l.e2[1] * s + l.n[1] * dy, z = h.p[2] + l.e1[2] * c + l.e2[2] * s + l.n[2] * dy;
              if (P2) { const w = vpM[3] * x + vpM[7] * y + vpM[11] * z + vpM[15]; if (w > .01) { P2[j * 2] = st.cw / 2 * (1 + (vpM[0] * x + vpM[4] * y + vpM[8] * z + vpM[12]) / w); P2[j * 2 + 1] = st.ch / 2 * (1 - (vpM[1] * x + vpM[5] * y + vpM[9] * z + vpM[13]) / w); } else P2[j * 2] = P2[j * 2 + 1] = NaN; }
              if (j) { const b = n++ * 10, g = .5 + .9 * (Math.abs(Math.sin(l.a * 977 + j * 13.7) * 43758.5453) % 1), v = k * (on ? .5 : .07 * g) * (l.al < 0 ? .6 : 1), lit2 = me ? (u <= part ? .95 : .1) * k * (st.at && st.at.o === q ? .3 : .8) : 0; rows[b] = x0; rows[b + 1] = y0; rows[b + 2] = z0; rows[b + 3] = 0; rows[b + 4] = x; rows[b + 5] = y; rows[b + 6] = z; rows[b + 7] = 0; rows[b + 8] = rows[b + 9] = v + lit2; } x0 = x; y0 = y; z0 = z; } if (P2) st.laneP.push({ l, p: P2 }); }
          if (!orbB) { orbB = buf(rows, gl.DYNAMIC_DRAW); vOrb = vao([seg, [0, 2, 0, 0]], [orbB, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]); } else { gl.bindBuffer(gl.ARRAY_BUFFER, orbB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rows, 0, n * 10); }
          const t = h.kind === 'sun' ? h.col : [.8, .88, 1]; tails(h, k, mine); gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.vp, false, vpM); gl.uniform2f(P.line.u.res, W / 2, H / 2); gl.uniform1f(P.line.u.w, .95 * dpr); gl.uniform1f(P.line.u.nf, .012); gl.uniform3f(P.line.u.tint, mixN(t[0], 1, .55), mixN(t[1], 1, .55), mixN(t[2], 1, .55)); gl.uniform1f(P.line.u.dash, 0); gl.uniform1f(P.line.u.t, 0); gl.bindVertexArray(vOrb); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } }; }
    // from farther away the orbits stand still: every artist's circles as one drawing, that fades in where the living ones have closed
    farOrbits = () => { if (st.farOf !== S || st.farMix !== st.mixT) { st.farOf = S; st.farMix = st.mixT; const v = [], M = 44, sun = S.U.suns.length; for (const h of S.U.all.length > 900 ? S.U.suns : S.U.all) { const L = h.lanes, few = L.length > 5 ? [L[0], L[L.length >> 1], L[L.length - 1]] : sun > 80 ? L.slice(-2) : L; for (const l of few) for (let j = 0, x0, y0, z0; j <= M; j++) { const a = j / M * TAU, c = Math.cos(a) * l.a, s = Math.sin(a) * l.a, x = h.p[0] + l.e1[0] * c + l.e2[0] * s, y = h.p[1] + l.e1[1] * c + l.e2[1] * s, z = h.p[2] + l.e1[2] * c + l.e2[2] * s; if (j) v.push(x0, y0, z0, 0, x, y, z, 0, h.kind === 'sun' ? .13 : .06, h.kind === 'sun' ? .13 : .06); x0 = x; y0 = y; z0 = z; } } if (farB2) { unbuf(farB2); gl.deleteVertexArray(vFarO); } nFarO = v.length / 10; farB2 = nFarO ? buf(new Float32Array(v)) : null; if (nFarO) vFarO = vao([seg, [0, 2, 0, 0]], [farB2, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]); }
      if (!nFarO || st.mixT < 1) return; const u = P.line.u, k = (st.found ? .35 : 1) * Math.pow(1 / st.ex, .7); gl.useProgram(P.line.p); gl.uniformMatrix4fv(u.vp, false, vpM); gl.uniform2f(u.res, W / 2, H / 2); gl.uniform1f(u.w, .9 * dpr); gl.uniform1f(u.nf, 1.1); gl.uniform3f(u.tint, .78 * k, .86 * k, k); gl.uniform1f(u.dash, 0); gl.uniform1f(u.t, 0); gl.bindVertexArray(vFarO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nFarO); };
    const GAL = (() => { const R = rng(515), out = []; for (let k = 0; k < 18; k++) { const y = k < 6 ? [-.5, .46, .1, -.14, .74, -.8][k] + .1 * (R() - .5) : (k % 2 ? 1 : -1) * (.2 + .7 * R()), a = k < 6 ? k * 1.05 + .5 * R() : R() * TAU, s = Math.sqrt(1 - y * y), c = [s * Math.cos(a), y, s * Math.sin(a)], n = norm([c[0] + gauss(R) * .9, c[1] + gauss(R) * .9, c[2] + gauss(R) * .9]), e1 = norm(cross(n, [.3, 1, .2])), warm = R(); out.push({ c, n, e1, e2: cross(n, e1), size: k < 6 ? .04 + .04 * R() : .011 + .034 * R() * R(), wind: (2.2 + 2.5 * R()) * (R() < .5 ? -1 : 1), seed: R() * 50, lum: .1 + .16 * R(), c1: [1, .82 + .1 * warm, .6 + .2 * warm], c2: [.62 + .2 * warm, .74, 1], spin: .004 + .006 * R() }); } return out; })();
    far2 = () => { const pr = P.gal, q = pr.u; gl.useProgram(pr.p); eye(pr); gl.bindVertexArray(vFull); for (const g of GAL) { const z = dot(g.c, bas.f); if (z < .2) continue; const x = dot(g.c, bas.r) / (z * TH * W / H), y = dot(g.c, bas.u) / (z * TH), hx = g.size * 1.7 / (z * TH * W / H), hy = g.size * 1.7 / (z * TH); if (Math.abs(x) - hx > 1 || Math.abs(y) - hy > 1) continue;
      gl.uniform4f(q.rect, x, y, hx, hy); gl.uniform3fv(q.c, g.c); gl.uniform3fv(q.e1, g.e1); gl.uniform3fv(q.e2, g.e2); gl.uniform3fv(q.nrm, g.n); gl.uniform3fv(q.c1, g.c1); gl.uniform3fv(q.c2, g.c2); gl.uniform4f(q.A, g.size, g.wind, g.seed, g.lum * up.gal * Math.pow(1 / st.ex, .75)); gl.uniform4f(q.B, st.tu * g.spin * Math.sign(g.wind), 0, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
    // the black hole needs the picture behind it: a copy of what is painted so far
    // light that passes the hole comes from up to a quarter of the window away: the copy of the sky behind it must reach that far, or the hole wears a dark halo
    holeDraw = b => { const h = b.o, pr = P.hole, q = pr.u; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb2); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, copyTex, 0); { const m = 1.45, bend = .4 / TH, mx = b.rect[2] * m + bend * H / W, my = b.rect[3] * m + bend, x0 = clamp(Math.floor((b.rect[0] - mx + 1) * W / 2), 0, W), x1 = clamp(Math.ceil((b.rect[0] + mx + 1) * W / 2), 0, W), y0 = clamp(Math.floor((b.rect[1] - my + 1) * H / 2), 0, H), y1 = clamp(Math.ceil((b.rect[1] + my + 1) * H / 2), 0, H); if (x1 > x0 && y1 > y0) gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pr.p); eye(pr); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, copyTex); gl.uniform1i(q.bg, 0); gl.uniform4fv(q.rect, b.rect); gl.uniform3f(q.ctr, b.c[0], b.c[1], b.c[2]); gl.uniform1f(q.rs, h.rs); gl.uniformMatrix3fv(q.rot, false, spinM(h.ax, h.e1, h.e2, 0)); gl.uniform4f(q.A, st.tu, b.fade, Math.exp(-Math.max(0, st.tu - h.gulp) / 1.3), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const ribbon = (() => { const a = []; for (let k = 0; k <= 20; k++) a.push(k / 20, -1, k / 20, 1); return buf(new Float32Array(a)); })(), vRib = vao([ribbon, [0, 2, 0, 0]]);
    const sideOn = (p, dir, bd, b, L) => { let m = 1; for (const u of [0, .35, .7, 1]) { const at = [0, 1, 2].map(k => p[k] + (dir[k] * u + bd[k] * b * u * u) * L - cam.p[k]), t = norm([0, 1, 2].map(k => dir[k] + 2 * bd[k] * b * u)); m = Math.min(m, len(cross(norm(at), t))); } return smooth(.1, .42, m); };
    extras = dt => { const U = S.U;
      if (U.comets.length && up.comet > 0) { const pr = P.comet, q = pr.u; gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pr.p); gl.bindVertexArray(vRib); gl.uniformMatrix4fv(q.vp, false, vpM); gl.uniform2f(q.res, W / 2, H / 2); gl.uniform1f(q.foc, H / 2 / TH); gl.uniform1f(q.t, st.tu); gl.uniform3fv(q.cam, cam.p); hides(q);
        for (const c of U.comets) { const sp = c.sun ? c.sun.p : c.f, out = sub(c.p, sp), ds = len(out), dc = dist(c.p, cam.p); if (dc > 22) continue; const dir = norm(out), near = clamp(1.2 / (ds + .4), .5, 1.8), L = .21 * near, vl = len(c.v) || 1, lag = [0, 1, 2].map(k => -c.v[k] / vl), bright = clamp(near, .6, 1.4) * smooth(22, 12, dc) * up.comet, along = dot(lag, dir), bd = [0, 1, 2].map(k => lag[k] - dir[k] * along);
          gl.uniform3fv(q.head, c.p); gl.uniform1f(q.seed, c.ph * 13);
          gl.uniform3fv(q.dir, norm([0, 1, 2].map(k => dir[k] * .8 + lag[k] * .35))); gl.uniform3f(q.bend, bd[0] * .45, bd[1] * .45, bd[2] * .45); gl.uniform4f(q.A, L * .7, L * .2, 1, .7 * bright * sideOn(c.p, norm([0, 1, 2].map(k => dir[k] * .8 + lag[k] * .35)), bd, .45, L * .7)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 42);
          gl.uniform3fv(q.dir, dir); gl.uniform3f(q.bend, 0, 0, 0); gl.uniform4f(q.A, L, L * .07, 0, 1.3 * bright * sideOn(c.p, dir, bd, 0, L)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 42); } gl.bindVertexArray(vFull); }
      // once in a while the hole swallows one of its songs: it spirals in, flares, and is gone; later it is back on its way round
      const h = U.hole; if (h && !calm) { h.next -= dt; if (h.next < 0 && h.orb.length) { h.next = 26 + 30 * Math.random(); const q = h.orb[Math.floor(Math.random() * h.orb.length)]; if (q.t0 == null && q.i !== st.now) q.t0 = st.tu; }
        for (const q of h.orb) { if (q.t0 == null) continue; const x = (st.tu - q.t0) / 8; let k = 1; if (x < 1) { const e = x * x * (3 - 2 * x); q.fall = 1 - .9 * e * e; q.ph += dt * 19 * e / Math.pow(q.fall, 1.5) * (TAU / q.T); k = 1 + 3 * e; if (x > .93 && h.gulp < q.t0) h.gulp = st.tu; } else if (x < 1.6) { k = 0; q.fall = 1; } else if (x < 2.2) k = (x - 1.6) / .6; else { k = 1; q.t0 = null; q.fall = null; } S.U.orb[q.i].grow = Math.min(1, k); } } };
    /* The constellations: every playlist's figure joins the artists it has the most songs by, the ones nearest to its first, the shortest way. */
    function figures() { const d = S.data, rows = [], U = S.U; st.cons = []; if (!d.lists) return rows;
      for (const L of d.lists.slice(0, 24)) { const c0 = new Map(); for (const i of L.ids) { const h = i < S.n ? U.hostOf[i] : null; if (h) c0.set(h, (c0.get(h) || 0) + 1); } const hs = [...c0].sort((a, b) => b[1] - a[1]).slice(0, 40); if (hs.length < 3) continue; const at = h => h.to || h.p, sp = at(hs[0][0]);
        const pick = hs.map(([h, k]) => [dist(at(h), sp) - Math.log(k) * .8, h]).sort((a, b) => a[0] - b[0]).slice(0, Math.min(7, 3 + (hs.length >> 2))).map(x => x[1]), inT = [pick[0]], rest = pick.slice(1), c = [0, 0, 0]; let u = 0;
        while (rest.length) { let bi = 0, bj = 0, bd = 1e9; rest.forEach((r, ri) => inT.forEach((q, qi) => { const dd = dist(at(r), at(q)); if (dd < bd) { bd = dd; bi = ri; bj = qi; } })); const a = at(inT[bj]), b = at(rest[bi]); rows.push(a[0], a[1], a[2], u, b[0], b[1], b[2], u + bd, .32, .32); u += bd; inT.push(rest.splice(bi, 1)[0]); }
        for (const h of pick) for (let k = 0; k < 3; k++) c[k] += at(h)[k] / pick.length; c[1] -= .35; st.cons.push({ name: L.name, p: c }); } return rows; }
    lines2 = () => { if (!st.linesOn || !nCons) return; gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.vp, false, vpM); gl.uniform2f(P.line.u.res, W / 2, H / 2); gl.uniform1f(P.line.u.w, 1 * dpr); gl.uniform1f(P.line.u.nf, 1); gl.uniform3f(P.line.u.tint, .72, .82, 1); gl.uniform1f(P.line.u.dash, 0); gl.uniform1f(P.line.u.t, 0); gl.bindVertexArray(vCons); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nCons); };
    /* The journey: with nobody at the wheel the view goes from sight to sight. */
    function nextShot() { const U = S.U, tr = st.trip, seen = tr.seen; let kind = 'wide', o2 = null;
      if (tr.song && st.now >= 0) { kind = U.role[st.now] === 3 ? 'comet' : 'song'; o2 = kind === 'comet' ? U.comets[U.slot[st.now]] : U.orb[st.now]; }
      else if (tr.kind === 'host' && tr.o.songs.length) { const l = tr.o.songs; kind = 'song'; o2 = U.orb[l.reduce((a, i) => seen.has(U.orb[i]) || !seen.has(U.orb[a]) && S.lum[a] >= S.lum[i] ? a : i, l[0])]; }
      else { const r = ++tr.n % 7, odd = (r === 1 || r === 4) && TH3 ? TH3.sight(seen, cam.p) : null; if (odd) { kind = 'thing'; o2 = odd; } else if (r === 3 && U.hole) { kind = 'hole'; o2 = U.hole; } else if (r === 5 && U.comets.length) { kind = 'comet'; o2 = U.comets[tr.n % U.comets.length]; } else if (r === 0 && tr.n > 1 || !U.all.length) kind = 'wide';
        else { const list = r === 6 && U.planets.length ? U.planets : U.all; let bd = 1e9; for (const s of list) { if (seen.has(s)) continue; const d = dist(cam.p, s.p) * (s.kind === 'sun' ? 1 : 1.4) / (1 + s.songs.length * .1); if (d < bd) { bd = d; o2 = s; } } if (!o2) { seen.clear(); o2 = list[0]; } kind = r === 6 && o2.kind === 'planet' && o2.sun ? 'planet' : 'host'; } }
      tr.song = false; if (o2 && typeof o2 === 'object') seen.add(o2); tr.kind = kind; tr.o = o2; tr.t = 0; tr.dur = { song: st.now >= 0 && o2 === U.orb[st.now] ? 34 : 20, planet: 30, host: 26, hole: 30, comet: 22, wide: 16, thing: o2 && TH3 && kind === 'thing' ? TH3.stay(o2) : 0 }[kind]; st.follow = null; st.rise = null;
      const c = kind === 'wide' ? cam.p : o2.p; tr.up = cam.p[1] < c[1] ? -1 : 1; if (kind === 'host') { const v = sub(cam.p, c); tr.a0 = Math.atan2(dot(v, o2.e1), dot(v, o2.e2)); } else tr.a0 = Math.atan2(cam.p[0] - c[0], cam.p[2] - c[2]);
      if (kind === 'planet') goPlanet(o2, true); else if (kind === 'wide') goHome(); else if (kind === 'comet') goComet(o2, true); else if (kind === 'thing') goThing(o2, true); else if (kind === 'song') { go(o2.i, true); tr.v = sub(cam.tp, o2.p); } if (kind !== 'song' && kind !== 'thing' && kind !== 'comet') cam.ref = null; cam.rate = .6; }
    function journey(dt) {
      const tr = st.trip; if (!tr) return; tr.t += dt; if (tr.song || tr.t > tr.dur) nextShot(); const x = clamp(tr.t / tr.dur, 0, 1), e = x * x * (3 - 2 * x), k = tr.kind, o2 = tr.o; cam.rate = k === 'planet' || k === 'song' ? Math.max(cam.rate, .8) : .55;
      if (k === 'song') { const N = o2.lane ? o2.lane.n : [0, 1, 0]; if (o2.lane) tr.v = turnBy(tr.v, N, dt / o2.lane.T * TAU); const v = turnBy(tr.v, N, .5 * Math.sin(tr.t * .07)); cam.ref = o2; cam.tp = [0, 1, 2].map(c => o2.p[c] + v[c] * (1.25 - .3 * e)); st.look = () => o2.p; }
      else if (k === 'host') { const s = o2, a = tr.a0 + tr.t * .035, rad = mixN(s.ext * 1.55, Math.max(s.rad * 5, s.ext * .9), e), el = .46 - .2 * e, ca = Math.cos(a) * Math.cos(el), sa = Math.sin(a) * Math.cos(el), up = Math.sin(el) * tr.up; cam.tp = [0, 1, 2].map(c => s.p[c] + (s.e1[c] * sa + s.e2[c] * ca + s.ax[c] * up) * rad); st.look = () => s.p; }
      else if (k === 'thing') { const v = TH3.list.includes(o2) ? TH3.tour(o2, tr) : null; if (!v) { tr.t = 1e9; return; } cam.tp = v[0]; st.look = () => v[1]; cam.rate = v[2]; }
      else if (k === 'hole') { const h = o2, a = tr.a0 + tr.t * .05, rad = h.rs * mixN(38, 15, e), el = .3 - .12 * e, ca = Math.cos(a) * Math.cos(el), sa = Math.sin(a) * Math.cos(el); cam.tp = [0, 1, 2].map(c => h.p[c] + (h.e1[c] * sa + h.e2[c] * ca + h.ax[c] * Math.sin(el)) * rad); st.look = () => h.p; }
    }
    size(); hand.style.cursor = 'grab'; again();
    return {
      set, now, thread, find, frameOn, drift, key, back, lit, wave, wake, lines(on) { st.linesOn = !!on; wake(); }, go(i, slow) { touched(); go(i, slow); },
      toSun(g) { const s = S && S.U.all.find(s => s.g === g); if (!s) return false; touched(); goHost(s); return true; }, toPlanet(al) { const h = S && S.U.all.find(h => h.lanes.some(l => l.al === al)); if (!h) return false; touched(); st.laneOn = h.lanes.find(l => l.al === al); goHost(h); return true; },
      zone(z) { st.z = z; fit(); },
      front(on) { on = on !== false; if (on === st.front) return; st.front = on; labels.style.display = on ? '' : 'none'; if (!on) { st.hover = st.focus = null; st.mx = -1; st.down = null; held.clear(); show(null); } wake(); },
      off(on) { st.off = !!on; if (st.off) { cancelAnimationFrame(st.raf); st.raf = 0; clearTimeout(st.late); st.late = 0; st.hover = st.focus = null; show(null); } else { st.last = 0; wake(); } }, handled: () => performance.now() - st.handAt,   // milliseconds since a hand was on it
      // where the eye is and where it looks, to stand there again when the sky had to be made anew (the graphics card was away)
      keep: () => ({ p: cam.p.slice(), yaw: cam.yaw, pitch: cam.pitch, drift: st.drift, on: st.follow ? st.follow.i : -1, at: st.at ? st.at.k : '', to: { p: cam.tp.slice(), yaw: cam.tyaw, pitch: cam.tpitch, off: st.follow ? st.follow.off.slice() : null, ref: cam.ref, refP: cam.ref ? cam.refP.slice() : null } }),
      // one step back on the page (from an artist to where you were): glide to where the eye was going then, beside the same star or round the same planet, which have moved on since
      fly(k) { touched(); st.fresh = 0; const q = k.to; st.look = null; cam.ref = null; cam.tp = q.p.slice(); if (k.on >= 0 && q.off && S && k.on < S.n) { const s = posOf(k.on, [0, 0, 0]); st.follow = { i: k.on, off: q.off.slice() }; cam.tp = [0, 1, 2].map(c => s[c] + q.off[c]); } else if (q.ref) { cam.ref = q.ref; cam.refP = q.ref.p.slice(); cam.tp = [0, 1, 2].map(c => q.p[c] + q.ref.p[c] - q.refP[c]); } cam.tyaw = q.yaw; cam.tpitch = q.pitch; cam.rate = calm ? 30 : 1.8; if (k.drift) drift(true); },
      resume(k) { touched(); st.fresh = 0; st.at = null; cam.ref = null; st.look = null; cam.p = k.p.slice(); cam.tp = k.p.slice(); cam.v = [0, 0, 0]; cam.yaw = cam.tyaw = k.yaw; cam.pitch = cam.tpitch = k.pitch; cam.vyaw = cam.vpitch = 0; if (k.drift) drift(true); },
      point(i) { st.focus = S && i >= 0 && i < S.n ? { k: 'song', i } : null; st.hover = null; st.ringL = null; },   // the star the card stands on until the mouse moves: Enter plays it
      home() { touched(); if (!back()) goHome(); }, all() { touched(); goHome(); },
      heard() { /* the page calls set again when it is time */ },
      state: () => ({ slow: slow.slice(), flow: +(st.flow || 0).toFixed(1), nap: !!st.nap, off: !!st.off, front: st.front, found: st.found ? st.found.size : -1, miss: +st.miss.toFixed(3), due: +st.due.toFixed(1), frames: st.frames, n: S ? S.n : 0, groups: S ? S.k : 0, puffs: nPuff, names: S ? S.U.all.length : 0, shown: st.shown || 0, cam: cam.p.map(v => +v.toFixed(3)), drift: st.drift, now: st.now, hover: st.hover && st.hover.k === 'song' ? st.hover.i : -1, focus: st.focus && st.focus.k === 'song' ? st.focus.i : -1, hoverKind: st.hover ? st.hover.k : '', focusKind: st.focus ? st.focus.k : '', at: st.at ? st.at.k : '', past: nPast, ahead: nAhead, gain: st.gain, away: S ? away() : 0, ext: st.ext, W, H, ex: +st.ex.toFixed(3), ms: +st.ms.toFixed(2), det: st.det,
        sat: st.sat ? { on: st.sat.on, t: +st.sat.t.toFixed(1), next: +st.sat.next.toFixed(1) } : null, trip: st.trip ? st.trip.kind : '', rest: !!st.rest, gpuMs: st.gpu ? +st.gpu.toFixed(2) : 0, scale: st.scale || 1, noLens: !!st.noLens, still: +(st.still || 0).toFixed(1), suns: S ? S.U.suns.length : 0, planets: S ? S.U.planets.length : 0, comets: S ? S.U.comets.length : 0, songs: st.models.length, tris: SG ? SG.tris : 0, making: SG ? SG.busy() : 0, open: (st.openL || []).length, hole: S && S.U.hole ? S.U.hole.ids.length : 0, bodies: st.bodies.reduce((a, b) => { a[b.k] = (a[b.k] || 0) + 1; return a; }, {}), gpu: (() => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })() }),
      where: i => S && i >= 0 && i < S.n && S.scr[i * 3 + 2] > 0 ? [S.scr[i * 3], S.scr[i * 3 + 1]] : null,
      // for tests and for the page: the sights by name, and a way to stand somewhere
      sights: () => { const f = h => ({ name: h.name, n: h.ids.length, kind: h.kind === 'sun' ? 'sun' : KINDS[h.k], ring: !!h.ring, ext: h.ext, rad: h.rad, lanes: h.lanes.map(l => ({ name: l.name, n: l.ids.length })), songs: h.songs.map(i => ({ i, kind: S.U.orb[i].type })) }); return S ? { suns: S.U.suns.map(f), planets: S.U.planets.map(f), hole: S.U.hole ? S.U.hole.ids.slice() : [], comets: S.U.comets.map(c => c.i) } : null; },
      things: () => TH3 ? TH3.list.map(t => ({ id: t.id, what: t.what, name: t.name, line: t.line, p: Array.from(t.p), rad: t.rad })) : [], thingsApi: () => TH3,
      visit(kind, a) { if (!S) return false; const U = S.U; touched(); if (kind === 'thing') { const th = TH3 && TH3.list.find(t => t.id === a); if (!th) return false; goThing(th); return true; } if ((kind === 'sun' || kind === 'planet') && U[kind + 's'][a]) goHost(U[kind + 's'][a]); else if (kind === 'dawn' && U.planets[a]) goPlanet(U.planets[a]); else if (kind === 'hole' && U.hole) goHole(U.hole); else if (kind === 'comet' && U.comets[a]) go(U.comets[a].i); else if (kind === 'song') go(a); else return false; return true; },
      stand(p, target) { touched(); st.at = null; cam.ref = null; cam.tp = p.slice(); cam.p = p.slice(); cam.v = [0, 0, 0]; st.look = () => target; look(target, p); cam.yaw = cam.tyaw; cam.pitch = cam.tpitch; cam.vyaw = cam.vpitch = 0; },
      pos(kind, a) { const U = S.U, o2 = kind === 'song' ? U.orb[a] : kind === 'hole' ? U.hole : U[kind + 's'][a]; return o2 ? { p: Array.from(o2.p), rad: o2.rad || o2.rs || 0, ext: o2.ext || 0, sun: o2.sun ? Array.from(o2.sun.p) : null, ax: o2.ax || null } : null; },
      sat() { if (S) S.data.radio = true; if (st.sat) st.sat.next = 0; else st.sat = { next: 0, on: false, p: [0, 0, 0], rel: [0, 0, 0], v: [0, 0, 0], rad: .0058, ax: [0, 1, 0], e1: [1, 0, 0], e2: [0, 0, 1], t: 0 }; },
      bodiesNow: () => st.bodies.map(b => ({ k: b.k, x: b.x, y: b.y, r: b.r, d: b.d })),
      pin(d) { st.pin = d > 0; if (st.pin) { st.det = d; st.noLens = false; if ((st.scale || 1) !== 1) { st.scale = 1; W = 0; } } },   // a fixed level of detail, for pictures
      clock(t) { st.held = t != null; if (st.held) st.tu = t; return st.tu; },   // the planets' clock stands still at t, for two pictures of the same moment
      busy() { if (!S) return false; if (st.down || st.at || cam.ref || st.rise || st.mixT < 1) return true; return !!(st.drift && st.trip && st.trip.kind && st.trip.kind !== 'wide'); },   // somebody is inside a system, in orbit or at the hole: no time to lay the sky out again
      peekOpen: k => S && S.U.all[k] ? S.U.all[k].open : -1, making: () => SG ? SG.busy() : 0,
      hurry() { cam.p = cam.tp.slice(); cam.v = [0, 0, 0]; cam.yaw = cam.tyaw; cam.pitch = cam.tpitch; cam.vyaw = cam.vpitch = 0; if (st.rise) st.rise.t = 99; },
      whereIs(kind, a) { const U = S.U, o2 = kind === 'hole' ? U.hole : U[kind + 's'][a], q = st.bodies.find(x => x.o === o2); return q ? [q.x, q.y, q.r] : null; },
      destroy() { st.dead = true; cancelAnimationFrame(st.raf); clearTimeout(st.late); hand.style.cursor = ''; if (TH3) TH3.destroy(); if (SG) SG.destroy(); for (const f of off) f(); dropDiscs(); if (chance) gl.deleteTexture(chance); held.clear(); for (const b of bufs) gl.deleteBuffer(b); for (const t of [cube, deepT, glowTex, hdrTex, copyTex, bgTex, ...BL.map(b => b.t)]) gl.deleteTexture(t); gl.deleteFramebuffer(fb); gl.deleteFramebuffer(fb2); cv.width = cv.height = 1;
        // the pictures are given back right away; the shaders a little later when the sky was only just opened: to throw them away while the driver still works on them would hold up the whole window for seconds
        const job = { id: 0, go() { clearTimeout(job.id); const i = later.indexOf(job); if (i >= 0) later.splice(i, 1); for (const k in P) gl.deleteProgram(P[k].p); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } }, left = 40000 - (performance.now() - born); if (left > 0) { later.push(job); job.id = setTimeout(job.go, left); if (later.length > 3) later[0].go(); } else job.go();
        cv.remove(); labels.textContent = ''; card.hidden = true; ring.hidden = true; card.innerHTML = ''; delete card.dataset.i; S = null; },
    };
  }
  return { create, layout };
})();
