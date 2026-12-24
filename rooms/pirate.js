'use strict';
/* Pirate Storm: the songs are a sea chart on the table of the captain's cabin (rooms/HOW.md says what a room is).
   Artists are island groups, their albums the islands, the songs the places on them; a song's loudness curve is its stretch of shore.
   The whole library is on the chart: what the list shows is inked, the rest is pale. The chart is drawn by a worker (CHART below) into
   square sheets of ink, finer ones as you lean in; the paper, the lamp and the table are worked out for every dot of the picture. */
Rooms.add('pirate', R => {
const W = R.W, gl = R.gl, { clamp, hash } = Rooms, mix = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t), FOV = .6, TS = 512, GUT = 2;

/* ---------- the worker: lays the chart out and inks its sheets ---------- */
const CHART = () => {
  const hash = (s, salt = 0) => { let h = 2166136261 ^ salt * 374761393; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const rng = seed => { let s = Math.floor(seed * 4294967296) | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TS = 512, GUT = 2, IN = TS - GUT * 2;
  const cv = new OffscreenCanvas(TS, TS), g = cv.getContext('2d', { willReadFrequently: true }), mk = new OffscreenCanvas(TS, TS), gm = mk.getContext('2d'), mk2 = new OffscreenCanvas(TS, TS), gm2 = mk2.getContext('2d', { willReadFrequently: true });
  const FACE = '"Palatino Linotype", "Book Antiqua", Palatino, "URW Palladio L", Georgia, serif', F_PLACE = `italic 600 10px ${FACE}`, F_CAPS = `600 10px ${FACE}`;
  // every length inside an island is in tenths of a line of writing ("du"); the chart says how many metres that is (S.du)
  const wide = new Map(), width = (font, s) => { const k = font + s; let w = wide.get(k); if (w == null) { g.setTransform(1, 0, 0, 1, 0, 0); g.font = font.replace('10px', '100px'); w = g.measureText(s).width / 10; if (wide.size > 60000) wide.clear(); wide.set(k, w); } return w; };
  const plainText = s => /^[\u0020-\u024F\u0370-\u052F\u1E00-\u1EFF\u2010-\u2027\u3040-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF]*$/.test(s);
  const INK = '#2b1a0c', PIG = ['#8a6a2c', '#5d7a4a', '#9a4a3c', '#4a6878', '#86602e', '#6a5a7a'], SEA = '#3f6f72', RED = '#a02818';
  const BE = ['Here be songs unsung', 'None have sailed here', 'Here the needle never fell', 'Unheard shoals', 'Here be sleeping choruses', 'Silence, uncharted', 'No wake crosses here', 'Waters without an echo', 'Here be a first time', 'Here be quiet teeth', 'Unsounded deeps', 'Here be verses in the dark', 'Not one ear has landed', 'Here the wind hums alone', 'Here be the patient ones', 'A coast still guessing', 'Here be drums asleep', 'Fog keeps this one', 'Here be what you skipped past', 'Nobody rowed this far'];
  let S = null;

  /* ----- one island: an album. Songs sit round its shore, the right half read downward, the left half upward, names out to sea ----- */
  function curve(song) {   // 64 heights of the shore, 0…1: the song's own loudness if Loudbox has heard it, otherwise a shape made from its name
    const out = new Float32Array(64), w = song.wave;
    if (w && w.length >= 32) { for (let i = 0; i < 64; i++) { const v = parseInt(w[Math.min(w.length - 1, Math.floor(i / 64 * w.length))], 36); out[i] = (v || 0) / 35; } }
    else { const r = rng(hash(song.key, 7)), a = [r(), r(), r(), r(), r(), r()]; for (let i = 0; i < 64; i++) { const t = i / 64; out[i] = clamp(.5 + .26 * Math.sin(t * 6.283 * (1 + a[0] * 2) + a[1] * 6) + .17 * Math.sin(t * 6.283 * (3 + a[2] * 4) + a[3] * 6) + .1 * Math.sin(t * 6.283 * (8 + a[4] * 9) + a[5] * 6), 0, 1); } }
    for (let k = 0; k < 2; k++) { let p = out[0]; for (let i = 0; i < 64; i++) { const v = out[i]; out[i] = (p + v * 2 + out[Math.min(63, i + 1)]) / 4; p = v; } }
    let lo = 1, hi = 0; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const sp = Math.max(.25, hi - lo); for (let i = 0; i < 64; i++) out[i] = clamp((out[i] - (lo + hi) / 2) / sp + .5, 0, 1); return out; }
  function wrap(title) {   // a name in one to three lines, broken at its spaces, never inside a word
    const w1 = width(F_PLACE, title); if (w1 <= 150 || !/\s/.test(title.trim())) return [title.trim()];
    const words = title.trim().split(/\s+/), m = w1 > 300 ? 3 : 2; let best = null, bw = 1e9;
    const tryCut = cuts => { const L = []; let a = 0; for (const c of [...cuts, words.length]) { L.push(words.slice(a, c).join(' ')); a = c; } const w = Math.max(...L.map(l => width(F_PLACE, l))); if (w < bw) { bw = w; best = L; } };
    for (let i = 1; i < words.length; i++) { if (m === 2) tryCut([i]); else for (let j = i + 1; j < words.length; j++) tryCut([i, j]); } if (m === 3 && !best) for (let i = 1; i < words.length; i++) tryCut([i]);
    return best || [title.trim()]; }
  function island(al) {
    const sg = al.songs, m = sg.length, r = rng(hash(al.key, 3)), GAP = 4.5, LH = 10.5;
    for (const s of sg) { s.lines = wrap(s.title); s.lw = Math.max(...s.lines.map(l => width(F_PLACE, l))); s.lh = s.lines.length * LH; }
    const nR = m <= 2 ? m : Math.ceil(m / 2), right = sg.slice(0, nR), left = sg.slice(nR).reverse(), tall = L => L.reduce((a, s) => a + s.lh + GAP, 0), H = Math.max(tall(right), tall(left), m === 1 ? 14 : 30);
    const b = H / 2 + (m === 1 ? 2 : 5), a = m === 1 ? 10 + r() * 4 : clamp(b * (.62 + r() * .3), 15, 75);
    // where each song sits: its height on its side, and from that its bearing from the middle
    const put = (L, side) => { let y = -tall(L) / 2; for (const s of L) { s.side = side; s.y0 = y + (s.lh + GAP) / 2; y += s.lh + GAP; const ph = Math.asin(clamp(s.y0 / b, -.94, .94)); s.th = Math.atan2(b * Math.sin(ph), side * a * Math.cos(ph)); } }; put(right, 1); put(left, -1);
    const by = sg.slice().sort((p, q) => p.th - q.th), n = by.length, edge = by.map((s, i) => .35 + .3 * hash(al.key, 50 + i));
    const lim = by.map((s, i) => { const nx = by[(i + 1) % n], d = ((nx.th - s.th) + 6.2832) % 6.2832 || 6.2832; return s.th + d / 2; });   // the far end of each song's stretch of shore
    // a short stretch of shore can't hold every wave of a song: its curve is evened out until a bay is wide enough to see
    const cur = by.map((s, i) => { const c = curve(s), span = n > 1 ? ((lim[i] - lim[(i + n - 1) % n]) % 6.2832 + 6.2832) % 6.2832 || 6.2832 : 6.2832, keep = clamp(Math.round(span * (a + b) / 2 / 3.2), 3, 64), w = Math.round(32 / keep); if (w < 1) return c; const o = new Float32Array(64); for (let j = 0; j < 64; j++) { let sum = 0, cnt = 0; for (let q = -w; q <= w; q++) { const x = j + q; if (x >= 0 && x < 64) { const wt = w + 1 - Math.abs(q); sum += c[x] * wt; cnt += wt; } } o[j] = sum / cnt; } return o; });
    const k1 = 2 + Math.floor(r() * 3), k2 = 5 + Math.floor(r() * 5), p1 = r() * 6.28, p2 = r() * 6.28, amp = m === 1 ? .3 : .2;
    const rad = th => { let i = 0; if (n > 1) { let t = ((th - lim[n - 1]) % 6.2832 + 6.2832) % 6.2832; for (i = 0; i < n; i++) { const span = ((lim[i] - lim[(i + n - 1) % n]) % 6.2832 + 6.2832) % 6.2832 || 6.2832; if (t <= span || i === n - 1) { t /= span; break; } t -= span; } var tt = clamp(t, 0, 1); } else tt = ((th - by[0].th + 3.1416) % 6.2832 + 6.2832) % 6.2832 / 6.2832;
      const c = cur[i], x = tt * 63, j = Math.floor(x), v = c[j] + (c[Math.min(63, j + 1)] - c[j]) * (x - j), e0 = edge[(i + n - 1) % n], e1 = edge[i], fix = v - (c[0] + (c[63] - c[0]) * tt) + (e0 + (e1 - e0) * tt);   // the ends of two neighbours meet
      const re = a * b / Math.hypot(b * Math.cos(th), a * Math.sin(th)); return re * (1 + .05 * Math.sin(th * k1 + p1) + .028 * Math.sin(th * k2 + p2)) + clamp(re * amp, 2.2, 6.5) * (fix - .5) * 2; };
    const N = Math.min(420, 72 + m * 14), coast = new Float32Array(N * 2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < N; i++) { const th = i / N * 6.2832, q = rad(th), wob = 1 + .012 * Math.sin(i * 2.7 + p1) + .009 * Math.sin(i * 7.1 + p2); coast[i * 2] = Math.cos(th) * q * wob; coast[i * 2 + 1] = Math.sin(th) * q * wob; }
    // names start beyond the furthest shore of their own row, and fan out a little like the lines round a compass
    for (const s of sg) { const q = rad(s.th), cx = Math.cos(s.th) * q, cy = Math.sin(s.th) * q, l = Math.hypot(cx, cy) || 1, inn = Math.min(4.2, l * .3); s.dx = cx - cx / l * inn; s.dy = cy - cy / l * inn; let far = 0; for (let i = 0; i < N; i++) if (Math.abs(coast[i * 2 + 1] - s.y0) < s.lh / 2 + 2 && coast[i * 2] * s.side > far) far = coast[i * 2] * s.side;
      s.ax = s.side * (far + 5); s.ay = s.y0; s.tilt = clamp(s.y0 / Math.max(30, H / 2), -1, 1) * .06 * s.side; const ex = s.ax + s.side * s.lw * Math.cos(s.tilt), ey = s.ay + s.side * s.lw * Math.sin(s.tilt);
      x0 = Math.min(x0, s.ax, ex); x1 = Math.max(x1, s.ax, ex); y0 = Math.min(y0, s.ay - s.lh / 2 - 1, ey - s.lh / 2 - 1); y1 = Math.max(y1, s.ay + s.lh / 2 + 1, ey + s.lh / 2 + 1); }
    for (let i = 0; i < N; i++) { x0 = Math.min(x0, coast[i * 2]); x1 = Math.max(x1, coast[i * 2]); y0 = Math.min(y0, coast[i * 2 + 1]); y1 = Math.max(y1, coast[i * 2 + 1]); }
    al.a = a; al.b = b; al.coast = coast; al.N = N; al.plays = sg.reduce((p, s) => p + s.plays, 0); al.seed = hash(al.key, 11);
    // the album's own name: across the land when there is room, otherwise above a small one (not when it only repeats its one song)
    al.cap = null; const nm = (al.name || '').trim(); if (nm && !(m === 1 && nm.toLowerCase() === sg[0].title.trim().toLowerCase())) { const up = nm.toUpperCase(), w = width(F_CAPS, up) * 1.18;
      if (m >= 3 && w * .55 <= a * 1.25) { const f = clamp(a * 1.25 / w, .55, 1.1); al.cap = { text: up, f, x: 0, y: 0, in: true }; } else { const f = .62; al.cap = { text: up, f, x: 0, y: y0 - 5, in: false }; y0 -= 12; x0 = Math.min(x0, -w * f / 2); x1 = Math.max(x1, w * f / 2); } }
    al.unheard = al.plays === 0; if (al.unheard && (m >= 2 || hash(al.key, 9) < .3)) { al.be = BE[Math.floor(hash(al.key, 5) * BE.length)]; const w = width(F_PLACE, al.be) * .8; y1 += 26; x0 = Math.min(x0, -w / 2 - 14); x1 = Math.max(x1, w / 2 + 14); al.beY = y1 - 6; }
    al.box = [x0 - 6, y0 - 6, x1 + 6, y1 + 6]; }

  /* ----- the whole chart ----- */
  const spiral = (ok, step, turn = 0) => { for (let i = 0; i < 4000; i++) { const t = Math.sqrt(i) * 1.9, rr = step * Math.sqrt(i) * .9, x = Math.cos(t + turn) * rr * 1.25, y = Math.sin(t + turn) * rr * .8; if (ok(x, y)) return [x, y]; } return [0, 0]; };
  function lay(m) {
    const t0 = performance.now(), n = m.title.length, songs = [], arts = new Map();
    for (let i = 0; i < n; i++) { const s = { i, key: m.key[i], title: m.title[i] || '?', plays: m.plays[i], liked: m.liked[i], wave: m.wave[i], no: m.no[i], on: 1, ord: -1 }; songs.push(s);
      let A = arts.get(m.artist[i]); if (!A) arts.set(m.artist[i], A = { key: m.artist[i], name: m.artistName[i] || '', albums: new Map(), n: 0 }); A.n++; let al = A.albums.get(m.album[i]); if (!al) A.albums.set(m.album[i], al = { key: m.album[i], name: m.albumName[i] || '', songs: [], A }); al.songs.push(s); s.al = al; }
    const groups = [...arts.values()], isles = [];
    for (const A of groups) { A.isles = [...A.albums.values()]; for (const al of A.isles) { al.songs.sort((p, q) => (p.no || 999) - (q.no || 999)); island(al); isles.push(al); }
      // the islands of one artist stand together, the biggest in the middle
      const L = A.isles.slice().sort((p, q) => (q.box[2] - q.box[0]) * (q.box[3] - q.box[1]) - (p.box[2] - p.box[0]) * (p.box[3] - p.box[1])), done = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const al of L) { const bx = al.box, w = bx[2] - bx[0], h = bx[3] - bx[1], [px, py] = spiral((x, y) => done.every(d => x - w / 2 > d[2] + 8 || x + w / 2 < d[0] - 8 || y - h / 2 > d[3] + 8 || y + h / 2 < d[1] - 8), Math.max(12, Math.min(w, h) * .3), hash(A.key, 2) * 6.28);
        al.gx = px - (bx[0] + bx[2]) / 2; al.gy = py - (bx[1] + bx[3]) / 2; done.push([px - w / 2, py - h / 2, px + w / 2, py + h / 2]); x0 = Math.min(x0, px - w / 2); y0 = Math.min(y0, py - h / 2); x1 = Math.max(x1, px + w / 2); y1 = Math.max(y1, py + h / 2); }
      // the artist's name over the group, in capitals set wide, bigger for more songs
      const up = A.name.toUpperCase(), f = clamp(1.25 + .42 * Math.log2(A.n), 1.25, 4.6), sp = f * 3.2, w = (width(F_CAPS, up) + [...up].length * 3.2) * f; A.cap = { text: up, f, w, sp }; const lw = w + 20, top = y0 - 14 * f - 6;
      x0 = Math.min(x0, -lw / 2 + (x0 + x1) / 2); x1 = Math.max(x1, lw / 2 + (x0 + x1) / 2); A.cap.x = (x0 + x1) / 2; A.cap.y = y0 - 5 - 3 * f; { const w1 = width(F_CAPS, up) + [...up].length * 5, bf = Math.min(.84 * (x1 - x0) / w1, .5 * (y1 - y0) / 7); A.big = bf > f * 2 && A.n >= 6 ? { f: bf, x: (x0 + x1) / 2, y: (y0 + y1) / 2 + bf * 3.4 } : null; } A.box = [x0 - 14, top - 8, x1 + 14, y1 + 14]; A.plays = A.isles.reduce((p, al) => p + al.plays, 0); }
    // the groups on the sea: near where they sound (when Loudbox has listened), never on top of each other
    let area = 0; for (const A of groups) area += (A.box[2] - A.box[0]) * (A.box[3] - A.box[1]); const WB = Math.sqrt(area / .52 * 5 / 3), HB = WB * 3 / 5, want = m.want || {};
    const rank = k => { const v = groups.map(A => want[A.key] ? want[A.key][k] : null).filter(x => x != null).sort((p, q) => p - q); return x => { let lo = 0, hi = v.length; while (lo < hi) { const md = lo + hi >> 1; if (v[md] < x) lo = md + 1; else hi = md; } return v.length > 1 ? lo / (v.length - 1) : .5; }; }, rx = rank(0), ry = rank(1);
    const cell = 160, grid = new Map(), near = (bx, f) => { for (let i = Math.floor(bx[0] / cell); i <= Math.floor(bx[2] / cell); i++) for (let j = Math.floor(bx[1] / cell); j <= Math.floor(bx[3] / cell); j++) { const c = grid.get(i * 65536 + j); if (c) for (const d of c) if (f(d)) return true; } return false; }, add = bx => { for (let i = Math.floor(bx[0] / cell); i <= Math.floor(bx[2] / cell); i++) for (let j = Math.floor(bx[1] / cell); j <= Math.floor(bx[3] / cell); j++) { const k = i * 65536 + j; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(bx); } };
    let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
    for (const A of groups.slice().sort((p, q) => (q.box[2] - q.box[0]) * (q.box[3] - q.box[1]) - (p.box[2] - p.box[0]) * (p.box[3] - p.box[1]))) { const bx = A.box, w = bx[2] - bx[0], h = bx[3] - bx[1], wt = want[A.key], dx = ((wt ? rx(wt[0]) : hash(A.key, 21)) - .5) * WB * .92, dy = ((wt ? ry(wt[1]) : hash(A.key, 22)) - .5) * HB * .92;
      const [px, py] = spiral((x, y) => { const q = [dx + x - w / 2 - 10, dy + y - h / 2 - 10, dx + x + w / 2 + 10, dy + y + h / 2 + 10]; return !near(q, d => !(q[0] > d[2] || q[2] < d[0] || q[1] > d[3] || q[3] < d[1])); }, Math.max(20, Math.min(w, h) * .22), hash(A.key, 23) * 6.28);
      const cx = dx + px, cy = dy + py; add([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]); A.cx = cx - (bx[0] + bx[2]) / 2; A.cy = cy - (bx[1] + bx[3]) / 2; X0 = Math.min(X0, cx - w / 2); Y0 = Math.min(Y0, cy - h / 2); X1 = Math.max(X1, cx + w / 2); Y1 = Math.max(Y1, cy + h / 2); }
    // how big the sheet is and how much paper a line of writing takes: a small library gets a small chart with open sea, a big one fine writing
    const mx = (X0 + X1) / 2, my = (Y0 + Y1) / 2, need = Math.max(X1 - X0, (Y1 - Y0) * 5 / 3) * 1.04, CAP = .00052; let PW = need * CAP / .9, du = CAP, spread = 1;
    if (PW > 2.2) { PW = 2.2; du = PW * .9 / need; } else if (PW < .78) { spread = Math.min(2.2, .78 / PW); PW = .78; } const PH = PW * 3 / 5;
    for (const A of groups) { const ox = (A.cx + (A.box[0] + A.box[2]) / 2 - mx) * (spread - 1), oy = (A.cy + (A.box[1] + A.box[3]) / 2 - my) * (spread - 1); A.X = (A.cx - mx + ox) * du; A.Y = (A.cy - my + oy) * du; A.rect = [A.X + A.box[0] * du, A.Y + A.box[1] * du, A.X + A.box[2] * du, A.Y + A.box[3] * du];
      for (const al of A.isles) { al.X = A.X + al.gx * du; al.Y = A.Y + al.gy * du; al.rect = [al.X + al.box[0] * du, al.Y + al.box[1] * du, al.X + al.box[2] * du, al.Y + al.box[3] * du]; } }
    // what is played most burns: towns, harbors, lighthouses
    const pl = songs.map(s => s.plays).filter(p => p > 0).sort((p, q) => p - q), at = f => pl.length ? pl[Math.min(pl.length - 1, Math.floor(pl.length * f))] : 1e9, q50 = at(.5), q80 = at(.8), q96 = Math.max(3, at(.96));
    const geo = new Float32Array(n * 8), rk = new Uint8Array(n), lights = [];
    for (const al of isles) for (const s of al.songs) { s.rank = !s.plays ? 0 : s.plays >= q96 ? 4 : s.plays >= q80 ? 3 : s.plays >= q50 ? 2 : 1; rk[s.i] = s.rank; const o = s.i * 8; geo[o] = al.X + s.dx * du; geo[o + 1] = al.Y + s.dy * du; geo[o + 2] = al.X + s.ax * du; geo[o + 3] = al.Y + s.ay * du; geo[o + 4] = s.lw * du; geo[o + 5] = s.lh * du; geo[o + 6] = s.tilt; geo[o + 7] = s.side; if (s.rank === 4) lights.push(geo[o], geo[o + 1]); }
    // a wind rose where the sea is widest
    let best = null; for (let i = 0; i < 400; i++) { const x = (hash('rose', i) - .5) * PW * .8, y = (hash('rose', i + 999) - .5) * PH * .8; let d = Math.min(PW / 2 - Math.abs(x), PH / 2 - Math.abs(y)) * 1.2; for (const A of groups) { const q = A.rect, ddx = Math.max(q[0] - x, 0, x - q[2]), ddy = Math.max(q[1] - y, 0, y - q[3]); d = Math.min(d, Math.hypot(ddx, ddy)); if (d < (best ? best[2] : 0)) break; } if (!best || d > best[2]) best = [x, y, d]; }
    const bins = new Map(), bc = PW / 40, bin = (o, kind) => { const q = o.rect; for (let i = Math.floor(q[0] / bc); i <= Math.floor(q[2] / bc); i++) for (let j = Math.floor(q[1] / bc); j <= Math.floor(q[3] / bc); j++) { const k = kind + (i * 4096 + j); let c = bins.get(k); if (!c) bins.set(k, c = []); c.push(o); } }; for (const al of isles) bin(al, 'i'); for (const A of groups) bin(A, 'g');
    S = { n, songs, groups, isles, du, PW, PH, bins, bc, rose: best && best[2] > du * 60 ? { x: best[0], y: best[1], r: Math.min(best[2] * .8, PW * .075) } : null, route: null, ver: 0 };
    flags(m); return { op: 'laid', id: m.id, du, PW, PH, geo, rank: rk, lights: new Float32Array(lights), rose: S.rose, groups: groups.map(A => ({ name: A.name, rect: A.rect, n: A.n })), ms: Math.round(performance.now() - t0) }; }
  function flags(m) { if (!S) return; const f = m.flags, o = m.ord; for (const s of S.songs) { s.on = f ? f[s.i] : 1; s.ord = o ? o[s.i] : -1; } for (const al of S.isles) al.on = al.songs.some(s => s.on); for (const A of S.groups) A.on = A.isles.some(al => al.on);
    S.route = null; if (m.route && o) { const L = S.songs.filter(s => s.ord >= 0).sort((p, q) => p.ord - q.ord); if (L.length > 1 && L.length <= 600) S.route = L; } S.ver = m.ver; }

  /* ----- the pen ----- */
  // writing by hand: every letter a hair off its line, lighter and darker as the quill runs dry
  function write(text, font, x, y, o = {}) { const sp = o.sp || 0, seed = o.seed || 0, f = o.f || 1, tilt = o.tilt || 0, bow = o.bow || 0, loose = o.loose !== false && plainText(text);
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(f, f); g.font = font; g.textBaseline = 'alphabetic'; const w = loose ? [...text].reduce((a, c) => a + width(font, c) + sp, 0) - sp : width(font, text); let px = o.align === 'right' ? -w : o.align === 'center' ? -w / 2 : 0; const a0 = g.globalAlpha;
    if (!loose || o.px * f < 9) { if ('letterSpacing' in g) g.letterSpacing = sp + 'px'; g.fillText(text, px, 0); if ('letterSpacing' in g) g.letterSpacing = '0px'; } else { let i = 0; for (const c of text) { const cw = width(font, c), h1 = hash(c, seed + i * 13), h2 = hash(c, seed + i * 29 + 5), t = w ? (px + cw / 2) / w : 0; g.save(); g.translate(px + cw / 2, (h1 - .5) * .55 + bow * (o.align === 'center' ? (t * t * 4) : (t - .5) * (t - .5) * 4)); g.rotate((h2 - .5) * .07); g.globalAlpha = a0 * (.8 + .2 * hash(c, seed + i * 7 + 1)); g.fillText(c, -cw / 2, 0); g.restore(); px += cw + sp; i++; } }
    g.restore(); return w * f; }
  const shore = (al, grow = 0) => { const c = al.coast, N = al.N; g.beginPath(); for (let i = 0; i < N; i++) { const x = c[i * 2], y = c[i * 2 + 1], l = grow ? 1 + grow / (Math.hypot(x, y) || 1) : 1; if (i) g.lineTo(x * l, y * l); else g.moveTo(x * l, y * l); } g.closePath(); };
  function mark(s, px, pale) {   // what stands at a song's place: a ring, a dot, a town, a harbor with its anchor, a lighthouse
    const l = Math.hypot(s.dx, s.dy) || 1, ix = -s.dx / l, iy = -s.dy / l; g.save(); g.translate(s.dx, s.dy); g.lineWidth = .7; g.strokeStyle = g.fillStyle = INK; g.lineJoin = 'round';
    if (s.ord >= 0 && S.route) { g.beginPath(); g.arc(0, 0, 3.6, 0, 7); g.fillStyle = '#efe2c0'; g.fill(); g.stroke(); g.fillStyle = RED; g.font = `600 ${s.ord > 98 ? 3.4 : 4.6}px ${FACE}`; g.textAlign = 'center'; g.fillText(String(s.ord + 1), 0, 1.6); g.textAlign = 'left'; }
    else if (s.rank === 0) { g.beginPath(); g.arc(0, 0, 1.5, 0, 7); g.stroke(); }
    else if (s.rank === 1) { g.beginPath(); g.arc(0, 0, 1.5, 0, 7); g.fill(); }
    else { g.beginPath(); g.arc(0, 0, 2.3, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fillStyle = s.rank > 2 ? RED : INK; g.fill(); g.fillStyle = INK; }
    if (px > 5 && s.rank >= 2 && !(s.ord >= 0 && S.route)) { g.translate(ix * 6.5, iy * 6.5 + 1);
      if (s.rank === 2) { const r = rng(hash(s.key, 4)); for (let k = 0; k < 3; k++) { const hx = (k - 1) * 3 + (r() - .5), hy = (r() - .5) * 2.4, hw = 1.2 + r() * .5; g.beginPath(); g.moveTo(hx - hw, hy + 1.5); g.lineTo(hx - hw, hy - .3); g.lineTo(hx, hy - 1.9); g.lineTo(hx + hw, hy - .3); g.lineTo(hx + hw, hy + 1.5); g.closePath(); g.stroke(); } }
      else if (s.rank === 3) { g.lineWidth = .8; g.beginPath(); g.moveTo(0, -3.6); g.lineTo(0, 3); g.moveTo(-1.6, -2.2); g.lineTo(1.6, -2.2); g.moveTo(-2.8, .8); g.quadraticCurveTo(-2.4, 3.2, 0, 3.4); g.quadraticCurveTo(2.4, 3.2, 2.8, .8); g.stroke(); g.beginPath(); g.arc(0, -4.3, .8, 0, 7); g.stroke(); }
      else { g.beginPath(); g.moveTo(-1.5, 3); g.lineTo(-.9, -3); g.lineTo(.9, -3); g.lineTo(1.5, 3); g.closePath(); g.fillStyle = '#efe2c0'; g.fill(); g.stroke(); g.fillStyle = RED; g.fillRect(-1.1, -.6, 2.2, 1.3); g.beginPath(); g.moveTo(-1.5, -3); g.lineTo(0, -5.2); g.lineTo(1.5, -3); g.closePath(); g.fillStyle = INK; g.fill(); g.lineWidth = .45; for (let k = 0; k < 7; k++) { const an = -3.14 + k * .52; g.beginPath(); g.moveTo(Math.cos(an) * 2.6, -4 + Math.sin(an) * 2.6); g.lineTo(Math.cos(an) * 4.6, -4 + Math.sin(an) * 4.6); g.stroke(); } } }
    g.restore();
    if (s.liked && px > 3) { g.save(); g.translate(s.dx + ix * (s.rank >= 2 ? 13.5 : 6.5), s.dy + iy * (s.rank >= 2 ? 13.5 : 6.5)); g.strokeStyle = RED; g.lineWidth = 1.05; g.lineCap = 'round'; g.beginPath(); g.moveTo(-2.2, -2.3); g.quadraticCurveTo(0, .3, 2.4, 2.2); g.moveTo(2.1, -2.4); g.quadraticCurveTo(-.2, .2, -2.3, 2.3); g.stroke();
      if (px > 6) { g.translate(ix * 5.4, iy * 5.4 - .4); g.strokeStyle = INK; g.lineWidth = .5; g.fillStyle = '#b08a3a'; g.beginPath(); g.rect(-2.1, -.6, 4.2, 2.4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-2.1, -.6); g.quadraticCurveTo(0, -3.2, 2.1, -.6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; g.fillRect(-.35, -.2, .7, .9); } g.restore(); } }
  function beast(seed, x, y, f) {   // what lives where nobody has listened: a coil of sea serpent, different every time
    const r = rng(seed), humps = 2 + Math.floor(r() * 3), dir = r() < .5 ? -1 : 1; g.save(); g.translate(x, y); g.scale(f * dir, f); g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = .8; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < humps; k++) { const cx = k * 9, hh = 5.5 - k * 1.1 + r(); g.beginPath(); g.moveTo(cx - 4, 0); g.bezierCurveTo(cx - 3.4, -hh * 1.35, cx + 3.4, -hh * 1.35, cx + 4, 0); g.stroke(); g.lineWidth = .45; for (let q = 0; q < 4; q++) { const t = .25 + q * .17, sx = cx - 4 + 8 * t, sy = -hh * 4 * t * (1 - t) * 1.02; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + .5, sy + 1.5); g.stroke(); } g.lineWidth = .8; }
    g.beginPath(); g.moveTo(-9, 0); g.bezierCurveTo(-9.5, -7, -14, -9.5, -15.5, -6.5); g.bezierCurveTo(-16.5, -4.3, -13.6, -4.4, -12.4, -5.6); g.stroke(); g.beginPath(); g.arc(-13.9, -7.1, .45, 0, 7); g.fill(); g.lineWidth = .5; g.beginPath(); g.moveTo(-15.5, -6.5); g.lineTo(-17.6, -5.6); g.moveTo(-15.5, -6.5); g.lineTo(-17.3, -7.5); g.stroke();
    const tx = humps * 9 - 3; g.lineWidth = .8; g.beginPath(); g.moveTo(tx, 0); g.bezierCurveTo(tx + 1, -4.5, tx + 4, -5.5, tx + 5.5, -2.5); g.stroke();
    g.lineWidth = .45; for (let k = 0; k < humps * 2 + 3; k++) { const wx = -12 + k * 5.2 + r() * 2, wy = 1 + r() * 1.6; g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + 1.3, wy - 1.2, wx + 2.6, wy); g.stroke(); } g.restore(); }
  function drawIsle(al, scale, mask) {   // scale: picture dots for one metre
    const px = scale * S.du * 10, pale = al.on ? 1 : .26, tint = PIG[Math.floor(hash(al.A.key, 31) * PIG.length)];
    if (mask) { gm.save(); gm.translate(al.X * scale, al.Y * scale); gm.scale(S.du * scale, S.du * scale); const c = al.coast; gm.beginPath(); for (let i = 0; i < al.N; i++) gm.lineTo(c[i * 2], c[i * 2 + 1]); gm.closePath(); gm.fill(); gm.restore(); return; }
    g.save(); g.translate(al.X * scale, al.Y * scale); g.scale(S.du * scale, S.du * scale); g.globalAlpha = pale; const thin = Math.max(.75, .95 / (S.du * scale));
    if (al.unheard) {   // never played: a dotted shore in a bank of fog
      shore(al); g.strokeStyle = INK; g.lineWidth = thin; g.setLineDash([1.6, 2.6]); g.stroke(); g.setLineDash([]);
      if (px > 2.4) { const r = rng(al.seed); g.lineWidth = .55; g.globalAlpha = pale * .55; g.lineCap = 'round'; for (let k = 0, nf = 10 + Math.floor(al.a * al.b / 60); k < nf; k++) { const an = r() * 6.283, rr = .55 + r() * .75, fx = Math.cos(an) * al.a * rr * 1.15, fy = Math.sin(an) * al.b * rr * 1.1, l = 6 + r() * 9; g.beginPath(); g.moveTo(fx - l / 2, fy); g.bezierCurveTo(fx - l / 4, fy - 2.2, fx, fy + 1.6, fx + l / 4, fy - .4); g.bezierCurveTo(fx + l * .36, fy - 1.6, fx + l * .46, fy - .9, fx + l / 2, fy + .5); g.stroke(); } g.globalAlpha = pale; }
      if (al.be && px > 3) { g.fillStyle = INK; g.globalAlpha = pale * .85; if (px > 6.5) write(al.be, F_PLACE, 6, al.beY, { f: .8, align: 'center', seed: 3, px, bow: 1.2 }); beast(al.seed, 2, al.beY - 9, .78); g.globalAlpha = pale; }
    } else {
      // the water off the shore, drawn as the engravers did: lines that thin out to seaward, a wash of blue under them
      shore(al, 2.2); g.fillStyle = SEA; g.globalAlpha = pale * .2; g.fill(); if (px > 2) { shore(al, 5); g.globalAlpha = pale * .12; g.fill(); }
      if (px > 4.5) { g.save(); shore(al, 6.5); g.clip(); g.strokeStyle = SEA; g.lineWidth = .5; g.globalAlpha = pale * .62; g.beginPath(); for (let y = Math.floor(-al.b * 1.5); y < al.b * 1.5; y += 1.7) { g.moveTo(-al.a * 1.6, y + .3 * Math.sin(y)); g.lineTo(al.a * 1.6, y + .3 * Math.cos(y * 1.3)); } g.stroke(); g.restore(); }
      shore(al); g.globalAlpha = pale; g.fillStyle = '#f6ead0'; g.fill(); g.save(); g.clip(); shore(al); g.strokeStyle = tint; g.lineWidth = Math.min(9, al.a * .45); g.globalAlpha = pale * .38; g.stroke(); g.lineWidth = Math.min(3.6, al.a * .2); g.globalAlpha = pale * .34; g.stroke(); g.restore();
      // hills inland, more of them where more was played
      if (px > 3.2 && al.songs.length > 2) { const r = rng(al.seed), nh = Math.min(9, Math.floor(Math.log2(1 + al.plays) * 1.2)); g.strokeStyle = INK; g.lineWidth = .55; g.lineCap = 'round'; g.globalAlpha = pale * .8; for (let k = 0; k < nh; k++) { const hx = (r() - .5) * al.a * .9, hy = (r() < .5 ? -1 : 1) * (al.b * (.22 + r() * .42)), hw = 2.6 + r() * 2.2, hh = hw * (.8 + r() * .5); g.beginPath(); g.moveTo(hx - hw, hy); g.quadraticCurveTo(hx - hw * .2, hy - hh * 1.5, hx, hy - hh); g.quadraticCurveTo(hx + hw * .5, hy - hh * .55, hx + hw, hy); g.stroke(); g.lineWidth = .35; for (let q = 1; q < 4; q++) { g.beginPath(); g.moveTo(hx + hw * q * .2, hy - hh * (1 - q * .23)); g.lineTo(hx + hw * (q * .2 + .16), hy - hh * (1 - q * .23) + hh * .42); g.stroke(); } g.lineWidth = .55; } }
      shore(al); g.globalAlpha = pale; g.strokeStyle = INK; g.lineWidth = thin; g.lineJoin = 'round'; g.stroke();
    }
    if (al.cap && px > (al.cap.in ? 3 : 5)) { g.fillStyle = al.cap.in ? tint : INK; g.globalAlpha = pale * (al.cap.in ? .8 : .62); write(al.cap.text, F_CAPS, al.cap.x, al.cap.y + (al.cap.in ? 3.5 * al.cap.f : 0), { f: al.cap.f, sp: 1.8, align: 'center', seed: 9, px }); }
    g.fillStyle = INK;
    for (const s of al.songs) { const a = pale * (s.on ? 1 : .3); g.globalAlpha = a; if (px > 2.2) mark(s, px, a);
      if (px < 2.6) continue; g.fillStyle = INK; g.strokeStyle = INK; g.globalAlpha = a * (al.unheard ? .78 : .96);
      if (px < 5.2) { g.lineWidth = 1.5; g.globalAlpha *= .4; g.beginPath(); g.moveTo(s.ax, s.ay); g.lineTo(s.ax + s.side * s.lw * Math.cos(s.tilt), s.ay + s.side * s.lw * Math.sin(s.tilt)); g.stroke(); continue; }
      const L = s.lines, top = s.ay - (L.length - 1) * 5.25 + 3.3; for (let k = 0; k < L.length; k++) { const ox = -Math.sin(s.tilt) * k * 10.5 * s.side * 0, yy = top + k * 10.5; g.save(); g.translate(s.ax, s.ay); g.rotate(s.tilt * 1); g.translate(-s.ax, -s.ay); write(L[k], F_PLACE, s.ax + ox, yy, { align: s.side < 0 ? 'right' : 'left', seed: s.i, px, bow: s.side * .0 }); g.restore(); } }
    g.restore(); }
  function drawGroup(A, scale) { const px = scale * S.du * 10; if (px * A.cap.f < 4) return; g.save(); g.translate(A.X * scale, A.Y * scale); g.scale(S.du * scale, S.du * scale); g.fillStyle = INK; g.globalAlpha = A.on ? .74 : .22; write(A.cap.text, F_CAPS, A.cap.x, A.cap.y, { f: A.cap.f, sp: 3.2, align: 'center', seed: 5, px, bow: 2.2 }); g.restore(); }
  function drawRose(ro, scale) { const R0 = ro.r * scale; if (R0 < 6) return; g.save(); g.translate(ro.x * scale, ro.y * scale); g.strokeStyle = INK; g.lineJoin = 'round';
    g.globalAlpha = .7; g.lineWidth = Math.max(.6, R0 * .012); for (const q of [1, .93, .56]) { g.beginPath(); g.arc(0, 0, R0 * q, 0, 7); g.stroke(); } g.lineWidth = Math.max(.5, R0 * .007); for (let k = 0; k < 64; k++) { const an = k / 64 * 6.2832; g.beginPath(); g.moveTo(Math.cos(an) * R0 * .93, Math.sin(an) * R0 * .93); g.lineTo(Math.cos(an) * R0 * (k % 2 ? .965 : 1), Math.sin(an) * R0 * (k % 2 ? .965 : 1)); g.stroke(); }
    const pt = (an, len, wd, c1, c2) => { const c = Math.cos(an), s = Math.sin(an), tx = c * len * R0, ty = s * len * R0, bx = -s * wd * R0, by2 = c * wd * R0; g.beginPath(); g.moveTo(0, 0); g.lineTo(bx + c * wd * R0, by2 + s * wd * R0); g.lineTo(tx, ty); g.closePath(); g.fillStyle = c1; g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(-bx + c * wd * R0, -by2 + s * wd * R0); g.lineTo(tx, ty); g.closePath(); g.fillStyle = c2; g.fill(); g.stroke(); };
    g.globalAlpha = .82; g.lineWidth = Math.max(.5, R0 * .006); for (let k = 0; k < 16; k++) if (k % 2) pt(k / 16 * 6.2832, .52, .045, '#efe2c0', '#5d7a4a'); for (let k = 0; k < 8; k++) if (k % 2) pt(k / 8 * 6.2832, .72, .07, '#efe2c0', '#4a6878'); for (let k = 0; k < 4; k++) pt(k / 4 * 6.2832 - 1.5708, k ? .9 : 1.12, .1, '#efe2c0', k ? INK : RED);
    g.fillStyle = INK; g.beginPath(); g.arc(0, 0, R0 * .035, 0, 7); g.fill(); if (R0 > 40) { g.font = `600 ${R0 * .2}px ${FACE}`; g.textAlign = 'center'; g.fillText('N', 0, -R0 * 1.18); } g.restore(); }

  function tile(m) {
    const size = S.PW / 5 / (1 << m.L), X0 = -S.PW / 2 + m.i * size, Y0 = -S.PH / 2 + m.j * size, scale = IN / size, pad = GUT / scale, q = [X0 - pad, Y0 - pad, X0 + size + pad, Y0 + size + pad];
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, TS, TS); gm.setTransform(1, 0, 0, 1, 0, 0); gm.filter = 'none'; gm.fillStyle = '#000'; gm.fillRect(0, 0, TS, TS);
    g.setTransform(1, 0, 0, 1, GUT - X0 * scale, GUT - Y0 * scale); gm.setTransform(1, 0, 0, 1, GUT - X0 * scale, GUT - Y0 * scale);
    // the lines of the winds, from the rose to every edge
    if (S.rose) { g.strokeStyle = INK; const ro = S.rose, far = S.PW * 1.3; for (let k = 0; k < 32; k++) { const an = k / 32 * 6.2832; g.globalAlpha = k % 8 === 0 ? .2 : k % 4 === 0 ? .15 : .09; g.strokeStyle = k % 8 === 0 ? INK : k % 4 === 0 ? '#5d7a4a' : RED; g.lineWidth = Math.max(.6, scale * .0003); g.beginPath(); g.moveTo((ro.x + Math.cos(an) * ro.r) * scale, (ro.y + Math.sin(an) * ro.r) * scale); g.lineTo((ro.x + Math.cos(an) * far) * scale, (ro.y + Math.sin(an) * far) * scale); g.stroke(); } g.globalAlpha = 1; drawRose(ro, scale); }
    const seen = new Set(), bc = S.bc, each = (kind, f) => { for (let i = Math.floor(q[0] / bc); i <= Math.floor(q[2] / bc); i++) for (let j = Math.floor(q[1] / bc); j <= Math.floor(q[3] / bc); j++) { const c = S.bins.get(kind + (i * 4096 + j)); if (c) for (const o of c) if (!seen.has(o) && !(o.rect[0] > q[2] || o.rect[2] < q[0] || o.rect[1] > q[3] || o.rect[3] < q[1])) { seen.add(o); f(o); } } };
    const isles = []; each('i', al => isles.push(al)); gm.fillStyle = '#fff'; for (const al of isles) drawIsle(al, scale, true); gm2.filter = `blur(${clamp(scale * S.du * 3, 1, 7).toFixed(1)}px)`; gm2.drawImage(mk, 0, 0); gm2.filter = 'none';
    // a route: the list in its order, stop after stop
    if (S.route) { g.strokeStyle = RED; g.globalAlpha = .8; g.lineWidth = Math.max(.9, scale * S.du * 1.1); g.setLineDash([scale * S.du * 5, scale * S.du * 4]); g.lineCap = 'round'; const L = S.route; g.beginPath(); for (let k = 0; k + 1 < L.length; k++) { const a = L[k], b = L[k + 1], ax = a.al.X + a.dx * S.du, ay = a.al.Y + a.dy * S.du, bx = b.al.X + b.dx * S.du, by = b.al.Y + b.dy * S.du; if (Math.max(ax, bx) < q[0] || Math.min(ax, bx) > q[2] || Math.max(ay, by) < q[1] || Math.min(ay, by) > q[3]) continue; const d = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1), sag = d * .14 * (hash(a.key, 77) > .5 ? 1 : -1); g.moveTo(ax * scale, ay * scale); g.quadraticCurveTo(((ax + bx) / 2 + nx * sag) * scale, ((ay + by) / 2 + ny * sag) * scale, bx * scale, by * scale); } g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    const grps = []; each('g', A => grps.push(A));
    // the name of a big group once more, pale and huge across its waters: that is what you read from the door
    for (const A of grps) if (A.big && A.big.f * scale * S.du * 10 > 3) { g.save(); g.translate(A.X * scale, A.Y * scale); g.scale(S.du * scale, S.du * scale); g.fillStyle = INK; g.globalAlpha = clamp(4 / (A.big.f * scale * S.du * 7) + .02, .035, .3) * (A.on ? 1 : .4); write(A.cap.text, F_CAPS, A.big.x, A.big.y, { f: A.big.f, sp: 5, align: 'center', seed: 6, px: scale * S.du * 10 }); g.restore(); }
    for (const al of isles) drawIsle(al, scale, false); for (const A of grps) drawGroup(A, scale);
    // the frame of the chart: two lines and the scale between them
    { const fx = S.PW / 2 * .955, fy = S.PH / 2 - S.PW / 2 * .045, w = S.PW * .008; g.setTransform(scale, 0, 0, scale, GUT - X0 * scale, GUT - Y0 * scale); g.strokeStyle = INK; g.globalAlpha = .8; g.lineWidth = Math.max(1 / scale, S.PW * .0009); g.strokeRect(-fx, -fy, fx * 2, fy * 2); g.strokeRect(-fx - w, -fy - w, fx * 2 + w * 2, fy * 2 + w * 2); g.fillStyle = INK; const st = S.PW / 80; if (st * scale > 3) { for (let k = 0, x = -fx; x < fx - st * .5; x += st, k++) if (k % 2 === 0) { g.fillRect(x, -fy - w, Math.min(st, fx - x), w); g.fillRect(x, fy, Math.min(st, fx - x), w); } for (let k = 0, y = -fy; y < fy - st * .5; y += st, k++) if (k % 2 === 0) { g.fillRect(-fx - w, y, w, Math.min(st, fy - y)); g.fillRect(fx, y, w, Math.min(st, fy - y)); } } g.globalAlpha = 1; }
    const a = g.getImageData(0, 0, TS, TS), b = gm2.getImageData(0, 0, TS, TS).data, d = a.data; for (let i = 3; i < d.length; i += 4) d[i] = b[i - 3];
    return { op: 'tile', id: m.id, ver: m.ver, px: d.buffer }; }

  onmessage = e => { const m = e.data; try { if (m.op === 'lay') { const r = lay(m); postMessage(r, [r.geo.buffer, r.rank.buffer, r.lights.buffer]); } else if (m.op === 'flags') flags(m); else if (m.op === 'like') { if (S && S.songs[m.i]) { S.songs[m.i].liked = m.liked; S.ver = m.ver; } } else if (m.op === 'tile') { if (!S) return; const r = tile(m); postMessage(r, [r.px]); } } catch (err) { postMessage({ op: 'oops', say: String(err && err.stack || err), id: m.id, was: m.op }); } };
};

