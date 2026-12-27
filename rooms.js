'use strict';
/* Rooms: what every set's own way of showing songs stands on. A room is a place drawn in 3D (games/gl3d.js) behind the page, as tall and wide
   as the window; every song is a thing in it. This file owns what all rooms share: the canvas and the 3D world, the walk through the list
   with weight, the pictures of the songs (cards: painted a few per picture into sheets, only for what is near), the covers, the hand (point,
   click, right-click, drag, wheel, touch), the keyboard on top of the page's own list, and giving everything back.
   A room is one file, rooms/<set>.js, that calls Rooms.add('<set>', R => ({ … })). rooms/HOW.md says what it gets and what it must do. */
const Rooms = (() => {
const kinds = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HERE = (document.currentScript && document.currentScript.src || 'rooms.js').replace(/[^/]*$/, '');
let R = null, idleT = 0;

/* ---------- the pictures of the songs: sheets of cards, painted when a song comes near ---------- */
function Cards(gl, cw, ch, maxPages, mips) {
  const SIDE = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)), PAD = 2, cols = Math.floor(SIDE / (cw + PAD * 2)), rows = Math.floor(SIDE / (ch + PAD * 2)), per = cols * rows, pages = [], by = new Map(), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const half = mips ? document.createElement('canvas') : null, hg = half && (half.width = cw >> 1, half.height = ch >> 1, half.getContext('2d', { willReadFrequently: true })); const g = cv.getContext('2d', { willReadFrequently: true }), free = [];   // (kept in the computer's own memory: from the graphics card's, every card took 8 ms to reach its sheet)
  const page = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips ? 2 : 1, gl.SRGB8_ALPHA8, SIDE, SIDE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D, null); const p = { tex: { t, ready: true, w: SIDE, h: SIDE }, i: pages.length, dirty: false }; pages.push(p); for (let c = per - 1; c >= 0; c--) free.push([p.i, c]); return p; };
  const C = { cw, ch, cols, rows, per, side: SIDE, pages, by, made: 0,
    /** where a cell lies in its sheet: [u0, v0, du, dv] */
    box: c => [((c % cols) * (cw + PAD * 2) + PAD) / SIDE, (Math.floor(c / cols) * (ch + PAD * 2) + PAD) / SIDE, cw / SIDE, ch / SIDE],
    put(key, stamp, paint) {   // paints one card now
      let s = by.get(key);
      if (!s) { if (!free.length && pages.length < maxPages) page(); let at = free.pop(); if (!at) { let worst = null; for (const x of by.values()) if (x.seen < C.now - 1 && (!worst || x.far > worst.far)) worst = x; if (!worst) return null; by.delete(worst.key); at = [worst.page, worst.cell]; } s = { key, page: at[0], cell: at[1], far: 0, seen: C.now, born: performance.now() }; by.set(key, s); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, cw, ch); g.save(); try { paint(g, cw, ch); } catch (e) { console.warn('rooms: a card could not be painted', e); } g.restore();
      const c = s.cell; gl.bindTexture(gl.TEXTURE_2D, pages[s.page].tex.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, (c % cols) * (cw + PAD * 2) + PAD, Math.floor(c / cols) * (ch + PAD * 2) + PAD, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      if (half) { hg.clearRect(0, 0, half.width, half.height); hg.drawImage(cv, 0, 0, half.width, half.height); gl.texSubImage2D(gl.TEXTURE_2D, 1, ((c % cols) * (cw + PAD * 2) + PAD) >> 1, (Math.floor(c / cols) * (ch + PAD * 2) + PAD) >> 1, gl.RGBA, gl.UNSIGNED_BYTE, half); }   // its half-size copy, so that a small card doesn't glitter
      gl.bindTexture(gl.TEXTURE_2D, null);
      s.stamp = stamp; C.made++; return s; },
    drop(key) { const s = by.get(key); if (s) { by.delete(key); free.push([s.page, s.cell]); } },
    gone() { for (const p of pages) gl.deleteTexture(p.tex.t); pages.length = 0; by.clear(); free.length = 0; cv.width = cv.height = 1; if (half) half.width = half.height = 1; }, now: 0 };
  return C;
}

