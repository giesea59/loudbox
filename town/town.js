/* town.js: the town as the menu. Its camera, the hand, the places, their names. draw.js draws, land.js says where things are, life.js moves them.

   const t = await Town.create({ box, places, calm, … })    null when the graphics can't do it
     box       the element it fills (it puts a canvas, the names and a list for keys and screen readers into it)
     places    [{ key, theme, game, district, where, name, kind, pic: { src, w, h }, font, words }]
     here      () => key of the place where you are now        open(place) => a promise: true when it can be seen       done(place)   left()   the camera is out of the town, close it
     beat      (now, dt) => { bass, kick, level }               hour() => 0..24        say(text)
   t.come(key)  the camera comes out of that place          t.go(place)  goes to a place          t.find(list or null, fly)  only these shine
   t.back()  one step back, false when there is none        t.key(event)  true when it was one of ours         t.sleep(on)  t.destroy()  t.state() for tests

   Pixels: u, v are pixels of the pictures, all views in one long row (view number i begins at i * 2688); x, y are pixels of the window. A thing's place in the window depends on how near it is:
   x = middle + (u - camera) * S(nearness). */
(() => {
const W = 2688, H = 1512, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const HERE = (document.currentScript && document.currentScript.src || 'town/town.js').replace(/[^/]*$/, ''), REST = .13;   // REST: how far the eye always stands in the picture, so that near and far part when you drift

async function create(o) {
  const box = o.box, L = window.LAND, ring = L.ring, R = ring.length * W, closed = !!L.closed && ring.length > 1, calm = !!o.calm;
  const cv = document.createElement('canvas'), card = document.createElement('div'), list = document.createElement('div'); cv.className = 'tw-cv'; cv.setAttribute('aria-hidden', 'true'); card.className = 'tw-card'; card.setAttribute('aria-hidden', 'true'); list.className = 'tw-list';
  box.append(cv, card, list); const D = TownDraw.create({ canvas: cv, base: HERE, ring, closed, life: window.TOWN_LIFE }); if (!D) { box.replaceChildren(); return null; }
  const { S } = TownDraw, ac = new AbortController(), on = (el, ev, f, opt) => el.addEventListener(ev, f, { signal: ac.signal, ...opt });
  /* where every place stands: in the first of its views that is here */
  const P = []; for (const p of o.places) { let at = null, view = ''; for (const k in p.where) if (p.where[k] && (k === 'sky' || ring.includes(k))) { view = k; at = p.where[k]; break; } if (!at) continue; const i = ring.indexOf(view); P.push({ ...p, i: P.length, view, vi: i, x: at[0], y: at[1], rx: at[2], ry: at[3], layer: at[4], n: view === 'sky' ? 0 : null, on: 0, sx: -1e4, sy: -1e4, s: 1 }); }
  const byKey = k => P.find(p => p.key === k), U = p => p.view === 'sky' ? st.u : p.vi * W + p.x, nearOf = p => p.n == null ? (D.has(p.view) ? p.n = D.near(p.view, p.x, p.y, p.layer) : D.near(p.view, p.x, p.y)) : p.n;
  const st = { w: 1, h: 1, dpr: 1, u: W / 2, v: 760, z: .7, T: REST, vu: 0, vv: 0, vz: 0, tu: W / 2, tv: 760, tz: .7, rate: 6, t: Math.random() * 600, last: 0, raf: 0, idle: performance.now(), drift: 0, way: 1, down: null, hover: null, sel: null, zone: null, still: 0, found: null, trip: null, come: null, dim: 0, q: 1, over: false, off: false, dead: false, shown: null, frames: 0, mx: -1, my: -1, fingers: new Map(), hand: 0, alpha: 1 };
  /* the camera */
  const z0 = () => Math.max(st.h / 1300, closed ? 0 : st.w / (R * .985) * (1 - 0) / (1 - REST * .45)), zTop = () => Math.max(z0() * 1.3, 1.62 / st.dpr), Tof = z => mix(REST, .30, smooth(1, Math.max(1.05, zTop() / z0()), z / z0()));
  const C = (z = st.z, T = st.T) => ({ u: st.u, v: st.v, z, T, w: st.w, h: st.h });
  function bounds(z) { const T = Tof(z), half = st.w / 2 / S({ z, T }, 0), up = st.h / 2 / S({ z, T }, 0), dn = st.h / 2 / S({ z, T }, 1); return { u0: half, u1: R - half, v0: up - 1180, v1: Math.max(up, H - 3 - dn), rest: Math.min(H - 3 - dn, up + 95) }; }
  const wrap = d => closed ? d - Math.round(d / R) * R : d;
  function aim(u, v, z, rate) { const zz = clamp(z == null ? st.tz : z, z0(), zTop()), b = bounds(zz); st.tz = zz; st.tu = closed ? u : b.u1 > b.u0 ? clamp(u, b.u0, b.u1) : R / 2; st.tv = clamp(v, b.v0, b.v1); if (rate) st.rate = rate; }
  const touched = () => { st.idle = performance.now(); st.drift = 0; if (st.come) { st.come = null; aim(st.u, st.v, st.z, 6); } };
  const project = (p, c) => { const s = S(c, nearOf(p)), du = p.view === 'sky' ? p.x : D.offset(p.vi, c, W) + p.x; p.s = s; p.sx = c.w / 2 + du * s; p.sy = c.h / 2 + (p.y - c.v) * s; };
  /* what is under the pointer: the place it is most inside of; the small ones win over the large ones round them */
  function pick(x, y) { let best = null, bs = 1e9; for (const p of P) { const a = Math.max(p.rx * p.s, 17), b = Math.max(p.ry * p.s, 15), d = Math.hypot((x - p.sx) / a, (y - p.sy) / b); if (d > 1.22) continue; const k = d + .18 * Math.log(a * b / 255); if (k < bs) { bs = k; best = p; } } return best; }
  function around(x, y) { let best = null, bd = 150; for (const p of P) { const d = Math.max(0, Math.hypot(x - p.sx, y - p.sy) - (p.rx + p.ry) / 2 * p.s); if (d < bd && p.view !== 'sky') { bd = d; best = p; } } return best && best.district; }
  /* the name and the picture beside a place. It stands where it covers the least: not the place, not the bar at the top, and as few other places as can be */
  let cardFor = null, cw = 0, ch = 0, side = 0;
  function show(p, zone) {
    const key = p ? 'p' + p.i : zone ? 'z' + zone : ''; if (cardFor === key) return; cardFor = key; if (!key) { card.classList.remove('on'); return; } card.replaceChildren(); card.style.removeProperty('--tf');
    if (p) { if (p.pic) { const i = new Image(p.pic.w, p.pic.h); i.src = p.pic.src; i.alt = ''; i.draggable = false; i.onerror = () => i.remove(); card.append(i); } const b = document.createElement('b'); b.textContent = p.name; if (p.font) card.style.setProperty('--tf', p.font); card.append(b); if (p.kind) { const s = document.createElement('small'); s.textContent = p.kind; card.append(s); } }
    else { const b = document.createElement('b'); b.textContent = L.districts[zone]; card.append(b); } card.classList.toggle('zone', !p); cw = card.offsetWidth; ch = card.offsetHeight; side = -1; card.classList.add('on');
  }
  function place(x, y, rx, ry) {
    const g = 16, top = o.top ? o.top() : 70, cand = [[x + rx + g, y - ch * .5], [x - rx - g - cw, y - ch * .5], [x - cw / 2, y - ry - g - ch], [x - cw / 2, y + ry + g], [x + rx + g, y - ch], [x - rx - g - cw, y - ch], [x + rx + g, y], [x - rx - g - cw, y]];
    const fit = ([a, b]) => [clamp(a, 14, st.w - cw - 14), clamp(b, top, st.h - ch - 14)], cost = (q, i) => { const [a, b] = fit(q); let c = (Math.abs(a - q[0]) + Math.abs(b - q[1])) * .05 + i * .12; const ox = Math.max(0, Math.min(a + cw, x + rx) - Math.max(a, x - rx)), oy = Math.max(0, Math.min(b + ch, y + ry) - Math.max(b, y - ry)); c += ox * oy / Math.max(1, 4 * rx * ry) * 40; for (const p of P) if (p.sx > a - 6 && p.sx < a + cw + 6 && p.sy > b - 6 && p.sy < b + ch + 6) c += p.district === (cardFor[0] === 'p' ? P[+cardFor.slice(1)].district : '') ? .8 : .45; return c; };
    let best = 0, bc = 1e9; cand.forEach((q, i) => { const c = cost(q, i) - (i === side ? 1.1 : 0); if (c < bc) { bc = c; best = i; } }); side = best; const [a, b] = fit(cand[side]); card.style.transform = `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px)`;
  }
  /* the hand: drag, throw, the wheel, two fingers */
  const under = (x, y) => { const c = C(), v0 = st.v + (y - st.h / 2) / c.z; let id = '', n = 0, u = 0, v = v0; for (let k = 0; k < 3; k++) { const s = S(c, n); u = st.u + (x - st.w / 2) / s; v = st.v + (y - st.h / 2) / s; const q = closed ? ((u % R) + R) % R : clamp(u, 0, R - 1), i = Math.floor(q / W); id = ring[i]; n = D.near(id, q - i * W, v); } return { u, v, n }; };
  const at = e => { const b = box.getBoundingClientRect(), z = b.width / Math.max(1, st.w); return [(e.clientX - b.left) / z, (e.clientY - b.top) / z]; };
  on(box, 'pointerdown', e => {
    if (e.button || e.target.closest('button')) return; const [x, y] = at(e); st.hand = performance.now(); if (st.trip) { hurry(); return; } touched(); st.fingers.set(e.pointerId, [x, y]); try { box.setPointerCapture(e.pointerId); } catch (err) { /* the finger is gone already */ }
    if (st.fingers.size === 2) { const [a, b] = [...st.fingers.values()], m = under((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); st.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: st.z, ...m }; st.down = null; return; }
    st.tu = st.u; st.tv = st.v; st.down = { x, y, x0: x, y0: y, moved: 0, t: performance.now(), p: pick(x, y), track: [[performance.now(), x, y]], ...under(x, y) }; wake();
  });
  on(box, 'pointermove', e => {
    const [x, y] = at(e); st.mx = x; st.my = y; st.still = performance.now(); if (st.fingers.has(e.pointerId)) st.fingers.set(e.pointerId, [x, y]); wake(); if (st.trip) return; if (e.movementX || e.movementY) st.sel = null;
    if (st.pinch && st.fingers.size >= 2) { const [a, b] = [...st.fingers.values()], q = st.pinch, z = clamp(q.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / q.d, z0(), zTop()), s = S({ z, T: Tof(z) }, q.n); touched(); aim(q.u - ((a[0] + b[0]) / 2 - st.w / 2) / s, q.v - ((a[1] + b[1]) / 2 - st.h / 2) / s, z, 14); st.hand = performance.now(); return; }
    const d = st.down; if (!d) { st.hover = e.target.closest && e.target.closest('button') ? null : pick(x, y); st.zone = null; box.style.cursor = st.hover ? 'pointer' : 'grab'; return; }
    d.moved = Math.max(d.moved, Math.hypot(x - d.x0, y - d.y0)); const now = performance.now(); st.hand = now; d.track.push([now, x, y]); while (d.track.length > 2 && now - d.track[0][0] > 90) d.track.shift();
    if (d.moved > 4) { touched(); st.hover = st.zone = null; box.style.cursor = 'grabbing'; const s = S(C(st.tz, Tof(st.tz)), d.n); let u = d.u - (x - st.w / 2) / s, v = d.v - (y - st.h / 2) / s; const b = bounds(st.tz), soft = (q, a, c) => c < a ? (a + c) / 2 : q < a ? a - 130 * (1 - Math.exp((q - a) / 260)) : q > c ? c + 130 * (1 - Math.exp((c - q) / 260)) : q; st.tu = closed ? u : soft(u, b.u0, b.u1); st.tv = soft(v, b.v0, b.v1); st.rate = 16; }
  });
  const letGo = (e, gone) => {
    st.fingers.delete(e.pointerId); if (st.pinch) { if (st.fingers.size < 2) st.pinch = null; return; } const d = st.down; st.down = null; if (!d || gone) { aim(st.tu, st.tv, null, 5); return; } const [x, y] = at(e); box.style.cursor = 'grab'; st.idle = performance.now();
    if (d.moved > 4) {   // thrown: it goes on with the speed of the hand and slows down by itself
      const now = performance.now(), a = d.track[0], dt = Math.max(16, now - a[0]) / 1000, fresh = now - d.track[d.track.length - 1][0] < 70, s = S(C(), d.n), k = calm || !fresh ? 0 : 1, vu = clamp(-(x - a[1]) / dt / s, -5200, 5200) * k, vv = clamp(-(y - a[2]) / dt / s, -3200, 3200) * k;
      if (Math.hypot(vu, vv) > 70) { const w = 2.3, b = bounds(st.tz); st.vu = vu; st.vv = vv; const u = st.u + vu / w, v = st.v + vv / w; aim(u, v, null, closed || u > b.u0 && u < b.u1 ? w : 4); if (vu) st.way = Math.sign(vu); } else aim(st.tu, st.tv, null, 6); return;
    }
    if (d.p) { if (e.pointerType === 'touch' && st.sel !== d.p) { st.sel = d.p; return; } return go(d.p); }   // a finger: the first touch says its name, the second goes there
    if (e.pointerType === 'touch') st.sel = null; closer(d);
  };
  on(box, 'pointerup', e => letGo(e)); on(box, 'pointercancel', e => letGo(e, true)); on(box, 'pointerleave', () => { if (!st.down) { st.hover = st.zone = null; st.mx = -1; } });
  function closer(q) { if (st.tz > zTop() * .93) return away(); touched(); const z = zTop(); st.near = true; aim(q.u, q.v, z, 3.4); }   // a click between the places: nearer, and what stands close together comes apart
  function away() { touched(); st.near = false; const z = z0(); aim(st.tu, bounds(z).rest, z, 3.4); }
  on(box, 'wheel', e => { e.preventDefault(); if (st.trip) return; const [x, y] = at(e); st.hand = performance.now(); touched(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { aim(st.tu + clamp(e.deltaX, -300, 300) / st.tz, st.tv, null, 7); return; }
    const q = under(x, y), z = clamp(st.tz * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 33 : 1), -300, 300) * .0014), z0(), zTop()), s = S({ z, T: Tof(z) }, q.n), k = smooth(1.25, 1, z / z0()), b = bounds(z); st.near = z > z0() * 1.15; aim(q.u - (x - st.w / 2) / s, mix(q.v - (y - st.h / 2) / s, e.deltaY > 0 ? b.rest : q.v - (y - st.h / 2) / s, k), z, 6); wake(); }, { passive: false });
  /* the keyboard and screen readers: every place is a real button, in the order of the land. Tab and the arrows go from one to the next and the camera comes along */
  const order = [...P].sort((a, b) => (a.vi < 0 ? 99 : a.vi) - (b.vi < 0 ? 99 : b.vi) || Object.keys(L.districts).indexOf(a.district) - Object.keys(L.districts).indexOf(b.district) || a.x - b.x);
  for (const p of order) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${p.name}${p.say ? ', ' + p.say : ''}, ${L.districts[p.district]}`; b.dataset.place = p.key; p.b = b; list.append(b); }
  on(list, 'focusin', e => { const p = byKey(e.target.dataset.place); if (p && e.target.matches(':focus-visible')) choose(p); }); on(list, 'focusout', e => { if (!list.contains(e.relatedTarget)) st.sel = null; });
  on(list, 'click', e => { const p = byKey(e.target.dataset.place); if (p) { if (st.trip) hurry(); else go(p); } });
  function choose(p) { st.sel = p; st.hover = st.zone = null; touched(); st.idle = performance.now() + 6000; look(p); wake(); }
  function look(p, rate = 4) {   // brings a place well into the window, without moving more than needed
    if (p.view === 'sky') { aim(st.tu, p.y + 40, z0(), 3); return; } const z = st.tz, c = { z, T: Tof(z) }, s = S(c, nearOf(p)), hw = st.w * .27 / s, u = st.tu + clamp(wrap(U(p) - st.tu), -1e9, 1e9), d = u - st.tu, b = bounds(z); aim(Math.abs(d) > hw ? u - Math.sign(d) * hw * .55 : st.tu, clamp(b.rest, p.y - st.h * .36 / s, p.y + st.h * .33 / s), z, rate); }
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function step([dx, dy]) { const f = st.sel; let best = null, bs = 1e9; const c = { u: st.tu, v: st.tv }, pos = p => p.view === 'sky' ? [0, p.y] : [wrap(U(p) - c.u), p.y], o0 = f ? pos(f) : [0, 0 + c.v]; const L2 = st.found || P; for (const p of L2) { if (p === f) continue; const q = pos(p), a = q[0] - o0[0], b = q[1] - o0[1], along = a * dx + b * dy, off = Math.abs(a * dy) + Math.abs(b * dx); if (!f && Math.hypot(a, b) < 260) { if (Math.hypot(a, b) - 1e4 < bs) { bs = Math.hypot(a, b) - 1e4; best = p; } continue; } if (along < 6) continue; const k = along + off * 2.2; if (k < bs) { bs = k; best = p; } } if (best) best.b.focus({ focusVisible: true, preventScroll: true }), st.sel !== best && choose(best); return !!best; }
  function key(e) {
    const k = e.key; if (e.ctrlKey || e.altKey || e.metaKey) return false; if (st.trip) { if (k === 'Escape' || k === 'Enter' || k === ' ') { hurry(); return true; } return false; }
    if (DIR[k]) { step(DIR[k]); return true; } if (k === '+' || k === '=' || k === 'PageUp') { touched(); const q = st.sel; aim(q && q.view !== 'sky' ? st.tu + wrap(U(q) - st.tu) : st.tu, q ? q.y : st.tv, st.tz * 1.3, 5); st.near = true; wake(); return true; } if (k === '-' || k === 'PageDown') { aim(st.tu, st.tv, st.tz / 1.3, 5); if (st.tz < z0() * 1.1) away(); wake(); return true; }
    if (k === 'Home') { const p = byKey(o.here()); if (p) { p.b.focus({ focusVisible: true, preventScroll: true }); choose(p); } return true; } return false;
  }
  function back() { if (st.trip) { hurry(); return true; } if (st.near || st.tz > z0() * 1.12 || st.tv < bounds(st.tz).rest - 330) { away(); wake(); return true; } return false; }
  /* only some places shine (a search, a group); the camera goes to where they are */
  function find(keys, fly) {
    st.found = keys ? P.filter(p => keys.includes(p.key)) : null; if (st.found && !st.found.length) st.found = []; wake(); if (!keys) { st.sel = null; return 0; }
    const best = keys.map(byKey).filter(Boolean); if (fly && best.length) { touched(); st.idle = performance.now() + 8000; if (fly === 'first') { st.sel = best[0]; look(best[0], 3); } else { st.sel = null; let far = null, bn = 0; for (const p of best) { if (p.view === 'sky') continue; const n = best.filter(q => q.view !== 'sky' && Math.abs(wrap(U(q) - U(p))) < st.w * .42 / st.tz).length; if (n > bn) { bn = n; far = p; } } if (far) aim(st.tu + wrap(U(far) - st.tu), bounds(z0()).rest, z0(), 3); } } return best.length;
  }
  /* the journey: the camera goes toward the place, and while it does the theme or the game wakes up behind the picture and comes through it */
  function go(p) {
    if (st.trip) return hurry(); st.come = null; st.sel = p; st.hover = p; const c = C(); project(p, c); touched();
    const T = st.trip = { p, t: 0, u: st.u, v: st.v, z: st.z, T: st.T, asked: false, ready: false, fade: -1, quick: calm, pu: p.view === 'sky' ? st.u : st.u + wrap(U(p) - st.u), z1: Math.max(st.z * 1.5, 1.9 / st.dpr) }; st.vu = st.vv = st.vz = 0; if (o.say) o.say(`Going to ${p.name}.`); wake(); return T;
  }
  function hurry() { if (st.trip) st.trip.quick = true; wake(); }
  function travel(dt) {
    const q = st.trip; q.t += dt; const k = clamp(q.t / 1.15, 0, 1), e = k * k * (3 - 2 * k), a = 1 - (1 - k) ** 2.4, more = Math.max(0, q.t - 1.15);
    st.u = mix(q.u, q.pu, a); st.v = mix(q.v, q.p.y, a); st.T = mix(q.T, .56, e * e) + Math.min(.05, more * .02); st.z = q.z * Math.pow(q.z1 / q.z, e * k) * (1 + more * .05);
    if (!q.asked && (q.t > .16 || q.quick)) { q.asked = true; Promise.resolve(o.open(q.p)).then(ok => { if (ok === false) { st.trip = null; away(); if (o.stay) o.stay(q.p); } else q.ready = true; }, () => { st.trip = null; away(); }); }
    if (q.ready && q.fade < 0 && (q.t > .5 || q.quick)) { q.fade = 0; st.over = false; if (o.through) o.through(q.p); } if (q.fade >= 0) { q.fade += dt / (q.quick ? .16 : .62); st.alpha = 1 - smooth(0, 1, q.fade); if (q.fade >= 1) { st.trip = null; st.alpha = 0; if (o.left) o.left(q.p); } }
  }
  // the way in: out of the place where you are, back to where you see the land round it
  function come(k) {
    fit(); const p = byKey(k), z = z0(), b = bounds(z); st.trip = null; st.near = false; st.sel = st.hover = st.zone = null; st.found = null; st.tz = st.z = z; st.T = Tof(z); st.vu = st.vv = st.vz = 0; for (const q of P) q.on = 0; const pu = p ? p.view === 'sky' ? st.keepU || W / 2 : U(p) : st.keepU == null ? W * .56 : st.keepU; aim(pu, b.rest, z, 6); st.u = st.tu; st.v = st.tv; st.idle = performance.now(); st.over = false; st.alpha = calm ? 1 : 0; box.style.opacity = st.alpha;
    st.come = calm || !p ? { t: calm ? 9 : 0, p: null } : { t: 0, p, u: p.view === 'sky' ? st.u : pu, v: p.y, z: Math.max(z * 1.5, 1.7 / st.dpr), T: .5 }; st.last = 0; wake();
  }
  function arrive(dt) { const q = st.come; q.t += dt; const k = clamp(q.t / 1.05, 0, 1), e = 1 - (1 - k) ** 3; if (q.p) { st.u = mix(q.u, st.tu, e); st.v = mix(q.v, st.tv, e); st.z = q.z * Math.pow(st.tz / q.z, e); st.T = mix(q.T, Tof(st.tz), e); } st.alpha = smooth(0, .3, q.t); if (k >= 1) { st.come = null; st.alpha = 1; } if (st.alpha >= 1 && !st.over) { st.over = true; if (o.covered) o.covered(); } }
  /* the hours: the picture is the evening. Later it gets darker, in the morning and by day it is paler */
  function hours() { const h = o.hour ? o.hour() : 19; st.night = h >= 20.5 ? smooth(20.5, 23.6, h) : h < 6.6 ? 1 - smooth(4.6, 6.6, h) : 0; st.pale = h < 12 ? smooth(5.4, 7.4, h) : 1 - smooth(15, 17.2, h); }
  function fit() { const r = box.getBoundingClientRect(), w = Math.max(320, box.clientWidth), h = Math.max(240, box.clientHeight), dpr = Math.min(3, (window.devicePixelRatio || 1) * (r.width / Math.max(1, box.clientWidth) || 1)); if (w === st.w && h === st.h && dpr === st.dpr) return; const f = st.w > 1 ? st.tz / z0() : 1; st.w = w; st.h = h; st.dpr = dpr; const z = clamp(z0() * f, z0(), zTop()), b = bounds(z); aim(st.tu, f < 1.05 ? b.rest : st.tv, z); if (!st.trip && !st.come) { st.u = st.tu; st.v = st.tv; st.z = st.tz; st.T = Tof(st.z); } cardFor = null; }
  /* only the view you see and the ones next to it are held; the others are given back */
  function views(c) { let miss = false; ring.forEach((id, i) => { if (D.inSight(c, i, W * .22)) { if (!D.asked(id)) load(id); if (!D.has(id) && D.inSight(c, i)) miss = true; } else if (D.has(id) && !D.inSight(c, i, W * .8)) D.free(id); }); return miss; }
  const load = (id, now) => D.load(id, now).then(ok => { if (ok) { for (const p of P) if (p.view === id) p.n = null; D.spots(id, P.filter(p => p.view === id).map(p => [p.x, p.y, p.rx, p.ry])); wake(); } return ok; });
  const spring = (x, t, v, w, dt) => { const d = x - t, q = (v + w * d) * dt, e = Math.exp(-w * dt); return [t + (d + q) * e, (v - w * q) * e]; };
  function wake() { if (!st.raf && !st.dead && !st.off) st.raf = requestAnimationFrame(frame); }
  function frame(t) {
    st.raf = 0; if (st.dead || st.off) return; const busy = st.down || st.pinch || st.trip || st.come || t - st.hand < 500 || Math.abs(wrap(st.tu - st.u)) * st.z > 3 || Math.abs(st.tz / st.z - 1) > .004 || Math.abs(st.tv - st.v) * st.z > 3; if (!calm || busy || t - st.still < 900 || P.some(p => p.on > .004 && p.on < .996)) wake(); else setTimeout(() => wake(), 400);
    const gap = busy ? o.due ? Math.max(7.4, o.due() * .93) : 7.4 : 31; if (t - st.last < gap) return; const dt = clamp((t - (st.last || t)) / 1000, 0, .05); st.last = t; fit(); st.t += calm ? 0 : dt; st.frames++; if (st.frames % 40 === 1) hours();
    if (st.trip) travel(dt); else if (st.come) arrive(dt); else {
      // nobody touches it: it drifts on, slowly, past everything there is
      const hold = st.down || st.hover || st.sel || st.near || calm || st.found || t - st.idle < 3400; st.drift += ((hold ? 0 : 1) - st.drift) * (1 - Math.exp(-dt * (hold ? 5 : .55)));
      if (st.drift > .002 && !st.down) { const b = bounds(st.tz), room = closed ? 1e9 : st.way > 0 ? b.u1 - st.tu : st.tu - b.u0; if (!closed && room < 2) st.way = -st.way; const sp = clamp(st.w * .0165, 15, 44) / st.z * st.drift * (closed ? 1 : clamp(room / 170, .06, 1)); st.tu += st.way * sp * dt; if (!closed) st.tu = clamp(st.tu, b.u0, Math.max(b.u0, b.u1)); if (st.drift > .2) { st.tv += (b.rest + Math.sin(st.t * .11) * 16 - st.tv) * (1 - Math.exp(-dt * .25)); st.rate = Math.min(st.rate, 3); } }
      const w = st.rate, d = Math.min(dt, .05); [st.u, st.vu] = spring(st.u, st.tu, st.vu, w, d); [st.v, st.vv] = spring(st.v, st.tv, st.vv, w, d); [st.z, st.vz] = spring(st.z, st.tz, st.vz, Math.max(w, 4), d); st.T = Tof(st.z); if (closed && Math.abs(st.u) > R * 4) { const m = Math.round(st.u / R) * R; st.u -= m; st.tu -= m; }
      if (calm) { st.u = st.tu; st.v = st.tv; st.z = st.tz; st.T = Tof(st.z); st.vu = st.vv = st.vz = 0; }
    }
    st.keepU = st.u; const c = C(); c.dpr = st.dpr * st.q; c.t = st.t; c.dt = dt; c.calm = calm; c.night = st.night || 0; c.pale = st.pale || 0; c.beat = o.beat ? o.beat(t, dt * 1000) : null; for (const p of P) project(p, c);
    if (st.mx >= 0 && !st.down && !st.trip && !st.sel && !st.come && !(t - st.hand < 120)) { const p = pick(st.mx, st.my); if (p !== st.hover) { st.hover = p; box.style.cursor = p ? 'pointer' : 'grab'; } if (!p && t - st.still > 260 && t - st.still < 9000 && !st.found && !st.near && st.drift < .3) st.zone = around(st.mx, st.my); else if (p || t - st.still > 9000) st.zone = null; }   // (the land moves under a pointer that stands still)
    const f = st.trip ? st.trip.p : st.down && st.down.moved > 4 ? null : st.sel || st.hover, zone = !f && !st.down && st.zone; let some = 0; const lit = {}, ease = 1 - Math.exp(-dt * 9);
    for (const p of P) { const w = p === f ? 1 : st.found ? (st.found.includes(p) ? f ? .55 : .85 : 0) : zone && p.district === zone ? .5 : 0; p.on = calm ? w : p.on + (w - p.on) * (st.trip && p !== f ? ease * .5 : ease); if (p.on > .012) { some++; if (p.vi >= 0) (lit[p.view] || (lit[p.view] = [])).push([p.x, p.y, p.rx * 1.12, p.ry * 1.12, p.on]); } }
    for (const k in lit) lit[k].sort((a, b) => b[4] - a[4]); st.dim += ((f || st.found ? 1 : zone ? .6 : 0) - st.dim) * ease; c.lit = lit; c.dim = st.dim; c.breathe = st.found || f ? .35 : 1; views(c); st.miss = !D.frame(c);
    const cp = !st.trip && !st.come && f; if (cp && cp.sx > -40 && cp.sx < st.w + 40 && cp.sy > -40 && cp.sy < st.h + 40) { show(cp); place(cp.sx, cp.sy, Math.max(12, cp.rx * cp.s), Math.max(10, cp.ry * cp.s)); } else if (zone && !st.come) { show(null, zone); place(st.mx, st.my, 12, 10); } else show(null);
    if (st.shownA !== st.alpha) { st.shownA = st.alpha; box.style.opacity = st.alpha; }
  }
  fit(); hours(); on(window, 'resize', () => wake()); on(document, 'visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(st.raf); st.raf = 0; } else { st.last = 0; wake(); } });
  return {
    come, go, find, back, key, choose, step, hurry, P, draw: D, canvas: cv, busy: () => !!st.trip,
    // the first picture: the view where the camera starts, all of it before anything is shown
    async ready(k) { fit(); const p = byKey(k), id = p && p.vi >= 0 ? p.view : ring[clamp(Math.floor((st.keepU || W / 2) / W), 0, ring.length - 1)]; return load(id, true); },
    sleep(v) { st.off = v; if (v) { cancelAnimationFrame(st.raf); st.raf = 0; } else { st.last = 0; wake(); } },
    rename(f) { for (const p of P) { Object.assign(p, f(p)); p.b.textContent = `${p.name}${p.say ? ', ' + p.say : ''}, ${L.districts[p.district]}`; } cardFor = null; },
    where: k => { const p = byKey(k); if (!p) return null; project(p, C()); const r = box.getBoundingClientRect(), z = r.width / st.w; return { x: r.left + p.sx * z, y: r.top + p.sy * z, rx: p.rx * p.s, ry: p.ry * p.s, view: p.view }; },
    pick: (x, y) => { for (const p of P) project(p, C()); const p = pick(x, y); return p && p.key; }, set: v => Object.assign(st, v), aim: (u, v, z, r) => { touched(); aim(u, v, z, r); wake(); }, z0, zTop,
    state: () => ({ u: +st.u.toFixed(1), v: +st.v.toFixed(1), z: +st.z.toFixed(3), T: +st.T.toFixed(3), rest: +z0().toFixed(3), top: +zTop().toFixed(3), drift: +st.drift.toFixed(2), way: st.way, sel: st.sel && st.sel.key, hover: st.hover && st.hover.key, zone: st.zone || '', trip: st.trip && st.trip.p.key, come: !!st.come, near: !!st.near, found: st.found ? st.found.length : -1, frames: st.frames, alpha: +st.alpha.toFixed(2), over: st.over, night: +(st.night || 0).toFixed(2), pale: +(st.pale || 0).toFixed(2), views: ring.filter(D.has), card: cardFor }),
    destroy() { if (st.dead) return; st.dead = true; cancelAnimationFrame(st.raf); ac.abort(); cv.remove(); D.destroy(); box.replaceChildren(); box.style.opacity = ''; box.style.cursor = ''; },
  };
}
window.Town = { create };
})();
