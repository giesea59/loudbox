'use strict';
/* Bass Hills, the worlds drawn: a sky, three strips of land that slide past at their own speeds, the ground under the road, what
   stands beside it, and the weather. Every picture is made once at the size it is shown (cached) and only placed each frame. */
const HillArt = (() => {
const { clamp, mix, rng, sm, rgb, mixC, mk } = HillKit;
const from = (a, x) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m].x < x) lo = m + 1; else hi = m; } return lo; };   /* the first thing at or past x, in a list sorted by x */
const NIGHT = [16, 24, 54], GOLD = [255, 168, 104], DAWN = [236, 176, 196];
/* each world in daylight; the time of day is laid over it */
const BASE = {
  country: { top: [58, 123, 213], bot: [176, 220, 240], far: [134, 170, 196], farL: [170, 198, 218], mid: [96, 140, 118], midL: [128, 170, 132], near: [62, 104, 70], nearL: [96, 142, 84], soil: [[150, 98, 56], [118, 76, 42], [84, 54, 32]], grass: [94, 168, 58], grassL: [160, 214, 90], cloud: [250, 250, 252], cloudS: [196, 212, 230], sun: [255, 246, 214], dust: [196, 160, 120], water: [70, 140, 190] },
  canyon: { top: [70, 132, 214], bot: [240, 214, 178], far: [208, 140, 108], farL: [236, 176, 132], mid: [176, 92, 62], midL: [214, 128, 84], near: [132, 66, 44], nearL: [184, 104, 64], soil: [[196, 112, 70], [164, 86, 54], [122, 60, 40]], grass: [226, 184, 120], grassL: [246, 214, 160], cloud: [255, 250, 244], cloudS: [232, 200, 180], sun: [255, 248, 220], dust: [228, 186, 130], water: [80, 150, 170] },
  peaks: { top: [64, 120, 200], bot: [200, 226, 246], far: [150, 176, 206], farL: [214, 228, 244], mid: [92, 120, 140], midL: [150, 176, 196], near: [46, 76, 84], nearL: [80, 116, 120], soil: [[112, 126, 150], [86, 98, 120], [62, 70, 90]], grass: [236, 244, 252], grassL: [255, 255, 255], cloud: [252, 252, 255], cloudS: [200, 214, 236], sun: [255, 250, 230], dust: [240, 246, 255], water: [170, 214, 236] },
  city: { top: [8, 10, 30], bot: [58, 40, 92], far: [34, 30, 66], farL: [52, 46, 92], mid: [24, 22, 46], midL: [40, 36, 70], near: [16, 16, 30], nearL: [30, 30, 50], soil: [[70, 72, 86], [52, 54, 66], [36, 38, 48]], grass: [96, 98, 112], grassL: [150, 152, 166], cloud: [60, 50, 96], cloudS: [36, 30, 70], sun: [236, 236, 255], dust: [130, 130, 150], water: [60, 70, 110], lit: [255, 206, 120], neon: [255, 92, 160], neon2: [80, 220, 255] },
  cave: { top: [20, 14, 26], bot: [48, 36, 58], far: [44, 34, 56], farL: [64, 52, 80], mid: [34, 26, 44], midL: [56, 44, 70], near: [24, 18, 32], nearL: [44, 34, 56], soil: [[86, 70, 92], [66, 52, 74], [44, 34, 52]], grass: [110, 92, 120], grassL: [150, 132, 162], cloud: [0, 0, 0], cloudS: [0, 0, 0], sun: [0, 0, 0], dust: [140, 120, 150], water: [60, 120, 150], cry: [120, 230, 220], cry2: [190, 130, 255] },
  moon: { top: [0, 0, 6], bot: [10, 12, 24], far: [92, 94, 104], farL: [150, 152, 160], mid: [72, 74, 84], midL: [124, 126, 136], near: [54, 56, 64], nearL: [100, 102, 112], soil: [[150, 150, 156], [118, 118, 126], [84, 84, 92]], grass: [176, 176, 182], grassL: [214, 214, 220], cloud: [0, 0, 0], cloudS: [0, 0, 0], sun: [255, 255, 250], dust: [176, 176, 182], water: [0, 0, 0] } };
const COUNTRY = {
  gold: { top: [64, 78, 146], bot: [250, 178, 112], far: [170, 128, 150], farL: [214, 160, 156], mid: [124, 100, 108], midL: [170, 126, 112], near: [78, 70, 74], nearL: [128, 98, 80], soil: [[146, 88, 52], [112, 66, 40], [78, 46, 30]], grass: [118, 150, 58], grassL: [214, 196, 96], cloud: [255, 220, 190], cloudS: [214, 140, 150], sun: [255, 214, 150] },
  night: { top: [10, 16, 46], bot: [44, 60, 110], far: [40, 50, 84], farL: [64, 78, 120], mid: [28, 40, 60], midL: [42, 60, 82], near: [20, 30, 40], nearL: [32, 48, 56], soil: [[78, 56, 46], [60, 42, 36], [42, 30, 28]], grass: [52, 96, 70], grassL: [98, 150, 120], cloud: [70, 84, 124], cloudS: [40, 50, 86], sun: [236, 240, 255] },
  dawn: { top: [74, 86, 156], bot: [246, 186, 186], far: [150, 140, 178], farL: [196, 176, 204], mid: [108, 118, 132], midL: [150, 150, 150], near: [70, 86, 86], nearL: [110, 124, 100], soil: [[140, 92, 64], [108, 70, 50], [76, 50, 38]], grass: [92, 150, 80], grassL: [180, 210, 140], cloud: [255, 236, 236], cloudS: [208, 168, 196], sun: [255, 230, 210] } };
const KEYS = ['top', 'bot', 'far', 'farL', 'mid', 'midL', 'near', 'nearL', 'grass', 'grassL', 'cloud', 'cloudS', 'dust', 'water'];
function palette(w, tint, force) {
  const hr = new Date().getHours(), tod = w.tod ? (['day', 'gold', 'night', 'dawn'].includes(force) ? force : hr >= 21 || hr < 5 ? 'night' : hr < 8 ? 'dawn' : hr >= 17 ? 'gold' : 'day') : w.id === 'moon' || w.id === 'cave' ? w.id : 'night';
  const B = BASE[w.id] || BASE.country, P = Object.assign({}, B, { k: tod, w: w.id, stars: tod === 'night' ? 1 : tod === 'dawn' ? .3 : w.id === 'moon' ? 1.4 : 0 });
  if (w.id === 'country' && COUNTRY[tod]) Object.assign(P, COUNTRY[tod]);
  else if (w.tod && tod !== 'day') { const [c, a] = tod === 'night' ? [NIGHT, .72] : tod === 'gold' ? [GOLD, .3] : [DAWN, .26]; for (const k of KEYS) P[k] = mixC(B[k], c, k === 'top' || k === 'bot' ? a * 1.1 : a); P.soil = B.soil.map(s => mixC(s, c, a)); if (tod === 'night') P.sun = [236, 240, 255]; if (tod === 'gold') { P.top = mixC(P.top, [64, 78, 146], .5); P.sun = [255, 214, 150]; } }
  const t = (tint || [1, 1, 1]).map(v => clamp(v, 0, 1) * 255), tk = w.id === 'moon' || w.id === 'cave' ? .06 : .2; P.top = mixC(P.top, t, tk); P.bot = mixC(P.bot, t, tk * .6); P.far = mixC(P.far, t, .1);
  return P;
}