/* ---------- covers: small, unpacked beside the page, two at a time, the nearest first ---------- */
function Covers(size, keep) {
  const got = new Map(), wait = []; let busy = 0, dead = false;
  const run = () => { while (busy < 2 && wait.length && !dead) { let b = 0; for (let i = 1; i < wait.length; i++) if (wait[i].far() < wait[b].far()) b = i; const w = wait.splice(b, 1)[0]; busy++;
    fetch(w.src).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b, { resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' })).then(im => { if (dead) { im.close(); return; } got.set(w.src, { im, at: performance.now() }); if (got.size > keep) { let old = null, ok = null; for (const [k, v] of got) if (v.im && (!old || v.at < old.at)) { old = v; ok = k; } if (ok) { old.im.close(); got.delete(ok); } } w.done(); }, () => { got.set(w.src, { im: null, at: 0 }); }).finally(() => { busy--; run(); }); } };
  return { /** the cover's picture if it is here; otherwise it's fetched and done() is called when it has come */
    get(src, far, done) { if (!src) return null; const x = got.get(src); if (x) { x.at = performance.now(); return x.im; } if (!wait.some(w => w.src === src)) { wait.push({ src, far, done }); if (wait.length > 80) wait.shift(); run(); } return null; },
    gone() { dead = true; for (const v of got.values()) if (v.im) v.im.close(); got.clear(); wait.length = 0; } };
}

/* ---------- one room on the screen ---------- */
function open(set, ctx) {
  const cv = document.createElement('canvas'); cv.id = 'roomCv'; cv.setAttribute('aria-hidden', 'true'); const head = document.querySelector('header.head') || document.body.firstChild; head.parentNode.insertBefore(cv, head);
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl || typeof Parlor === 'undefined' || !Parlor.world) { cv.remove(); return null; }
  const listEl = document.getElementById('list'), G = { gl, dpr: 1, idle: () => new Promise(done => { if (gl.isContextLost()) return done(); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); let n = 0; const ask = () => { if (gl.isContextLost() || n++ > 400 || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(s); done(); } else setTimeout(ask, 4); }; ask(); }) };
  const W = Parlor.world(G, { tier: 2, ...kinds[set].needs }), flat = !!(kinds[set].needs || {}).flat; if (flat) W.auto = false;   // (a flat room's own sheets are the work: showing them smaller would only make them soft, so those are measured here, see pace)
  const r = { set, ctx, cv, gl, W, G, list: [], n: 0, pos: 0, vel: 0, aim: 0, hover: -1, part: '', sel: -1, cur: -1, w: 1, h: 1, ox: 0, oy: 0, boxed: false, dpr: 1, zone: { x: 0, y: 0, w: 1, h: 1 }, t: 0, shown: false, ready: false, dead: false, raf: 0, last: 0, cards: null, covers: Covers(256, 260), carry: null, armed: false, hot: 0, view: null, was: null, query: '', stats: new Map(), frames: 0, /** how big a flat room makes its sheets: 1, .8 or .62 of the window (steps 0, 1, 2). It goes down by itself where pictures come late */ fine: 1, steps: 0, born: performance.now(), first: 0, HERE,
    /** the far end of a ray through a point of the window: [eye, direction] */
    ray(x, y) { const v = r.view; if (!v || !v.VP) return null; const I = W.inv(v.VP), nx = x / r.w * 2 - 1, ny = 1 - y / r.h * 2, p = z => { const w = I[3] * nx + I[7] * ny + I[11] * z + I[15]; return [(I[0] * nx + I[4] * ny + I[8] * z + I[12]) / w, (I[1] * nx + I[5] * ny + I[9] * z + I[13]) / w, (I[2] * nx + I[6] * ny + I[10] * z + I[14]) / w]; }, a = p(-1), b = p(1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; return [a, [d[0] / l, d[1] / l, d[2] / l]]; },
    /** where a point of the world is in the window: [x, y, in front?] */
    spot(p) { const v = r.view; if (!v || !v.VP) return [0, 0, false]; const m = v.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * r.w, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * r.h, w > 0]; },
    /** makes the sheets for cards of this size (again after the window changed) */
    sheets(cw, ch, pages = 6, o = {}) { if (r.cards && r.cards.cw === cw && r.cards.ch === ch) return r.cards; if (r.cards) r.cards.gone(); return r.cards = Cards(gl, cw, ch, pages, !!o.mips); },
    /** the card of the k-th song: { page, cell } when it's painted, null until then (it's asked for by this) */
    card(k, far) { const t = r.list[k]; if (!t) return null; const s = r.cards.by.get(t.key); if (s) { s.far = far; s.seen = r.cards.now; } want.push(k, far); return s || null; },
    /** the cover of a song as a small picture, or null: then it's on its way and the card is painted again when it's here */
    cover(t, k) { return r.covers.get(t.cover, () => Math.abs(k - r.mid), () => r.fresh(t)); }, mid: 0,
    /** what is known about a song: { plays, skips, last, first, hour, day } */
    info(t) { return r.stats.get(t.key) || NOINFO; }, fresh(t) { stale.add(t.key); }, freshAll() { for (const k of r.cards.by.keys()) stale.add(k); r.stats = ctx.info(); },
    /** a room with pages: the page that belongs to where the hand has pulled. A third of a page turns it, counted from where the pull began, so that it doesn't turn back under a hand that rests half way */
    leaf(page) { if (r.from == null || !r.drag && !r.fling && r.aim === page) r.from = page; const d = r.aim - r.from; return r.from + Math.sign(d) * Math.max(0, Math.ceil(Math.abs(d) - .3 - 1e-6)); },
    go(k, now) { r.aim = clamp(room.see(k), ...room.ends()); if (now) { r.pos = r.aim; r.vel = 0; } }, room: null };
  const NOINFO = { plays: 0, skips: 0, last: 0, first: 0, hour: -1, day: -1 }, want = [], stale = new Set(); let room = null;
  const size = () => { const dpr = Math.min(2, window.devicePixelRatio || 1), b = listEl.getBoundingClientRect(), zm = document.documentElement.currentCSSZoom || 1, box = r.boxed && !!room && !!room.full, ox = box ? b.left : 0, oy = box ? b.top : 0, w = box ? Math.max(60, Math.round(b.width)) : window.innerWidth, h = box ? Math.max(60, Math.round(b.height)) : window.innerHeight, top = b.top - oy + (r.top || 0);
    if (box) { r.zoom = 0; const at = [ox, oy, w, h, zm].join(); if (at !== r.seat) { r.seat = at; cv.style.inset = 'auto'; cv.style.left = ox / zm + 'px'; cv.style.top = oy / zm + 'px'; cv.style.width = w / zm + 'px'; cv.style.height = h / zm + 'px'; } } else if (r.seat) { r.seat = ''; r.zoom = 0; cv.style.inset = cv.style.left = cv.style.top = ''; }   // (the menus are up: the room stands between them, whole, and its x and y count from its own corner)
    r.ox = ox; r.oy = oy; if (!box && zm !== r.zoom) { r.zoom = zm; cv.style.width = zm === 1 ? '' : 100 / zm + 'vw'; cv.style.height = zm === 1 ? '' : 100 / zm + 'vh'; }   /* the page's own zoom must not shrink the picture: it always fills the window */
    if (w !== r.w || h !== r.h || dpr !== r.dpr) { r.w = w; r.h = h; r.dpr = G.dpr = dpr; cv.width = Math.max(2, Math.round(w * dpr)); cv.height = Math.max(2, Math.round(h * dpr)); r.resized = true; }
    const z = r.zone; let q = { x: b.left - ox, y: top, w: b.width, h: Math.max(40, b.bottom - oy - top) }; if (r.top && room && room.place) q = room.place(q, b) || q;   /* (the page of an artist: a room may rather stand beside its card than under it) */ if (z.x !== q.x || z.y !== q.y || z.w !== q.w || z.h !== q.h) { r.zone = q; r.resized = true; } }; r.measure = size;
  /* pictures that come late for a second or two: smaller sheets. Well on time for a minute and a half after that: tried bigger again, once (another program may have been busy) */
  let late = 14, judge = 0, again = 1; const pace = (now, dt) => { if (!r.first || room.steady || dt >= .1 || r.resized || Parlor.beat.rest()) { late = 14; judge = now + 2500; return; } late += (dt * 1000 - late) * .02; const beat = Parlor.beat.tick * 1000, slow = late > Math.max(23, beat * 1.4); let to = r.steps; if (now > judge && slow && to < 2) to++; else if (now > judge + 9e4 && !slow && late < Math.max(17.5, beat * 1.1) && to && again) { to--; again = 0; } if (to === r.steps) return;
    r.steps = to; r.fine = [1, .8, .62][to]; late = 14; judge = now + 2500; (room.sheets || room.size).call(room); };
  const frame = now => { if (r.dead) return; r.raf = requestAnimationFrame(frame);
    // a screen may ask for 240 pictures a second, and the graphics card would run flat out for a wall nobody touches: 60 at rest, 120 while something moves under your hand
    if (!r.free && now - r.last < (r.drag || r.fling || now < r.hot || r.carry || Math.abs(r.vel) > .05 || Math.abs(r.aim - r.pos) > .02 ? 7.4 : Math.min(15.4, Parlor.beat() * 930))) return;   // (a 75 Hz screen: every picture, or it would be 37 a second)
    const dt = clamp((now - r.last) / 1000, 0, .1); r.last = now; if (!r.shown || !r.ready || ctx.quiet() || gl.isContextLost() || r.waits) return; if (flat) pace(now, dt);
    size(); if (r.resized) { r.resized = false; room.size && room.size(); r.pos = clamp(r.pos, ...room.ends()); r.aim = clamp(r.aim, ...room.ends()); }
    // the walk: a spring with weight between where you are and where you want to be; a fling goes on by itself and runs out
    const [lo, hi] = room.ends(); if (r.fling) { r.aim += r.fling * dt; r.fling *= Math.exp(-dt * 2.6); if (Math.abs(r.fling) < .05 || r.aim < lo || r.aim > hi) r.fling = 0; } r.aim = clamp(r.aim, lo, hi);
    if (ctx.calm()) { r.pos = r.aim; r.vel = 0; } else { const K = r.drag ? 420 : 90, D = 2 * Math.sqrt(K) * (r.drag ? 1 : .92), n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { r.vel += (K * (r.aim - r.pos) - D * r.vel) * h; r.pos += r.vel * h; } }
    // the keyboard's place in the page's own list is the room's chosen thing; the playing song is watched for
    const f = ctx.focused(); if (f !== r.sel) { r.sel = f; if (f >= 0) { r.fling = 0; r.go(f); } } const c = ctx.current(), ci = c ? r.at.get(c.key) : undefined, cur = ci == null ? -1 : ci; if (c !== r.song) { const old = r.song; r.song = c; r.cur = cur; if (room.on) room.on('play', c, cur, old); } r.cur = cur;
    const a = ctx.beat(now, dt); r.t += dt; r.mid = room.mid ? room.mid() : r.pos; r.cards.now++; want.length = 0;
    const f3 = { dt, now, a, pos: r.pos, vel: r.vel, hover: r.armed ? -1 : r.carry ? r.carry.k : r.hover, part: r.part, armed: r.armed, sel: r.sel, cur: r.cur, playing: ctx.playing(), calm: ctx.calm(), carry: r.carry };
    W.clear(); const views = room.frame(f3); if (!views) return; r.view = views[0]; if (f3.calm) W.time = (r.still ??= W.time) - dt; else r.still = null;   /* reduced motion: water, candles and wind in the pictures stand still too */
    W.render(views, { dt }); r.frames++; if (!r.first) { if (!r.asked) { r.asked = r.waits = true; Promise.race([W.settle(), new Promise(ok => setTimeout(ok, 900))]).then(() => { r.waits = false; r.last = performance.now(); }); } else if (!r.sure && performance.now() - r.born < 15000) { if (!r.sures && (!room.whole || room.whole())) { r.sures = true; W.settle().then(() => { r.sure = true; }); } } else { r.first = performance.now() - r.born; cv.classList.add('on'); listEl.classList.add('inroom'); } }   // the first picture is shown when everything in it is there: the far mountains used to pop in. Until then the plain list stays in front (class inroom); what the card still builds is waited for, on a small chip that can be many seconds
    // a few cards a picture: the stale ones in sight first, then the nearest that have none
    const t0 = performance.now(), quick = r.vel * r.vel > 600; let made = 0, best; const lim = quick ? 4 : 2.2;   // walking fast: rough cards (the room's paint gets quick = true), painted properly when you slow down
    while (made < 6 && performance.now() - t0 < lim) { best = -1; let bf = 1e9, st = false; for (let i = 0; i < want.length; i += 2) { const k = want[i], t = r.list[k], s = r.cards.by.get(t.key), isStale = !!s && (stale.has(t.key) || (!!s.quick && !quick)); if (s && !isStale) continue; const far = want[i + 1] + (s ? 0 : 0) - (isStale && want[i + 1] < 12 ? 1000 : 0); if (far < bf) { bf = far; best = k; st = isStale; } } if (best < 0) break; const t = r.list[best]; stale.delete(t.key); const k = best, s = r.cards.put(t.key, 0, (g, w, h) => room.paint(g, t, k, w, h, quick)); if (!s) break; s.quick = quick; made++; }
    if (stale.size > 400) stale.clear(); if (window.clipPic) clipPic(cv, now); };

  /* the hand */
  const T = k => r.list[k], own = e => r.boxed ? { clientX: e.clientX - r.ox, clientY: e.clientY - r.oy, pointerType: e.pointerType, shiftKey: e.shiftKey } : e, at = e => { const h = room && r.first ? room.hit(e.clientX - r.ox, e.clientY - r.oy) : null; return h && (h.part === 'artist' || h.part === 'album') && ctx.there && ctx.there(h.part, T(h.k)) ? { ...h, part: '', say: '' } : h; };   // (a name leads nowhere when its page is the one that's open: then it is the song's)
  const point = e => { if (r.carry || r.drag || r.armed) return; const h = e.pointerType === 'touch' ? null : at(e), k = h ? h.k : -1, part = h ? h.part || '' : ''; if (k !== r.hover || part !== r.part) { r.hover = k; r.part = part; listEl.classList.toggle('point', k >= 0 || !!(h && h.go)); tip(h); } else if (h && h.go) tip(h); };
  // a name that leads somewhere (part 'artist' or 'album') says so: h.say, over the place h.x, h.y
  // A room with a voice (its own lettering) explains nothing: its things say themselves what they do. It only shows, bare, in its own hand, the time under the pointer on the song's line and, while the volume moves, how loud it is.
  let loudAt = 0, loudT = 0; const said = h => { if (!h || !h.say) return ''; if (!room || !room.voice) return h.say; if (h.part === 'pos') return (/^\d+:\d\d/.exec(h.say) || [''])[0]; return h.part === 'vol' && room.voice[2] && performance.now() < loudAt ? String(Math.round(ctx.deck.level())) : ''; };
  const tip = r.tip = h => { const s = said(h), on = !!s; if (!on && !r.tipOn) return; r.tipOn = on; if (ctx.tip) ctx.tip(s, on ? h.x + r.ox : 0, on ? h.y + r.oy : 0, room && room.voice); }, louder = () => { loudAt = performance.now() + 1100; clearTimeout(loudT); loudT = setTimeout(() => { if (!r.dead && r.part === 'vol' && !(down && down.grip)) tip(null); }, 1150); }, leads = h => !!h && h.k >= 0 && (h.part === 'artist' || h.part === 'album') && !!ctx.go;
  let down = null;
  /** an arrow that is held down goes on turning pages, faster and faster: a long library must not be a thousand clicks */
  const hold = (h, d) => { const to = !h || !h.go ? 0 : h.turn || (/Page down|^Next page|^Dig deeper/.test(h.say || '') ? 1 : /Page up|^Page before|^Back up/.test(h.say || '') ? -1 : 0); if (!to) return; const step = () => { if (down !== d || r.dead) return; d.held = (d.held || 0) + 1; r.fling = 0; r.aim = clamp(Math.round(r.aim) + to * Math.min(10, 1 + Math.floor((d.held / 7) ** 1.6)), ...room.ends()); setTimeout(step, 110); }; setTimeout(step, 420); };
  const pd = e => { if (!r.shown || !r.first || e.target !== listEl) return; if (e.pointerType === 'mouse') e.preventDefault(); if (e.button > 0) return;   // (the press must not move the keyboard's place: the room would walk there under the pointer)
    const h = at(e); down = { x: e.clientX, y: e.clientY, k: h ? h.k : -1, part: h ? h.part || '' : '', go: !!(h && h.go), t: performance.now(), id: e.pointerId, moved: false, pos: r.aim, lx: e.clientX, lt: performance.now(), v: 0, grip: h && h.grip }; if (down.grip) down.grip(own(e), 'down', 0, 0); if (h && h.part === 'vol') louder(); hold(h, down); r.fling = 0; try { listEl.setPointerCapture(e.pointerId); } catch (x) {} if (room.on && h && h.k >= 0) room.on('press', T(h.k), h.k); };
  const pm = e => { if (!down || e.pointerId !== down.id) return point(e); const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (down.grip) { if (Math.hypot(dx, dy) > 3) down.moved = true; if (down.moved) { if (down.part === 'vol') louder(); r.hot = performance.now() + 400; down.grip(own(e), 'move', dx, dy); const h = at(e); if (h && h.part === down.part) tip(h); } return; }   // (a knob, a slider: the hand holds it until it lets go)
    if (!down.moved && Math.hypot(dx, dy) > 7) { down.moved = true; if (down.k >= 0 && room.carry && dy > Math.abs(dx) * 1.2) { r.carry = { k: down.k, t: T(down.k), x: e.clientX - r.ox, y: e.clientY - r.oy, over: false }; listEl.classList.add('grab'); } else { r.drag = true; listEl.classList.add('grab'); r.hover = -1; tip(null); } }
    if (r.carry) { r.carry.x = e.clientX - r.ox; r.carry.y = e.clientY - r.oy; const b = ctx.bar() && ctx.bar().getBoundingClientRect(); r.carry.over = !!b && e.clientY > b.top; if (room.drop) { const d = room.drop(r.carry.x, r.carry.y); if (d != null) r.carry.over = d; } } else if (r.drag) { const n = performance.now(), per = room.perPx(); r.aim = clamp(down.pos - dx * per, ...room.ends()); if (n > down.lt) { down.v = down.v * .6 + .4 * (-(e.clientX - down.lx) * per / ((n - down.lt) / 1000)); down.lx = e.clientX; down.lt = n; } } };
  const pu = e => { if (!down || e.pointerId !== down.id) return; const d = down; down = null; if (d.held) return point(e); if (d.grip && d.moved) { d.grip(own(e), 'up', e.clientX - d.x, e.clientY - d.y); tip(null); return point(e); } listEl.classList.remove('grab'); try { listEl.releasePointerCapture(e.pointerId); } catch (x) {}
    if (r.carry) { const c = r.carry; r.carry = null; if (c.over) ctx.queue(c.t); if (room.on) room.on('let', c.t, c.k, c.over); return; }
    if (r.drag) { r.drag = false; if (performance.now() - d.lt < 80 && Math.abs(d.v) > 1.5) r.fling = clamp(d.v, -400, 400); return; }
    if (e.type === 'pointercancel') return; if (d.k < 0) { const h = at(e); if (d.go) { if (h && h.go && h.part === d.part) { tip(null); h.go(); if (h.part === 'vol') { louder(); tip(at(e)); } } } else if (!h && room.empty) room.empty(e.clientX - r.ox, e.clientY - r.oy); return; } const h = at(e); if (!h || h.k !== d.k) return; const t = T(d.k); if (!t) return;
    if (leads(h) || d.part === 'artist' || d.part === 'album') { if (leads(h) && h.part === d.part) { tip(null); r.hover = -1; ctx.go(h.part, t); } return; }
    if (h.part === 'like') { ctx.like(t); r.fresh(t); if (room.on) room.on('like', t, d.k); } else { r.sel = d.k; ctx.focus(d.k); ctx.play(t); } };
  /** the wheel over the volume, or close to it, is the volume: five for a notch, as on the player's own knob, and the small steps of a touchpad are added up (each alone would be rounded away) */
  let quiet = 0, quietAt = 0; const loud = (x, y) => { if (!room.voice) return null; const is = h => h && h.part === 'vol' && h.roll, h0 = room.hit(x, y); if (is(h0)) return h0; if (h0 && (h0.k >= 0 || h0.say && h0.part !== 'gold')) return null; let h = null; for (let i = 0; i < 12 && !h; i++) { const a = i * Math.PI / 6, q = room.hit(x + Math.cos(a) * 46, y + Math.sin(a) * 46); if (is(q)) h = q; } room.hit(x, y); return h; };
  const turnUp = d => { const now = performance.now(); if (now - quietAt > 500) quiet = 0; quietAt = now; quiet += Math.abs(d) >= 50 ? Math.sign(d) * 5 * Math.max(1, Math.round(Math.abs(d) / 120)) : d * .06; const n = Math.trunc(quiet); if (n) { quiet -= n; ctx.deck.vol(clamp(Math.round(ctx.deck.level()) - n, 0, 100)); } };
  const wheel = e => { if (!r.shown || !r.first || e.ctrlKey) return; e.preventDefault(); const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); { const h = loud(e.clientX - r.ox, e.clientY - r.oy); if (h) { turnUp(d); r.part = 'vol'; louder(); tip(h); return; } } if (room.roll && room.roll(e.clientX - r.ox, e.clientY - r.oy, d / 100)) { tip(at(e)); return; } tip(null); r.part = ''; r.fling = 0; const [lo, hi] = room.ends(); r.aim = clamp((Math.abs(r.aim - r.pos) > room.wheel() * 12 ? r.aim : r.aim) + d / 100 * room.wheel() * (e.shiftKey ? 8 : 1), lo, hi); };
  const menu = e => { if (!r.shown || e.target !== listEl) return; const h = at(e); if (!h || !(h.k >= 0)) return; e.preventDefault(); e.stopPropagation(); tip(null); ctx.menu(T(h.k), e.clientX, e.clientY, { isConnected: true, focus() { r.sel = h.k; ctx.focus(h.k); } }, leads(h) ? h.part : ''); };   // (when the menu closes, the keyboard's place is that song, not the first row: the room would walk to its beginning)
  let typed = '', typedAt = 0;
  const key = e => { if (!r.shown || !r.first || e.altKey || e.ctrlKey || e.metaKey) return; const row = e.target.closest && e.target.closest('.row'); if (!row || row.dataset.k == null) return; const k = +row.dataset.k, n = r.n; let to = null;
    if (/^Arrow|^Page|^Home$|^End$/.test(e.key)) to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'PageDown' ? k + room.page() : e.key === 'PageUp' ? k - room.page() : room.step ? room.step(k, e.key) : k + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!(ctx.back && ctx.back())) document.activeElement.blur(); return; }   // from an artist's songs one step back, otherwise the keyboard lets go of the song
    else if (e.shiftKey && e.key.length === 1 && /\S/.test(e.key)) {   // Shift and a letter: the first song that begins with it (the letters alone are the player's own keys)
      const n2 = performance.now(); typed = n2 - typedAt < 900 ? typed + e.key.toLowerCase() : e.key.toLowerCase(); typedAt = n2; const by = ctx.sort() === 'artist' ? 'artist' : 'title'; let hit = -1; for (let i = 0; i < n; i++) { const j = (k + (typed.length > 1 ? 0 : 1) + i) % n; if (String(r.list[j][by] || '').toLowerCase().startsWith(typed)) { hit = j; break; } } e.preventDefault(); e.stopPropagation(); if (hit >= 0) ctx.focus(hit); return; }
    if (to == null) return; e.preventDefault(); e.stopPropagation(); ctx.focus(clamp(to, 0, n - 1)); };
  const leave = () => { tip(null); if (r.hover >= 0 && !down) { r.hover = -1; listEl.classList.remove('point'); } };
  const lost = e => { e.preventDefault(); }, back = () => { r.fail = true; };   // (the page builds the room again: "the graphics card went away" in index.html)
  listEl.addEventListener('pointerdown', pd); listEl.addEventListener('pointermove', pm); listEl.addEventListener('pointerup', pu); listEl.addEventListener('pointercancel', pu); listEl.addEventListener('pointerleave', leave); listEl.addEventListener('wheel', wheel, { passive: false }); listEl.addEventListener('contextmenu', menu, true); listEl.addEventListener('keydown', key, true); cv.addEventListener('webglcontextlost', lost); cv.addEventListener('webglcontextrestored', back);
  r.close = () => { r.dead = true; tip(null); listEl.classList.remove('inroom'); if (r.armed && room && room.arm) { r.armed = false; try { room.arm(false); } catch (e) {} } cancelAnimationFrame(r.raf); listEl.removeEventListener('pointerdown', pd); listEl.removeEventListener('pointermove', pm); listEl.removeEventListener('pointerup', pu); listEl.removeEventListener('pointercancel', pu); listEl.removeEventListener('pointerleave', leave); listEl.removeEventListener('wheel', wheel); listEl.removeEventListener('contextmenu', menu, true); listEl.removeEventListener('keydown', key, true); cv.removeEventListener('webglcontextlost', lost); cv.removeEventListener('webglcontextrestored', back); listEl.classList.remove('point', 'grab');
    try { if (room && room.close) room.close(); } catch (e) {} if (r.cards) r.cards.gone(); r.covers.gone(); try { W.gone(); } catch (e) {} const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.width = cv.height = 1; cv.remove(); r.list = []; r.at = new Map(); r.stats = new Map(); r.room = room = null; };
  r.at = new Map(); r.start = async () => { room = r.room = kinds[set](r); size(); r.resized = false; try { await room.open(); } catch (e) { console.warn('rooms: ' + set + ' could not be made', e); r.fail = true; return; } if (r.dead) return; room.size && room.size(); r.ready = true; if (r.pending) { const p = r.pending; r.pending = null; r.take(...p); } };
  /** a new list: the same songs in another order, fewer after a search, or something else altogether */
  r.take = (list, o) => { r.top = o.top || 0; if (!r.ready) { r.pending = [list, o]; return; } const was = r.at, wasList = r.list, wasPos = r.pos, same = list.length === wasList.length && list.every((t, i) => t === wasList[i]); const by = ctx.sort(), again = same && room.sorted && by !== r.sorted; r.sorted = by; if (same && !r.resized && !again) { if (o.back) put(o.back); return; }   /* (a room that groups its songs by the order chosen wants to hear of it even when their row stays the same) */
    const mid = r.list[clamp(Math.round(room.mid ? room.mid() : 0), 0, Math.max(0, r.n - 1))]; r.list = list; r.n = list.length; r.at = new Map(); for (let i = 0; i < list.length; i++) r.at.set(list[i].key, i); r.stats = ctx.info(); r.hover = -1; tip(null);
    room.lay(r.n, { was, wasList, wasPos, query: o.query, search: (o.query || '') !== r.query, back: o.back || null });
    const [lo, hi] = room.ends(), c = ctx.current(), ci = c && r.at.get(c.key), keep = mid && r.at.get(mid.key);
    if ((o.query || '') !== r.query || !wasList.length) { const to = !wasList.length && ci != null && !o.query ? clamp(room.see(ci), lo, hi) : lo; r.pos = r.aim = to; r.vel = 0; } else if (keep != null) { r.pos = r.aim = clamp(room.see(keep), lo, hi); r.vel = 0; } else { r.pos = r.aim = lo; r.vel = 0; }
    r.query = o.query || ''; r.cur = ci == null ? -1 : ci; r.fling = 0; if (o.back) put(o.back); };
  /** one step back: the room lies there as it did (b: what where() gave then; b.song: show this one instead) */
  const put = b => { if (b.set && b.set !== set) { if (!b.song) return; b = { song: b.song }; }   /* (another set stands here now: a place on the wall is no place on the river) */ const k = b.song ? r.at.get(b.song) : null; if (b.song) { if (k != null) r.go(k); } else if (b.pos != null && b.n === r.n) { r.pos = r.aim = clamp(b.pos, ...room.ends()); r.vel = r.fling = 0; } r.sel = ctx.focused(); if (room.put) room.put(b); };
  r.last = performance.now(); r.raf = requestAnimationFrame(frame); r.start(); return r;
}