/* ---------- the paper, the lamp and the table, for every dot of the picture ---------- */
const DICE = `
uint pU(uvec2 p){ p *= uvec2(1597334673u, 3812015801u); uint n = (p.x ^ p.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return n; }
float pH(vec2 p){ return float(pU(uvec2(ivec2(floor(p)) + 65536)) >> 8)/16777216.; }
float pN(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(pH(i), pH(i + vec2(1, 0)), f.x), mix(pH(i + vec2(0, 1)), pH(i + vec2(1, 1)), f.x), f.y); }
float pF(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*pN(p); p = p*2.03 + 17.1; a *= .5; } return s; }
float pF3(vec2 p){ return pN(p)*.57 + pN(p*2.03 + 17.1)*.29 + pN(p*4.1 + 5.)*.14; }
// round spots strewn about: how deep inside the nearest one (0 outside)
float pDots(vec2 p, float fill){ vec2 i = floor(p), f = fract(p); float m = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y), h = vec2(pH(i + o), pH(i + o + 71.)); float r = .12 + .3*pH(i + o + 133.); if (pH(i + o + 211.) < fill) m = max(m, 1. - length(o + h - f)/r); } return max(m, 0.); }
// a layer of fine things is left out once it is finer than a dot of the picture (ww: how wide a dot is, f: how many to a metre)
float pS(float f, float ww){ return clamp(1.2 - f*ww*1.6, 0., 1.); }
uniform vec4 lamp, sheet, flash;   // the lamp: where, how bright; the sheet: half its width, half its height, a tenth of a line in metres; the lightning: where it stands, how bright, the sea's own glimmer
#define ALIVE lamp.w
float lampOn(vec3 P, vec3 n){ vec3 d = lamp.xyz - P; float r2 = dot(d, d); return lamp.z*lamp.z/r2*max(dot(n, d)*inversesqrt(r2), 0.)/max(dot(n, sunD), .08); }
// the light of the storm comes through the stern windows behind you: the bars of the windows lie across the table, rain runs down the glass
vec3 storm(vec3 P, vec3 n){ vec3 d = normalize(vec3(flash.x, -9., flash.y) - P); float s = (-2.6 - P.y)/d.y; vec3 q = P + d*s; float run = pN(vec2(q.x*30., q.z*7. + time*1.3));
  q.x += (run - .5)*.02; float bx = abs(fract(q.x/.56 + .5) - .5)*.56, bz = abs(fract((q.z - .2)/.3 + .5) - .5)*.3, soft = .012 + s*.006, bars = smoothstep(.02, .02 + soft, bx)*smoothstep(.012, .012 + soft, bz), frame = smoothstep(1.72, 1.6, abs(q.x))*smoothstep(.16, .24, q.z)*smoothstep(1.3, 1.2, q.z);
  return (vec3(.5, .78, 1.)*flash.z + vec3(.03, .075, .07)*flash.w)*bars*frame*(.72 + .28*run)*max(dot(n, d), 0.); }
`;
const PAPER_AT = `
uniform vec4 wet[6], lite[8];   // drops that fell from the beam: where, how wide, how long ago; the lighthouses in sight: where, their own beat
vec3 lit8(vec2 c){ vec3 s = vec3(0.); float line = sheet.z*10.; for (int i = 0; i < 8; i++){ if (lite[i].w <= 0.) continue; vec2 r = (c - lite[i].xy)/line; r.y += .42; float d2 = dot(r, r), fl = .72 + ALIVE*(.2*sin(time*(7. + lite[i].z*5.) + lite[i].z*40.) + .12*sin(time*23.7 + lite[i].z*90.)); s += vec3(1.5, .78, .22)*lite[i].w*fl*(exp(-d2*1.1)*.5 + exp(-d2*60.)*2.4); } return s; }
uniform vec4 hole[6];   // where cannon balls went through: place, how wide, how much the edge still glows
vec2 holeAt(vec2 c){ vec2 m = vec2(1e3, 0.); for (int i = 0; i < 6; i++){ if (hole[i].z <= 0.) continue; float d = length(c - hole[i].xy)/hole[i].z; d += (pN(c/hole[i].z*1.7 + float(i)*9.) - .5)*.5 + (pN(c/hole[i].z*6.) - .5)*.16; if (d < m.x) m = vec2(d, hole[i].w); } return m; }
uniform vec4 hotA, hotB, selA, selB, curU, lensU;   // the name under the hand and the keyboard's name (where it starts, how long and tall; its slant, its side, how strongly); the playing song's place; the loupe
float cockle(vec2 c){ return pF3(c*7. + 3.)*.012 + pN(c*31. + 9.)*.0016; }
float inName(vec2 c, vec4 A, vec4 B){ vec2 r = c - A.xy; float lx = (r.x*B.x + r.y*B.y)*B.z, ly = -r.x*B.y + r.y*B.x, m = sheet.z; return smoothstep(-m*4., -m*2., lx)*smoothstep(A.z + m*4., A.z + m*2., lx)*smoothstep(A.w + m*3., A.w + m*1.5, abs(ly)); }
// the sheet at one place: old skin and the ink on it. t: the ink there, show: how much of it has come; nn: which way the skin faces, rough: how dull it is
vec3 paperAt(vec2 c, float ww, vec4 t, float show, out vec3 nn, out float rough){
  vec2 e = sheet.xy - abs(c); float rim = min(e.x, e.y), fineq = sheet.w; if (rim < .08) rim += (pF(c*38.) - .5)*.014 + (pN(c*420.) - .5)*.0018*pS(420., ww);
  vec3 ink = mix(vec3(1.), pow(t.rgb, vec3(2.75)), show); vec2 hd = holeAt(c); if (hd.x < 1.) rim = -1.;
  // old skin: clouds of darker and lighter, pores, fibres, spots of damp, the folds it was kept in, a brown edge where hands and years have been
  float big = pF(c*3.1 + 4.), mid = pF3(c*17. + 9.), fib = (pN(c*vec2(900., 2600.)) - .5)*pS(2600., ww) + (pN(c.yx*vec2(1400., 5200.) + 7.) - .5)*pS(5200., ww)*.7;
  float pore = 0., fox = 0.; if (fineq > .5) { float ps = pS(2400., ww), fs = pS(210., ww); if (ps > 0.) pore = pDots(c*2400., .5)*ps*smoothstep(.4, .65, pN(c*23. + 2.)); if (fs > 0.) fox = smoothstep(0., .7, pDots(c*150. + 31., .09))*fs*smoothstep(.5, .78, pN(c*5. + 2.)); }
  vec3 skin = mix(vec3(.47, .33, .17), vec3(.70, .56, .34), clamp(big*1.35 - .18 + (mid - .5)*.5, 0., 1.));
  skin *= 1. + fib*.14 - pore*.22; skin = mix(skin, vec3(.36, .22, .1), min(fox, 1.)*.3);
  vec2 fold = abs(vec2(fract(c.x/(sheet.x*.667) + .5) - .5, fract(c.y/(sheet.y*1.) + .5) - .5))*vec2(sheet.x*.667, sheet.y); float fl = min(fold.x, fold.y), crease = smoothstep(.004, 0., fl)*(.6 + .4*pN(c*90.));
  skin *= 1. - crease*.22; ink = mix(ink, vec3(1.), crease*.45*step(.5, pN(c*260.)));
  skin *= mix(.5, 1., smoothstep(0., .06, rim + (big - .5)*.04)); skin = mix(skin, vec3(.10, .05, .025), smoothstep(.007, 0., rim)*.85);
  float land = t.a*show, damp = 0.; skin *= 1. + land*.06;
  for (int i = 0; i < 6; i++){ if (wet[i].z <= 0.) continue; float d = length(c - wet[i].xy)/wet[i].z + (pN(c/wet[i].z*2.3 + float(i)*5.) - .5)*.35, age = wet[i].w, in_ = smoothstep(1., .9, d); damp = max(damp, in_*(1. - age)); skin *= 1. - in_*mix(.3, .06, age) - smoothstep(.12, 0., abs(d - .97))*.16*age; ink = mix(ink, vec3(dot(ink, vec3(.33))*.5 + .5), in_*.25); }
  skin = mix(vec3(.012, .009, .007), skin, smoothstep(1., 2.1, hd.x)); ink = mix(vec3(1.), ink, smoothstep(1.2, 2., hd.x));
  // the bay of the playing song takes color: the water blue-green, the land warm
  { float d = length(c - curU.xy), in_ = smoothstep(curU.z, curU.z*.55, d)*curU.w; skin = mix(skin, mix(skin*vec3(.42, .86, .92), skin*vec3(1.16, 1.02, .7), smoothstep(.25, .6, land)), in_*.8); }
  float inkk = 1. - dot(ink, vec3(.33));
  // the name under the hand is written again in red; the keyboard's name stands in a drawn ring
  { float h = inName(c, hotA, hotB)*hotB.w; ink = mix(ink, mix(vec3(1.), vec3(.62, .07, .03), clamp(inkk*1.6, 0., 1.)), h);
    vec2 r = c - selA.xy; float lx = (r.x*selB.x + r.y*selB.y)*selB.z, ly = -r.x*selB.y + r.y*selB.x, m = sheet.z; vec2 q = vec2((lx - selA.z*.5)/(selA.z*.5 + m*7.), ly/(selA.w + m*4.5)); float el = length(q), wob = (pN(vec2(atan(q.y, q.x)*3., 1.)) - .5)*.08, ring = smoothstep(.07, .0, abs(el - 1. - wob) - .012)*selB.w*step(atan(q.y, -q.x) + 3.1416, selB.w*6.4); ink = mix(ink, vec3(.5, .06, .03), ring*.85); }
  // it does not lie flat: waves in the skin, a ridge along every fold, the edge curling up
  vec2 g = vec2(0.); if (fineq > .5) { float h0 = cockle(c), hx = cockle(c + vec2(.004, 0.)), hy = cockle(c + vec2(0., .004)); g = vec2(hx - h0, hy - h0)/.004; } else g = (vec2(pN(c*9. + 3.), pN(c*9. + 40.)) - .5)*.09;
  g += vec2(sign(fract(c.x/(sheet.x*.667) + .5) - .5)*smoothstep(.012, 0., fold.x), sign(fract(c.y/sheet.y + .5) - .5)*smoothstep(.012, 0., fold.y))*.35;
  g += -sign(c)*vec2(step(e.x, e.y), step(e.y, e.x))*smoothstep(.05, 0., min(e.x, e.y))*.5;
  nn = normalize(vec3(-g.x, g.y, 1.) + vec3(fib*.25, fib*.18, 0.)*(1. - damp)); rough = mix(clamp(mix(.62, .5, inkk) + fib*.12 + pore*.2, .3, 1.), .3, damp);
  return rim < 0. ? vec3(-1.) : skin*ink; }
`;
const PAPER = DICE + PAPER_AT + `
uniform vec4 tr, seaU, shipU;   // this sheet of ink: left, top, one over its width, how much of it has come; the sea: its middle, how far it has spread, how real it is; the ship: where, which way, how fast
// a sea running before the storm: sharp crests, four sizes of wave, each on its own way
float swell(vec2 w, float t){ float h = 0., a = 1., k = .5; vec2 d = vec2(.94, .34); for (int i = 0; i < 4; i++){ float ph = dot(d, w)*k + t*(1.5 + float(i)*.7) + pN(w*.25*k + float(i)*7.)*3.2; h += a*(1. - abs(sin(ph))); d = mat2(.8, -.6, .6, .8)*d; a *= .52; k *= 1.87; } return h; }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  vec2 c = vec2(P.x, -P.y); float ww = max(fwidth(c.x), fwidth(c.y)), line = sheet.z*10.; vec2 ci = c;
  // the ink parts before the ship and closes behind it
  { vec2 r = c - shipU.xy, f = vec2(cos(shipU.z), -sin(shipU.z)); float al = dot(r, f)/line, ac = (r.x*f.y - r.y*f.x)/line, bow = exp(-max(al - 2.6, 0.)*.9 - max(2.6 - al, 0.)*.22)*exp(-ac*ac*.22); ci += vec2(f.y, -f.x)*sign(ac)*bow*shipU.w*line*.55*(1. + .4*sin(al*2.4 - time*9.)); }
  vec2 tuv = (${GUT}. + ${TS - GUT * 2}.*(ci - tr.xy)*tr.z)/${TS}.; vec4 t = texture(emap, tuv);
  float sea = seaU.w*smoothstep(seaU.z, seaU.z*.86 - line*2., length(c - seaU.xy) + (pF3(c/line*.22) - .5)*seaU.z*.25), front = seaU.w*smoothstep(line*5., 0., abs(length(c - seaU.xy) + (pF3(c/line*.22) - .5)*seaU.z*.25 - seaU.z*.93)); vec3 wn = vec3(0., 0., 1.); float hw = 0., lnd = t.a*tr.w;
  if (sea > .001) { vec2 w = c/line; float e = .12; hw = swell(w, time); wn = normalize(vec3(-(swell(w + vec2(e, 0.), time) - hw)/e*.42, (swell(w + vec2(0., e), time) - hw)/e*.42, 1.)); vec2 q = (ci - tr.xy)*tr.z, off = wn.xy*tr.z*line*.9*sea*(1. - lnd)*smoothstep(0., .06, min(min(q.x, q.y), 1. - max(q.x, q.y))); t.rgb = texture(emap, tuv + off*${(TS - GUT * 2) / TS}).rgb; }   // what is written lies under the water now, and wavers
  vec3 nn; float ro; vec3 col = paperAt(c, ww, t, tr.w, nn, ro); if (col.r < 0.) discard; s.base = col; s.n = nn; s.rough = ro;
  if (sea > .001) { float wet = sea*smoothstep(.62, .3, lnd), deep = smoothstep(.5, .02, lnd), brk = pN(c/line*vec2(1.1, 2.6) + vec2(time*.6, 0.)), crest = smoothstep(1.72, 2.05, hw)*smoothstep(.35, .7, brk), surf_ = smoothstep(.16, .4, lnd + (pN(c/line*1.7 - time*.7) - .5)*.16)*smoothstep(.62, .4, lnd)*(.55 + .45*sin(lnd*26. - time*4. + pN(c/line*.8)*6.));
    float under = clamp(dot(col, vec3(.4, .45, .15))/.42, 0., 1.), lift = smoothstep(.9, 1.9, hw);   // the writing lies on the bottom, the light comes through the backs of the waves
    vec3 water = mix(vec3(.13, .4, .33), mix(vec3(.022, .1, .11), vec3(.05, .21, .2), lift), deep)*(.3 + .7*under);
    water = mix(water, vec3(.66, .74, .7), clamp(crest*.75 + surf_*.95, 0., 1.));
    s.base = mix(col, water, wet); s.n = normalize(mix(nn, wn, wet)); s.rough = mix(ro, mix(.1, .6, clamp(crest + surf_, 0., 1.)), wet);
    // the islands stand up out of it
    { float lx = texture(emap, tuv + vec2(3./${TS}., 0.)).a - t.a, ly = texture(emap, tuv + vec2(0., 3./${TS}.)).a - t.a; s.n = normalize(s.n + vec3(-lx, ly, 0.)*3.*sea*smoothstep(.1, .5, lnd)); }
    vec3 vi = normalize(P - eye), fd = normalize(vec3(flash.x, -9., flash.y) - P); s.emis += vec3(.5, .78, 1.)*flash.z*pow(max(dot(reflect(vi, s.n), fd), 0.), 90.)*wet*3. + s.base*vec3(.3, .5, .6)*flash.z*wet*.5; }
  s.emis += s.base*lit8(c); s.base = mix(s.base, vec3(.7, .76, .72), front*.85); s.emis += vec3(2.4, .55, .06)*smoothstep(1.5, 1., holeAt(c).x)*holeAt(c).y*(.5 + .5*pN(c/line*9. + time*3.));
  s.sun = lampOn(P, s.n)*max(dot(s.n, sunD), .08)/max(dot(vec3(0., 0., 1.), sunD), .08); s.ao = 1.; s.emis += s.base*storm(P, s.n);
  // beside the loupe the lamp's light comes together again, a bright sickle on the side away from the lamp; right under its rim it is dark
  { vec2 o = (P.xy - lensU.xy)/lensU.z, l = normalize(lamp.xy - lensU.xy + 1e-5); float d = length(o), a = dot(o/max(d, 1e-4), -l); s.sun *= 1. + lensU.w*1.6*smoothstep(.55, 1., a)*smoothstep(1.02, 1.12, d)*smoothstep(1.75, 1.2, d); s.sun *= mix(1., .55, lensU.w*smoothstep(1.16, 1.02, d)); }
}`;
const GLASS = DICE + PAPER_AT + `
uniform vec4 r0, r1, r2, r3, dome; uniform sampler2D t0, t1, t2, t3;   // the four sheets of ink under the loupe; the dome: its rim's height, its top's height over that, the radius of its curve, how much stronger it reads than its shape gives
vec4 inkAt(vec2 c){ vec2 q = (c - r0.xy)*r0.z; if (r0.w > 0. && q.x >= 0. && q.y >= 0. && q.x < 1. && q.y < 1.) return textureLod(t0, (${GUT}. + ${TS - GUT * 2}.*q)/${TS}., 0.);
  q = (c - r1.xy)*r1.z; if (r1.w > 0. && q.x >= 0. && q.y >= 0. && q.x < 1. && q.y < 1.) return textureLod(t1, (${GUT}. + ${TS - GUT * 2}.*q)/${TS}., 0.);
  q = (c - r2.xy)*r2.z; if (r2.w > 0. && q.x >= 0. && q.y >= 0. && q.x < 1. && q.y < 1.) return textureLod(t2, (${GUT}. + ${TS - GUT * 2}.*q)/${TS}., 0.);
  q = (c - r3.xy)*r3.z; if (r3.w > 0. && q.x >= 0. && q.y >= 0. && q.x < 1. && q.y < 1.) return textureLod(t3, (${GUT}. + ${TS - GUT * 2}.*q)/${TS}., 0.); return vec4(1., 1., 1., 0.); }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  vec3 n = normalize(O - vec3(0., 0., dome.x + dome.y - dome.z)), vi = normalize(P - eye), rr = refract(vi, n, 1./1.5); if (O.z < dome.x*.98) n = normalize(vec3(O.xy, 0.));
  float way = P.z/max(-rr.z, .08); vec2 hit = P.xy + rr.xy*way; hit = lensU.xy + (hit - lensU.xy)/dome.w;   // through the glass down to the sheet
  vec2 c = vec2(hit.x, -hit.y); float ww = max(fwidth(c.x), fwidth(c.y)); vec3 nn; float ro; vec3 col = paperAt(c, ww, inkAt(c), 1., nn, ro); if (col.r < 0.) col = vec3(.03, .02, .012);
  vec3 Q = vec3(hit, 0.); float lit = lampOn(Q, nn)*max(dot(nn, sunD), .08), rim = length(O.xy);
  vec3 thr = pow(vec3(.86, .95, .9), vec3(way/lensU.z*.9 + .15));   // old glass is a little green, more so where it is thick
  s.base = vec3(0.); s.metal = 0.; s.rough = .03; s.n = n; s.sun = lamp.z*lamp.z/dot(lamp.xyz - P, lamp.xyz - P);
  s.emis = (col*(sunC*lit*(1.05 + .5*smoothstep(.75, .0, rim)) + amb*2.) + col*storm(Q, nn) + col*lit8(c))*thr*smoothstep(1.0, .93, rim) + vec3(.02, .03, .026)*smoothstep(.8, 1., rim);
}`;
const METAL = DICE + `
uniform vec4 kind;   // 0 brass, 1 pewter, 2 gold, 3 steel; how worn; how big the thing is (for the fineness of its scratches)
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  float k = kind.x, sc = 1., w = pF3(O.xy*5. + O.z*9. + k*5.), scr = pN(vec2(dot(O.xy, vec2(.8, .6))*11., dot(O, vec3(-.6, .8, .3))*kind.z)), dirt = smoothstep(.35, .7, pF3(O.xz*7. + O.y*11. + 3.));
  vec3 col = k < .5 ? mix(vec3(.62, .40, .14), vec3(.93, .72, .34), w) : k < 1.5 ? mix(vec3(.36, .36, .35), vec3(.62, .61, .58), w) : k < 2.5 ? mix(vec3(.85, .58, .16), vec3(1., .82, .42), w) : mix(vec3(.42, .43, .45), vec3(.75, .76, .78), w);
  s.base = mix(col, col*vec3(.32, .26, .2), dirt*kind.y); s.metal = 1. - dirt*kind.y*.5; s.rough = clamp((k < .5 ? .24 : k < 1.5 ? .42 : k < 2.5 ? .2 : .16) + (scr - .5)*.22 + dirt*kind.y*.4, .06, 1.);
  s.n = normalize(s.n + (scr - .5)*.05*vec3(.8, .6, 0.)); s.sun = lamp.z*lamp.z/dot(lamp.xyz - P, lamp.xyz - P);
  if (k > 1.5 && k < 2.5) { float r = length(O.xy)/sc, a = atan(O.y, O.x), top = step(.5, abs(normalize(N).z)); float em = (sin(a*13.)*smoothstep(.5, .62, r)*smoothstep(.86, .74, r) + smoothstep(.06, .0, abs(r - .9)) - smoothstep(.34, .3, r)*sin(a*4. + r*20.)*.6)*top; s.n = normalize(s.n + vec3(cos(a), sin(a), 0.)*em*.3); s.base *= 1. - .25*smoothstep(.2, .8, abs(em)); }
}`;
const CARVED = DICE + `
uniform vec4 kind;   // 0 dark turned wood, 1 a carved ship of pale wood, 2 sailcloth, 3 leather; its size
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  float k = kind.x, sc = 1., g1 = pF3(vec2(O.x*3., (O.y + O.z)*26.) + k*9.), fine = pN(vec2(O.x*12., (O.y - O.z)*kind.z));
  vec3 col = k < .5 ? mix(vec3(.1, .04, .02), vec3(.3, .12, .05), g1) : k < 1.5 ? mix(vec3(.13, .065, .028), vec3(.34, .19, .085), g1) : k < 2.5 ? mix(vec3(.62, .56, .44), vec3(.86, .8, .66), g1) : k < 3.5 ? mix(vec3(.12, .06, .03), vec3(.24, .13, .06), g1) : vec3(.46, .035, .025);
  s.base = col*(.82 + fine*.36); s.rough = k < .5 ? .28 + fine*.2 : k < 1.5 ? .5 + fine*.3 : .85; s.coat = k < .5 ? .5 : k < 1.5 ? .15 : k > 3.5 ? .7 : 0.; s.sun = lamp.z*lamp.z/dot(lamp.xyz - P, lamp.xyz - P);
  if (k > 1.5 && k < 2.5) { s.sss = .6; s.base *= .85 + .15*sin(O.z*70.); }
}`;
const WOOD = `
// old oak: boards with their own run of grain, pores, rays, worn pale where arms have lain, dark in the joints
vec4 oak(vec2 c, float ww, out vec3 nn){ float pl = c.y/.172 + .37, id = floor(pl), fy = fract(pl), off = pH(vec2(id, 3.))*7.; vec2 q = vec2(c.x + off, c.y + id*.31);
  float wav = pF3(vec2(q.x*1.1, q.y*5.) + id*13.), ring = fract((q.y + wav*.05)*38. + pN(vec2(q.x*.7, id))*3.), late = smoothstep(.0, .5, ring)*smoothstep(1., .62, ring);
  float pores = smoothstep(.55, .9, pN(vec2(q.x*160., q.y*2600.)))*pS(2600., ww)*late, fine = (pN(vec2(q.x*55., q.y*4200.)) - .5)*pS(4200., ww), ray = smoothstep(.72, .95, pN(vec2(q.x*26., q.y*520.) + 9.))*pS(520., ww);
  vec3 wood = mix(vec3(.12, .078, .046), vec3(.3, .2, .115), clamp(late*.75 + wav*.4 + fine*.3, 0., 1.)); wood *= 1. - pores*.55; wood = mix(wood, wood*1.5, ray*.35);
  float gap = smoothstep(.0, .012, fy)*smoothstep(1., .988, fy), wear = pF(c*4.2 + 60.), scr = smoothstep(.93, 1., pN(vec2(c.x*9. + c.y*31., c.y*700. - c.x*60.)))*pS(700., ww);
  wood *= mix(.14, 1., gap)*(.72 + wear*.5); wood = mix(wood, vec3(.3, .2, .11), scr*.3);
  nn = normalize(vec3(fine*.12, (smoothstep(.016, 0., fy) - smoothstep(.984, 1., fy))*.7 + (late - .5)*.06*pS(60., ww) + fine*.3, 1.));
  return vec4(wood, clamp(.3 + wear*.32 + pores*.4 + (1. - gap)*.5 + scr*.3, .18, 1.)); }
`;
const TABLE = DICE + WOOD + `
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  vec2 c = P.xy; float ww = max(fwidth(c.x), fwidth(c.y)); vec3 nn; vec4 w = oak(c, ww, nn); s.base = w.rgb; s.rough = w.a; s.n = nn;
  // the sheet lies on it: dark right under its edge, a soft shade a little further out
  vec2 d = abs(c) - sheet.xy; float out_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.), con = mix(.35, 1., smoothstep(0., .012, out_))*mix(.75, 1., smoothstep(0., .07, out_));
  s.sun = lampOn(P, vec3(0., 0., 1.))*con; s.ao = con; s.emis += s.base*storm(P, s.n)*con;
}`;
const WALL = DICE + WOOD + `
uniform vec4 turn;   // which way the boards run on this piece
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  vec2 c = turn.x > .5 ? vec2(P.z*1.02 + 7., P.x + 3.) : vec2(P.y + 11., P.x*1.01 + 5.); float ww = max(fwidth(c.x), fwidth(c.y)); vec3 nn; vec4 w = oak(c*vec2(1., .8), ww, nn); s.base = w.rgb*turn.y; s.rough = min(1., w.a + .25);
  vec3 n0 = normalize(N); s.sun = lampOn(P, n0)*max(dot(n0, sunD), 0.)/max(dot(n0, sunD), .08); s.emis += s.base*storm(P, n0)*turn.z + s.base*vec3(.2, .19, .18)*(.6 + .4*pN(P.xy*1.3));   // what the lamp throws back from deck and sheet: the dark keeps its boards
}`;

