/* town.js: the town as the menu. Its camera, the hand, the places, their names. draw.js draws, land.js says where things are, life.js moves them.

   const t = await Town.create({ box, places, calm, … })    null when the graphics can't do it
     box       the element it fills (it puts a canvas, the names and a list for keys and screen readers into it)
     places    [{ key, theme, game, district, where, name, kind, pic: { src, w, h }, font, say }]
     here      () => key of the place where you are now        open(place) => a promise: true when it can be seen       left(place)   the camera is through, close the town
     covered   () => nothing of the page can be seen any more   through(place)   the page begins to be seen again       top()   how high the bar at the top is
     beat      (now, dt) => { bass, kick, level }               hour() => 0..24        say(text)       due() => seconds between two pictures of the screen, in ms
   t.come(key)  the camera comes out of that place          t.go(key)  goes to a place          t.find(keys or null, fly)  only these shine
   t.back()  one step back, false when there is none        t.key(event)  true when it was one of ours         t.sleep(on)  t.destroy()  t.state() for tests

   There are two kinds of stages: the ring (all views side by side, all the way round) and, for a crowded district, one view from nearer by that comes up over it. st.G is the one the
   hand holds, st.other the one that fades. A place is painted in one view and may be seen again, small and far, in others: every one of these is a spot (P); all spots of a place open the same.
   u, v are pixels of a stage's pictures; x, y are pixels of the window. How near a thing is says how large it is drawn: x = middle + (u - camera) * S(nearness). */
(() => {
const H = 1512, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const HERE = (document.currentScript && document.currentScript.src || 'town/town.js').replace(/[^/]*$/, '');
/* how far a point is from an outline [x, y, x, y, …], 0 inside it */
function away2(q, x, y) { let inside = false, d = 1e12; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const ax = q[j], ay = q[j + 1], bx = q[i], by = q[i + 1]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside; const ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1); d = Math.min(d, (ax + ex * t - x) ** 2 + (ay + ey * t - y) ** 2); } return inside ? 0 : Math.sqrt(d); }

/* the point of a place that lies deepest inside it, near its middle, and not inside a smaller place (a hall and the machines in it): where one would click to mean it */
function inside(q, small) { let best = [q.x, q.y], bd = -1e9; for (const p of q.out) { const X = p.filter((_, i) => !(i % 2)), Y = p.filter((_, i) => i % 2), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); for (let j = 1; j < 16; j++) for (let i = 1; i < 16; i++) { const a = x0 + (x1 - x0) * i / 16, b = y0 + (y1 - y0) * j / 16; if (away2(p, a, b)) continue; let d = 1e9; for (let k = 0; k < 8; k++) { let r = 2; while (r < 400 && !away2(p, a + r * Math.cos(k * Math.PI / 4), b + r * Math.sin(k * Math.PI / 4))) r *= 1.3; d = Math.min(d, r); } for (const o of small) d = Math.min(d, Math.min(...o.out.map(t => away2(t, a, b))) - 6); d -= Math.hypot(a - q.x, b - q.y) * .12; if (d > bd) { bd = d; best = [a, b]; } } } return best; }