// names with nothing to break at: every piece knows what stands between it and the next (a space, a hyphen that only shows at the end of a line, nothing)
const TIGHT = /[\u0e00-\u0eff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]{4}/;
function tight(words, m, width) {
  const p = []; for (const x of words) { if (TIGHT.test(x)) { let c; try { c = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(x)].map(s => s.segment); } catch (e) { c = [...x]; } for (const q of c) { if (p.length && /^[、。，．！？）」』】ー…〜・々ぁぃぅぇぉっゃゅょァィゥェォッャュョ)\]!?.,]/.test(q)) p[p.length - 1].s += q; else p.push({ s: q, in: '', out: '' }); } } else if (x.length > 16) { const n = Math.ceil(x.length / 9), at = i => Math.round(i * x.length / n); for (let i = 0; i < n; i++) p.push({ s: x.slice(at(i), at(i + 1)), in: '', out: i < n - 1 ? '-' : '' }); } else p.push({ s: x, in: ' ', out: '' }); p[p.length - 1].in = ' '; }
  if (p.length < 2 || p.length > 160) return null; m = Math.min(m, p.length); const line = (i, j) => { let t = ''; for (let k = i; k < j; k++) t += p[k].s + (k < j - 1 ? p[k].in : p[k].out); return t; }, all = width(line(0, p.length)); let lo = all / m * .8, hi = all, best = null;   // the narrowest column that m lines fit into
  const fill = max => { const o = []; let i = 0; while (i < p.length) { let j = i + 1; while (j < p.length && width(line(i, j + 1)) <= max) j++; o.push(line(i, j)); i = j; if (o.length > m) return null; } return o; };
  for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2, o = fill(mid); if (o) { best = o; hi = mid; } else lo = mid; } return best || [line(0, p.length)];
}