/* ---------- what the room holds ---------- */
let wk = null, mesh = {}, mat = {}, lib = [], libAt = new Map(), kOf = new Int32Array(0), libOf = new Int32Array(0), chart = null, layId = 0, ver = 0, laidFor = '', cells = null, aniso = null;
const tiles = new Map(), pool = [], asked = new Map(), cam = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, vx: 0, vy: 0, vz: 0, D: 2, tilt: .5, touched: 0 }, ptr = { x: -1, y: -1, in: false }, lampU = [0, .5, 1, 1], sheetU = [1.1, .66, .0005, 1], flashU = [0, 2, 0, 1];
const later = [], inbox = []; let midK = 0, grab = null, fling = null, lastSel = -1, hoverK = -1;
const tableM = new Float32Array([3.3, 0, 0, 0, 0, 2.0, 0, 0, 0, 0, 1, 0, -1.65, -1.0, -.003, 1]);
let strike = null, nextStrike = 4;
const floorM = new Float32Array([8, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, -4, -3.5, -.78, 1]), wallM = new Float32Array([8, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2.6, 0, -4, 1.75, -.78, 1]), apronM = new Float32Array([3.3, 0, 0, 0, 0, 1, 0, 0, 0, 0, .09, 0, -1.65, -1.0, -.093, 1]);
// what the brass and the glass see round them: the low deck with its beams and the lamp overhead, the stern windows behind you, the lit sheet below
const env = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); let gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#2a1a0c'); gr.addColorStop(.34, '#140c06'); gr.addColorStop(.5, '#0b0705'); gr.addColorStop(.56, '#2a1c0e'); gr.addColorStop(.75, '#8a6634'); gr.addColorStop(1, '#b08848'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${6 + hash('bm', i) * 10 | 0},${4 + hash('bm', i) * 6 | 0},3,.8)`; g.fillRect(i * 30 + hash('bx', i) * 8, 6, 7 + hash('bw', i) * 5, 34); }
  gr = g.createRadialGradient(128, 10, 0, 128, 10, 34); gr.addColorStop(0, '#ffd890'); gr.addColorStop(.16, '#e09030'); gr.addColorStop(1, 'rgba(70,34,8,0)'); g.fillStyle = gr; g.fillRect(80, 0, 96, 50);
  for (const x0 of [0, 236]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.fillStyle = `rgb(${40 + hash('wn', i * 3 + j) * 30 | 0},${86 + hash('wn', i + j * 5) * 40 | 0},${96 + hash('wm', i * 7 + j) * 40 | 0})`; g.fillRect(x0 + i * 7, 46 + j * 6, 5.5, 4.6); } return c; };