async function create(o) {
  const box = o.box, L = window.LAND, calm = !!o.calm, sizes = {};
  const stage = (list, more) => { const g = { ids: [], X: [], W: [], R: 0, closed: false, ...more }; for (const [id, w] of list) { g.ids.push(id); g.X.push(g.R); g.W.push(w); g.R += w; sizes[id] = w; } return g; };
  // rest: how far the eye always stands in the picture, so that near and far part when you drift; deep: how far when it has come close
  const RING = stage(L.ring, { closed: !!L.closed && L.ring.length > 1, rest: .13, deep: .27 }), NEAR = {}; for (const id in L.close) { const g = stage([[id, L.close[id].w]], { of: L.close[id].of, id, rest: .07, deep: .16 }); for (const d of g.of) NEAR[d] = g; }
  const cv = document.createElement('canvas'), card = document.createElement('div'), list = document.createElement('div'); cv.className = 'tw-cv'; cv.setAttribute('aria-hidden', 'true'); card.className = 'tw-card'; card.setAttribute('aria-hidden', 'true'); list.className = 'tw-list';
  box.append(cv, card, list); const D = TownDraw.create({ canvas: cv, base: HERE, views: sizes, sky: { at: Object.fromEntries(RING.ids.map((id, i) => [id, RING.X[i]])), R: RING.R }, life: window.TOWN_LIFE }); if (!D) { box.replaceChildren(); return null; }
  const { S } = TownDraw, ac = new AbortController(), on = (el, ev, f, opt) => el.addEventListener(ev, f, { signal: ac.signal, ...opt });
  const P = [], places = []; for (const p of o.places) { const b = { ...p, spots: [] }; for (const v in p.where) { const g = v === 'sky' || RING.ids.includes(v) ? RING : Object.values(NEAR).find(g => g.id === v); if (!g) continue; const [x, y, w, h, ...out] = p.where[v]; if (!out.length) out.push(Array.from({ length: 48 }, (_, i) => i % 2 ? y + h / 2 * Math.sin((i - 1) * Math.PI / 24) : x + w / 2 * Math.cos(i * Math.PI / 24))); const q = { p: b, key: p.key, g, view: v, vi: g.ids.indexOf(v), x, y, in: null, rx: w / 2, ry: h / 2, out, bb: [Math.min(...out.map(a => Math.min(...a.filter((_, i) => !(i % 2))))), Math.min(...out.map(a => Math.min(...a.filter((_, i) => i % 2)))), Math.max(...out.map(a => Math.max(...a.filter((_, i) => !(i % 2))))), Math.max(...out.map(a => Math.max(...a.filter((_, i) => i % 2))))], n: v === 'sky' ? 0 : null, sx: -1e4, sy: -1e4, s: 1 }; b.spots.push(q); P.push(q); } if (b.spots.length) places.push(b); }
  const spanOf = q => (q.bb[2] - q.bb[0]) * (q.bb[3] - q.bb[1]), deep = q => q.in || (q.in = inside(q, P.filter(r => r !== q && r.view === q.view && spanOf(r) < spanOf(q) && r.bb[0] < q.bb[2] && r.bb[2] > q.bb[0] && r.bb[1] < q.bb[3] && r.bb[3] > q.bb[1])));
  const spotOf = (k, g = st.G) => { const b = places.find(p => p.key === k); return b && (b.spots.find(q => q.g === g) || b.spots.find(q => q.g === RING)); };
  const U = q => q.view === 'sky' ? st.u : q.g.X[q.vi] + q.x, nearOf = q => q.n == null ? D.has(q.view) ? q.n = D.near(q.view, q.x, q.y) : D.near(q.view, q.x, q.y) : q.n;
  const st = { G: RING, other: null, nk: 0, w: 1, h: 1, dpr: 1, u: RING.W[0] / 2, v: 760, z: .7, T: RING.rest, vu: 0, vv: 0, vz: 0, tu: RING.W[0] / 2, tv: 760, tz: .7, rate: 6, t: Math.random() * 600, last: 0, raf: 0, idle: performance.now(), drift: 0, way: 1, down: null, hover: null, sel: null, zone: null, still: 0, found: null, trip: null, come: null, dim: 0, q: 1, over: false, off: true, dead: false,   // off: nothing is drawn until the camera has its place (come), otherwise the first picture would be given back before it is seen
    
    f: null, g: null, fa: 0, ga: 0, ba: 0, bs: null, frames: 0, mx: -1, my: -1, fingers: new Map(), hand: 0, alpha: 1, slow: 0, inner: 0 };
  /* the camera */
  const z0 = (g = st.G) => g.closed ? st.h / 1300 : Math.max(st.w / (g.R * .965), st.h / (H * .965)) / (1 - g.rest * .45), zTop = (g = st.G) => Math.max(z0(g) * 1.22, 1.5 / st.dpr), Tof = (z, g = st.G) => mix(g.rest, g.deep, smooth(1, Math.max(1.05, zTop(g) / z0(g)), z / z0(g)));
  const C = () => ({ u: st.u, v: st.v, z: st.z, T: st.T, w: st.w, h: st.h });
  function bounds(z, g = st.G) { const T = Tof(z, g), half = st.w / 2 / S({ z, T }, 0), up = st.h / 2 / S({ z, T }, 0), dn = st.h / 2 / S({ z, T }, 1), v1 = Math.max(up, H - 3 - dn); return { u0: half, u1: g.R - half, v0: g === RING ? up - 1180 : up, v1, rest: g === RING ? Math.min(v1, up + 95) : (up + v1) / 2 }; }
  const wrap = d => st.G.closed ? d - Math.round(d / st.G.R) * st.G.R : d;
  function aim(u, v, z, rate) { const g = st.G, zz = clamp(z == null ? st.tz : z, z0(), zTop()), b = bounds(zz); st.tz = zz; st.tu = g.closed ? u : b.u1 > b.u0 ? clamp(u, b.u0, b.u1) : g.R / 2; st.tv = clamp(v, b.v0, b.v1); if (rate) st.rate = rate; }
  const touched = () => { st.idle = performance.now(); st.drift = 0; if (st.come) { st.come = null; st.alpha = 1; aim(st.u, st.v, st.z, 6); } };
  const project = (q, c) => { const s = S(c, nearOf(q)), du = q.view === 'sky' ? q.x : D.offset(q.g, q.vi, c) + q.x; q.s = s; q.sx = c.w / 2 + du * s; q.sy = c.h / 2 + (q.y - c.v) * s; };
  /* what is under the pointer: the place whose outline it is in, or nearly; the small ones win over the large ones round them */
  function pick(x, y) { let best = null, bs = 1e9; for (const q of P) { if (q.g !== st.G) continue; const px = q.x + (x - q.sx) / q.s, py = q.y + (y - q.sy) / q.s, m = 24 / q.s; if (px < q.bb[0] - m || px > q.bb[2] + m || py < q.bb[1] - m || py > q.bb[3] + m) continue; const d = Math.min(...q.out.map(a => away2(a, px, py))) * q.s, r = q.rx * q.s < 26 ? 15 : 9; if (d > r) continue; const k = d / r * 1.3 + .2 * Math.log(Math.max(4, q.rx * q.ry * q.s * q.s)); if (k < bs) { bs = k; best = q; } } return best; }
  function around(x, y) { let best = null, bd = 130; for (const q of P) { if (q.g !== st.G || q.view === 'sky') continue; const d = Math.hypot(Math.max(0, Math.abs(x - q.sx) - q.rx * q.s), Math.max(0, Math.abs(y - q.sy) - q.ry * q.s)); if (d < bd && (q === q.p.spots.find(a => a.g === RING))) { bd = d; best = q; } } return best && best.p.district; }
  /* the name and the picture beside a place. It stands where it covers the least: not the place, not the bar at the top, and as few other places as can be */
  let cardFor = null, cw = 0, ch = 0, side = 0;
  function show(q, zone) {
    const key = q ? 'p' + P.indexOf(q) : zone ? 'z' + zone : ''; if (cardFor === key) return; cardFor = key; if (!key) { card.classList.remove('on'); return; } card.replaceChildren(); card.style.removeProperty('--tf');
    const line = (tag, text) => { const e = document.createElement(tag); e.textContent = text; card.append(e); };
    if (q) { const p = q.p; if (p.pic) { const i = new Image(p.pic.w, p.pic.h); i.src = p.pic.src; i.alt = ''; i.draggable = false; i.onerror = () => i.remove(); card.append(i); } if (p.font) card.style.setProperty('--tf', p.font); line('b', p.name); if (p.kind) line('small', p.kind); }
    else { line('b', L.districts[zone]); if (NEAR[zone] && st.G === RING) line('small', 'Click to step closer'); } card.classList.toggle('zone', !q); cw = card.offsetWidth; ch = card.offsetHeight; side = -1; card.classList.add('on');
  }
  function place(x, y, rx, ry) {
    const g = 16, top = o.top ? o.top() : 70, me = cardFor[0] === 'p' ? P[+cardFor.slice(1)] : null, cand = [[x + rx + g, y - ch * .5], [x - rx - g - cw, y - ch * .5], [x - cw / 2, y - ry - g - ch], [x - cw / 2, y + ry + g], [x + rx + g, y - ch], [x - rx - g - cw, y - ch], [x + rx + g, y], [x - rx - g - cw, y]];
    const fit = ([a, b]) => [clamp(a, 14, st.w - cw - 14), clamp(b, top, st.h - ch - 14)], cost = (q, i) => { const [a, b] = fit(q); let c = (Math.abs(a - q[0]) + Math.abs(b - q[1])) * .05 + i * .12; const ox = Math.max(0, Math.min(a + cw, x + rx) - Math.max(a, x - rx)), oy = Math.max(0, Math.min(b + ch, y + ry) - Math.max(b, y - ry)); c += ox * oy / Math.max(1, 4 * rx * ry) * 40; for (const p of P) if (p.g === st.G && p !== me && p.sx > a - 6 && p.sx < a + cw + 6 && p.sy > b - 6 && p.sy < b + ch + 6) c += me && p.p.district === me.p.district ? .8 : .45; return c; };
    let best = 0, bc = 1e9; cand.forEach((q, i) => { const c = cost(q, i) - (i === side ? 1.1 : 0); if (c < bc) { bc = c; best = i; } }); side = best; const [a, b] = fit(cand[side]); card.style.transform = `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px)`;
  }
  /* the hand: drag, throw, the wheel, two fingers */
  const under = (x, y) => { const c = C(), g = st.G; let id = '', n = 0, u = 0, v = 0; for (let k = 0; k < 3; k++) { const s = S(c, n); u = st.u + (x - st.w / 2) / s; v = st.v + (y - st.h / 2) / s; const q = g.closed ? ((u % g.R) + g.R) % g.R : clamp(u, 0, g.R - 1); let i = 0; while (i < g.ids.length - 1 && g.X[i + 1] <= q) i++; id = g.ids[i]; n = D.near(id, q - g.X[i], v); } return { u, v, n }; };
  const at = e => { const b = box.getBoundingClientRect(), z = b.width / Math.max(1, st.w); return [(e.clientX - b.left) / z, (e.clientY - b.top) / z]; };
  on(box, 'pointerdown', e => {
    if (e.button || e.target.closest('button')) return; const [x, y] = at(e); st.hand = performance.now(); if (st.trip) { hurry(); return; } touched(); st.fingers.set(e.pointerId, [x, y]); try { box.setPointerCapture(e.pointerId); } catch (err) { /* the finger is gone already */ }
    if (st.fingers.size === 2) { const [a, b] = [...st.fingers.values()], m = under((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); st.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: st.z, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ...m }; st.down = null; return; }
    st.tu = st.u; st.tv = st.v; st.vu = st.vv = 0; st.down = { x, y, x0: x, y0: y, moved: 0, t: performance.now(), p: pick(x, y), track: [[performance.now(), x, y]], ...under(x, y) }; wake();
  });
  on(box, 'pointermove', e => {
    const [x, y] = at(e); st.mx = x; st.my = y; st.still = performance.now(); if (st.fingers.has(e.pointerId)) st.fingers.set(e.pointerId, [x, y]); wake(); if (st.trip) return; if (e.movementX || e.movementY) st.sel = null;
    if (st.pinch && st.fingers.size >= 2) { const [a, b] = [...st.fingers.values()], q = st.pinch, want = q.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / q.d, z = clamp(want, z0(), zTop()), s = S({ z, T: Tof(z) }, q.n); touched(); st.hand = performance.now(); if (inOut(want / z, q.x, q.y)) { st.pinch = null; return; } aim(q.u - ((a[0] + b[0]) / 2 - st.w / 2) / s, q.v - ((a[1] + b[1]) / 2 - st.h / 2) / s, z, 14); st.near = z > z0() * 1.12; return; }
    const d = st.down; if (!d) { st.hover = e.target.closest && e.target.closest('button') ? null : pick(x, y); st.zone = null; box.style.cursor = st.hover ? 'pointer' : 'grab'; return; }
    d.moved = Math.max(d.moved, Math.hypot(x - d.x0, y - d.y0)); const now = performance.now(); st.hand = now; d.track.push([now, x, y]); while (d.track.length > 2 && now - d.track[0][0] > 90) d.track.shift();
    if (d.moved > 4) { touched(); st.hover = st.zone = null; box.style.cursor = 'grabbing'; const s = S({ z: st.tz, T: Tof(st.tz) }, d.n); let u = d.u - (x - st.w / 2) / s, v = d.v - (y - st.h / 2) / s; const b = bounds(st.tz), soft = (q, a, c) => c < a ? (a + c) / 2 : q < a ? a - 130 * (1 - Math.exp((q - a) / 260)) : q > c ? c + 130 * (1 - Math.exp((c - q) / 260)) : q; const edge = st.G === RING ? 1 : 0; st.tu = st.G.closed ? u : edge ? soft(u, b.u0, b.u1) : clamp(u, b.u0, Math.max(b.u0, b.u1)); st.tv = edge ? soft(v, b.v0, b.v1) : clamp(v, b.v0, b.v1); st.rate = 18; }
  });
  const letGo = (e, gone) => {
    st.fingers.delete(e.pointerId); if (st.pinch) { if (st.fingers.size < 2) st.pinch = null; return; } const d = st.down; st.down = null; if (!d) return; if (gone) { aim(st.tu, st.tv, null, 5); return; } const [x, y] = at(e); box.style.cursor = 'grab'; st.idle = performance.now();
    if (d.moved > 4) {   // thrown: it goes on with the speed of the hand and slows down by itself
      const now = performance.now(), a = d.track[0], dt = Math.max(16, now - a[0]) / 1000, fresh = now - d.track[d.track.length - 1][0] < 70, s = S(C(), d.n), k = calm || !fresh ? 0 : 1, vu = clamp(-(x - a[1]) / dt / s, -5200, 5200) * k, vv = clamp(-(y - a[2]) / dt / s, -3200, 3200) * k;
      if (Math.hypot(vu, vv) > 70) { const w = 2.3, b = bounds(st.tz); st.vu = vu; st.vv = vv; const u = st.u + vu / w, v = st.v + vv / w; aim(u, v, null, st.G.closed || u > b.u0 && u < b.u1 ? w : 4); if (vu) st.way = Math.sign(vu); } else aim(st.tu, st.tv, null, 6); return;
    }
    if (d.p) { if (e.pointerType === 'touch' && st.sel !== d.p) { st.sel = d.p; return; } return go(d.p); }   // a finger: the first touch says its name, the second goes there
    if (e.pointerType === 'touch') st.sel = null; closer(d);
  };
  on(box, 'pointerup', e => letGo(e)); on(box, 'pointercancel', e => letGo(e, true)); on(box, 'pointerleave', () => { if (!st.down) { st.hover = st.zone = null; st.mx = -1; } });
  function closer(q) {   // a click between the places: into the nearer view of a crowded district, or only nearer, and what stands close together comes apart
    const g = NEAR[around(q.x0, q.y0)]; if (st.G === RING && g) return enter(g, q); if (st.tz > zTop() * .93) return away(); touched(); st.near = true; aim(q.u, q.v, zTop(), 3.4); }
  function away() { touched(); if (st.G !== RING && st.tz < z0() * 1.05) return leave(); st.near = false; const z = z0(); aim(st.tu, bounds(z).rest, z, 3.4); wake(); }
  // the wheel or two fingers want further than this stage goes: into the nearer view, or out of it
  function inOut(over, x, y) { const now = performance.now(); if (now - st.inner < 700) return false; if (over > 1.03 && st.G === RING && st.z > zTop() * .9) { const g = NEAR[around(x, y)]; if (g) { enter(g, under(x, y)); return true; } } if (over < .97 && st.G !== RING && st.z < z0() * 1.04) { leave(); return true; } return false; }
  on(box, 'wheel', e => { e.preventDefault(); if (st.trip) return; const [x, y] = at(e); st.hand = performance.now(); touched(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { aim(st.tu + clamp(e.deltaX, -300, 300) / st.tz, st.tv, null, 7); wake(); return; }
    const q = under(x, y), want = st.tz * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 33 : 1), -300, 300) * .0014); if (inOut(want / clamp(want, z0(), zTop()), x, y)) return; const z = clamp(want, z0(), zTop()), s = S({ z, T: Tof(z) }, q.n), k = smooth(1.2, 1, z / z0()), b = bounds(z); st.near = z > z0() * 1.12; const v = q.v - (y - st.h / 2) / s; aim(q.u - (x - st.w / 2) / s, e.deltaY > 0 ? mix(v, b.rest, k) : v, z, 6); wake(); }, { passive: false });
  /* a crowded district has a view of its own: the camera goes toward it and the nearer picture comes up over the land; and back the same way */
  function enter(g, q) { if (st.G !== RING) return; touched(); const c = P.filter(p => p.g === RING && g.of.includes(p.p.district)), mu = c.reduce((s, p) => s + st.u + wrap(U(p) - st.u), 0) / c.length, mv = c.reduce((s, p) => s + p.y, 0) / c.length, u = q ? mix(mu, q.u, .4) : mu, v = q ? mix(mv, q.v, .4) : mv;
    st.other = { G: RING, u: st.u, v: st.v, z: st.z, T: st.T, t: 0, u1: u, v1: clamp(v, bounds(zTop()).v0, bounds(zTop()).v1), z1: zTop() * 1.25, T1: .34 }; st.G = g; st.nk = 0; st.near = false; st.sel = st.hover = st.zone = null; const z = z0(g), b = bounds(z, g); st.vu = st.vv = st.vz = 0; st.tz = z; st.z = z; st.T = Tof(z, g); st.tu = st.u = g.R / 2; st.tv = b.rest; st.v = b.rest; st.inner = performance.now(); load(g.id); if (o.say) o.say(g.of.map(d => L.districts[d]).join(', ') + '.'); if (o.inside) o.inside(g.id); wake(); }
  function leave() { if (st.G === RING) return; const g = st.G, r = st.other && st.other.G === RING ? st.other : st.ring; st.other = { G: g, u: st.u, v: st.v, z: st.z, T: st.T, t: 0 }; st.G = RING; st.near = false; st.sel = st.hover = st.zone = null; st.u = r.u; st.v = r.v; st.z = Math.min(r.z, zTop()); st.T = Tof(st.z); st.vu = st.vv = st.vz = 0; const z = z0(); aim(st.u, bounds(z).rest, z, 3.6); st.idle = performance.now(); st.inner = performance.now(); if (o.inside) o.inside(''); wake(); }
  /* the keyboard and screen readers: every place is a real button, in the order of the land. Tab and the arrows go from one to the next and the camera comes along */
  { const D2 = Object.keys(L.districts), main = p => p.spots.find(q => q.g === RING); for (const p of [...places].sort((a, b) => D2.indexOf(a.district) - D2.indexOf(b.district) || U(main(a)) - U(main(b)))) { const b = document.createElement('button'); b.type = 'button'; b.dataset.place = p.key; p.b = b; list.append(b); } }
  const label = p => { p.b.textContent = `${p.name}${p.say ? ', ' + p.say : ''}, ${L.districts[p.district]}`; }; places.forEach(label);
  on(list, 'focusin', e => { const q = spotOf(e.target.dataset.place); if (q && e.target.matches(':focus-visible')) choose(q); }); on(list, 'focusout', e => { if (!list.contains(e.relatedTarget)) st.sel = null; });
  on(list, 'click', e => { const q = spotOf(e.target.dataset.place); if (q) { if (st.trip) hurry(); else go(q); } });
  function choose(q) { if (q.g !== st.G) leave(); st.sel = q; st.hover = st.zone = null; touched(); st.idle = performance.now() + 6000; look(q); wake(); }
  function look(q, rate = 4) {   // brings a place well into the window, without moving more than needed
    if (q.view === 'sky') { aim(st.tu, q.y + 60, z0(), 3); return; } const z = st.tz, s = S({ z, T: Tof(z) }, nearOf(q)), hw = st.w * .27 / s, u = st.tu + wrap(U(q) - st.tu), d = u - st.tu, b = bounds(z); aim(Math.abs(d) > hw ? u - Math.sign(d) * hw * .55 : st.tu, clamp(b.rest, q.y - st.h * .36 / s, q.y + st.h * .33 / s), z, rate); }
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function step([dx, dy]) { const f = st.sel; let best = null, bs = 1e9; const c = { u: st.tu, v: st.tv }, pos = q => q.view === 'sky' ? [0, q.y] : [wrap(U(q) - c.u), q.y], o0 = f ? pos(f) : [0, c.v];
    for (const p of places) { const q = spotOf(p.key); if (!q || q === f || q.g !== st.G || st.found && !st.found.has(p.key)) continue; const r = pos(q), a = r[0] - o0[0], b = r[1] - o0[1], along = a * dx + b * dy, off = Math.abs(a * dy) + Math.abs(b * dx); if (!f && Math.hypot(a, b) < 320) { if (Math.hypot(a, b) - 1e4 < bs) { bs = Math.hypot(a, b) - 1e4; best = q; } continue; } if (along < 6) continue; const k = along + off * 2.2; if (k < bs) { bs = k; best = q; } }
    if (best) { best.p.b.focus({ focusVisible: true, preventScroll: true }); if (st.sel !== best) choose(best); } return !!best; }
  function key(e) {
    const k = e.key; if (e.ctrlKey || e.altKey || e.metaKey) return false; if (st.trip) { if (k === 'Escape' || k === 'Enter' || k === ' ') { hurry(); return true; } return false; }
    if (DIR[k]) { step(DIR[k]); return true; } if (k === '+' || k === '=' || k === 'PageUp') { touched(); const q = st.sel, g = q && NEAR[q.p.district]; if (g && st.G === RING && st.tz > zTop() * .97) { enter(g); return true; } aim(q && q.view !== 'sky' ? st.tu + wrap(U(q) - st.tu) : st.tu, q && q.view !== 'sky' ? q.y : st.tv, st.tz * 1.3, 5); st.near = true; wake(); return true; } if (k === '-' || k === 'PageDown') { if (st.tz < z0() * 1.12) away(); else aim(st.tu, st.tv, st.tz / 1.3, 5); st.near = st.tz > z0() * 1.05; wake(); return true; }
    if (k === 'Home') { const q = spotOf(o.here()); if (q) { q.p.b.focus({ focusVisible: true, preventScroll: true }); choose(q); } return true; } return false;
  }
  function back() { if (st.trip) { hurry(); return true; } if (st.G !== RING) { leave(); return true; } if (st.near || st.tz > z0() * 1.12 || st.tv < bounds(st.tz).rest - 330) { away(); return true; } return false; }
  /* only some places shine (a search, a group); the camera goes to where most of them are, or to the first */
  function find(keys, fly) {
    const good = (keys || []).filter(k => places.some(p => p.key === k)); st.found = keys ? new Set(good) : null; wake(); if (!keys) { st.sel = null; return 0; } if (!fly || !good.length) return good.length; if (st.G !== RING) leave(); touched(); st.idle = performance.now() + 8000; const best = good.map(k => spotOf(k, RING));
    if (fly === 'first') { st.sel = best[0]; look(best[0], 3); return good.length; } st.sel = null; let far = null, bn = 0; for (const q of best) { if (q.view === 'sky') continue; const n = best.filter(r => r.view !== 'sky' && Math.abs(wrap(U(r) - U(q))) < st.w * .42 / st.tz).length - Math.abs(wrap(U(q) - st.tu)) / st.G.R; if (n > bn) { bn = n; far = q; } } if (far) aim(st.tu + wrap(U(far) - st.tu), bounds(z0()).rest, z0(), 3); else if (best[0]) look(best[0], 3); return good.length;
  }
  /* the journey: the camera goes toward the place, and while it does the theme or the game wakes up behind the picture and comes through it */
  function go(q) {
    if (typeof q === 'string') q = spotOf(q); if (!q) return null; if (st.trip) return hurry(); if (q.g !== st.G) leave(); st.come = null; st.alpha = 1; st.sel = q; st.hover = q; project(q, C()); touched();
    st.trip = { q, t: 0, u: st.u, v: st.v, z: st.z, T: st.T, asked: false, ready: false, fade: -1, quick: calm, pu: q.view === 'sky' ? st.u : st.u + wrap(U(q) - st.u), z1: Math.max(st.z * 1.5, 1.9 / st.dpr) }; st.vu = st.vv = st.vz = 0; if (o.say) o.say(`Going to ${q.p.name}.`); if (o.leaving) o.leaving(q.p); wake(); return st.trip;
  }
  function hurry() { if (st.trip) st.trip.quick = true; wake(); }
  function travel(dt) {
    const q = st.trip; q.t += dt; const k = clamp(q.t / 1.15, 0, 1), e = k * k * (3 - 2 * k), a = 1 - (1 - k) ** 2.4, more = Math.max(0, q.t - 1.15);
    const vv = q.q.view === 'sky' ? q.q.y : clamp(q.q.y, 200, 1290); st.u = mix(q.u, q.pu, a); st.v = mix(q.v, vv, a); st.T = mix(q.T, .52, e * e) + Math.min(.05, more * .02); st.z = q.z * Math.pow(q.z1 / q.z, e * k) * (1 + more * .05);
    if (st.G !== RING) { const s0 = S(st, 0), hw = st.w / 2 / s0, hh = st.h / 2 / s0; st.u = clamp(st.u, hw, Math.max(hw, st.G.R - hw)); st.v = clamp(st.v, hh, Math.max(hh, H - hh)); }
    if (!q.asked && (q.t > .16 || q.quick)) { q.asked = true; Promise.resolve(o.open(q.q.p)).then(ok => { if (st.trip !== q) return; if (ok === false) { st.trip = null; st.sel = null; away(); if (o.stay) o.stay(q.q.p); } else q.ready = true; }, () => { if (st.trip === q) { st.trip = null; st.sel = null; away(); if (o.stay) o.stay(q.q.p); } }); }
    if (q.ready && q.fade < 0 && (q.t > .5 || q.quick)) { q.fade = 0; st.over = false; if (o.through) o.through(q.q.p); } if (q.fade >= 0) { q.fade += dt / (q.quick ? .16 : .62); st.alpha = 1 - smooth(0, 1, q.fade); if (q.fade >= 1) { st.trip = null; st.sel = null; st.alpha = 0; if (o.left) o.left(q.q.p); } }
  }
  // the way in: out of the place where you are, back to where you see the land round it
  function come(k) {
    st.off = false; fit(); st.G = RING; st.other = null; st.nk = 0; const p = spotOf(k, RING), z = z0(), b = bounds(z); st.trip = null; st.near = false; st.sel = st.hover = st.zone = null; st.found = null; st.f = st.g = st.bs = null; st.fa = st.ga = st.ba = st.dim = 0; st.tz = st.z = z; st.T = Tof(z); st.vu = st.vv = st.vz = 0; const pu = p && p.view !== 'sky' ? U(p) : st.keepU == null ? RING.W[0] * .56 : st.keepU; aim(pu, b.rest, z, 6); st.u = st.tu; st.v = st.tv; st.idle = performance.now(); st.over = false; st.alpha = calm ? 1 : 0; box.style.opacity = st.shownA = st.alpha;
    st.come = calm || !p ? { t: calm ? 9 : 0, p: null } : { t: 0, p, u: p.view === 'sky' ? st.u : pu, v: clamp(p.y, -700, 1290), z: Math.max(z * 1.5, 1.7 / st.dpr), T: .46 }; st.last = 0; wake();
  }
  function arrive(dt) { const q = st.come; q.t += dt; const k = clamp(q.t / 1.05, 0, 1), e = 1 - (1 - k) ** 3; if (q.p) { st.u = mix(q.u, st.tu, e); st.v = mix(q.v, st.tv, e); st.z = q.z * Math.pow(st.tz / q.z, e); st.T = mix(q.T, Tof(st.tz), e); } st.alpha = smooth(0, .3, q.t); if (k >= 1) { st.come = null; st.alpha = 1; } if (st.alpha >= 1 && !st.over) { st.over = true; if (o.covered) o.covered(); } }
  /* the hours: the picture is the evening. Later it gets darker, in the morning and by day it is paler */
  function hours() { const h = o.hour ? o.hour() : 19; st.night = h >= 20.5 ? smooth(20.5, 23.6, h) : h < 6.6 ? 1 - smooth(4.6, 6.6, h) : 0; st.pale = h < 12 ? smooth(5.4, 7.4, h) : 1 - smooth(15, 17.2, h); }
  function fit() { const r = box.getBoundingClientRect(), w = Math.max(320, box.clientWidth), h = Math.max(240, box.clientHeight), dpr = Math.min(3, (window.devicePixelRatio || 1) * (r.width / Math.max(1, box.clientWidth) || 1)); if (w === st.w && h === st.h && dpr === st.dpr) return; const f = st.w > 1 ? st.tz / z0() : 1; st.w = w; st.h = h; st.dpr = dpr; const z = clamp(z0() * f, z0(), zTop()), b = bounds(z); aim(st.tu, f < 1.05 ? b.rest : st.tv, z); if (!st.trip && !st.come) { st.u = st.tu; st.v = st.tv; st.z = st.tz; st.T = Tof(st.z); } cardFor = null; }
  /* only the views you see, or are about to, are held; the others are given back */
  function views(c) {
    const goal = { ...c, u: st.tu }, fast = Math.abs(st.vu) > 2600, R = st.G === RING ? c : st.other && st.other.G === RING ? { ...c, ...st.other, w: c.w, h: c.h } : null;
    if (R) RING.ids.forEach((id, i) => { const now = D.inSight(RING, i, R, fast ? 0 : 420), then = st.G === RING && D.inSight(RING, i, goal, 60); if (then || now && !fast) { if (!D.asked(id)) load(id); } else if (D.asked(id) && !D.inSight(RING, i, R, 1500)) D.free(id); });
    for (const g of new Set(Object.values(NEAR))) { const use = st.G === g || st.other && st.other.G === g || st.G === RING && (g.of.includes(st.zone) || st.hover && st.hover.vi >= 0 && g.of.includes(st.hover.p.district)); if (use) { g.used = c.t; if (!D.asked(g.id)) load(g.id); } else if (D.has(g.id) && c.t - g.used > 40) D.free(g.id); }
  }
  const failed = {}, load = (id, now) => performance.now() - (failed[id] || -1e4) < 4000 ? Promise.resolve(false) : D.load(id, now).then(ok => { if (ok) { const own = P.filter(q => q.view === id); for (const q of own) q.n = null; D.spots(id, own); wake(); } return ok; }, e => { failed[id] = performance.now(); console.warn(`town: ${id}: ${e.message}`); return false; });
  const spring = (x, t, v, w, dt) => { const d = x - t, q = (v + w * d) * dt, e = Math.exp(-w * dt); return [t + (d + q) * e, (v - w * q) * e]; };
  function wake() { if (!st.raf && !st.dead && !st.off) st.raf = requestAnimationFrame(frame); }
  function frame(t) {
    st.raf = 0; if (st.dead || st.off) return; const busy = st.down || st.pinch || st.trip || st.come || st.other || t - st.hand < 500 || Math.abs(wrap(st.tu - st.u)) * st.z > 3 || Math.abs(st.tz / st.z - 1) > .004 || Math.abs(st.tv - st.v) * st.z > 3 || st.fa < .99 && st.f || st.ga > .01; if (!calm || busy || t - st.still < 900) wake(); else setTimeout(() => wake(), 400);
    const gap = busy ? o.due ? Math.max(7.4, o.due() * .93) : 7.4 : 31; if (t - st.last < gap) return; const real = st.last ? t - st.last : 0, dt = clamp(real / 1000, 0, .05); st.last = t; fit(); st.t += calm ? 0 : dt; st.frames++; if (st.frames % 40 === 1) hours();
    if (busy && real < 200) { st.slow += real > 24 ? 1 : -1.5; if (st.slow < 0) st.slow = 0; if (st.slow > 50 && st.q > .62) { st.q *= .85; st.slow = 0; } }   // the graphics can't keep up: a little less sharp
    if (st.trip) travel(dt); else if (st.come) arrive(dt); else {
      // nobody touches it: it drifts on, slowly, past everything there is
      const g = st.G, hold = st.down || st.hover || st.sel || st.near || calm || st.found || st.other || t - st.idle < 3400; st.drift += ((hold ? 0 : 1) - st.drift) * (1 - Math.exp(-dt * (hold ? 5 : .55)));
      if (st.drift > .002 && !st.down) { const b = bounds(st.tz), room = g.closed ? 1e9 : st.way > 0 ? b.u1 - st.tu : st.tu - b.u0; if (!g.closed && room < 2) st.way = -st.way; const sp = clamp(st.w * .0165, 15, 44) / st.z * st.drift * (g.closed ? 1 : .5 * clamp(room / 170, .06, 1)); st.tu += st.way * sp * dt; if (!g.closed) st.tu = clamp(st.tu, b.u0, Math.max(b.u0, b.u1)); if (st.drift > .2) { st.tv += (clamp(b.rest + Math.sin(st.t * .11) * 16, b.v0, b.v1) - st.tv) * (1 - Math.exp(-dt * .25)); st.rate = Math.min(st.rate, 3); } }
      const w = st.rate; [st.u, st.vu] = spring(st.u, st.tu, st.vu, w, dt); [st.v, st.vv] = spring(st.v, st.tv, st.vv, w, dt); [st.z, st.vz] = spring(st.z, st.tz, st.vz, Math.max(w, 4), dt); st.T = Tof(st.z); if (g.closed && Math.abs(st.u) > g.R * 4) { const m = Math.round(st.u / g.R) * g.R; st.u -= m; st.tu -= m; }
      if (calm) { st.u = st.tu; st.v = st.tv; st.z = st.tz; st.T = Tof(st.z); st.vu = st.vv = st.vz = 0; }
    }
    // the other stage: the land goes on toward the district until the nearer view is all there; on the way back the nearer view goes out over the land
    const x = st.other; if (x) { x.t += dt; if (x.G === RING) { const e = calm ? 1 : smooth(0, 1.15, x.t); if (!x.from) x.from = { u: x.u, v: x.v, z: x.z, T: x.T }; x.u = mix(x.from.u, x.u1, e); x.v = mix(x.from.v, x.v1, e); x.z = x.from.z * Math.pow(x.z1 / x.from.z, e); x.T = mix(x.from.T, x.T1, e); if (D.has(st.G.id)) st.nk = calm ? 1 : Math.min(1, st.nk + dt / .75); if (st.nk >= 1 && x.t > .9) { st.ring = { u: x.u, v: x.v, z: x.z, T: x.T }; st.other = null; } } else { st.nk = calm ? 0 : Math.max(0, st.nk - dt / .6); if (st.nk <= 0) st.other = null; } }
    const c = C(); if (st.G === RING) st.keepU = st.u; c.dpr = st.dpr * st.q; c.t = st.t; c.dt = dt; c.calm = calm; c.night = st.night || 0; c.pale = st.pale || 0; c.beat = o.beat ? o.beat(t, dt * 1000) : null; for (const q of P) if (q.g === st.G) project(q, c); else q.sx = q.sy = -1e4;
    if (st.mx >= 0 && !st.down && !st.trip && !st.sel && !st.come && !(t - st.hand < 120)) { const p = pick(st.mx, st.my); if (p !== st.hover) { st.hover = p; box.style.cursor = p ? 'pointer' : 'grab'; } if (!p && t - st.still > 260 && t - st.still < 9000 && !st.found && !st.near && st.G === RING && st.drift < .3) st.zone = around(st.mx, st.my); else if (p || t - st.still > 9000) st.zone = null; }   // (the land moves under a pointer that stands still)
    /* what shines: the place pointed at (a), the one before it, going out (b), and what a search, a group or the district round the pointer lights up (c) */
    const f = st.trip ? st.trip.q : st.down && st.down.moved > 4 ? null : st.sel || st.hover, zone = !f && !st.down && !st.trip && st.zone, ease = calm ? 1 : 1 - Math.exp(-dt * 9), many = st.found ? 'f' + [...st.found].join() : zone ? 'z' + zone : '';
    if (f !== st.f) { if (st.f) { st.g = st.f; st.ga = st.fa; } st.f = f; st.fa = 0; } st.fa += ((f ? 1 : 0) - st.fa) * ease; st.ga += (0 - st.ga) * ease; if (many && st.bs !== many) { st.bs = many; st.bq = P.filter(q => st.found ? st.found.has(q.key) : q.p.district === zone); } st.ba += ((many ? st.found ? f ? .55 : .9 : .55 : 0) - st.ba) * ease; if (st.ba < .01 && !many) st.bs = st.bq = null; if (st.ga < .01) st.g = null;
    st.dim += ((f || st.found ? 1 : zone ? .6 : 0) - st.dim) * ease; c.dim = st.dim; c.breathe = st.found || f ? .35 : 1; c.lit = [st.fa, st.ga, st.ba, st.f && st.f.view === 'sky' ? st.fa : st.g && st.g.view === 'sky' ? st.ga : 0]; views(c);
    for (const id in sizes) if (D.has(id)) { const a = st.f && st.f.view === id ? [st.f] : null, b = st.g && st.g.view === id ? [st.g] : null, m = st.bq ? st.bq.filter(q => q.view === id) : []; D.mark(id, a || b || m.length ? `${a ? P.indexOf(st.f) : ''}|${b ? P.indexOf(st.g) : ''}|${m.length ? st.bs : ''}` : '', [a, b, m]); }
    if (D.begin(c)) { const o2 = st.other && { ...c, u: st.other.u, v: st.other.v, z: st.other.z, T: st.other.T }; if (st.G === RING) { st.whole = D.frame(c, RING); if (o2) D.frame(o2, st.other.G, smooth(0, 1, st.nk)); } else { if (o2) D.frame(o2, RING); st.whole = D.frame(c, st.G, o2 ? smooth(0, 1, st.nk) : 1); } }
    const cp = !st.trip && !st.come && f; if (cp && cp.g === st.G && cp.sx > -40 && cp.sx < st.w + 40 && cp.sy > -40 && cp.sy < st.h + 40) { show(cp); place(cp.sx, cp.sy, Math.max(12, cp.rx * cp.s), Math.max(10, cp.ry * cp.s)); } else if (zone && !st.come) { show(null, zone); place(st.mx, st.my, 12, 10); } else show(null);
    if (st.shownA !== st.alpha) { st.shownA = st.alpha; box.style.opacity = st.alpha; }
  }
  fit(); hours(); on(window, 'resize', () => wake()); on(document, 'visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(st.raf); st.raf = 0; } else { st.last = 0; wake(); } });
  return {
    come, go: k => go(k), find, back, key, choose: k => { const q = spotOf(k); if (q) choose(q); }, step, hurry, enter: d => { if (NEAR[d]) enter(NEAR[d]); }, leave, places, draw: D, canvas: cv, busy: () => !!st.trip,
    // the first picture: the view where the camera starts, all of it, before anything is shown; the small ones of the whole land after it
    async ready(k) { fit(); const q = spotOf(k, RING), u = ((st.keepU || RING.W[0] / 2) % RING.R + RING.R) % RING.R, id = q && q.vi >= 0 ? q.view : RING.ids[Math.max(0, RING.X.findLastIndex(x => x <= u))], ok = await load(id, true); (async () => { for (const v in sizes) { if (st.dead) return; await D.stand(v); } wake(); })(); return ok; },
    sleep(v) { st.off = v; if (v) { cancelAnimationFrame(st.raf); st.raf = 0; } else { st.last = 0; wake(); } },
    rename(f) { for (const p of places) { Object.assign(p, f(p)); label(p); } cardFor = null; },
    where: k => { const q = spotOf(k); if (!q) return null; deep(q); project(q, C()); const r = box.getBoundingClientRect(), z = r.width / st.w; return { x: r.left + (q.sx + (q.in[0] - q.x) * q.s) * z, y: r.top + (q.sy + (q.in[1] - q.y) * q.s) * z, rx: q.rx * q.s * z, ry: q.ry * q.s * z, view: q.view, on: q.g === st.G }; },
    pick: (x, y) => { for (const q of P) if (q.g === st.G) project(q, C()); const q = pick(x, y); return q && q.key; }, set: v => Object.assign(st, v), aim: (u, v, z, r) => { touched(); aim(u, v == null ? bounds(st.tz).rest : v, z, r); wake(); }, z0, zTop, RING,
    state: () => ({ u: +st.u.toFixed(1), v: +st.v.toFixed(1), z: +st.z.toFixed(3), T: +st.T.toFixed(3), rest: +z0().toFixed(3), top: +zTop().toFixed(3), drift: +st.drift.toFixed(2), way: st.way, stage: st.G.id || 'ring', nk: +st.nk.toFixed(2), sel: st.sel && st.sel.key, hover: st.hover && st.hover.key, zone: st.zone || '', trip: st.trip && st.trip.q.key, come: !!st.come, near: !!st.near, found: st.found ? st.found.size : -1, frames: st.frames, alpha: +st.alpha.toFixed(2), over: st.over, night: +(st.night || 0).toFixed(2), pale: +(st.pale || 0).toFixed(2), views: Object.keys(sizes).filter(D.has), whole: st.whole, q: +st.q.toFixed(2), card: cardFor }),
    destroy() { if (st.dead) return; st.dead = true; cancelAnimationFrame(st.raf); ac.abort(); cv.remove(); D.destroy(); box.replaceChildren(); box.style.opacity = ''; box.style.cursor = ''; },
  };
}
window.Town = { create };
})();