function make() {
  const A = { k: 1, spr: new Map() }, put = (id, v) => { if (A.spr.size > 90) A.spr.clear(); A.spr.set(id, v); return v; }, got = id => A.spr.get(id);
  A.reset = () => A.spr.clear();
  /* ---------- the sky ---------- */
  A.sky = (v, P) => {
    const id = 'sky' + P.w + P.k + v.w + 'x' + v.h + P.top.join(); let c = got(id); if (c) return c; const q = .5; c = mk(v.w * q, v.h * q); const x = c.getContext('2d'), w = c.width, h = c.height, R = rng(7);
    const gr = x.createLinearGradient(0, 0, 0, h * .75); gr.addColorStop(0, rgb(P.top)); gr.addColorStop(1, rgb(P.bot)); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    if (P.stars) for (let i = 0; i < w * h / 240 * P.stars; i++) { const a = R(); x.fillStyle = `rgba(255,255,255,${.2 + a * .65})`; x.fillRect(R() * w, R() * h * (P.w === 'moon' ? .9 : .7), a > .93 ? 1.6 : 1, a > .93 ? 1.6 : 1); }
    const sx = w * .74, sy = h * .2, sr = Math.min(w, h) * .055;
    if (P.w === 'cave') { for (let i = 0; i < 140; i++) { x.fillStyle = rgb(mixC(P.top, [255, 255, 255], .04 + R() * .05)); x.beginPath(); x.ellipse(R() * w, R() * h, 4 + R() * 18, 2 + R() * 6, R(), 0, 7); x.fill(); } return put(id, c); }
    if (P.w === 'moon') {   // Earth: the lit half toward the sun, oceans, land, cloud bands, the night side dark
      const ex = w * .7, ey = h * .2, er = Math.min(w, h) * .085; x.save(); x.beginPath(); x.arc(ex, ey, er, 0, 7); x.clip(); x.fillStyle = '#2F6FC4'; x.fillRect(ex - er, ey - er, 2 * er, 2 * er); x.fillStyle = '#5E9C4A';
      for (const [dx, dy, a, b, r] of [[-.35, -.2, .35, .5, .4], [.3, .25, .3, .22, -.3], [.1, -.55, .22, .14, 0]]) { x.beginPath(); x.ellipse(ex + dx * er, ey + dy * er, a * er, b * er, r, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = er * .09; for (const [dy, a] of [[-.3, .7], [.15, .9], [.55, .6]]) { x.beginPath(); x.ellipse(ex - er * .1, ey + dy * er, er * a, er * .12, -.15, 3.6, 5.9); x.stroke(); }
      x.fillStyle = 'rgba(4,6,20,.82)'; x.beginPath(); x.arc(ex + er * .55, ey + er * .2, er * 1.05, 0, 7); x.fill(); x.restore(); x.strokeStyle = 'rgba(150,200,255,.5)'; x.lineWidth = 1; x.beginPath(); x.arc(ex, ey, er, 2.2, 4.6); x.stroke();
      return put(id, c);
    }
    const rg = x.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * .55); rg.addColorStop(0, rgb(mixC(P.bot, P.sun, .5), P.w === 'city' ? .2 : .5)); rg.addColorStop(1, rgb(P.bot, 0)); x.fillStyle = rg; x.fillRect(0, 0, w, h);
    x.fillStyle = rgb(P.sun); x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.fill();
    if (P.k === 'night') { x.fillStyle = rgb(mixC(P.sun, P.top, .25)); for (const [dx, dy, r] of [[-.3, -.2, .22], [.25, .3, .16], [.1, -.45, .1], [-.35, .35, .12]]) { x.beginPath(); x.arc(sx + dx * sr, sy + dy * sr, r * sr, 0, 7); x.fill(); } x.fillStyle = rgb(P.top, .35); x.beginPath(); x.arc(sx + sr * .45, sy - sr * .15, sr * .95, 0, 7); x.fill(); }
    return put(id, c);
  };
  /* ---------- three strips of land: each repeats every TW pixels ---------- */
  const STRIP = { far: [.035, .02, .63, .62], mid: [.12, .07, .7, .36], near: [.3, .16, .78, .32] };
  A.strips = (g, v, P, C, h0) => {
    const s = C.s, dy = C.y - h0;
    for (const kind of ['far', 'mid', 'near']) {
      const [px, py, base] = STRIP[kind], L = strip(kind, v, P), off = ((C.x * s * px) % L.TW + L.TW) % L.TW, top = v.h * base - L.TH + clamp(dy * s * py, -v.h * .22, v.h * .3);
      for (let xx = -off; xx < v.w; xx += L.TW) g.drawImage(L.c, xx, top, L.TW, L.TH);
      if (top + L.TH < v.h) { g.fillStyle = rgb(L.under); g.fillRect(0, top + L.TH - 1, v.w, v.h - top - L.TH + 1); }
    }
  };
  function strip(kind, v, P) {
    const id = kind + P.w + P.k + v.w + 'x' + v.h + P.top.join(); let o = got(id); if (o) return o; const k = Math.min(A.k, kind === 'far' ? 1 : 1.5), TW = 1200, TH = Math.round(v.h * STRIP[kind][3]), c = mk(TW * k, TH * k), x = c.getContext('2d'); x.scale(k, k);
    const R = rng((kind === 'far' ? 11 : kind === 'mid' ? 23 : 37) + P.w.length * 101), per = amps => { const ph = amps.map(() => R() * 6.3); return X => amps.reduce((s, [n, a], i) => s + a * Math.sin(X / TW * 6.2832 * n + ph[i]), 0); };
    const col = kind === 'far' ? [P.far, P.farL] : kind === 'mid' ? [P.mid, P.midL] : [P.near, P.nearL], wrap = (X, w, f) => { for (const dx of [0, -TW, TW]) if (X + dx > -w && X + dx < TW + w) f(X + dx); };
    let under = kind === 'far' ? (P.w === 'moon' ? mixC(P.far, [0, 0, 0], .3) : P.bot) : mixC(col[0], [0, 0, 0], .25);
    if (kind === 'far') {
      if (P.w === 'country' || P.w === 'canyon' || P.w === 'peaks') for (let i = 0; i < 7; i++) { const cx = R() * TW, cy = TH * (.06 + R() * .22), cw = 70 + R() * 130, ch = cw * (.22 + R() * .1); wrap(cx, cw, X => cloud(x, X, cy, cw, ch, P)); }
      if (P.w === 'city') { under = skyline(x, TW, TH, P, R, wrap); }
      else if (P.w === 'cave') { under = rockwall(x, TW, TH, P, R, per); }
      else ranges(x, TW, TH, P, R, per, col);
    } else if (P.w === 'city') under = blocks(x, kind, TW, TH, P, R, wrap);
    else if (P.w === 'cave') under = pillars(x, kind, TW, TH, P, R, per, wrap);
    else {
      const f = per(kind === 'mid' ? [[3, 1], [5, .5], [11, .25]] : [[2, 1], [4, .55], [7, .3], [13, .12]]), top = TH * .55, amp = TH * (kind === 'mid' ? .16 : .2) * (P.w === 'peaks' ? 1.4 : 1), Y = X => { let y = top - f(((X % TW) + TW) % TW) * amp; if (P.w === 'canyon' && kind === 'mid') { const q = amp * .45, t = y / q, fl = Math.floor(t); y = q * (fl + sm(sm(sm(t - fl)))); } return y; };
      const gr = x.createLinearGradient(0, top - amp, 0, TH); gr.addColorStop(0, rgb(col[0])); gr.addColorStop(1, rgb(mixC(col[0], [0, 0, 0], .25))); x.fillStyle = gr; x.beginPath(); x.moveTo(0, TH); for (let X = 0; X <= TW; X += 3) x.lineTo(X, Y(X)); x.lineTo(TW, TH); x.fill();
      if (P.w === 'canyon') { x.save(); x.clip(); for (let yy = top - amp; yy < TH; yy += 7 + R() * 9) { x.fillStyle = rgb(mixC(col[0], R() < .5 ? col[1] : [0, 0, 0], .25), .6); x.fillRect(0, yy, TW, 2 + R() * 3); } x.restore(); }
      x.strokeStyle = rgb(P.w === 'peaks' ? [244, 248, 255] : col[1], P.w === 'peaks' ? .9 : .55); x.lineWidth = P.w === 'peaks' ? 4 : 2; x.beginPath(); for (let X = 0; X <= TW; X += 3) x[X ? 'lineTo' : 'moveTo'](X, Y(X) + 1); x.stroke();
      if (P.w === 'moon') { for (let i = 0; i < 26; i++) { const X = R() * TW, r = 6 + R() * (kind === 'mid' ? 18 : 30), y = Y(X) + r * .7 + R() * TH * .3; wrap(X, r * 2, X => crater(x, X, y, r, col)); } }
      else { const n = kind === 'mid' ? 70 : 34; for (let i = 0; i < n; i++) { const X = R() * TW, s = (kind === 'mid' ? 9 : 16) * (.7 + R() * .7), y = Y(X) + 2; wrap(X, 40, X => P.w === 'canyon' ? (R() < .5 ? cactus(x, X, y, s * .9, col) : bush(x, X, y, s * .5, col)) : tree(x, X, y, s, col, P.w === 'peaks' || R() < .55, P)); } }
      if (kind === 'near') { const bx = TW * .62; if (P.w === 'country') barn(x, bx, Y(bx) + 3, 26, P, col); else if (P.w === 'peaks') cabin(x, bx, Y(bx) + 3, 22, P, col); else if (P.w === 'canyon') arch(x, bx, Y(bx) + 6, 46, col); else if (P.w === 'moon') base(x, bx, Y(bx) + 4, 24, P, col); }
    }
    return put(id, { c, TW, TH, k, under });
  }
  /* far ranges: two of them, the farther paler; each face lit, half lit or in shade by which way it faces the sun (on the right).
     In the canyon the ridges are cut flat into mesas with bands of rock; in the snow they are tall and white; on the moon, bare */
  function ranges(x, TW, TH, P, R, per, col) {
    for (const [far, top, amp0] of [[1, TH * .58, TH * .1], [0, TH * .66, TH * .11]]) {
      const amp = amp0 * (P.w === 'peaks' ? 1.5 : P.w === 'canyon' ? 1.3 : 1), f = per([[2, 1], [3, .6], [5, .45], [7, .32], [11, .2], [17, .1], [26, .05]]);
      let y = X => top - f(((X % TW) + TW) % TW) * amp; if (P.w === 'canyon') { const y0 = y, q = amp * .55; y = X => { const v = y0(X), t = v / q, fl = Math.floor(t); return q * (fl + sm(sm(sm(t - fl)))); }; }
      const hz = far ? .45 : .12, ton = [mixC(mixC(col[0], [0, 0, 0], .18), P.bot, hz), mixC(col[0], P.bot, hz), mixC(col[1], P.bot, hz)], snow = P.w === 'peaks' || P.w === 'country' && P.k !== 'gold' && P.k !== 'night';
      const Yr = Float32Array.from({ length: TW }, (_, X) => y(X)), lowAt = X => { let m = 0; for (let d = -64; d <= 64; d += 4) m = Math.max(m, Yr[((X + d) % TW + TW) % TW]); return m; };
      x.fillStyle = rgb(ton[1]); x.beginPath(); x.moveTo(0, TH); for (let X = 0; X <= TW; X += 2) x.lineTo(X, Yr[X % TW]); x.lineTo(TW, TH); x.fill();
      for (let X = 0; X < TW; X++) { const y0 = Yr[X], sl = (y(X + 4) - y(X - 4)) / 8, t = sl > .07 ? 2 : sl < -.07 ? 0 : 1; if (t !== 1) { const fh = Math.max(2, (lowAt(X) - y0) * (.62 + .16 * Math.sin(X * .021 + far * 2) + .12 * Math.sin(X * .057 + 1) + .06 * Math.sin(X * .17))); x.fillStyle = rgb(ton[t]); x.fillRect(X, y0, 1.5, fh * .72); x.globalAlpha = .55; x.fillRect(X, y0 + fh * .72, 1.5, fh * .16); x.globalAlpha = .25; x.fillRect(X, y0 + fh * .88, 1.5, fh * .14); x.globalAlpha = 1; }
        const cap = top - amp * (P.w === 'peaks' ? .5 : 1.05); if (snow && y0 < cap) { x.fillStyle = rgb(mixC([248, 250, 255], ton[t], t === 2 ? .05 : t ? .25 : .45)); x.fillRect(X, y0, 1.5, Math.min(cap - y0, (cap - y0) * .8 + 3 + 3 * Math.sin(X * .7))); } }
      if (P.w === 'canyon') { x.save(); x.beginPath(); x.moveTo(0, TH); for (let X = 0; X <= TW; X += 2) x.lineTo(X, Yr[X % TW]); x.lineTo(TW, TH); x.clip(); for (let yy = top - amp * 1.4; yy < TH; yy += 5 + R() * 7) { x.fillStyle = rgb(mixC(ton[1], R() < .5 ? [255, 230, 200] : [60, 20, 10], .15), .7); x.fillRect(0, yy, TW, 1.5 + R() * 2); } x.restore(); }
    }
    const hz = x.createLinearGradient(0, TH * .45, 0, TH); hz.addColorStop(0, rgb(P.bot, 0)); hz.addColorStop(1, rgb(P.bot, P.w === 'moon' ? .2 : .75)); x.fillStyle = hz; x.fillRect(0, TH * .4, TW, TH * .6);
  }
  /* the city: towers far off with a few lit windows, closer blocks with more, and along the highway lamp posts and signboards */
  function tower(x, X, y, w, h, c, lit, R, P, near) {
    x.fillStyle = rgb(c); x.fillRect(X, y - h, w, h); x.fillStyle = rgb(mixC(c, [0, 0, 0], .35)); x.fillRect(X + w * .72, y - h, w * .28, h);
    if (R() < .3) { x.fillRect(X + w * .3, y - h - h * .08, w * .4, h * .08); if (R() < .5) { x.fillRect(X + w * .48, y - h - h * .2, 2, h * .12); x.fillStyle = '#FF5A4A'; x.fillRect(X + w * .48 - 1, y - h - h * .2 - 2, 4, 3); } }
    const cw = near ? 6 : 3, ch = near ? 8 : 4; for (let yy = y - h + ch; yy < y - ch; yy += ch * 1.9) for (let xx = X + cw * .7; xx < X + w - cw; xx += cw * 1.8) if (R() < lit) { x.fillStyle = rgb(mixC(P.lit, R() < .2 ? P.neon2 : [255, 255, 255], R() * .3), .55 + R() * .45); x.fillRect(xx, yy, cw, ch); }
  }
  function skyline(x, TW, TH, P, R, wrap) {
    for (const [far, n, hmax, lit] of [[1, 40, .55, .12], [0, 34, .42, .22]]) { const c = mixC(far ? P.farL : P.far, P.bot, far ? .45 : .1); for (let i = 0; i < n; i++) { const X = R() * TW, w = 18 + R() * 40, h = TH * (.12 + R() * hmax); wrap(X, w, XX => tower(x, XX, TH, w, h, c, lit, rng(i * 31 + far), P)); } }
    const hz = x.createLinearGradient(0, TH * .5, 0, TH); hz.addColorStop(0, rgb(P.bot, 0)); hz.addColorStop(1, rgb(P.bot, .45)); x.fillStyle = hz; x.fillRect(0, TH * .5, TW, TH * .5); return mixC(P.far, P.bot, .3);
  }
  function blocks(x, kind, TW, TH, P, R, wrap) {
    const col = kind === 'mid' ? P.mid : P.near;
    if (kind === 'mid') { for (let i = 0; i < 26; i++) { const X = R() * TW, w = 40 + R() * 60, h = TH * (.25 + R() * .55); wrap(X, w, XX => tower(x, XX, TH, w, h, col, .3, rng(i * 17 + 5), P, 1)); } return mixC(col, [0, 0, 0], .25); }
    const y = TH * .78; x.fillStyle = rgb(col); x.fillRect(0, y, TW, TH - y); x.fillStyle = rgb(P.nearL); x.fillRect(0, y, TW, 3);
    for (let X = 0; X < TW; X += 14) { x.fillStyle = rgb(P.nearL); x.fillRect(X, y - 12, 2, 12); } x.fillRect(0, y - 12, TW, 2); x.fillRect(0, y - 6, TW, 1.5);
    for (let X = 60; X < TW; X += 200) { x.fillStyle = rgb(mixC(P.nearL, [0, 0, 0], .2)); x.fillRect(X, y - 90, 4, 90); x.fillRect(X, y - 90, 26, 4); x.fillStyle = rgb(P.lit); x.fillRect(X + 18, y - 87, 12, 4); x.fillStyle = rgb(P.lit, .12); x.beginPath(); x.moveTo(X + 18, y - 83); x.lineTo(X + 30, y - 83); x.lineTo(X + 52, y); x.lineTo(X - 4, y); x.fill(); }
    for (let i = 0; i < 3; i++) { const X = 150 + i * 400 + R() * 60, w = 120, h = 50, yy = y - 130; x.fillStyle = rgb(mixC(P.nearL, [0, 0, 0], .2)); x.fillRect(X + 20, yy + h, 5, y - yy - h); x.fillRect(X + w - 25, yy + h, 5, y - yy - h); x.fillStyle = '#14121C'; x.fillRect(X - 3, yy - 3, w + 6, h + 6); x.strokeStyle = rgb(i % 2 ? P.neon : P.neon2); x.lineWidth = 3; x.strokeRect(X + 4, yy + 4, w - 8, h - 8); x.fillStyle = rgb(i % 2 ? P.neon2 : P.neon); for (let j = 0; j < 4; j++) x.fillRect(X + 16 + j * 24, yy + 18 + (j % 2) * 6, 14, 6); }
    return mixC(col, [0, 0, 0], .2);
  }
  /* the cave: a far wall of rock, columns and hanging rock nearer, crystals growing out of them */
  function rockwall(x, TW, TH, P, R, per) {
    const f = per([[3, 1], [7, .5], [13, .3], [29, .15]]), c = mixC(P.far, P.bot, .3); x.fillStyle = rgb(c); x.beginPath(); x.moveTo(0, TH); for (let X = 0; X <= TW; X += 3) x.lineTo(X, TH * .45 - f(X) * TH * .15); x.lineTo(TW, TH); x.fill();
    x.fillStyle = rgb(mixC(P.far, P.top, .4)); x.beginPath(); x.moveTo(0, 0); for (let X = 0; X <= TW; X += 3) x.lineTo(X, TH * .12 + f(X + 300) * TH * .08); x.lineTo(TW, 0); x.fill();
    for (let i = 0; i < 40; i++) { const X = R() * TW, y = TH * (.1 + R() * .2); x.fillStyle = rgb(mixC(P.far, P.top, .4)); x.beginPath(); x.moveTo(X - 6 - R() * 10, y - 2); x.lineTo(X, y + 20 + R() * 50); x.lineTo(X + 6 + R() * 10, y - 2); x.fill(); }
    for (let i = 0; i < 60; i++) { x.fillStyle = rgb(R() < .5 ? P.cry : P.cry2, .25 + R() * .3); x.fillRect(R() * TW, TH * (.3 + R() * .6), 2, 2); }
    return mixC(c, [0, 0, 0], .1);
  }
  function pillars(x, kind, TW, TH, P, R, per, wrap) {
    const col = kind === 'mid' ? [P.mid, P.midL] : [P.near, P.nearL], f = per([[2, 1], [5, .5], [11, .25]]), top = TH * .6, Y = X => top - f(((X % TW) + TW) % TW) * TH * .14;
    x.fillStyle = rgb(col[0]); x.beginPath(); x.moveTo(0, TH); for (let X = 0; X <= TW; X += 3) x.lineTo(X, Y(X)); x.lineTo(TW, TH); x.fill();
    for (let i = 0; i < (kind === 'mid' ? 22 : 12); i++) { const X = R() * TW, w = (kind === 'mid' ? 8 : 16) * (.6 + R()), h = TH * (.15 + R() * .35); wrap(X, w * 2, XX => { const y = Y(XX) + 4; x.fillStyle = rgb(col[0]); x.beginPath(); x.moveTo(XX - w, y); x.quadraticCurveTo(XX - w * .3, y - h * .6, XX - w * .1, y - h); x.lineTo(XX + w * .1, y - h); x.quadraticCurveTo(XX + w * .3, y - h * .6, XX + w, y); x.fill(); x.fillStyle = rgb(col[1], .6); x.beginPath(); x.moveTo(XX - w, y); x.quadraticCurveTo(XX - w * .3, y - h * .6, XX - w * .1, y - h); x.lineTo(XX - w * .3, y); x.fill(); }); }
    for (let i = 0; i < (kind === 'mid' ? 16 : 9); i++) { const X = R() * TW, s = (kind === 'mid' ? 10 : 20) * (.6 + R() * .8); wrap(X, s * 2, XX => crystal(x, XX, Y(XX) + 3, s, R() < .5 ? P.cry : P.cry2, rng(i * 7 + kind.length))); }
    return mixC(col[0], [0, 0, 0], .25);
  }
  function crystal(x, X, y, s, c, R) {   // a cluster: each shard lit on its left face, dark on its right
    for (let j = 0; j < 4; j++) { const a = -.5 + j * .33 + (R() - .5) * .2, l = s * (.5 + R() * .7), w = s * .16, bx = X + (j - 1.5) * w * .9, tx = bx + Math.sin(a) * l, ty = y - Math.cos(a) * l;
      x.fillStyle = rgb(mixC(c, [0, 0, 0], .45)); x.beginPath(); x.moveTo(bx - w, y); x.lineTo(tx, ty); x.lineTo(bx + w, y); x.fill(); x.fillStyle = rgb(mixC(c, [255, 255, 255], .35)); x.beginPath(); x.moveTo(bx - w, y); x.lineTo(tx, ty); x.lineTo(bx, y); x.fill(); }
  }
  function crater(x, X, y, r, col) { x.fillStyle = rgb(mixC(col[0], [0, 0, 0], .3)); x.beginPath(); x.ellipse(X, y, r, r * .3, 0, 0, 7); x.fill(); x.fillStyle = rgb(col[1], .6); x.beginPath(); x.ellipse(X, y + r * .04, r, r * .3, 0, .2, Math.PI - .2); x.fill(); x.fillStyle = rgb(mixC(col[0], [0, 0, 0], .15)); x.beginPath(); x.ellipse(X - r * .06, y - r * .02, r * .82, r * .22, 0, 0, 7); x.fill(); }
  function cloud(x, cx, cy, w, h, P) {
    x.fillStyle = rgb(P.cloudS); x.beginPath(); x.ellipse(cx, cy + h * .15, w * .5, h * .5, 0, 0, 7); x.fill();
    x.fillStyle = rgb(P.cloud); for (const [dx, dy, r] of [[-.25, -.1, .32], [.05, -.35, .38], [.3, -.12, .28]]) { x.beginPath(); x.arc(cx + dx * w, cy + dy * h, r * w * .55, Math.PI, 0); x.fill(); }
    x.fillStyle = rgb(P.cloudS); x.beginPath(); x.ellipse(cx, cy + h * .28, w * .5, h * .3, 0, 0, Math.PI); x.fill();
  }
  function tree(x, X, y, s, col, pine, P) {
    const dk = rgb(mixC(col[0], [0, 0, 0], .28)), lt = rgb(mixC(col[0], col[1], .9)), tr = rgb(mixC(col[0], [40, 26, 18], .5)), snow = P.w === 'peaks';
    x.fillStyle = tr; x.fillRect(X - s * .07, y - s * .5, s * .14, s * .5);
    if (pine) { for (let j = 0; j < 3; j++) { const b = y - s * (.35 + j * .42), w = s * (.55 - j * .13); x.fillStyle = dk; x.beginPath(); x.moveTo(X - w, b); x.lineTo(X, b - s * .62); x.lineTo(X + w, b); x.fill(); x.fillStyle = lt; x.beginPath(); x.moveTo(X - w, b); x.lineTo(X, b - s * .62); x.lineTo(X - w * .1, b); x.fill(); if (snow) { x.fillStyle = 'rgba(248,251,255,.92)'; x.beginPath(); x.moveTo(X - w * .55, b - s * .28); x.lineTo(X, b - s * .62); x.lineTo(X + w * .45, b - s * .3); x.lineTo(X, b - s * .4); x.fill(); } } }
    else { const cy = y - s * .95, r = s * .5; x.fillStyle = dk; x.beginPath(); x.arc(X, cy, r, 0, 7); x.arc(X + r * .55, cy + r * .25, r * .7, 0, 7); x.fill(); x.fillStyle = lt; x.beginPath(); x.arc(X - r * .25, cy - r * .2, r * .62, 0, 7); x.fill(); }
  }
  function cactus(x, X, y, s, col) { const d = rgb(mixC([70, 110, 60], col[0], .45)), l = rgb(mixC([120, 160, 90], col[1], .4)); x.lineCap = 'round'; for (const [c, o] of [[d, 0], [l, -s * .05]]) { x.strokeStyle = c; x.lineWidth = s * .2 - (o ? s * .1 : 0); x.beginPath(); x.moveTo(X + o, y); x.lineTo(X + o, y - s * 1.2); x.moveTo(X + o, y - s * .55); x.lineTo(X - s * .35 + o, y - s * .6); x.lineTo(X - s * .35 + o, y - s * .9); x.moveTo(X + o, y - s * .7); x.lineTo(X + s * .3 + o, y - s * .72); x.lineTo(X + s * .3 + o, y - s * 1.0); x.stroke(); } }
  function bush(x, X, y, s, col) { x.fillStyle = rgb(mixC([120, 110, 70], col[0], .5)); x.beginPath(); x.ellipse(X, y - s * .3, s * 1.1, s * .6, 0, Math.PI, 0); x.fill(); x.fillStyle = rgb(mixC([170, 150, 100], col[1], .4)); x.beginPath(); x.ellipse(X - s * .25, y - s * .45, s * .6, s * .35, 0, Math.PI, 0); x.fill(); }
  function barn(x, X, y, s, P, col) {
    const red = P.k === 'night' ? [70, 34, 40] : [158, 58, 48], d = mixC(red, [0, 0, 0], .3);
    x.fillStyle = rgb(d); x.fillRect(X, y - s, s * 1.6, s); x.fillStyle = rgb(red); x.fillRect(X + s * .45, y - s, s * 1.15, s);
    x.fillStyle = rgb(mixC(col[0], [0, 0, 0], .4)); x.beginPath(); x.moveTo(X - s * .08, y - s); x.lineTo(X + s * .25, y - s * 1.45); x.lineTo(X + s * .55, y - s); x.fill(); x.beginPath(); x.moveTo(X + s * .25, y - s * 1.45); x.lineTo(X + s * 1.4, y - s * 1.45); x.lineTo(X + s * 1.7, y - s); x.lineTo(X + s * .55, y - s); x.fill();
    x.fillStyle = P.k === 'night' ? '#F2C76A' : rgb(mixC(red, [255, 255, 255], .7)); x.fillRect(X + s * .85, y - s * .7, s * .3, s * .3);
    x.fillStyle = rgb(mixC([200, 190, 170], col[0], .3)); x.fillRect(X + s * 1.85, y - s * 1.5, s * .32, s * 1.5); x.beginPath(); x.arc(X + s * 2.01, y - s * 1.5, s * .16, Math.PI, 0); x.fill();
  }
  function cabin(x, X, y, s, P, col) { const w = mixC([120, 80, 50], col[0], .35); x.fillStyle = rgb(w); x.fillRect(X, y - s * .8, s * 1.4, s * .8); x.fillStyle = rgb(mixC(w, [0, 0, 0], .3)); for (let i = 1; i < 5; i++) x.fillRect(X, y - s * .8 + i * s * .16, s * 1.4, 1.5); x.fillStyle = '#F4F8FF'; x.beginPath(); x.moveTo(X - s * .2, y - s * .75); x.lineTo(X + s * .7, y - s * 1.35); x.lineTo(X + s * 1.6, y - s * .75); x.fill(); x.fillStyle = P.k === 'night' || P.k === 'gold' ? '#F2C76A' : '#2A3446'; x.fillRect(X + s * .5, y - s * .55, s * .3, s * .25); x.fillStyle = rgb(mixC(w, [0, 0, 0], .4)); x.fillRect(X + s * 1.05, y - s * 1.3, s * .14, s * .4); }
  function arch(x, X, y, s, col) { x.fillStyle = rgb(mixC(col[0], [0, 0, 0], .1)); x.beginPath(); x.moveTo(X, y); x.lineTo(X + s * .1, y - s * 1.1); x.quadraticCurveTo(X + s * .6, y - s * 1.35, X + s * 1.3, y - s * 1.1); x.lineTo(X + s * 1.4, y); x.lineTo(X + s * 1.1, y); x.quadraticCurveTo(X + s * 1.05, y - s * .75, X + s * .7, y - s * .75); x.quadraticCurveTo(X + s * .35, y - s * .75, X + s * .3, y); x.fill(); x.fillStyle = rgb(col[1], .5); x.fillRect(X + s * .1, y - s * 1.12, s * 1.2, s * .06); }
  function base(x, X, y, s, P, col) { for (const [dx, r] of [[0, 1], [1.5, .7], [2.6, .5]]) { const cx = X + dx * s, R = r * s; x.fillStyle = rgb(mixC([220, 222, 228], col[0], .3)); x.beginPath(); x.arc(cx, y, R, Math.PI, 0); x.fill(); x.fillStyle = rgb(mixC([255, 255, 255], col[1], .2), .7); x.beginPath(); x.arc(cx - R * .15, y, R * .8, Math.PI, Math.PI * 1.45); x.lineTo(cx - R * .15, y); x.fill(); x.fillStyle = '#F2C76A'; x.fillRect(cx - R * .2, y - R * .35, R * .4, R * .14); } x.fillStyle = rgb(mixC([200, 200, 210], col[0], .3)); x.fillRect(X - s * 1.4, y - s * 2, 2, s * 2); x.beginPath(); x.ellipse(X - s * 1.4, y - s * 2, s * .4, s * .14, -.5, 0, 7); x.fill(); }
  /* ---------- the ground: the road's layers, the grain in them as a pattern that moves with the road ---------- */
  function grain(P, g) {
    const id = 'grain' + P.w + P.k + A.k; let o = got(id); if (o) return o; const k = A.k, N = P.w === 'city' ? 64 : 96, c = mk(N * k, N * k), x = c.getContext('2d'), R = rng(5); x.scale(k, k); x.fillStyle = rgb(P.soil[1]); x.fillRect(0, 0, N, N);
    if (P.w === 'city') { x.fillStyle = rgb(mixC(P.soil[1], [0, 0, 0], .3)); x.fillRect(0, 0, N, 3); x.fillRect(0, 32, N, 3); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const on = R() < .45; x.fillStyle = on ? rgb(mixC(P.lit, [255, 255, 255], R() * .3), .9) : rgb(mixC(P.soil[1], [0, 0, 0], .45)); x.fillRect(4 + i * 16, 10 + j * 32, 9, 14); } }
    else for (let i = 0; i < 46; i++) { const px = R() * N, py = R() * N, r = 1 + R() * 3.2, l = R() < .5; x.fillStyle = rgb(mixC(P.soil[1], l ? [230, 220, 200] : [0, 0, 0], l ? .18 : .25)); x.beginPath(); x.ellipse(px, py, r * 1.4, r, R() * 3, 0, 7); x.fill();
      if (P.w === 'moon' && i % 6 === 0) { x.strokeStyle = rgb(mixC(P.soil[1], [255, 255, 255], .2)); x.lineWidth = 1; x.beginPath(); x.ellipse(px, py, r * 2.4, r * 1.2, 0, 0, Math.PI); x.stroke(); }
      if (P.w === 'cave' && i % 9 === 0) { x.fillStyle = rgb(i % 2 ? P.cry : P.cry2, .7); x.fillRect(px, py, 2, 3); } }
    return put(id, { p: g.createPattern(c, 'repeat'), k, N });
  }
  const LAYERS = { country: [[0, 0], [.55, 'g'], [2.6, 2], [5.5, 3]], canyon: [[0, 0], [.5, 'g'], [1.5, 2], [2.3, 1], [3.4, 2], [4.6, 3]], peaks: [[0, 0], [.9, 'g'], [3, 2], [6, 3]], city: [[0, 0], [.55, 'g']], cave: [[0, 0], [.4, 'g'], [2.4, 2], [4.2, 'g'], [7, 3]], moon: [[0, 0], [.4, 'g'], [3, 2], [6, 3]] };
  const TOPS = { country: [[.62, 'gD', -.12], [.42, 'grass', -.04], [.1, 'grassL', .1]], canyon: [[.5, 'gD', -.1], [.34, 'grass', -.02], [.08, 'grassL', .08]], peaks: [[.95, 'gD', -.22], [.75, 'grass', -.12], [.16, 'grassL', .14]], city: [[.36, 'gD', -.1], [.22, 'grass', -.02], [.05, 'grassL', .06]], cave: [[.36, 'gD', -.08], [.2, 'grass', -.01], [.06, 'grassL', .06]], moon: [[.3, 'gD', -.08], [.18, 'grass', -.02], [.06, 'grassL', .05]] };
  A.ground = (g, v, C, T, P, X, Y, x0, x1) => {
    const s = C.s, R = HillRoad, i0 = Math.max(0, Math.floor((x0 + R.OFF) / R.DX)), i1 = Math.min(T.n - 1, Math.ceil((x1 + R.OFF) / R.DX)), H = T.vis, gr = grain(P, g);
    const path = d => { g.beginPath(); g.moveTo(X(i0 * R.DX - R.OFF), v.h + 10); for (let i = i0; i <= i1; i++) g.lineTo(X(i * R.DX - R.OFF), Y(H[i] - d)); g.lineTo(X(i1 * R.DX - R.OFF), v.h + 10); g.closePath(); };
    for (const [d, c] of LAYERS[P.w] || LAYERS.country) { if (c === 'g') { if (gr.p.setTransform) gr.p.setTransform(new DOMMatrix([1 / gr.k, 0, 0, 1 / gr.k, (-C.x * s * (P.w === 'city' ? 1 : 1)) % gr.N, (C.y * s) % gr.N])); g.fillStyle = gr.p; } else g.fillStyle = rgb(c === 3 ? mixC(P.soil[2], [0, 0, 0], .3) : P.soil[c]); path(d); g.fill(); }
    if (P.w === 'city') for (const [a, b] of T.gaps) { if (b < x0 || a > x1) continue; for (const ex of [a, b]) { const px = X(ex), py = Y(R.hAt(T, ex + (ex === a ? -.3 : .3))); g.fillStyle = rgb(mixC(P.soil[0], [255, 255, 255], .15)); g.fillRect(px - (ex === a ? .5 * s : 0), py, .5 * s, 15 * s); for (let j = 0; j < 6; j++) { g.fillStyle = j % 2 ? '#1A1A1A' : '#F2C230'; g.fillRect(px - (ex === a ? .5 * s : 0), py + j * .14 * s, .5 * s, .14 * s); } } }
    const top = TOPS[P.w] || TOPS.country; g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, c, o] of top) { g.strokeStyle = rgb(c === 'gD' ? mixC(P.grass, [0, 0, 0], P.w === 'peaks' ? .22 : .3) : P[c]); g.lineWidth = w * s; g.beginPath(); for (let i = i0; i <= i1; i++) { const gx = i * R.DX - R.OFF; if (P.w === 'city' && T.gaps.some(q => gx > q[0] + .3 && gx < q[1] - .3)) { g.stroke(); g.beginPath(); continue; } g.lineTo(X(gx), Y(H[i] + o)); } g.stroke(); }
    if (P.w === 'city') { g.strokeStyle = 'rgba(240,236,220,.8)'; g.lineWidth = .08 * s; g.setLineDash([1.2 * s, 1.6 * s]); g.lineDashOffset = C.x * s; g.beginPath(); for (let i = i0; i <= i1; i++) { const gx = i * R.DX - R.OFF; if (T.gaps.some(q => gx > q[0] - .6 && gx < q[1] + .6)) { g.stroke(); g.beginPath(); continue; } g.lineTo(X(gx), Y(H[i] - .2)); } g.stroke(); g.setLineDash([]); }
    for (const p of T.pools) if (p.x1 > x0 && p.x0 < x1) pool(g, p, T, P, X, Y, s);
    for (const b of T.bridges) if (b[1] > x0 && b[0] < x1) bridge(g, b, T, P, X, Y, s);
    if (P.w === 'city') for (const [a, b] of T.ramps) if (b > x0 && a < x1) { g.fillStyle = '#F2C230'; for (let x = a + 1; x < b; x += 1) { const y = R.hAt(T, x); g.save(); g.translate(X(x), Y(y - .05)); g.rotate(-Math.atan(R.slopeAt(T, x))); g.beginPath(); g.moveTo(-.1 * s, 0); g.lineTo(.15 * s, .12 * s); g.lineTo(-.1 * s, .24 * s); g.lineTo(-.25 * s, .24 * s); g.lineTo(0, .12 * s); g.lineTo(-.25 * s, 0); g.fill(); g.restore(); } }
  };
  function pool(g, p, T, P, X, Y, s) {
    const R = HillRoad; g.beginPath(); g.moveTo(X(p.x0), Y(p.y)); for (let x = p.x0; x <= p.x1; x += .5) g.lineTo(X(x), Y(Math.min(p.y, R.vAt(T, x)))); g.lineTo(X(p.x1), Y(p.y)); g.closePath();
    if (p.ice) { g.fillStyle = rgb(mixC(P.water, [255, 255, 255], .35), .95); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = .08 * s; g.beginPath(); g.moveTo(X(p.x0), Y(p.y)); g.lineTo(X(p.x1), Y(p.y)); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .04 * s; for (let x = p.x0 + 1; x < p.x1 - 1; x += 2.3) { g.beginPath(); g.moveTo(X(x), Y(p.y - .1)); g.lineTo(X(x + .8), Y(p.y - .1)); g.stroke(); } return; }
    g.fillStyle = rgb(P.water, .78); g.fill(); g.strokeStyle = rgb(mixC(P.water, [255, 255, 255], .6), .9); g.lineWidth = .07 * s; g.beginPath(); g.moveTo(X(p.x0), Y(p.y)); g.lineTo(X(p.x1), Y(p.y)); g.stroke();
    const t = performance.now() / 1000; g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = .04 * s; for (let x = p.x0 + .8; x < p.x1 - .8; x += 1.7) { const o = .3 * Math.sin(t * 1.4 + x); g.beginPath(); g.moveTo(X(x + o), Y(p.y - .14)); g.lineTo(X(x + o + .5), Y(p.y - .14)); g.stroke(); }
  }
  function bridge(g, b, T, P, X, Y, s) {   // planks on two beams, posts and a rail, stone feet at each bank
    const R = HillRoad, wood = P.k === 'night' ? [70, 52, 40] : [138, 96, 58], dk = rgb(mixC(wood, [0, 0, 0], .4)), lt = rgb(mixC(wood, [255, 230, 190], .25));
    for (const ex of [b[0], b[1]]) { g.fillStyle = rgb(mixC(P.far, [90, 90, 90], .5)); g.beginPath(); g.moveTo(X(ex - .9), Y(R.hAt(T, ex) - .2)); g.lineTo(X(ex + .9), Y(R.hAt(T, ex) - .2)); g.lineTo(X(ex + .5), Y(R.vAt(T, ex + (ex === b[0] ? .5 : -.5)) - 1)); g.lineTo(X(ex - .5), Y(R.vAt(T, ex + (ex === b[0] ? .5 : -.5)) - 1)); g.fill(); }
    g.lineCap = 'butt'; g.strokeStyle = dk; g.lineWidth = .34 * s; g.beginPath(); for (let x = b[0]; x <= b[1] + .01; x += .5) g.lineTo(X(x), Y(R.hAt(T, x) - .2)); g.stroke(); g.strokeStyle = rgb(wood); g.lineWidth = .2 * s; g.stroke();
    g.fillStyle = dk; for (let x = b[0]; x < b[1]; x += .45) g.fillRect(X(x), Y(R.hAt(T, x)) - .02 * s, .04 * s, .2 * s);
    g.strokeStyle = lt; g.lineWidth = .05 * s; g.beginPath(); for (let x = b[0]; x <= b[1] + .01; x += .5) g.lineTo(X(x), Y(R.hAt(T, x) - .04)); g.stroke();
    g.fillStyle = dk; for (let x = b[0] + .3; x < b[1]; x += 1.6) g.fillRect(X(x) - .05 * s, Y(R.hAt(T, x) + 1.0), .1 * s, 1.0 * s); g.strokeStyle = lt; g.lineWidth = .08 * s; g.beginPath(); for (let x = b[0] + .3; x <= b[1]; x += .5) g.lineTo(X(x), Y(R.hAt(T, x) + .95)); g.stroke();
  }
  /* the cave's ceiling: rock from the top of the view down to its edge, lit along the edge, a crystal here and there */
  A.ceiling = (g, v, C, T, P, X, Y, x0, x1) => {
    if (!T.ceil) return; const R = HillRoad, s = C.s, i0 = Math.max(0, Math.floor((x0 + R.OFF) / R.DX)), i1 = Math.min(T.n - 1, Math.ceil((x1 + R.OFF) / R.DX)), c = T.ceil;
    const path = d => { g.beginPath(); g.moveTo(X(i0 * R.DX - R.OFF), -10); for (let i = i0; i <= i1; i++) g.lineTo(X(i * R.DX - R.OFF), Y(c[i] + d)); g.lineTo(X(i1 * R.DX - R.OFF), -10); g.closePath(); };
    const gr = grain(P, g); g.fillStyle = rgb(P.soil[1]); path(0); g.fill(); if (gr.p.setTransform) gr.p.setTransform(new DOMMatrix([1 / gr.k, 0, 0, 1 / gr.k, (-C.x * s) % gr.N, (C.y * s) % gr.N])); g.fillStyle = gr.p; path(.35); g.fill(); g.fillStyle = rgb(P.soil[2]); path(2.2); g.fill(); g.fillStyle = gr.p; path(3.4); g.fill(); g.fillStyle = rgb(mixC(P.soil[2], [0, 0, 0], .2)); path(6); g.fill();
    g.strokeStyle = rgb(P.grassL, .7); g.lineWidth = .08 * s; g.beginPath(); for (let i = i0; i <= i1; i++) g.lineTo(X(i * R.DX - R.OFF), Y(c[i] + .05)); g.stroke();
    for (let i = i0 - i0 % 23; i <= i1; i += 23) { if (i < i0) continue; const x = i * R.DX - R.OFF, h = (i * 7919) % 5; if (h > 1) continue; g.save(); g.translate(X(x), Y(c[i] - .02)); g.scale(1, -1); crystal(g, 0, 0, .7 * s, h ? P.cry : P.cry2, rng(i)); g.restore(); }
  };
  /* ---------- what stands along the road ---------- */
  const qs = HillCars.qs;
  function deco(P, s, kind) {   // a small thing at the road's edge, 1.2 x 1 m, standing on its bottom middle
    s = qs(s); const id = 'deco' + P.w + P.k + kind + s.toFixed(2); let o = got(id); if (o) return o; const k = A.k, c = mk(1.2 * s * k, 1 * s * k), x = c.getContext('2d'); x.scale(s * k, s * k); x.translate(.6, .95); x.lineCap = 'round'; const R = rng(kind * 7 + 3), w = P.w;
    const stone = (r, c0) => { x.fillStyle = rgb(mixC(c0, [0, 0, 0], .2)); x.beginPath(); x.ellipse(0, -.04, r, r * .66, 0, Math.PI, 0); x.fill(); x.fillStyle = rgb(mixC(c0, [255, 255, 255], .3)); x.beginPath(); x.ellipse(-r * .22, -r * .3, r * .55, r * .36, 0, Math.PI, 0); x.fill(); };
    const blades = (c1, c2, n = 7) => { for (let i = 0; i < n; i++) { const a = -1.9 + i * .45 + R() * .2, l = .35 + R() * .3; x.strokeStyle = rgb(i % 2 ? c1 : c2); x.lineWidth = .06; x.beginPath(); x.moveTo((i - 3) * .03, 0); x.quadraticCurveTo(Math.cos(a) * l * .5, Math.sin(a) * l * .7 - .05, Math.cos(a) * l, Math.sin(a) * l); x.stroke(); } };
    if (w === 'country') { if (kind === 1) stone(.3, mixC(P.soil[0], [128, 128, 128], .5)); else { blades(P.grass, mixC(P.grass, P.grassL, .7)); if (kind === 2) { x.strokeStyle = rgb(P.grass); x.lineWidth = .04; x.beginPath(); x.moveTo(.05, 0); x.lineTo(.1, -.55); x.stroke(); x.fillStyle = P.k === 'night' ? '#C9B8E8' : '#FFE15A'; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; x.beginPath(); x.arc(.1 + Math.cos(a) * .07, -.58 + Math.sin(a) * .07, .05, 0, 7); x.fill(); } x.fillStyle = '#E27D2A'; x.beginPath(); x.arc(.1, -.58, .04, 0, 7); x.fill(); } if (kind === 3) { x.fillStyle = '#E8DCC8'; x.fillRect(-.03, -.2, .06, .2); x.fillStyle = '#C8402E'; x.beginPath(); x.ellipse(0, -.2, .14, .09, 0, Math.PI, 0); x.fill(); x.fillStyle = '#FFF'; x.fillRect(-.06, -.26, .03, .03); x.fillRect(.04, -.24, .03, .03); } } }
    else if (w === 'canyon') { if (kind === 1) stone(.26, P.soil[0]); else if (kind === 2) cactus(x, 0, 0, .5, [P.near, P.nearL]); else if (kind === 3) bush(x, 0, 0, .3, [P.near, P.nearL]); else blades(mixC(P.grass, [150, 120, 70], .5), P.grassL, 5); }
    else if (w === 'peaks') { if (kind === 2) tree(x, 0, 0, .55, [[46, 76, 84], [80, 116, 120]], true, P); else if (kind === 1) { stone(.3, [110, 118, 130]); x.fillStyle = '#F4F8FF'; x.beginPath(); x.ellipse(-.03, -.18, .22, .08, 0, Math.PI, 0); x.fill(); } else { x.fillStyle = 'rgba(200,214,236,1)'; x.beginPath(); x.ellipse(0, 0, .45, .16, 0, Math.PI, 0); x.fill(); x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(-.06, -.02, .34, .12, 0, Math.PI, 0); x.fill(); } }
    else if (w === 'city') { if (kind === 1) { x.fillStyle = '#5A5E6A'; x.fillRect(-.25, -.35, .5, .35); x.fillStyle = '#7A7E8A'; x.fillRect(-.25, -.35, .5, .06); x.strokeStyle = '#3A3E48'; x.lineWidth = .03; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-.2, -.25 + i * .06); x.lineTo(.2, -.25 + i * .06); x.stroke(); } } else if (kind === 2) { x.strokeStyle = '#8A8E9A'; x.lineWidth = .03; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -.9); x.moveTo(-.2, -.7); x.lineTo(.2, -.7); x.moveTo(-.14, -.8); x.lineTo(.14, -.8); x.stroke(); x.fillStyle = '#FF5A4A'; x.fillRect(-.03, -.95, .06, .06); } else if (kind === 3) { x.fillStyle = '#6A6E7A'; x.beginPath(); x.moveTo(-.12, 0); x.lineTo(-.12, -.4); x.quadraticCurveTo(0, -.5, .12, -.4); x.lineTo(.12, 0); x.fill(); } else { return put(id, null); } }
    else if (w === 'cave') { if (kind === 1 || kind === 3) crystal(x, 0, 0, kind === 3 ? .7 : .4, kind === 3 ? P.cry2 : P.cry, R); else if (kind === 2) { for (const [dx, h] of [[-.1, .26], [.1, .18]]) { x.fillStyle = '#D8CCE0'; x.fillRect(dx - .02, -h, .04, h); x.fillStyle = rgb(P.cry2); x.beginPath(); x.ellipse(dx, -h, .1, .06, 0, Math.PI, 0); x.fill(); } } else stone(.18, P.soil[0]); }
    else { stone(kind === 1 ? .32 : kind === 3 ? .42 : .14, P.soil[0]); }
    return put(id, { c, w: 1.2, h: 1 });
  }
  A.roadside = (g, v, C, T, P, X, Y, x0, x1, kick, flags) => {
    const R = HillRoad, s = C.s, D = T.deco, ds = [0, 1, 2, 3].map(k => deco(P, s * 1.1, k)); let lo = 0, hi = D.length; while (lo < hi) { const m = (lo + hi) >> 1; if (D[m].x < x0) lo = m + 1; else hi = m; }
    for (let i = lo; i < D.length && D[i].x < x1; i++) { const d = D[i], t = ds[d.k]; if (!t) continue; if (P.w === 'city' && T.gaps.some(q => d.x > q[0] - .5 && d.x < q[1] + .5)) continue; const z = s * .9 * d.s; g.drawImage(t.c, X(d.x) - t.w * z * .5, Y(R.vAt(T, d.x)) - t.h * z * .92, t.w * z, t.h * z); }
    for (let x = Math.ceil(x0 / 25) * 25; x < x1; x += 25) { if (x <= 0 || x > T.len + 20 || T.gaps.some(q => x > q[0] - 1 && x < q[1] + 1) || T.bridges.some(q => x > q[0] - 1 && x < q[1] + 1)) continue; const y = Y(R.hAt(T, x)), px = X(x), pole = P.w === 'city' ? '#9AA0AE' : P.w === 'moon' ? '#D8D8DE' : '#E9E4DA';
      g.fillStyle = pole; g.fillRect(px - .06 * s, y - 1.0 * s, .12 * s, 1.0 * s); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px + .02 * s, y - 1.0 * s, .04 * s, 1.0 * s); const lit = .35 + .65 * kick; g.fillStyle = rgb(mixC([120, 50, 20], P.w === 'cave' ? P.cry : P.w === 'city' ? P.neon : [255, 150, 40], lit)); g.fillRect(px - .06 * s, y - .9 * s, .12 * s, .16 * s);
      if (x % 100 === 0 && (flags.drive || x < T.len)) { g.fillStyle = P.w === 'city' ? '#2A6A44' : '#6B4A2E'; g.fillRect(px + .4 * s, y - 1.5 * s, .1 * s, 1.5 * s); g.fillStyle = P.w === 'city' ? '#2E7D50' : '#F4EBD8'; g.fillRect(px + .05 * s, y - 1.75 * s, .9 * s, .45 * s); g.strokeStyle = P.w === 'city' ? '#E8F2EC' : '#3A2A1C'; g.lineWidth = .04 * s; g.strokeRect(px + .05 * s, y - 1.75 * s, .9 * s, .45 * s); g.fillStyle = P.w === 'city' ? '#F2F6F4' : '#3A2A1C'; g.font = `700 ${Math.round(.3 * s)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(x + ' m', px + .5 * s, y - 1.52 * s); } }
  };
  /* logs, rocks and speed humps on the bumps; rocks rolling down at you */
  function lump(P, kind, s) {
    s = qs(s); const id = 'lump' + P.w + P.k + kind + s.toFixed(2); let o = got(id); if (o) return o; const k = A.k, c = mk(2.4 * s * k, 2.4 * s * k), x = c.getContext('2d'); x.scale(s * k, s * k); x.translate(1.2, 1.2); const R = rng(kind.length * 13);
    if (kind === 'log') { const b = P.k === 'night' ? [80, 58, 44] : [128, 86, 52]; x.fillStyle = rgb(mixC(b, [0, 0, 0], .35)); x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.fillStyle = rgb(mixC(b, [250, 220, 170], .45)); x.beginPath(); x.arc(-.06, -.06, .84, 0, 7); x.fill(); x.strokeStyle = rgb(mixC(b, [0, 0, 0], .1), .7); x.lineWidth = .05; for (const r of [.62, .4, .18]) { x.beginPath(); x.arc(-.06 + (R() - .5) * .05, -.06, r, 0, 7); x.stroke(); } x.strokeStyle = rgb(mixC(b, [0, 0, 0], .1), .5); x.beginPath(); x.moveTo(-.06, -.06); x.lineTo(.5, -.5); x.stroke(); }
    else if (kind === 'snow') { const g2 = x.createRadialGradient(-.35, -.35, .1, 0, 0, 1); g2.addColorStop(0, '#FFFFFF'); g2.addColorStop(1, '#B8CCE6'); x.fillStyle = g2; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.fillStyle = 'rgba(150,170,200,.5)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc((R() - .5) * 1.2, (R() - .3) * 1.2, .1 + R() * .12, 0, 7); x.fill(); } }
    else { const b = P.w === 'canyon' ? mixC(P.soil[0], [120, 90, 70], .4) : P.w === 'cave' ? mixC(P.soil[0], [90, 80, 100], .4) : P.w === 'moon' ? [150, 150, 156] : mixC(P.soil[0], [128, 128, 130], .7), pts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = .82 + R() * .18; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      x.fillStyle = rgb(mixC(b, [0, 0, 0], .4)); x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fill(); x.save(); x.clip(); x.fillStyle = rgb(b); x.beginPath(); x.arc(-.18, -.2, .86, 0, 7); x.fill(); x.fillStyle = rgb(mixC(b, [255, 255, 255], .3)); x.beginPath(); x.arc(-.4, -.42, .4, 0, 7); x.fill(); x.strokeStyle = rgb(mixC(b, [0, 0, 0], .45), .6); x.lineWidth = .05; x.beginPath(); x.moveTo(-.2, .3); x.lineTo(.2, -.1); x.lineTo(.5, .05); x.stroke(); x.restore(); }
    return put(id, { c });
  }
  /* the boulder that comes after you: facets, cracks and moss that turn with it; its light and its shadow side stay where they are */
  A.boulder = (g, b, P, X, Y, s) => {
    const q = qs(b.r * s), id = 'boulder' + P.w + P.k + q.toFixed(1); let o = got(id);
    if (!o) {
      const k = A.k, N = Math.min(900, 2.1 * q * k), R = rng(77), B = P.w === 'peaks' ? [150, 158, 172] : P.w === 'canyon' ? mixC(P.soil[0], [140, 92, 66], .5) : P.w === 'moon' ? [150, 150, 158] : P.w === 'cave' ? mixC(P.soil[0], [104, 92, 122], .6) : mixC(P.soil[0], [134, 130, 126], .75), n = 15, rim = [];
      for (let i = 0; i < n; i++) { const a = (i + (R() - .5) * .5) / n * 6.2832, r = .9 + R() * .1; rim.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const poly = (x, p) => { x.beginPath(); p.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](v[0], v[1])); x.closePath(); }, body = mk(N, N), x = body.getContext('2d'); x.scale(N / 2.1, N / 2.1); x.translate(1.05, 1.05); x.lineJoin = 'round'; x.lineCap = 'round'; poly(x, rim); x.fillStyle = rgb(B); x.fill(); x.save(); x.clip();
      const mid = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832 + .3 + R() * .3, r = .42 + R() * .16; mid.push([Math.cos(a) * r, Math.sin(a) * r]); } const tri = [];
      for (let i = 0; i < n; i++) { const p = rim[i], q2 = rim[(i + 1) % n], near = m => mid.reduce((c, v) => Math.hypot(v[0] - m[0], v[1] - m[1]) < Math.hypot(c[0] - m[0], c[1] - m[1]) ? v : c, mid[0]), a = near(p), c = near(q2); tri.push([p, q2, a]); if (a !== c) tri.push([q2, a, c]); } for (let i = 0; i < 7; i++) tri.push([mid[i], mid[(i + 1) % 7], [.05, -.04]]);
      for (const t of tri) { const l = (R() - .5) * .44; x.fillStyle = rgb(mixC(B, l > 0 ? [255, 250, 240] : [20, 16, 24], Math.abs(l))); poly(x, t); x.fill(); x.strokeStyle = rgb(mixC(B, [20, 16, 24], .3), .28); x.lineWidth = .01; x.stroke(); }
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * .9, z = .015 + R() * .04; x.fillStyle = rgb(mixC(B, [18, 14, 20], .3 + R() * .2), .6); x.beginPath(); x.ellipse(Math.cos(a) * r, Math.sin(a) * r, z * 1.3, z, a, 0, 7); x.fill(); x.fillStyle = rgb(mixC(B, [255, 255, 255], .4), .5); x.beginPath(); x.ellipse(Math.cos(a) * r - z * .3, Math.sin(a) * r - z * .4, z * .5, z * .3, a, 0, 7); x.fill(); }
      for (let i = 0; i < 4; i++) { let a = R() * 6.28, px = Math.cos(a) * .92, py = Math.sin(a) * .92; const pts = [[px, py]]; for (let j = 0; j < 5; j++) { a += (R() - .5) * 1.1; px -= Math.cos(a) * .14; py -= Math.sin(a) * .14; pts.push([px, py]); } for (const [c, w, d] of [[[16, 12, 18], .034, 0], [mixC(B, [255, 255, 255], .45), .014, .02]]) { x.strokeStyle = rgb(c, .8); x.lineWidth = w; x.beginPath(); pts.forEach((v, j) => x[j ? 'lineTo' : 'moveTo'](v[0] + d, v[1] + d)); x.stroke(); } }
      const moss = P.w === 'peaks' ? [244, 248, 255] : P.w === 'moon' || P.w === 'canyon' ? null : P.w === 'cave' ? P.cry : P.grass; if (moss) for (const at of [.8, 2.9, 4.7]) for (let j = 0; j < 9; j++) { const a = at + (R() - .5) * .8, r = .93 - R() * .3, z = .05 + R() * .07; x.fillStyle = rgb(mixC(moss, j % 3 ? [0, 0, 0] : [255, 255, 220], .12), .9); x.beginPath(); x.ellipse(Math.cos(a) * r, Math.sin(a) * r, z * 1.4, z, a + 1.57, 0, 7); x.fill(); }
      x.restore(); poly(x, rim); x.strokeStyle = 'rgba(14,10,8,.75)'; x.lineWidth = .03; x.stroke();
      const lit = mk(N, N), y = lit.getContext('2d'); y.scale(N / 2.1, N / 2.1); y.translate(1.05, 1.05); let h = y.createRadialGradient(-.38, -.45, .1, -.1, -.12, 1.12); h.addColorStop(0, 'rgba(255,248,226,.42)'); h.addColorStop(.35, 'rgba(255,248,226,.06)'); h.addColorStop(.6, 'rgba(12,10,26,.14)'); h.addColorStop(1, 'rgba(12,10,26,.68)'); y.fillStyle = h; y.beginPath(); y.arc(0, 0, .955, 0, 7); y.fill();
      o = put(id, { body, lit });
    }
    const r = b.r * s * 1.05; g.save(); g.translate(X(b.x), Y(b.y)); g.save(); g.rotate(b.a); g.drawImage(o.body, -r, -r, 2 * r, 2 * r); g.restore(); g.drawImage(o.lit, -r, -r, 2 * r, 2 * r); g.restore();
  };
  A.things = (g, C, T, P, X, Y, x0, x1) => {
    const s = C.s, R = HillRoad;
    for (let oi = from(T.obs, x0 - 2); oi < T.obs.length; oi++) { const o = T.obs[oi]; if (o.x > x1 + 2) break; const y = R.hAt(T, o.x);
      if (o.k === 'hump') { g.fillStyle = '#F2C230'; g.beginPath(); g.ellipse(X(o.x), Y(y - .2), .9 * s, .26 * s, 0, Math.PI, 0); g.fill(); g.fillStyle = '#1A1A1A'; for (let j = -2; j <= 2; j += 2) g.fillRect(X(o.x + j * .2) - .08 * s, Y(y) - .02 * s, .16 * s, .06 * s); continue; }
      const L = lump(P, o.k, o.r * s), r = o.r; g.drawImage(L.c, X(o.x) - 1.2 * r * s, Y(y - r * .45) - 1.2 * r * s, 2.4 * r * s, 2.4 * r * s); }
    for (const b of T.rocks) { if (b.x < x0 - 2 || b.x > x1 + 2) continue; const L = lump(P, P.w === 'peaks' ? 'snow' : 'rock', b.r * s); g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(-b.a); g.drawImage(L.c, -1.2 * b.r * s, -1.2 * b.r * s, 2.4 * b.r * s, 2.4 * b.r * s); g.restore(); }
  };
  /* ---------- the weather: drawn in the view, drifting with the camera at their own depth ---------- */
  A.weather = (g, v, P, C, t) => {   // two depths, each one path: few calls however many flakes
    const s = C.s, n = P.w === 'peaks' ? 56 : P.w === 'canyon' ? 22 : P.w === 'city' ? 36 : P.w === 'cave' ? 22 : P.w === 'country' ? 20 : 0; if (!n) return; const Wd = v.w + 40, H = v.h + 40, night = P.k === 'night' || P.k === 'dawn';
    for (const near of [0, 1]) {
      const d = near ? .95 : .55, cx = C.x * s * d * .6, cy = C.y * s * d * .3; g.beginPath(); let any = false;
      for (let i = near; i < n; i += 2) { const a = ((i * 7919) % 1000) / 1000, b = ((i * 104729) % 1000) / 1000; let x, y;
        if (P.w === 'peaks') { x = ((a * Wd - cx + 14 * Math.sin(t * .9 + i)) % Wd + Wd) % Wd - 20; y = ((b * H + t * 40 * d + cy) % H + H) % H - 20; const r = 1.2 + 2 * d; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.3); }
        else if (P.w === 'canyon') { x = ((a * Wd - cx - t * 260 * d) % Wd + Wd) % Wd - 20; y = ((b * H + cy) % H + H) % H - 20; g.moveTo(x, y); g.lineTo(x + 18 * d, y + 1.5); }
        else if (P.w === 'city') { x = ((a * Wd - cx + t * 60 * d) % Wd + Wd) % Wd - 20; y = ((b * H + t * 520 * d + cy) % H + H) % H - 20; g.moveTo(x, y); g.lineTo(x - 3, y - 14 * d); }
        else if (P.w === 'cave') { x = ((a * Wd - cx) % Wd + Wd) % Wd - 20; y = ((b * H + t * 9 * d + cy + 6 * Math.sin(t + i)) % H + H) % H - 20; g.rect(x, y, 1.5 + d, 1.5 + d); }
        else { x = ((a * Wd - cx + 20 * Math.sin(t * .5 + i * 1.7)) % Wd + Wd) % Wd - 20; y = ((b * H * .8 + 14 * Math.sin(t * .7 + i * 2.3) + cy) % H + H) % H - 20; if (night && Math.sin(t * 2.2 + i * 1.3) < -.2) continue; const r = night ? 1.6 + d : 1 + d; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.3); }
        any = true; }
      if (!any) continue;
      if (P.w === 'canyon') { g.strokeStyle = rgb(P.dust, .35 * d); g.lineWidth = 1 + d; g.stroke(); }
      else if (P.w === 'city') { g.strokeStyle = `rgba(170,190,240,${.25 * d})`; g.lineWidth = 1; g.stroke(); }
      else { g.fillStyle = P.w === 'peaks' ? `rgba(255,255,255,${.5 + .4 * d})` : P.w === 'cave' ? rgb(near ? P.cry : P.dust, .25 + .3 * d) : night ? `rgba(214,240,120,${.55 + .4 * d})` : `rgba(255,252,230,${.45 * d})`; g.fill(); }
    }
  };
  /* a puff of dust (sand, snow, moon dust): its lit side and its shadow side, like the rest */
  A.puff = P => { const id = 'puff' + P.w + P.k; let c = got(id); if (c) return c; c = mk(64, 64); const x = c.getContext('2d'), a = mixC(P.dust, [255, 248, 236], .35), b = mixC(P.dust, [0, 0, 0], .15); x.fillStyle = rgb(b); x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); x.fillStyle = rgb(a); x.beginPath(); x.arc(27, 27, 24, 0, 7); x.fill(); return put(id, c); };
  A.water = P => { const id = 'drop' + P.w + P.k; let c = got(id); if (c) return c; c = mk(32, 32); const x = c.getContext('2d'); x.fillStyle = rgb(mixC(P.water, [255, 255, 255], .3)); x.beginPath(); x.arc(16, 16, 14, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(12, 12, 5, 0, 7); x.fill(); return put(id, c); };
  return A;
}
return { palette, make, BASE, from };
})();
if (typeof module !== 'undefined') module.exports = HillArt;