/* the songs of the whole library, as the worker wants them */
const all = () => { try { if (typeof libTracks === 'function') { const L = libTracks(); if (L.length >= R.list.length) return L; } } catch (e) {} return R.list; };
const want2 = L => {   // where every artist sounds: the two widest directions of the sound map (when Loudbox has listened to enough)
  try { if (typeof sndSpace !== 'function') return null; const S = sndSpace(); if (!S || S.n < 12 || !S.X) return null; const D = S.D, sum = new Map(); for (const t of L) { const r = S.at.get(t.i); if (r == null) continue; const k = akey(t); let v = sum.get(k); if (!v) sum.set(k, v = new Float64Array(D + 1)); for (let d = 0; d < D; d++) v[d] += S.X[r * D + d]; v[D]++; }
    if (sum.size < 4) return null; const V = [...sum.entries()].map(([k, v]) => [k, Array.from(v.subarray(0, D), x => x / v[D])]), mean = new Float64Array(D); for (const [, v] of V) for (let d = 0; d < D; d++) mean[d] += v[d] / V.length; for (const [, v] of V) for (let d = 0; d < D; d++) v[d] -= mean[d];
    const axis = skip => { let a = Array.from({ length: D }, (_, d) => hash('ax' + d, skip ? 2 : 1) - .5); for (let it = 0; it < 24; it++) { const b = new Float64Array(D); for (const [, v] of V) { let p = 0; for (let d = 0; d < D; d++) p += v[d] * a[d]; for (let d = 0; d < D; d++) b[d] += v[d] * p; } if (skip) { let p = 0; for (let d = 0; d < D; d++) p += b[d] * skip[d]; for (let d = 0; d < D; d++) b[d] -= skip[d] * p; } const l = Math.hypot(...b) || 1; a = Array.from(b, x => x / l); } return a; }, a1 = axis(null), a2 = axis(a1), out = {};
    for (const [k, v] of V) { let x = 0, y = 0; for (let d = 0; d < D; d++) { x += v[d] * a1[d]; y += v[d] * a2[d]; } out[k] = [x, y]; } return out; } catch (e) { return null; } };
