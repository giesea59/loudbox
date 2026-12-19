'use strict';
/* Bass Hills, the garage: your vehicles and their upgrades, the worlds, the missions. An overlay over the game, made for fingers:
   one column on a tall screen, two side by side on a wide one. Everything bought is saved at once (HillKit.save). */
const HillGarage = (() => {
const K = HillKit, { num, mk } = K;
const CSS = `.hg canvas{position:static;inset:auto;touch-action:auto}.hg{position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;background:rgb(var(--pbg,24,22,28));color:var(--pt,#F3F1EC);font:15px/1.3 system-ui,sans-serif;padding:calc(var(--it,0px) + 10px) calc(var(--ir,0px) + 12px) calc(var(--ib,0px) + 10px) calc(var(--il,0px) + 12px);gap:10px;user-select:none;-webkit-user-select:none}
.hg header{display:flex;align-items:center;gap:8px}.hg header b{font-size:20px;flex:1}.hg .co{display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:18px;background:rgba(255,255,255,.08);font-weight:700}.hg .co i{width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#FFF3B0,#F2B728 55%,#A86A10);box-shadow:inset 0 0 0 1.5px #7A4A08}
.hg button{font:inherit;color:inherit;border:0;min-height:44px;border-radius:22px;padding:0 16px;background:rgba(255,255,255,.09);cursor:pointer}.hg button.go{background:var(--pac,#FFB23F);color:var(--pon,#111);font-weight:700}.hg button:disabled{opacity:.4}
.hg nav{display:flex;gap:6px}.hg nav button{flex:1;font-weight:600}.hg nav button.on{background:var(--pt2,#C9C3B8);color:#111}
.hg main{flex:1;min-height:0;display:grid;gap:10px;grid-template-rows:auto minmax(0,1fr)}.hg.wide main{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);grid-template-rows:minmax(0,1fr)}
.hg .pv{position:relative;border-radius:16px;overflow:hidden;background:#0E0D12;min-height:150px;display:flex;flex-direction:column}.hg .pv canvas{width:100%;height:auto;flex:1;min-height:0;display:block}.hg .pv .nm{position:absolute;left:0;top:0;right:0;padding:10px 12px 26px;background:linear-gradient(rgba(10,9,14,.78),rgba(10,9,14,.45) 60%,transparent);text-shadow:0 1px 2px rgba(0,0,0,.6)}.hg .pv .nm b{font-size:19px;display:block}.hg .pv .nm small{opacity:.92;display:block;max-width:34em}
.hg .ls{overflow:auto;display:grid;gap:8px;align-content:start;grid-auto-rows:max-content;padding-bottom:6px;-webkit-overflow-scrolling:touch}.hg .row{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}.hg .row::-webkit-scrollbar{display:none}.hg .card{flex:0 0 112px;border-radius:14px;padding:6px;background:rgba(255,255,255,.06);display:grid;gap:2px;justify-items:center;text-align:center;font-size:13px;min-height:0}.hg .card.on{box-shadow:inset 0 0 0 2px var(--pac,#FFB23F)}.hg .card canvas{width:100px;height:56px;display:block}.hg .card small{opacity:.75}
.hg .st{display:grid;grid-template-columns:5.5em 1fr;gap:5px 10px;align-items:center;font-size:13px;padding:4px 2px}.hg .st span{height:8px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden}.hg .st span i{display:block;height:100%;border-radius:4px;background:var(--pac,#FFB23F)}.hg .st span i.gn{background:#7ED37A}
.hg .up{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.06)}.hg .up b{font-size:15px}.hg .up small{opacity:.72;grid-column:1}.hg .up .pp{display:flex;gap:4px;grid-column:1}.hg .up .pp i{width:16px;height:7px;border-radius:3px;background:rgba(255,255,255,.14)}.hg .up .pp i.on{background:#7ED37A}.hg .up button{grid-row:1/4;grid-column:2;min-width:96px}
.hg .wd{display:grid;grid-template-columns:120px 1fr;gap:4px 12px;align-items:center;padding:8px;border-radius:14px;background:rgba(255,255,255,.06)}.hg .wd.on{box-shadow:inset 0 0 0 2px var(--pac,#FFB23F)}.hg .wd canvas{width:120px;height:68px;border-radius:10px;grid-row:1/4;display:block}.hg .wd small{opacity:.75}.hg .wd button{justify-self:start;min-height:38px}
.hg .ms{display:grid;grid-template-columns:24px 1fr auto;gap:6px 10px;align-items:center;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.06)}.hg .ms i{width:20px;height:20px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.35)}.hg .ms i.ok{background:#7ED37A;box-shadow:none}.hg .ms em{font-style:normal;font-weight:700;color:#F2C94C}.hg h3{margin:6px 2px 0;font-size:14px;opacity:.8;font-weight:600}`;
let styled = false;
/* a vehicle drawn standing still, its middle at cx, cy (pixels), s pixels a meter */
function stand(x, V, C, cx, cy, s, k) {
  const b = HillCars.body(V, C, s, k), hd = HillCars.head(V, C, s, k), wl = HillCars.wheel(V, s, k), off = V.L0 * .8;
  if (V.link === 'track') { x.fillStyle = '#23262C'; const y = cy - (V.mounts[0][1] - off) * s; x.beginPath(); x.roundRect ? x.roundRect(cx + (V.mounts[0][0] - V.rw * 1.15) * s, y - V.rw * 1.15 * s, (V.mounts[1][0] - V.mounts[0][0] + V.rw * 2.3) * s, V.rw * 2.3 * s, V.rw * 1.15 * s) : x.rect(0, 0, 0, 0); x.fill(); }
  const ws = V.kind === 'rover' ? [V.mounts[0], [0, V.mounts[0][1]], V.mounts[1]] : V.link === 'track' ? [V.mounts[0], [(V.mounts[0][0] + V.mounts[1][0]) / 2, V.mounts[0][1]], V.mounts[1]] : V.mounts;
  for (const m of ws) { const wx = cx + m[0] * s, wy = cy - (m[1] - off) * s; x.drawImage(wl.c, wx - wl.R * s, wy - wl.R * s, 2 * wl.R * s, 2 * wl.R * s); }
  x.drawImage(hd.c, cx + V.head[0] * s - hd.R * s, cy - V.head[1] * s - hd.R * s, 2 * hd.R * s, 2 * hd.R * s); x.drawImage(b.c, cx - b.ox * s, cy - b.oy * s, b.w * s, b.h * s);
}
/* how each vehicle compares, 0..1, with its upgrades and with all of them */
const MAX = { speed: 32, power: 30, grip: 1.9, air: 12, tank: 3.2 };
const stats = V => [['Top speed', V.vmax / MAX.speed], ['Power', V.F / V.m / MAX.power], ['Grip', V.grip / MAX.grip], ['Air control', V.air / MAX.air], ['Fuel', V.tank / MAX.tank]];

function open(root, o) {
  if (!styled) { const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); styled = true; }
  const p = K.load(), el = document.createElement('div'); el.className = 'hg'; root.append(el); let tab = o.tab || 'cars', sel = p.veh, raf = 0, wsel = p.world;
  const k = Math.min(2, devicePixelRatio || 1), A = HillArt.make(); A.k = 1;
  const beep = (f, d = .08) => { try { o.snd && o.snd.tone && o.snd.tone(f, d, 'triangle', .05); } catch (e) { /* no sound */ } };
  const done = () => { cancelAnimationFrame(raf); el.remove(); window.removeEventListener('resize', draw); o.onClose && o.onClose(K.load()); };
  function draw() {
    el.classList.toggle('wide', el.clientWidth > el.clientHeight * 1.2);
    el.innerHTML = `<header><b>${tab === 'cars' ? 'Garage' : tab === 'worlds' ? 'Worlds' : 'Missions'}</b><span class="co"><i></i>${num(p.coins)}</span><button class="go" data-k="done">Done</button></header><nav><button data-t="cars" class="${tab === 'cars' ? 'on' : ''}">Vehicles</button><button data-t="worlds" class="${tab === 'worlds' ? 'on' : ''}">Worlds</button><button data-t="mis" class="${tab === 'mis' ? 'on' : ''}">Missions</button></nav><main></main>`;
    const M = el.querySelector('main'); if (tab === 'cars') cars(M); else if (tab === 'worlds') worlds(M); else missions(M);
  }
  function cars(M) {
    const v = K.veh(sel), own = p.own[v.id], up = p.up[v.id], V = K.tuned(v, up), V0 = K.tuned(v, {});
    M.innerHTML = `<div class="pv"><canvas></canvas><div class="nm"><b>${v.name}</b><small>${v.note}</small></div></div><div class="ls"><div class="row"></div><div class="st"></div><div class="ups"></div></div>`;
    const row = M.querySelector('.row'); for (const u of K.VEH) { const c = document.createElement('div'); c.className = 'card' + (u.id === sel ? ' on' : ''); c.innerHTML = `<canvas width="${200 * k / 2 | 0}" height="${112 * k / 2 | 0}"></canvas><b>${u.name}</b><small>${p.own[u.id] ? (p.veh === u.id ? 'Driving' : 'Yours') : num(u.price) + ' coins'}</small>`; c.onclick = () => { sel = u.id; if (p.own[u.id] && p.veh !== u.id) { p.veh = u.id; K.save(p); beep(660); } draw(); }; row.append(c); const cc = c.querySelector('canvas'), x = cc.getContext('2d'); stand(x, u, K.paint(u, 0), cc.width / 2, cc.height * .64, cc.width / 4.8, 1); if (!p.own[u.id]) { x.fillStyle = 'rgba(14,13,18,.45)'; x.fillRect(0, 0, cc.width, cc.height); } }
    requestAnimationFrame(() => { const on = row.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    M.querySelector('.st').innerHTML = stats(V0).map(([n, a], i) => { const b = stats(V)[i][1]; return `<b>${n}</b><span><i style="width:${Math.min(100, a * 100).toFixed(0)}%;float:left"></i><i class="gn" style="width:${Math.max(0, Math.min(100, b * 100) - Math.min(100, a * 100)).toFixed(0)}%;float:left"></i></span>`; }).join('');
    const ups = M.querySelector('.ups');
    if (!own) { const b = document.createElement('button'); b.className = 'go'; b.style.width = '100%'; b.textContent = p.coins >= v.price ? `Buy ${v.name} for ${num(v.price)}` : `${num(v.price)} coins (you have ${num(p.coins)})`; b.disabled = p.coins < v.price; b.onclick = () => { if (p.coins < v.price) return; p.coins -= v.price; p.own[v.id] = true; p.veh = v.id; K.save(p); beep(880, .15); draw(); }; ups.append(b); }
    else for (const u of K.UPG) { const lv = up[u.k], cost = K.upCost(v, lv), d = document.createElement('div'); d.className = 'up'; d.innerHTML = `<b>${u.name}</b><small>${u.what}</small><span class="pp">${Array.from({ length: K.UPMAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span><button ${lv >= K.UPMAX || p.coins < cost ? 'disabled' : ''} class="${lv < K.UPMAX && p.coins >= cost ? 'go' : ''}">${lv >= K.UPMAX ? 'Full' : num(cost)}</button>`; d.querySelector('button').onclick = () => { if (lv >= K.UPMAX || p.coins < cost) return; p.coins -= cost; up[u.k] = lv + 1; K.save(p); beep(520 + lv * 80, .1); draw(); }; ups.append(d); }
    preview(M.querySelector('.pv canvas'), v);
  }
  function preview(cv, v) {   // the vehicle on a bit of road in the world you drive in, bobbing on its springs
    const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; cv.width = W * k; cv.height = H * k; const x = cv.getContext('2d'), w = K.world(p.world), P = HillArt.palette(w, [1, 1, 1], w.tod ? 'day' : null), C = K.paint(v, 0), t0 = performance.now();
    const bg = mk(W * k, H * k), bx = bg.getContext('2d'); bx.scale(k, k); bx.drawImage(A.sky({ w: W, h: H }, P), 0, 0, W, H); A.strips(bx, { w: W, h: H }, P, { x: 40, y: 0, s: 24 }, 0); const gy = H * .84; bx.fillStyle = HillKit.rgb(P.soil[1]); bx.fillRect(0, gy, W, H - gy); bx.fillStyle = HillKit.rgb(P.grass); bx.fillRect(0, gy - 3, W, 7);
    const s = Math.min(W / 5.2, H / 3.4), tick = () => { if (!cv.isConnected) return; const t = (performance.now() - t0) / 1000, bob = Math.sin(t * 2.2) * .035 * Math.exp(-((t % 4) * .4)); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(bg, 0, 0); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(W / 2, gy + 2, 1.7 * s, .14 * s, 0, 0, 7); x.fill(); stand(x, v, C, W / 2, gy - (v.rw + v.L0 * .2 - Math.min(v.mounts[0][1], 0) - .02 + bob) * s, s, k); raf = requestAnimationFrame(tick); };
    cancelAnimationFrame(raf); tick();
  }
  function worlds(M) {
    const w = K.world(wsel); M.innerHTML = `<div class="pv"><canvas></canvas><div class="nm"><b>${w.name}</b><small>${w.note}</small></div></div><div class="ls"></div>`; const L = M.querySelector('.ls');
    for (const u of K.WORLDS) { const open = p.worlds[u.id], d = document.createElement('div'); d.className = 'wd' + (u.id === p.world ? ' on' : ''); const need = u.need ? `Reach ${num(u.need[1])} m in ${K.world(u.need[0]).name} or pay ${num(u.price)}` : '';
      d.innerHTML = `<canvas width="${240 * k / 2 | 0}" height="${136 * k / 2 | 0}"></canvas><b>${u.name}</b><small>${open ? (p.best[u.id] ? 'Best ' + num(p.best[u.id]) + ' m' : 'Not driven yet') : need}</small>${open ? (u.id === p.world ? '<small>Driving here</small>' : '<button>Drive here</button>') : `<button ${p.coins < u.price ? 'disabled' : 'class="go"'}>Open for ${num(u.price)}</button>`}`;
      const b = d.querySelector('button'); if (b) b.onclick = e => { e.stopPropagation(); if (!open) { if (p.coins < u.price) return; p.coins -= u.price; p.worlds[u.id] = true; beep(880, .15); } p.world = u.id; wsel = u.id; K.save(p); draw(); };
      d.onclick = () => { wsel = u.id; draw(); }; L.append(d); const cc = d.querySelector('canvas'), x = cc.getContext('2d'), P = HillArt.palette(u, [1, 1, 1], u.tod ? 'day' : null), v = { w: 520, h: 300 }, big = mk(v.w, v.h), bx = big.getContext('2d'); bx.drawImage(A.sky(v, P), 0, 0, v.w, v.h); A.strips(bx, v, P, { x: 10, y: 0, s: 16 }, 0); x.drawImage(big, 0, 0, cc.width, cc.height); if (!open) { x.fillStyle = 'rgba(14,13,18,.55)'; x.fillRect(0, 0, v.w, v.h); } }
    const cv = M.querySelector('.pv canvas'), W = cv.clientWidth, H = cv.clientHeight; if (W && H) { cv.width = W * k; cv.height = H * k; const x = cv.getContext('2d'), P = HillArt.palette(w, [1, 1, 1], w.tod ? 'day' : null); x.scale(k, k); x.drawImage(A.sky({ w: W, h: H }, P), 0, 0, W, H); A.strips(x, { w: W, h: H }, P, { x: 30, y: 0, s: 20 }, 0); }
  }
  function missions(M) {
    M.style.gridTemplateRows = 'minmax(0,1fr)'; M.style.gridTemplateColumns = '1fr'; const L = document.createElement('div'); L.className = 'ls'; M.append(L); const order = [K.world(p.world)].concat(K.WORLDS.filter(w => w.id !== p.world));
    for (const w of order) { const h = document.createElement('h3'); h.textContent = w.name + (p.worlds[w.id] ? '' : ' (closed)'); L.append(h); (K.MIS[w.id] || []).forEach((m, i) => { const ok = p.done[w.id + i], d = document.createElement('div'); d.className = 'ms'; d.innerHTML = `<i class="${ok ? 'ok' : ''}"></i><span>${m[2]}</span><em>${ok ? 'Done' : '+' + num(m[3])}</em>`; L.append(d); }); }
  }
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === 'done') { beep(440); done(); } else if (b.dataset.t) { tab = b.dataset.t; beep(600, .05); draw(); } });
  el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('keydown', e => { if (e.key === 'Escape') done(); e.stopPropagation(); });
  window.addEventListener('resize', draw); draw(); return { close: done, el };
}
return { open, stand };
})();
if (typeof module !== 'undefined') module.exports = HillGarage;