return {
  /** a room for a set: make(R) gives { open, lay, ends, see, page, wheel, perPx, paint, frame, hit, … } (rooms/HOW.md) */
  add(set, make, needs) { kinds[set] = make; make.needs = needs || null; }, has: set => !!kinds[set],   // needs: what its world can do without: { flat: true } (one sheet drawn by the room itself), { noShadow: true }
  /** shows the room of this set with these songs; false when this computer can't */
  show(set, list, ctx, o = {}) { clearTimeout(idleT); if (R && (R.set !== set || R.fail)) { R.close(); R = null; } if (!R) { R = open(set, ctx); if (!R) return false; } if (R.fail) { R.close(); R = null; return false; } R.shown = true; R.take(list, o); if (R.first) { R.cv.classList.add('on'); document.getElementById('list').classList.add('inroom'); } return true; },
  /** how the room lies now, for the way back to it (show(…, { back }) puts it there again) */
  where: () => R && R.ready && R.shown && R.room ? { set: R.set, pos: R.aim, n: R.n, own: R.room.where ? R.room.where() : null } : null,
  /** the list is in front again; gone: the set was left, everything is given back now (otherwise after a minute out of sight) */
  hide(gone) { if (!R) return; if (R.armed && R.room && R.room.arm) { R.armed = false; try { R.room.arm(false); } catch (e) {} } R.tip(null); R.shown = false; R.cv.classList.remove('on'); document.getElementById('list').classList.remove('inroom'); clearTimeout(idleT); if (gone) { R.close(); R = null; } else idleT = setTimeout(() => { if (R && !R.shown) { R.close(); R = null; } }, 60000); },
  /** something happened to a song: 'skip', 'alike' (with a list of songs), 'like' */
  /* ---------- X: the set's own toy, played on the room itself (rooms/HOW.md, "X") ---------- */
  /** can the room in front be played with? */
  can: () => !!(R && R.first && R.shown && !R.fail && R.room && typeof R.room.arm === 'function'),
  get armed() { return !!(R && R.armed); },
  /** X was pressed: the room gets ready (true) or puts the tool away (false). S: the state of the set's toy, which the page draws the cursor from */
  arm(on, S) { if (!Rooms.can()) return false; on = !!on; if (on === !!R.armed) return true; R.armed = on; R.hover = -1; R.part = ''; R.tip(null); document.getElementById('list').classList.remove('point'); R.hot = performance.now() + 400; R.room.arm(on, S); return true; },
  /** the hand while armed, in window pixels. A room has down/move/up, or just shoot(x, y, S) for a press */
  down(x, y, S) { if (!Rooms.can() || !R.armed) return; R.hot = performance.now() + 900; x -= R.ox; y -= R.oy; const m = R.room; if (m.down) m.down(x, y, S); else if (m.shoot) m.shoot(x, y, S); },
  move(x, y, S) { if (Rooms.can() && R.armed && R.room.move) { R.room.move(x - R.ox, y - R.oy, S); } },
  up(x, y, S) { if (Rooms.can() && R.armed && R.room.up) { R.hot = performance.now() + 900; R.room.up(x - R.ox, y - R.oy, S); } },
  /** is anything broken that Reset would put back? */
  marked: () => !!(R && R.ready && R.room && R.room.marked && R.room.marked()),
  /** Reset: everything goes back to where it was, in the room's own way; true when there was something to mend */
  mend() { if (!R || !R.ready || !R.room || !R.room.mend) return false; R.hot = performance.now() + 4000; return R.room.mend() !== false; },
  tell(what, t, more) { if (!R || !R.ready || !R.shown || !R.room || !R.room.on) return; if (what === 'like' || what === 'fresh') R.fresh(t); const k = t && t.key != null ? R.at.get(t.key) : undefined; R.room.on(what, t, k == null ? -1 : k, more); },
  get now() { return R; }, clamp,
  /** can the room in front have the whole window (rooms/HOW.md, "The whole window")? */
  get full() { return !!(R && R.shown && !R.fail && R.room && R.room.full); },
  /** the page's menus are up (true): a room with controls of its own stands between them, so that nothing lies over anything */
  box(on) { if (R) R.boxed = !!on; },
  /** Page up, Page down, Home, End when no song has the keyboard: d pages on, or to the beginning or the end */
  turn(d) { if (!R || !R.first || !R.shown) return; const [lo, hi] = R.room.ends(), n = Math.max(1, Math.abs(R.room.see(R.room.page()) - R.room.see(0))); R.fling = 0; R.aim = clamp(R.aim + d * n, lo, hi); },
  /** GLSL for a room's own surf(): "vec4 card(vec2 U)" reads the card whose cell is in TI.x (U: 0,0 top left to 1,1); the sheet is the material's emisMap, its uniforms come from Rooms.cardU(R) */
  CARD: 'uniform vec4 grid; uniform vec2 pad0; vec4 card(vec2 U){ int cell = int(TI.x + .5), cols = int(grid.x + .5); return texture(emap, pad0 + vec2(float(cell % cols), float(cell/cols))*(grid.zw + pad0*2.) + U*grid.zw); }\n',
  cardU(r) { const C = r.cards; return { grid: [C.cols, C.rows, C.cw / C.side, C.ch / C.side], pad0: [2 / C.side, 2 / C.side] }; },
  /* ---------- small things rooms share ---------- */
  /** a number between 0 and 1 from a text and a salt, always the same */
  hash(s, salt = 0) { let h = 2166136261 ^ salt * 374761393; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296; },
  /** breaks a name into m lines at its spaces so that the longest line is as short as it can be. A word is never cut, except where there is nothing else to break at: Japanese, Chinese and Thai between any two letters, and a word of more than 16 letters with a hyphen. width(text) says how wide a text is */
  lines(text, m, width) { const w = String(text).trim().split(/\s+/).filter(Boolean); if (m > 1 && w.some(x => TIGHT.test(x) || x.length > 16 && width(x) > 1.6 * width(w.join(' ')) / m)) { const one = tight(w, m, width); if (one) return one; } const n = w.length; if (n < 2 || m < 2) return [w.join(' ')]; m = Math.min(m, n); const ww = w.map(width), sp = width('a a') - width('aa'), pre = [0]; for (const x of ww) pre.push(pre[pre.length - 1] + x); const lw = (i, j) => pre[j] - pre[i] + sp * (j - i - 1);
    const best = [], cutAt = []; for (let l = 0; l <= m; l++) { best.push(new Float64Array(n + 1).fill(1e18)); cutAt.push(new Int32Array(n + 1)); } best[0][0] = 0;
    for (let l = 1; l <= m; l++) for (let j = l; j <= n; j++) for (let i = l - 1; i < j; i++) { const c = Math.max(best[l - 1][i], lw(i, j)); if (c < best[l][j]) { best[l][j] = c; cutAt[l][j] = i; } }
    const out = []; for (let l = m, j = n; l > 0; l--) { const i = cutAt[l][j]; out.unshift(w.slice(i, j).join(' ')); j = i; } return out; },
};
})();
window.Rooms = Rooms;