const akey = t => String(t.akeys && t.akeys[0] || t.artist || '').toLowerCase(), alkey = t => { try { if (typeof albumKeyOf === 'function') return albumKeyOf(t); } catch (e) {} return akey(t) + '|' + String(t.album || t.title).toLowerCase(); };
const waveOf = t => { try { return typeof slWaves === 'object' && slWaves[t.key] || null; } catch (e) { return null; } };
const flagsMsg = () => { const f = new Uint8Array(lib.length), o = new Int32Array(lib.length).fill(-1); kOf = new Int32Array(lib.length).fill(-1); libOf = new Int32Array(R.n).fill(-1); for (let k = 0; k < R.n; k++) { const i = libAt.get(R.list[k].key); if (i != null) { f[i] = 1; o[i] = k; kOf[i] = k; libOf[k] = i; } } let route = false; try { route = typeof ui === 'object' && !!ui.detail && R.n < lib.length && R.n <= 600; } catch (e) {} return { flags: f, ord: o, route, ver: ++ver }; };
function send() {   // a new library or a new list: lay the chart out again, or only say what is inked now
  const L = all(), sig = L.length + '|' + (L[0] && L[0].key) + '|' + (L[L.length - 1] && L[L.length - 1].key);
  if (sig !== laidFor) { laidFor = sig; lib = L; libAt = new Map(); L.forEach((t, i) => libAt.set(t.key, i)); const st = R.stats, m = { op: 'lay', id: ++layId, key: L.map(t => t.key), title: L.map(t => t.title), artist: L.map(akey), artistName: L.map(t => t.artists && t.artists[0] || t.artist || ''), album: L.map(alkey), albumName: L.map(t => t.album && t.album !== t.pl ? t.album : ''), no: L.map(t => t.n || 0), plays: L.map(t => (st.get(t.key) || { plays: 0 }).plays), liked: L.map(t => R.ctx.liked(t) ? 1 : 0), wave: L.map(waveOf), want: want2(L), ...flagsMsg() }; chart = null; wk.postMessage(m); }
  else { wk.postMessage({ op: 'flags', ...flagsMsg() }); } }
function laid(m) { if (m.id !== layId) return; chart = m; sheetU[0] = m.PW / 2; sheetU[1] = m.PH / 2; sheetU[2] = m.du;
  // which names lie where, to find the one under the hand
  const c = m.PW / 48; cells = { c, m: new Map() }; for (let i = 0; i < lib.length; i++) { const o = i * 8, g = m.geo, ex = g[o + 2] + g[o + 7] * g[o + 4], x0 = Math.min(g[o], g[o + 2], ex) - m.du * 8, x1 = Math.max(g[o], g[o + 2], ex) + m.du * 8, y0 = Math.min(g[o + 1], g[o + 3]) - g[o + 5] / 2 - m.du * 8, y1 = Math.max(g[o + 1], g[o + 3]) + g[o + 5] / 2 + m.du * 8; for (let a = Math.floor(x0 / c); a <= Math.floor(x1 / c); a++) for (let b = Math.floor(y0 / c); b <= Math.floor(y1 / c); b++) { const k = a * 4096 + b; let L = cells.m.get(k); if (!L) cells.m.set(k, L = []); L.push(i); } }
  for (const t of tiles.values()) { pool.push(t.tex); } tiles.clear(); asked.clear(); maxL = clamp(Math.ceil(Math.log2(Math.max(1, 19 * Math.min(2, R.dpr) * 1.1 / (m.du * 10 * (TS - GUT * 2) / (m.PW / 5))))), 0, 6);
  const c0 = R.ctx.current(), i0 = c0 ? libAt.get(c0.key) : null; ship.trail = []; sailTo(i0 == null ? -1 : i0, true); cam.x = cam.y = cam.tx = cam.ty = 0; cam.z = cam.tz = 0; if (i0 != null && kOf[i0] >= 0) lean(i0, 1.4); else if (R.n && R.n < lib.length) fit(); else if (R.n) lean(libOf[0], 1.4); }
let maxL = 3, leanAt = 0, leanTo = -1;
const lean = (i, wait) => { leanTo = i; leanAt = performance.now() + wait * 1000; warm(...spotOf(i), 1); };
// the sheets a place will need when the eye gets there are inked ahead of the way
const warmT = []; function warm(x, y, z) { if (!chart) return; const E = eyeOf(x, y, z), mpp = E.D / F0(), hw = R.w / 2 * mpp, hh = R.h / 2 * mpp / Math.cos(E.tilt), need = F0() * Math.min(2, R.dpr) / E.D * .95, PW = chart.PW, PH = chart.PH, until = performance.now() + 4000; warmT.length = 0;
  for (let L = 1; L <= maxL && warmT.length < 60; L++) { const size = PW / 5 / (1 << L); for (let i = Math.max(0, Math.floor((x - hw + PW / 2) / size)); i <= Math.min(5 * (1 << L) - 1, Math.floor((x + hw + PW / 2) / size)); i++) for (let j = Math.max(0, Math.floor((y - hh + PH / 2) / size)); j <= Math.min(3 * (1 << L) - 1, Math.floor((y + hh + PH / 2) / size)); j++) warmT.push([L, i, j, until]); if ((TS - GUT * 2) / size >= need) break; } }
const spotOf = i => chart ? [chart.geo[i * 8], chart.geo[i * 8 + 1]] : [0, 0];
// a list that is only part of the library: lean so far that all of it is in sight (or as near as writing can be read, over its first song)
function fit() { const g = chart.geo; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < R.n; k++) { const i = libOf[k]; if (i < 0) continue; const o = i * 8, ex = g[o + 2] + g[o + 7] * g[o + 4]; x0 = Math.min(x0, g[o], ex); x1 = Math.max(x1, g[o], ex); y0 = Math.min(y0, g[o + 1]); y1 = Math.max(y1, g[o + 1]); } if (x0 > x1) return;
  const d = dist(), F = F0(), need = Math.max((x1 - x0) * F / (R.zone.w * .8), (y1 - y0) * F / (R.zone.h * .7)), z = clamp(Math.log(Math.max(need, d.near) / d.far) / Math.log(d.near / d.far), 0, 1); leanTo = -1; fling = null; cam.tz = z; if (z >= .999 && need > d.near * .98) { const [x, y] = spotOf(libOf[0]); cam.tx = x; cam.ty = y; } else { cam.tx = (x0 + x1) / 2; cam.ty = (y0 + y1) / 2; } bound(); warm(cam.tx, cam.ty, cam.tz); }

/* the sheets of ink: a tree of squares, finer ones where the eye is close */
const newTex = () => { const t = pool.pop() || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (!t.made) { gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, TS, TS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); t.made = true; } return t; };
function gotTile(m) { const t9 = performance.now(); gotTile2(m); upMs = Math.max(upMs * .98, performance.now() - t9); }
let upMs = 0;
function gotTile2(m) { const a = asked.get(m.id); asked.delete(m.id); if (!a || !chart || a.lay !== layId) return; let t = tiles.get(m.id); if (!t) { t = { tex: newTex(), id: m.id, L: a.L, i: a.i, j: a.j, born: performance.now(), used: frameN, ver: -1, mat: null }; tiles.set(m.id, t); } else gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TS, TS, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.px)); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null); t.ver = m.ver;
  if (!t.mat) { const size = chart.PW / 5 / (1 << t.L); t.u = { tr: [-chart.PW / 2 + t.i * size, -chart.PH / 2 + t.j * size, 1 / size, 0] }; t.mat = { code: PAPER, emisMap: { t: t.tex, ready: true, w: TS, h: TS }, rough: .8, u: paperU, name: 'paper' }; t.M = new Float32Array([size, 0, 0, 0, 0, size, 0, 0, 0, 0, 1, 0, t.u.tr[0], -(t.u.tr[1] + size), 0, 1]); }
  if (tiles.size > 120) { let old = null; for (const x of tiles.values()) if (x.L > 0 && x.used < frameN - 30 && (!old || x.used < old.used)) old = x; if (old) { tiles.delete(old.id); pool.push(old.tex); } } }
let frameN = 0; const paperU = { lamp: lampU, sheet: sheetU, flash: flashU, hotA: [0, 0, 0, 0], hotB: [1, 0, 1, 0], selA: [0, 0, 0, 0], selB: [1, 0, 1, 0], curU: [0, 0, 1, 0], lensU: [0, 0, 1, 0], r0: [0, 0, 1, 0], r1: [0, 0, 1, 0], r2: [0, 0, 1, 0], r3: [0, 0, 1, 0], dome: [.1, .5, 1, 1], seaU: [0, 0, 1, 0], shipU: [0, 0, 0, 0], hole: new Float32Array(24), wet: new Float32Array(24), lite: new Float32Array(32) }, wantT = [], blank = { t: null };
const ask = (L, i, j, far) => { const id = L * 1048576 + i * 1024 + j, t = tiles.get(id); if (t && t.ver === ver) return; if (!asked.has(id)) wantT.push([id, L, i, j, far + L * .0 + (t ? 5 : 0)]); };
function pump() { if (!chart) return; let busy = inbox.length; for (const a of asked.values()) if (a.lay === layId) busy++; wantT.sort((a, b) => a[1] - b[1] && (a[1] === 0 || b[1] === 0) ? a[1] - b[1] : a[4] - b[4]); for (const [id, L, i, j] of wantT) { if (busy >= 3) break; asked.set(id, { L, i, j, lay: layId }); wk.postMessage({ op: 'tile', id, L, i, j, ver }); busy++; } wantT.length = 0; }
function show(v, L, i, j, eye, F) {   // a square of the chart: itself, or its four finer squares when they are all here
  const size = chart.PW / 5 / (1 << L), x0 = -chart.PW / 2 + i * size, y0 = -chart.PH / 2 + j * size; if (y0 >= chart.PH / 2 - 1e-6 || x0 >= chart.PW / 2 - 1e-6) return true;
  // out of the picture?
  const m = v.VP; let out = [0, 0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const px = x0 + (k & 1) * size, py = -(y0 + (k >> 1) * size), w = m[3] * px + m[7] * py + m[15], x = m[0] * px + m[4] * py + m[12], y = m[1] * px + m[5] * py + m[13]; if (x < -w) out[0]++; if (x > w) out[1]++; if (y < -w) out[2]++; if (y > w) out[3]++; if (w < 0) out[4]++; } if (out.some(o => o === 4)) return true;
  const id = L * 1048576 + i * 1024 + j, t = tiles.get(id), nx = clamp(eye[0], x0, x0 + size), ny = clamp(eye[1], -(y0 + size), -y0), d = Math.hypot(eye[0] - nx, eye[1] - ny, eye[2]), need = F / d, have = (TS - GUT * 2) / size;
  if (!t || t.ver !== ver) ask(L, i, j, d); if (t) t.used = frameN;
  if (have < need * .95 && L < maxL && t) { let ok = true; const kids = []; for (let k = 0; k < 4; k++) { const ci = i * 2 + (k & 1), cj = j * 2 + (k >> 1), cs = size / 2, cx = -chart.PW / 2 + ci * cs, cy = -chart.PH / 2 + cj * cs; if (cx >= chart.PW / 2 - 1e-6 || cy >= chart.PH / 2 - 1e-6) continue; kids.push([ci, cj]); } const marks = wantT.length; const drawn = items.length;
    for (const [ci, cj] of kids) { const c = tiles.get((L + 1) * 1048576 + ci * 1024 + cj); if (!c) { const cs = size / 2, cx = -chart.PW / 2 + ci * cs, cy = -chart.PH / 2 + cj * cs; if (seen(v, cx, cy, cs)) { ok = false; ask(L + 1, ci, cj, d); } } }
    if (ok) { for (const [ci, cj] of kids) show(v, L + 1, ci, cj, eye, F); return true; } }
  if (t) { const age = (performance.now() - t.born) / 450; t.u.tr[3] = L === 0 ? Math.min(1, age) : 1; items.push(t); return true; }
  items.push({ mat: mat.blank, M: new Float32Array([size, 0, 0, 0, 0, size, 0, 0, 0, 0, 1, 0, x0, -(y0 + size), 0, 1]), u: { tr: [x0, y0, 1 / size, 0] } }); return false; }
const seen = (v, x0, y0, size) => { const m = v.VP, out = [0, 0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const px = x0 + (k & 1) * size, py = -(y0 + (k >> 1) * size), w = m[3] * px + m[7] * py + m[15], x = m[0] * px + m[4] * py + m[12], y = m[1] * px + m[5] * py + m[13]; if (x < -w) out[0]++; if (x > w) out[1]++; if (y < -w) out[2]++; if (y > w) out[3]++; if (w < 0) out[4]++; } return !out.some(o => o === 4); };
const items = [];

/* the eye over the table */
const F0 = () => R.h / (2 * Math.tan(FOV / 2));   // picture dots for a metre, one metre away
function dist() { const PW = chart ? chart.PW : 2.2, PH = PW * .6, z = R.zone, F = F0(), tiltFar = .8, far = Math.max(PW * F / (z.w * .94), PH * Math.cos(tiltFar) * F / (z.h * .86)) * 1.05, upx = 18 * clamp(R.w / 1600, .86, 1.3), near = Math.min(far * .7, F * (chart ? chart.du * 10 : .005) / upx); return { far, near, tiltFar }; }
function eyeOf(x, y, zz) { const d = dist(), k = smooth(clamp(zz, 0, 1)), D = d.far * Math.pow(d.near / d.far, clamp(zz, 0, 1.08)), tilt = mix(d.tiltFar, .2, k), z = R.zone, mpp = D / F0(), ox = (z.x + z.w / 2 - R.w / 2) * mpp, oy = (z.y + z.h / 2 - R.h / 2) * mpp / Math.cos(tilt), at = [x - ox, -y + oy, 0]; return { D, tilt, at, eye: [at[0], at[1] - Math.sin(tilt) * D, Math.cos(tilt) * D] }; }
// the place on the chart under a point of the window
const under = (x, y) => { const r = R.ray(x, y); if (!r || r[1][2] >= -1e-4) return null; const s = -r[0][2] / r[1][2]; return [r[0][0] + r[1][0] * s, -(r[0][1] + r[1][1] * s)]; };
const bound = () => { if (!chart) return; const d = dist(), D = d.far * Math.pow(d.near / d.far, clamp(cam.tz, 0, 1)), hw = R.zone.w / 2 * D / F0(), hh = R.zone.h / 2 * D / F0(), mx = Math.max(0, chart.PW / 2 - hw * .7), my = Math.max(0, chart.PH / 2 - hh * .7); cam.tx = clamp(cam.tx, -mx, mx); cam.ty = clamp(cam.ty, -my, my); };

/* the hand: dragging moves the chart, the wheel leans you over it */
const onWheel = e => { if (!chart || e.ctrlKey) return; const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), p = under(e.clientX, e.clientY), z0 = cam.tz; cam.tz = clamp(cam.tz - d / 100 * .16, 0, 1); cam.touched = performance.now(); leanTo = -1; fling = null;
  if (p) { const dd = dist(), k = Math.pow(dd.near / dd.far, cam.tz - z0); cam.tx = p[0] + (cam.tx - p[0]) * k; cam.ty = p[1] + (cam.ty - p[1]) * k; } bound(); };
const onDown = e => { if (e.button > 0 || !chart) return; const p = under(e.clientX, e.clientY); grab = p ? { p, x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0, lx: cam.tx, ly: cam.ty } : null; fling = null; cam.touched = performance.now(); pressAt = performance.now(); };
const onMove = e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.in = true; ptr.t = performance.now(); if (!grab || !R.drag || !chart) return; const p = under(e.clientX, e.clientY); if (!p) return; const n = performance.now(); cam.tx = cam.x + grab.p[0] - p[0]; cam.ty = cam.y + grab.p[1] - p[1]; bound();
  const dt = Math.max(.004, (n - grab.t) / 1000); grab.vx = mix(grab.vx, (cam.tx - grab.lx) / dt, .4); grab.vy = mix(grab.vy, (cam.ty - grab.ly) / dt, .4); grab.lx = cam.tx; grab.ly = cam.ty; grab.t = n; cam.touched = n; leanTo = -1; };
const onUp = () => { if (grab && R.drag && performance.now() - grab.t < 90) fling = { vx: grab.vx, vy: grab.vy }; grab = null; };
const onLeave = () => { ptr.in = false; };
let pressAt = 0;

/* ---------- the things on the table: the loupe, the little ship, coins, pins, the mug, the dagger ---------- */
const Shape = () => { const a = [], n = [], u = [], ix = [], cr = (p, q, r) => { const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...nn) || 1; return [nn[0] / l, nn[1] / l, nn[2] / l]; }; const S = { a, n, u, ix,
  quad(p, q, r, s) { const b = a.length / 3, nn = cr(p, q, s); a.push(...p, ...q, ...r, ...s); for (let i = 0; i < 4; i++) n.push(...nn); u.push(0, 1, 1, 1, 1, 0, 0, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); return S; },
  tri(p, q, r) { const b = a.length / 3, nn = cr(p, q, r); a.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) n.push(...nn); u.push(0, 0, 1, 0, .5, 1); ix.push(b, b + 1, b + 2); return S; },
  box(x0, x1, y0, y1, z0, z1) { S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); S.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); S.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); S.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); S.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); return S; },
  // round the z axis: prof = [[radius, z], …]; smooth round, creased where the profile bends (soft: smooth along the profile too)
  lathe(prof, seg = 16, soft) { const nr = [], K = prof.length - 1; for (let k = 0; k < K; k++) { const dz = prof[k + 1][1] - prof[k][1], dr = prof[k + 1][0] - prof[k][0], l = Math.hypot(dz, dr) || 1; nr.push([dz / l, -dr / l]); }
    for (let k = 0; k < K; k++) { const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], b = a.length / 3; let na = nr[k], nb = nr[k]; if (soft) { const p = nr[Math.max(0, k - 1)], q = nr[Math.min(K - 1, k + 1)]; na = [(p[0] + nr[k][0]) / 2, (p[1] + nr[k][1]) / 2]; nb = [(q[0] + nr[k][0]) / 2, (q[1] + nr[k][1]) / 2]; }
      for (let i = 0; i <= seg; i++) { const t = i / seg * 6.2832, c = Math.cos(t), s = Math.sin(t); a.push(c * r0, s * r0, z0, c * r1, s * r1, z1); n.push(c * na[0], s * na[0], na[1], c * nb[0], s * nb[0], nb[1]); u.push(i / seg, 0, i / seg, 1); } for (let i = 0; i < seg; i++) { const p = b + i * 2; ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); } } return S; },
  get at() { return a.length / 3; },
  // everything from the mark on: turned (a 3x3, rows) and moved
  put(from, T, mv = [0, 0, 0]) { for (let i = from * 3; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2], nx = n[i], ny = n[i + 1], nz = n[i + 2]; if (T) { a[i] = T[0] * x + T[1] * y + T[2] * z; a[i + 1] = T[3] * x + T[4] * y + T[5] * z; a[i + 2] = T[6] * x + T[7] * y + T[8] * z; n[i] = T[0] * nx + T[1] * ny + T[2] * nz; n[i + 1] = T[3] * nx + T[4] * ny + T[5] * nz; n[i + 2] = T[6] * nx + T[7] * ny + T[8] * nz; } a[i] += mv[0]; a[i + 1] += mv[1]; a[i + 2] += mv[2]; } return S; },
  mesh() { return W.mesh({ a, n, u, i: ix }); } }; return S; };
const alongX = [0, 0, 1, 0, 1, 0, -1, 0, 0], rotZ = t => [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1], TE = .16, HC = .62, RC = (1 + HC * HC) / (2 * HC), HANDLE = -.72;
// where a thing stands: place, size, turned round, heeled over (round its own length)
const M4 = (x, y, z, s, rz = 0, heel = 0, pitch = 0) => { const c = Math.cos(rz), n = Math.sin(rz), ch = Math.cos(heel), sh = Math.sin(heel), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // Rz * Ry(pitch) * Rx(heel)
  const m = [cp, sp * sh, sp * ch, 0, ch, -sh, -sp, cp * sh, cp * ch], r = [c * m[0] - n * m[3], c * m[1] - n * m[4], c * m[2] - n * m[5], n * m[0] + c * m[3], n * m[1] + c * m[4], n * m[2] + c * m[5], m[6], m[7], m[8]];
  return new Float32Array([r[0] * s, r[3] * s, r[6] * s, 0, r[1] * s, r[4] * s, r[7] * s, 0, r[2] * s, r[5] * s, r[8] * s, 0, x, y, z, 1]); };
function things() {
  { const p = [[1, 0], [1, TE]], th = Math.asin(1 / RC); for (let i = 1; i <= 12; i++) { const t = th * (1 - i / 12); p.push([RC * Math.sin(t), TE + HC - RC + RC * Math.cos(t)]); } mesh.dome = Shape().lathe(p, 40, true).mesh(); }
  { const S = Shape().lathe([[1.0, 0], [1.14, 0], [1.17, .04], [1.17, .1], [1.13, .13], [1.15, .16], [1.15, .22], [1.11, .27], [1.03, .28], [.995, .2], [1.0, 0]], 48), f = S.at; S.lathe([[.0, 1.1], [.12, 1.1], [.135, 1.14], [.135, 1.42], [.15, 1.45], [.15, 1.5], [.12, 1.52]], 14); S.put(f, alongX).put(f, rotZ(HANDLE), [0, 0, .14]); mesh.ring = S.mesh();
    const H = Shape().lathe([[.12, 1.52], [.15, 1.6], [.2, 1.85], [.225, 2.25], [.2, 2.7], [.16, 2.95], [.19, 3.03], [.19, 3.11], [.1, 3.22], [0, 3.24]], 14, true); H.put(0, alongX).put(0, rotZ(HANDLE), [0, 0, .14]); mesh.grip = H.mesh(); }
  mesh.coin = Shape().lathe([[0, 0], [.95, 0], [1, .03], [1, .13], [.95, .16], [.87, .16], [.84, .135], [0, .135]], 28).mesh();
  mesh.pin = Shape().lathe([[0, 0], [.012, .04], [.012, .78], [.03, .8]], 6).lathe([[.03, .8], [.1, .83], [.13, .9], [.13, .95], [.09, 1.02], [0, 1.04]], 12, true).mesh();
  { const S = Shape(), xs = [-.5, -.43, -.25, 0, .22, .38, .5], bm = [.1, .135, .165, .17, .14, .08, .004], dk = [.2, .175, .15, .14, .15, .175, .215], sec = i => { const b = bm[i], x = xs[i]; return [[x, -b, dk[i]], [x, -b * .82, .055], [x, 0, 0], [x, b * .82, .055], [x, b, dk[i]]]; };
    for (let i = 0; i < 6; i++) { const A = sec(i), B = sec(i + 1); for (let k = 0; k < 4; k++) S.quad(A[k], B[k], B[k + 1], A[k + 1]); S.quad(A[4], B[4], B[0], A[0]); } { const A = sec(0); S.tri(A[0], A[1], A[2]); S.tri(A[0], A[2], A[4]); S.tri(A[2], A[3], A[4]); }
    S.box(-.34, -.3, -.14, .14, .16, .26); S.box(-.5, -.3, -.1, .1, .19, .245);   // the stern castle
    for (const [x, h] of [[-.13, .68], [.17, .57]]) S.box(x - .011, x + .011, -.011, .011, .12, h); S.box(.4, .62, -.007, .007, .2, .214); mesh.hull = S.mesh();
    S.box(-.011 - .36, .011 - .36, -.011, .011, .2, .5); const C = Shape(); C.tri([.42, 0, .215], [.6, 0, .215], [.19, 0, .52]); for (const [x, z0, z1, w] of [[-.13, .27, .46, .36], [-.13, .49, .64, .27], [.17, .25, .4, .32], [.17, .43, .54, .23], [-.36, .27, .46, .2]]) for (let k = 0; k < 4; k++) { const y0 = -w / 2 + w * k / 4, y1 = y0 + w / 4, bow = y => .05 * (1 - (2 * y / w) ** 2); C.quad([x + .014 + bow(y0), y0, z0], [x + .014 + bow(y1), y1, z0], [x + .014 + bow(y1) * .7, y1, z1], [x + .014 + bow(y0) * .7, y0, z1]); } mesh.sail = C.mesh(); }
  { const S = Shape().lathe([[0, 0], [.98, 0], [1.03, .05], [1.03, .12], [.94, .18], [.9, 1.2], [.92, 2.26], [.99, 2.32], [.99, 2.4], [.87, 2.4], [.85, .2], [0, .17]], 32); for (let i = 0; i < 9; i++) { const t0 = -1.2 + i * 2.4 / 9, t1 = t0 + 2.4 / 9, r = .62, cx = .95, cz = 1.3, p = t => [cx + Math.cos(t) * r, cz + Math.sin(t) * r * 1.25]; const [xa, za] = p(t0), [xb, zb] = p(t1); S.box(Math.min(xa, xb) - .06, Math.max(xa, xb) + .06, -.11, .11, Math.min(za, zb) - .06, Math.max(za, zb) + .06); } mesh.mug = S.mesh(); mesh.ale = Shape().lathe([[.86, 1.85], [0, 1.85]], 24).mesh(); }
  { const S = Shape(), L = .62, w = .042, t = .007, z = .012; S.quad([0, -w, z], [L * .82, -w * .8, z], [L * .82, 0, z + t], [0, 0, z + t]); S.quad([0, 0, z + t], [L * .82, 0, z + t], [L * .82, w * .8, z], [0, w, z]); S.tri([L * .82, -w * .8, z], [L, 0, z], [L * .82, 0, z + t]); S.tri([L * .82, 0, z + t], [L, 0, z], [L * .82, w * .8, z]); S.quad([0, w, z], [L * .82, w * .8, z], [L * .82, 0, z - t], [0, 0, z - t]); S.quad([0, 0, z - t], [L * .82, 0, z - t], [L * .82, -w * .8, z], [0, -w, z]); mesh.blade = S.mesh();
    const G = Shape().box(-.03, 0, -.1, .1, 0, .026); const f = G.at; G.lathe([[.034, 0], [.05, .02], [.05, .05], [.03, .07], [0, .075]], 12, true); G.put(f, alongX).put(f, [-1, 0, 0, 0, 1, 0, 0, 0, 1], [-.315, 0, .013]); mesh.guard = G.mesh();
    const H = Shape().lathe([[.022, 0], [.027, .05], [.031, .15], [.027, .26], [.024, .29]], 12, true); H.put(0, alongX).put(0, [-1, 0, 0, 0, 1, 0, 0, 0, 1], [-.03, 0, .013]); mesh.hilt = H.mesh(); }
  { const S = Shape().lathe([[0, 0], [1, 0], [1.06, .06], [1.06, .36], [1, .43], [.9, .43], [.88, .34], [.88, .15], [0, .13]], 36); for (let i = 0; i < 16; i++) { const f = S.at, l = i % 4 === 0 ? .2 : .1; S.box(.84 - l, .84, -.012, .012, .131, .134).put(f, rotZ(i / 16 * 6.2832)); } S.lathe([[.05, .13], [.05, .24], [0, .26]], 8); mesh.compass = S.mesh(); mesh.card = Shape().lathe([[.87, .132], [0, .132]], 30).mesh();
    mesh.needleN = Shape().tri([0, -.07, .23], [.74, 0, .23], [0, 0, .25]).tri([0, 0, .25], [.74, 0, .23], [0, .07, .23]).mesh(); mesh.needleS = Shape().tri([0, .07, .23], [-.74, 0, .23], [0, 0, .25]).tri([0, 0, .25], [-.74, 0, .23], [0, -.07, .23]).mesh(); }
  mat.brass = { code: METAL, metal: 1, rough: .3, u: paperU, name: 'metal' }; mat.wood = { code: CARVED, rough: .5, u: paperU, name: 'carved' }; mat.cloth = { code: CARVED, rough: .9, two: true, u: paperU, name: 'cloth' };
  mat.glass = { code: GLASS, rough: .03, u: paperU, pics: {}, name: 'glass', noShadow: true }; mat.aleM = { color: [.05, .02, .006], rough: .05, coat: 1, name: 'ale' };
  mat.dash = { decal: true, blend: true, color: [.3, .04, .02], rough: .8, noShadow: true, name: 'dash' }; }
const K = { brass: { kind: [0, .7, 120, 0] }, pewter: { kind: [1, .8, 90, 0] }, gold: { kind: [2, .35, 60, 0] }, steel: { kind: [3, .5, 300, 0] }, dark: { kind: [0, 0, 160, 0] }, ship: { kind: [1, 0, 110, 0] }, sail: { kind: [2, 0, 90, 0] }, hide: { kind: [3, 0, 200, 0] }, red: { kind: [4, 0, 60, 0] } };
const needle = { a: 1.5708, v: 0 }; let lensAuto = null;
const lens = { x: 0, y: 0, vx: 0, vy: 0, R: .04, on: 0, swing: 0, sv: 0 }, ship = { x: 0, y: 0, hd: 0, on: false, sail: null, trail: [], heel: 0, speed: 0, here: 0 }, coinB = new Float32Array(16 * 8), pinB = new Float32Array(16 * 140), dashB = new Float32Array(16 * 700), holes = [];
let liked = new Uint8Array(0), likeAt = 0, selAt = 0, hotAmt = 0, hotK = -1, nextK = [], nextAt = 0;
const nameU = (i, A, B, w) => { const g = chart.geo, o = i * 8; A[0] = g[o + 2]; A[1] = g[o + 3]; A[2] = g[o + 4]; A[3] = g[o + 5] / 2; B[0] = Math.cos(g[o + 6]); B[1] = Math.sin(g[o + 6]); B[2] = g[o + 7]; B[3] = w; };
// the sheets of ink that lie under the loupe: the finest that are all here
function under4(cx, cy, half, wantL) { const PW = chart.PW, PH = chart.PH; for (let L = Math.min(maxL, wantL); L >= 0; L--) { const size = PW / 5 / (1 << L); if (size < half * 2 && L > 0) continue; const i0 = Math.max(0, Math.floor((cx - half + PW / 2) / size)), i1 = Math.min(5 * (1 << L) - 1, Math.floor((cx + half + PW / 2) / size)), j0 = Math.max(0, Math.floor((cy - half + PH / 2) / size)), j1 = Math.min(3 * (1 << L) - 1, Math.floor((cy + half + PH / 2) / size)), out = []; let ok = true;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const t = tiles.get(L * 1048576 + i * 1024 + j); if (!t) { ok = false; ask(L, i, j, -1); } else { t.used = frameN; if (t.ver !== ver) ask(L, i, j, -1); out.push(t); } } if (ok && out.length <= 4) return out; } return []; }
function sailTo(i, now) { if (!chart || i == null || i < 0) { ship.on = false; return; } const g = chart.geo, o = i * 8, far = g[o + 4] + chart.du * 34, x = g[o + 2] + g[o + 7] * far * Math.cos(g[o + 6]), y = g[o + 3] + g[o + 7] * far * Math.sin(g[o + 6]); ship.at = i;   // it lies off the end of the song's name, in open water
  if (!ship.on || now || R.ctx.calm()) { ship.x = x; ship.y = y; ship.on = true; ship.sail = null; ship.here = performance.now(); return; } if (Math.hypot(x - ship.x, y - ship.y) < chart.du) return;
  const d = Math.hypot(x - ship.x, y - ship.y), sx = ship.x, sy = ship.y, bend = (Math.random() - .5) * .3; ship.trail.push([sx, sy]); if (ship.trail.length > 40) ship.trail.shift(); ship.sail = { sx, sy, x, y, t: 0, dur: clamp(.9 + Math.sqrt(d / (chart.du * 400)) * .9, 1, 3.2), mx: (sx + x) / 2 - (y - sy) * bend, my: (sy + y) / 2 + (x - sx) * bend }; }
function props(f, E, k, dt, now) {
  const du = chart.du, u = du * 10, U = paperU, viewW = R.w * E.D / F0();
  // the name under the hand, the keyboard's name, the playing song's bay
  if (f.hover !== hotK) { hotK = f.hover; hotAmt = 0; } hotAmt = Math.min(1, hotAmt + dt * 9); if (f.hover >= 0 && libOf[f.hover] >= 0) nameU(libOf[f.hover], U.hotA, U.hotB, hotAmt); else U.hotB[3] = 0;
  if (f.sel >= 0 && libOf[f.sel] >= 0) { nameU(libOf[f.sel], U.selA, U.selB, f.calm ? 1 : clamp((now - selAt) / 380, 0.02, 1)); } else U.selB[3] = 0;
  // the loupe lies where you point; it is as big on the glass however far you lean, and reads stronger from far away
  let p = ptr.in && !R.carry ? under(ptr.x, ptr.y) : null; if (lensAuto && (ptr.t > lensAuto.since || !R.query || now > lensAuto.since + 20000)) lensAuto = null; if (lensAuto && libOf[0] >= 0) { const g = chart.geo, o = libOf[0] * 8; p = [g[o + 2] + g[o + 7] * g[o + 4] * .5 * Math.cos(g[o + 6]), g[o + 3]]; }   // after a search the loupe slides over to the first place found
  if (p) { if (!lens.on) { lens.x = p[0]; lens.y = p[1]; } lens.on = Math.min(1, lens.on + dt * 5); const Kp = 260, Dp = 2 * Math.sqrt(Kp) * .78, n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; if (f.calm) { lens.x = p[0]; lens.y = p[1]; } else for (let i = 0; i < n; i++) { lens.vx += (Kp * (p[0] - lens.x) - Dp * lens.vx) * h; lens.x += lens.vx * h; lens.vy += (Kp * (p[1] - lens.y) - Dp * lens.vy) * h; lens.y += lens.vy * h; } }
  lens.R = Math.min(.07, viewW * .062); { const want = clamp(-lens.vx / (viewW * 2.5), -.5, .5); lens.sv += (60 * (want - lens.swing) - 9 * lens.sv) * dt; lens.swing += lens.sv * dt; }
  const labelPx = 18 * dist().near / E.D, power = clamp(13 / (1.5 * labelPx), 1, 9);
  U.lensU[0] = lens.x; U.lensU[1] = -lens.y; U.lensU[2] = lens.R; U.lensU[3] = lens.on > 0 ? 1 : 0; U.dome[0] = TE * lens.R; U.dome[1] = HC * lens.R; U.dome[2] = RC * lens.R; U.dome[3] = power;
  if (lens.on > 0) { const wantL = Math.ceil(Math.log2(Math.max(1, F0() * Math.min(2, R.dpr) / E.D * 1.5 * power / ((TS - GUT * 2) / (chart.PW / 5))))), T4 = under4(lens.x, lens.y, lens.R * 1.25 / power + du * 4, wantL), G = mat.glass;
    for (let q = 0; q < 4; q++) { const t = T4[q], r = U['r' + q]; if (t) { G.pics['t' + q] = t.mat.emisMap; r[0] = t.u.tr[0]; r[1] = t.u.tr[1]; r[2] = t.u.tr[2]; r[3] = 1; } else { G.pics['t' + q] = W.white; r[3] = 0; } }
    const M = M4(lens.x, -lens.y, 0, lens.R, lens.swing); W.add(mesh.ring, mat.brass, M, { u: K.brass }); W.add(mesh.grip, mat.wood, M, { u: K.dark }); W.add(mesh.dome, mat.glass, M, { cast: false }); }
  // the little ship: it sails to the song that plays, heels in the turn, and lies at anchor there
  if (ship.on) { let heel = 0, pitch = 0, z = 0; const s = ship.sail; if (s) { s.t += dt / s.dur; const t = Math.min(1, s.t), e = t * t * (3 - 2 * t), a = 1 - e, x = a * a * s.sx + 2 * a * e * s.mx + e * e * s.x, y = a * a * s.sy + 2 * a * e * s.my + e * e * s.y, vx = x - ship.x, vy = y - ship.y, sp = Math.hypot(vx, vy); if (sp > 1e-7) { const hd = Math.atan2(-vy, vx); let dh = hd - ship.hd; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); ship.hd += dh * Math.min(1, dt * 9); heel = clamp(dh * 2.5, -.5, .5); } ship.x = x; ship.y = y; ship.speed = sp / Math.max(dt, .001); if (t >= 1) { ship.sail = null; ship.here = now; ship.speed = 0; } }
    const roll = f.calm ? 0 : Math.sin(R.t * 1.3) * .05 + (f.a.bass || 0) * .06, L = clamp(viewW * .034, u * 5.6, .1); ship.heel += (heel - ship.heel) * Math.min(1, dt * 5); const sw = sea.t >= 0 ? paperU.seaU[3] : 0, M = M4(ship.x, -ship.y, u * (.05 + sw * (.35 + .25 * Math.sin(R.t * 2.9))), L, ship.hd, ship.heel + roll + sw * Math.sin(R.t * 2.3) * .42, (f.calm ? 0 : Math.sin(R.t * .9 + 1) * .03) + sw * Math.sin(R.t * 1.9 + 1) * .2); paperU.shipU[0] = ship.x; paperU.shipU[1] = ship.y; paperU.shipU[2] = ship.hd; paperU.shipU[3] = s ? Math.sin(Math.min(1, s.t) * 3.1416) : 0; W.add(mesh.hull, mat.cloth, M, { u: K.ship }); W.add(mesh.sail, mat.cloth, M, { u: K.sail });
    const since = ship.sail ? 0 : (now - ship.here) / 1000; { const sp = ship.at != null && !ship.sail ? spotOf(ship.at) : [ship.x, ship.y]; U.curU[0] = sp[0]; U.curU[1] = sp[1]; } U.curU[2] = u * mix(3, 9.5, smooth(clamp(since / 1.6, 0, 1))); U.curU[3] = ship.sail ? 0 : clamp(since / .5, 0, 1);
    // tonight's course behind it, dash after dash
    let nd = 0; const T = ship.trail.concat([[ship.x, ship.y]]); for (let q = T.length - 1; q > 0 && nd < 690; q--) { const [ax, ay] = T[q - 1], [bx, by] = T[q], d = Math.hypot(bx - ax, by - ay), steps = Math.floor(d / (u * .95)), rz = Math.atan2(-(by - ay), bx - ax), c = Math.cos(rz), sn = Math.sin(rz), l = u * .5, wd = u * .11; for (let j = 1; j < steps && nd < 690; j++) { const t = j / steps, x = ax + (bx - ax) * t - c * l / 2 + sn * wd / 2, y = -(ay + (by - ay) * t) - sn * l / 2 - c * wd / 2, o = nd * 16; dashB[o] = c * l; dashB[o + 1] = -sn * wd; dashB[o + 2] = 0; dashB[o + 3] = x; dashB[o + 4] = sn * l; dashB[o + 5] = c * wd; dashB[o + 6] = 0; dashB[o + 7] = y; dashB[o + 8] = 0; dashB[o + 9] = 0; dashB[o + 10] = 1; dashB[o + 11] = .0004; dashB[o + 12] = dashB[o + 13] = dashB[o + 14] = 1; dashB[o + 15] = .8; nd++; } }
    if (nd) W.many(mesh.sq, mat.dash, dashB, nd, { cast: false }, 'dash');
  } else U.curU[3] = 0;
  // the drop: for a moment the chart is the sea itself, spreading out from the ship
  { const U2 = paperU.seaU; if (sea.t >= 0) { sea.t += dt; const hold = Math.max(2.4, sea.hold) + ((f.a.drop || 0) > .5 && sea.t < 7 ? dt : 0); sea.amt = sea.t < hold ? 1 : Math.max(0, 1 - (sea.t - hold) / 1.3); U2[0] = ship.on ? ship.x : cam.x; U2[1] = ship.on ? ship.y : cam.y; U2[2] = Math.min(viewW * 1.5, u * 75) * (1 - Math.pow(1 - Math.min(1, sea.t / .75), 3)) * (sea.t < hold ? 1 : .2 + .8 * sea.amt); U2[3] = Math.min(1, sea.t / .12) * Math.min(1, sea.amt * 3); if (sea.amt <= 0) { sea.t = -1; U2[3] = 0; } } else if (f.a.onDrop && !f.calm) sea.t = 0; }
  { const H = paperU.hole; for (let q = 0; q < 6; q++) { const h = holes[q]; if (h) { H[q * 4] = h.x; H[q * 4 + 1] = h.y; H[q * 4 + 2] = h.r * Math.min(1, (now - h.t) / 60); H[q * 4 + 3] = Math.exp(-(now - h.t) / 2600); } else H[q * 4 + 2] = 0; }
    for (let q = smoke.length - 1; q >= 0; q--) { const s = smoke[q]; s.t += dt; if (s.t < 0) continue; if (s.t > s.life) { smoke.splice(q, 1); continue; } const e = s.t / s.life, dr = Math.exp(-s.t * 1.4); s.x += s.vx * dt * dr; s.y += s.vy * dt * dr; s.z += s.vz * dt * (.25 + .75 * dr); if (s.wet) { s.vz -= 9.8 * dt * .2; W.puff([s.x, s.y, Math.max(0, s.z) + u * .05], s.s, 0, 0, u * .1, .5, [.5, .5, .46, .6 * (1 - e)]); } else W.puff([s.x, s.y, s.z + u * .3], s.s * (1 + e * 3.5), s.a + s.t * .5, s.c, u * .5, 0, [.2, .17, .14, .55 * (1 - e) * Math.min(1, s.t * 8)]); }
    const hl = holes[holes.length - 1]; if (hl && now - hl.t < 260) W.lights.push({ p: [hl.x, -hl.y, u * 2], c: [9 * (1 - (now - hl.t) / 260), 4 * (1 - (now - hl.t) / 260), 1 * (1 - (now - hl.t) / 260)], r: u * 60 }); }
  // water comes through the deck in this weather: a drop falls from the beam, bursts, and its stain dries slowly
  if (!f.calm) { nextDrop -= dt * (1 + (f.a.level || 0)); if (nextDrop < 0 && !falling) { nextDrop = 4 + Math.random() * 9; const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * viewW * .3; falling = { x: clamp(E.at[0] + Math.cos(a) * rr, -chart.PW / 2, chart.PW / 2), y: clamp(-E.at[1] + Math.sin(a) * rr * .6, -chart.PH / 2, chart.PH / 2), z: E.D * .7, v: 0 }; } }
  if (falling) { falling.v += 9.8 * dt; falling.z -= falling.v * dt; if (falling.z <= 0) { drops.push({ x: falling.x, y: falling.y, r: u * (.45 + Math.random() * .7), t: now }); if (drops.length > 6) drops.shift(); for (let q = 0; q < 7; q++) smoke.push({ x: falling.x, y: -falling.y, z: 0, vx: (Math.random() - .5) * u * 9, vy: (Math.random() - .5) * u * 9, vz: u * (2 + Math.random() * 4), s: u * .09, t: 0, life: .22 + Math.random() * .15, a: 0, c: 0, wet: 1 }); falling = null; } else W.puff([falling.x, -falling.y, falling.z], u * .16, 0, 0, u * .2, .6, [.5, .55, .55, .5], [0, 0, falling.v * .012]); }
  { const Wt = paperU.wet; for (let q = 0; q < 6; q++) { const d = drops[q]; if (d) { const age = (now - d.t) / 1000; Wt[q * 4] = d.x; Wt[q * 4 + 1] = d.y; Wt[q * 4 + 2] = d.r * (.35 + .65 * Math.min(1, age / .9)); Wt[q * 4 + 3] = clamp((age - 2) / 45, 0, 1); } else Wt[q * 4 + 2] = 0; } }
  // the lighthouses that are near burn
  if (now - liteAt > 500) { liteAt = now; const Ls = chart.lights, Lt = paperU.lite, best = []; for (let q = 0; q < Ls.length; q += 2) { const d = Math.hypot(Ls[q] - cam.x, Ls[q + 1] - cam.y); if (d < viewW * .8) best.push([d, q]); } best.sort((a, b) => a[0] - b[0]); for (let q = 0; q < 8; q++) { const b = best[q]; if (b) { Lt[q * 4] = Ls[b[1]]; Lt[q * 4 + 1] = Ls[b[1] + 1]; Lt[q * 4 + 2] = hash('lt', b[1]); Lt[q * 4 + 3] = 1; } else Lt[q * 4 + 3] = 0; } }
  // a coin on each of the next songs
  if (now - nextAt > 700) { nextAt = now; nextK = []; try { if (typeof upcoming === 'function' && R.ctx.current()) for (const q of upcoming(6)) { const t = tracks[q.i], i = t && libAt.get(t.key); if (i != null) nextK.push(i); } } catch (e) {} }
  { let nc = 0; for (const i of nextK) { if (nc >= 8) break; const [x, y] = spotOf(i), h = hash('coin', i), M = M4(x + (h - .5) * u * .3, -y + (hash('c2', i) - .5) * u * .3, u * .012, clamp(viewW * .005, u * .9, .011), h * 6.28, (hash('c3', i) - .5) * .12); W.one(M, [1, 1, 1, 1], coinB, nc * 16); nc++; } if (nc) W.many(mesh.coin, mat.brass, coinB, nc, { u: K.gold }, 'coin'); }
  // a search: a pin in every place that was found
  if (R.query && R.n) { let np = 0; const ph = clamp(viewW * .016, u * 2.6, .045); for (let q = 0; q < R.n && np < 140; q++) { const i = libOf[q]; if (i < 0) continue; const [x, y] = spotOf(i), h = hash('pin', i), M = M4(x, -y, 0, ph, h * 6.28, (hash('p2', i) - .5) * .5, (hash('p3', i) - .5) * .4); W.one(M, [1, 1, 1, 1], pinB, np * 16); np++; } if (np) W.many(mesh.pin, mat.brass, pinB, np, { u: K.brass }, 'pin'); }
  // what holds the chart down: the mug in one corner, the dagger across another; in a roll they slide a little
  { const sl = f.calm ? 0 : Math.sin(R.t * .78), s2 = f.calm ? 0 : Math.sin(R.t * .61 + 2), mx = -chart.PW / 2 + .075 + sl * sl * sl * .012, my = chart.PH / 2 - .07 + s2 * s2 * s2 * .008, Mm = M4(mx, my, 0, .041, .6); W.add(mesh.mug, mat.brass, Mm, { u: K.pewter }); W.add(mesh.ale, mat.aleM, M4(mx, my, 0, .041, .6, sl * .05, s2 * .04));
    const Md = M4(chart.PW / 2 - .2 + sl * sl * sl * .006, -chart.PH / 2 + .075, 0, .3, 2.75 + sl * sl * sl * .02); W.add(mesh.blade, mat.brass, Md, { u: K.steel }); W.add(mesh.guard, mat.brass, Md, { u: K.brass }); W.add(mesh.hilt, mat.wood, Md, { u: K.hide }); }
  // the compass holds a third corner down; its needle swings round to what a search has found
  { const cx = -chart.PW / 2 + .085, cy = -chart.PH / 2 + .08, i0 = R.query && R.n ? libOf[0] : -1; let want = 1.5708 + (f.calm ? 0 : Math.sin(R.t * .78) * .05); if (i0 >= 0) { const [x, y] = spotOf(i0); want = Math.atan2(-y - cy, x - cx); } let d = want - needle.a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (f.calm) needle.a = want; else { needle.v += (26 * d - 2.2 * needle.v) * dt; needle.a += needle.v * dt; }
    const Mc = M4(cx, cy, 0, .034, .3), Mn = M4(cx, cy, 0, .034, needle.a); W.add(mesh.compass, mat.brass, Mc, { u: K.brass }); W.add(mesh.card, mat.wood, Mc, { u: K.sail, cast: false }); W.add(mesh.needleN, mat.cloth, Mn, { u: K.red, cast: false }); W.add(mesh.needleS, mat.brass, Mn, { u: K.steel, cast: false }); }
  // somebody liked or unliked a song somewhere else: its X is drawn or scraped away
  if (now - likeAt > 400) { likeAt = now; let ch = false; const chk = i => { const v = R.ctx.liked(lib[i]) ? 1 : 0; if (v !== liked[i]) { liked[i] = v; wk.postMessage({ op: 'like', i, liked: v, ver: ver + 1 }); ch = true; } }; if (liked.length !== lib.length) { liked = new Uint8Array(lib.length); for (let i = 0; i < lib.length; i++) liked[i] = R.ctx.liked(lib[i]) ? 1 : 0; } else { const c = R.ctx.current(), ci = c && libAt.get(c.key); if (ci != null) chk(ci); if (f.hover >= 0 && libOf[f.hover] >= 0) chk(libOf[f.hover]); if (f.sel >= 0 && libOf[f.sel] >= 0) chk(libOf[f.sel]); for (let q = 0; q < 400 && q < lib.length; q++) { likeScan = (likeScan + 1) % lib.length; chk(likeScan); } } if (ch) ver++; }
}
let likeScan = 0, shake = 0, slowFor = 0, fineSet = false;
const sea = { t: -1, hold: 0, amt: 0 }, smoke = [], drops = []; let nextDrop = 3, falling = null, liteAt = 0;
// a skipped song: a cannon ball goes through the sheet beside it; the hole stays for the evening
function shot(i) { const [x, y] = spotOf(i), g = chart.geo, u = chart.du * 10, side = g[i * 8 + 7], hx = x - side * u * 1.6 + (Math.random() - .5) * u, hy = y + (Math.random() - .5) * u * 1.2; holes.push({ x: hx, y: hy, r: u * (.95 + Math.random() * .4), t: performance.now() }); if (holes.length > 6) holes.shift(); shake = 1; for (let q = 0; q < 16; q++) smoke.push({ x: hx, y: -hy, z: 0, vx: (Math.random() - .5) * u * 3, vy: (Math.random() - .5) * u * 3 + u, vz: u * (3 + Math.random() * 9), s: u * (.6 + Math.random()), t: -q * .12 * Math.random(), life: 1.6 + Math.random() * 2.4, a: Math.random() * 6, c: Math.floor(Math.random() * 4) }); }
const puffs = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let k = 0; k < 16; k++) { const ox = (k % 4) * 64 + 32, oy = (k >> 2) * 64 + 32; for (let q = 0; q < 26; q++) { const a = hash('pf' + k, q) * 6.28, r = hash('pg' + k, q) * 15, s = 6 + hash('ph' + k, q) * 11, x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); } } return c; };

return {
  get carry() { return performance.now() - pressAt > 320; },   // press a place and wait a moment: then it comes along to the player bar
  async open() {
    aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const url = URL.createObjectURL(new Blob(['(' + CHART.toString() + ')()'], { type: 'text/javascript' })); wk = new Worker(url); URL.revokeObjectURL(url);
    wk.onmessage = e => { const m = e.data; if (m.op === 'laid') laid(m); else if (m.op === 'tile') inbox.push(m); else if (m.op === 'oops') { console.warn('pirate: the chart worker', m.say); if (m.was === 'tile') asked.delete(m.id); } };
    mesh.sq = W.mesh({ a: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 1, 1, 1, 1, 0, 0, 0], i: [0, 1, 2, 0, 2, 3] });
    things(); mat.table = { code: TABLE, rough: .5, u: paperU, name: 'table' }; later.push([mesh.ring, mat.brass, false, { u: K.brass }], [mesh.grip, mat.wood, false, { u: K.dark }], [mesh.dome, mat.glass], [mesh.hull, mat.cloth, false, { u: K.ship }], [mesh.coin, mat.brass, true, { u: K.gold }], [mesh.sq, mat.dash, true], [mesh.ale, mat.aleM]); mat.wall = { code: WALL, rough: .8, u: paperU, name: 'wall', two: true };
    mesh.wall = W.mesh({ a: [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], n: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], u: [0, 1, 1, 1, 1, 0, 0, 0], i: [0, 1, 2, 0, 2, 3] }); mat.blank = { code: PAPER, emisMap: W.white, rough: .8, u: paperU, name: 'paper' };
    W.env = W.tex(env(), { env: true }); W.envGain = 0; W.envTint = [1, 1, 1]; W.sun.disc = 0; W.sun.color = [4.2, 2.9, 1.45]; W.amb = [.045, .062, .072]; W.fog = { color: [0, 0, 0], density: 0, near: 100, z: 0, fall: 0 };
    W.sheet = { tex: W.tex(puffs(), { noFlip: true }), cells: 4 };
    W.post = { ...W.post, bloom: .05, from: 1.2, exposure: 1, sat: .96, con: 1.05, vig: .36, low: 1.2, blur: 0, grain: .014 };
    later.push([mesh.sq, mat.blank, false, { u: { tr: [0, 0, 1, 0] } }], [mesh.sq, mat.table], [mesh.wall, mat.wall, false, { u: { turn: [0, 1, 1, 0] } }]); try { W.plan(later).catch(() => {}); } catch (e) {}
    const l = R.cv.parentNode && document.getElementById('list'); this.el = l; l.addEventListener('wheel', onWheel, { passive: true }); l.addEventListener('pointerdown', onDown); l.addEventListener('pointermove', onMove); l.addEventListener('pointerup', onUp); l.addEventListener('pointercancel', onUp); l.addEventListener('pointerleave', onLeave);
  },
  size() { R.sheets(32, 32, 1); bound(); },
  lay(n, was) { if (!wk) return; send(); if (chart && R.n && R.n < lib.length) fit(); if (was && was.search && was.query && R.n) { lensAuto = { since: performance.now() }; needle.v += 9; } },
  ends() { return [0, Math.max(0, R.n - 1)]; }, see(k) { return k; }, page() { return 12; }, wheel() { return 0; }, perPx() { return 0; }, mid() { return midK; },
  paint() {},
  hit(x, y) { if (!chart || !cells) return null; const p = under(x, y); if (!p) return null; const L = cells.m.get(Math.floor(p[0] / cells.c) * 4096 + Math.floor(p[1] / cells.c)); if (!L) return null; const g = chart.geo, du = chart.du; let best = -1, bd = 1e9, part = '';
    for (const i of L) { const k = kOf[i]; if (k < 0) continue; const o = i * 8, dd = Math.hypot(p[0] - g[o], p[1] - g[o + 1]); if (dd < du * 5 && dd < bd) { bd = dd * .5; best = k; part = ''; }
      const c = Math.cos(g[o + 6]), s = Math.sin(g[o + 6]), rx = p[0] - g[o + 2], ry = p[1] - g[o + 3], lx = (rx * c + ry * s) * g[o + 7], ly = -rx * s + ry * c; if (lx > -du * 5 && lx < g[o + 4] + du * 3 && Math.abs(ly) < g[o + 5] / 2 + du * 1.5) { const q = Math.abs(ly); if (q < bd) { bd = q; best = k; part = ''; } } }
    return best < 0 ? null : { k: best, part }; },
  frame(f) {
    frameN++; const now = performance.now(), dt = f.dt;
    // a computer that can't keep up gets plainer paper (no pores, no spots, flatter skin) before it gets a blurred picture
    if (!fineSet && sheetU[3] > .5 && frameN > 90) { slowFor = W.scale < .8 ? slowFor + dt : Math.max(0, slowFor - dt); if (slowFor > 2.5) sheetU[3] = 0; } if (!chart) { lampU[0] = 0; lampU[1] = .5; lampU[2] = 1; }
    // a song chosen with the keys, or the way in: lean over its place
    if (f.sel !== lastSel) { lastSel = f.sel; selAt = now; if (f.sel >= 0 && chart && libOf[f.sel] >= 0) { const [x, y] = spotOf(libOf[f.sel]); cam.tx = x; cam.ty = y; cam.tz = Math.max(cam.tz, .86); cam.touched = now; leanTo = -1; fling = null; bound(); warm(cam.tx, cam.ty, cam.tz); } }
    if (leanTo >= 0 && now > leanAt && chart) { const [x, y] = spotOf(leanTo); cam.tx = x; cam.ty = y; cam.tz = 1; leanTo = -1; bound(); }
    if (fling && !grab) { cam.tx += fling.vx * dt; cam.ty += fling.vy * dt; const k = Math.exp(-dt * 3.2); fling.vx *= k; fling.vy *= k; if (Math.hypot(fling.vx, fling.vy) < .002) fling = null; bound(); }
    if (f.calm) { cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; } else { const K = grab ? 300 : 38, Dm = 2 * Math.sqrt(K) * (grab ? 1 : .95), n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { cam.vx += (K * (cam.tx - cam.x) - Dm * cam.vx) * h; cam.x += cam.vx * h; cam.vy += (K * (cam.ty - cam.y) - Dm * cam.vy) * h; cam.y += cam.vy * h; cam.vz += (30 * (cam.tz - cam.z) - 2 * Math.sqrt(30) * cam.vz) * h; cam.z += cam.vz * h; } }
    const E = eyeOf(cam.x, cam.y, cam.z), k = smooth(clamp(cam.z, 0, 1)), t = R.t, sw = f.calm ? 0 : Math.sin(t * .78) * .11 + Math.sin(t * 1.9 + 1) * .025, sw2 = f.calm ? 0 : Math.sin(t * .61 + 2) * .05;
    // the lamp hangs over the far side of what you look at, and swings as the ship rolls
    const lh = E.D * mix(.36, .37, k), lx = E.at[0] - E.D * .1 + sw * lh * 1.2, ly = E.at[1] + E.D * mix(.16, .03, k) + sw2 * lh, flick = f.calm ? 1 : 1 + (Math.sin(t * 11.3) * Math.sin(t * 7.1) * .035 + (f.a.kick || 0) * .05);
    lampU[0] = lx; lampU[1] = ly; lampU[2] = lh; lampU[3] = f.calm ? 0 : 1; const sd = [lx - E.at[0], ly - E.at[1], lh], sl = Math.hypot(...sd); W.sun.dir = [sd[0] / sl, sd[1] / sl, sd[2] / sl]; W.sun.color = [1.46 * flick, 1.2 * flick, .86 * flick]; W.shadow.near = Math.max(.6, E.D * 1.7); W.shadow.far = Math.max(2, E.D * 4);
    W.lights.length = 0;
    if (f.calm) shake = 0; if (shake > 0) { const q = shake * shake * E.D * .012; E.eye[0] += Math.sin(now * .09) * q; E.eye[1] += Math.cos(now * .123) * q; E.at[0] += Math.sin(now * .071) * q * .6; shake = Math.max(0, shake - dt * 3.2); }
    const view = { eye: E.eye, at: E.at, up: [Math.sin(sw * .09), Math.cos(sw * .09), 0], fov: FOV, near: Math.max(.02, E.D * .08), far: 30 };
    // the table under everything
    W.add(mesh.sq, mat.table, tableM, { cast: false });
    W.add(mesh.sq, mat.wall, floorM, { cast: false, u: { turn: [0, .55, 1, 0] } }); W.add(mesh.wall, mat.wall, wallM, { cast: false, u: { turn: [1, .8, .25, 0] } }); W.add(mesh.wall, mat.wall, apronM, { cast: false, u: { turn: [0, .7, 1, 0] } });
    // the storm: a strike now and then (and on every drop of the song), each from another place, twice or three times in a breath
    if (!f.calm) { nextStrike -= dt; if (nextStrike < 0 || f.a.onDrop) { nextStrike = 5 + Math.random() * 14; strike = { t: 0, x: (Math.random() - .5) * 9, z: 1.2 + Math.random() * 2.4, n: 2 + Math.floor(Math.random() * 2), gap: .09 + Math.random() * .1, big: f.a.onDrop ? 1.6 : .6 + Math.random() * .6 }; } }
    let fl = 0; if (strike) { strike.t += dt; for (let q = 0; q < strike.n; q++) { const u = strike.t - q * strike.gap; if (u > 0) fl += Math.exp(-u * (q === strike.n - 1 ? 5 : 26)) * (q === strike.n - 1 ? 1 : .6); } fl *= strike.big; flashU[0] = strike.x; flashU[1] = strike.z; if (strike.t > 2) strike = null; }
    if (fl > .01) W.lights.push({ p: [flashU[0] * .3, -3, 1.2], c: [.5 * fl * 6, .78 * fl * 6, 1 * fl * 6], r: 14 });
    flashU[2] = fl * 2.2; flashU[3] = 1 + (f.calm ? 0 : .3 * Math.sin(t * .5) + (f.a.bass || 0) * .5);
    for (let q = dt < .011 ? 2 : 1; q > 0 && inbox.length; q--) gotTile(inbox.shift());   // a sheet or two a picture, so the hand never waits for the ink
    if (chart) props(f, E, k, dt, now);
    for (let q = warmT.length - 1; q >= 0; q--) { const [L, i, j, until] = warmT[q], tl = tiles.get(L * 1048576 + i * 1024 + j); if (now > until) warmT.splice(q, 1); else if (tl) tl.used = frameN; else ask(L, i, j, 50 + L); }
    if (chart && R.view && R.view.VP) { items.length = 0; const F = F0() * Math.min(2, R.dpr) * (W.scale || 1); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) show(R.view, 0, i, j, E.eye, F); for (const tl of items) W.add(mesh.sq, tl.mat, tl.M, { u: tl.u, cast: false }); pump();
      // the song nearest the middle of what you see (covers and the like are fetched from there outward)
      } else if (chart) { for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) ask(0, i, j, 0); pump(); }
    return [view]; },
  test(what, v) { if (what === 'fine') { sheetU[3] = v; fineSet = true; } if (what === 'drop') sea.t = 0, strike = { t: 0, x: 2, z: 2, n: 3, gap: .12, big: 1.6 }; if (what === 'sea') sea.hold = v; if (what === 'skip') shot(v); },
  on(what, t, k) { if (what === 'skip' && t && chart) { const i = libAt.get(t.key); if (i != null) shot(i); }
    if (what === 'play') { const i = t ? libAt.get(t.key) : null; sailTo(i == null ? -1 : i); if (chart && i != null && performance.now() - cam.touched > 5000 && kOf[i] >= 0) { const [x, y] = spotOf(i); cam.tx = x; cam.ty = y; bound(); } } },
  libOfK(k) { return libOf[k]; },
  geoOf(k) { const i = libOf[k]; return chart && i >= 0 ? Array.from(chart.geo.subarray(i * 8, i * 8 + 8)) : null; },
  dbg() { return { fine: sheetU[3], upMs, chart: chart && { du: chart.du, PW: chart.PW, ms: chart.ms, n: lib.length }, tiles: tiles.size, asked: asked.size, cam, maxL, ver }; },
  close() { const l = this.el; if (l) { l.removeEventListener('wheel', onWheel); l.removeEventListener('pointerdown', onDown); l.removeEventListener('pointermove', onMove); l.removeEventListener('pointerup', onUp); l.removeEventListener('pointercancel', onUp); l.removeEventListener('pointerleave', onLeave); } if (wk) wk.terminate(); wk = null; for (const t of tiles.values()) gl.deleteTexture(t.tex); for (const t of pool) gl.deleteTexture(t); tiles.clear(); pool.length = 0; asked.clear(); chart = null; cells = null; lib = []; libAt = new Map(); },
};
});
