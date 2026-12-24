'use strict';
/* The plainest room there can be, to copy from (rooms/HOW.md): every song is a card on a dark board, three rows, you walk along it.
   Try it in any set with ?room=example behind the player's address. No set uses it. */
Rooms.add('example', R => {
const W = R.W, { clamp, hash } = Rooms, CW = .5, CH = .25, PX = .56, PZ = .31, ROWS = 3, FOV = .7;
let card, board, boardMat, mats = [], inst = [], D = 3, half = 3, px = 300, cols = 0;
const SURF = Rooms.CARD + `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec4 t = card(U); if (t.a < .5) discard; s.base = t.rgb; s.rough = .8; s.emis = t.rgb*TI.y*.6; }`;
const quad = (w, h) => W.mesh({ a: [-w / 2, 0, -h / 2, w / 2, 0, -h / 2, w / 2, 0, h / 2, -w / 2, 0, h / 2], n: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], u: [0, 1, 1, 1, 1, 0, 0, 0], i: [0, 1, 2, 0, 2, 3] });
const sky = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#556'; g.fillRect(0, 0, 64, 32); return c; };
return {
  async open() { card = quad(CW, CH); board = quad(2, 2); boardMat = { color: [.05, .05, .06], rough: .7 }; W.env = W.tex(sky(), { env: true }); W.sun.dir = [-.5, -.7, .5]; W.sun.color = [2, 2, 2]; W.shadow.near = 12; },
  // the window changed: how far back you stand so that three rows fill the place of the list, and how big a card is on the glass
  size() { const z = R.zone, Hw = ROWS * PZ * 1.1 / (z.h / R.h); D = Hw / 2 / Math.tan(FOV / 2); half = Hw * R.w / R.h / 2 / PX; px = R.h / Hw; this.eyeZ = 1.5 + ((z.y + z.h / 2) - R.h / 2) / R.h * Hw; R.sheets(384, 192, 4); mats = []; },
  lay(n) { cols = Math.ceil(n / ROWS); },                                              // a new list of n songs
  ends() { const a = Math.min(half - .6, (cols - 1) / 2); return [a, Math.max(a, cols - half - .4)]; },   // how far the walk goes (here in columns)
  see(k) { return Math.floor(k / ROWS); }, page() { return Math.max(ROWS, Math.floor(half * 2) * ROWS); }, wheel() { return 1.5; }, perPx() { return 1 / (PX * px); },
  step(k, key) { return key === 'ArrowRight' ? Math.min(R.n - 1, k + ROWS) : key === 'ArrowLeft' ? (k >= ROWS ? k - ROWS : k) : key === 'ArrowDown' ? k + 1 : k - 1; },
  // a song's card, painted when it comes near (g: a 2D canvas of the size given to R.sheets)
  paint(g, t, k, w, h) { g.fillStyle = `hsl(${hash(t.key) * 360 | 0} 30% 22%)`; g.fillRect(0, 0, w, h); const im = t.cover ? R.cover(t, k) : null; if (im) g.drawImage(im, 8, 8, h - 16, h - 16);
    g.fillStyle = '#fff'; g.font = '600 34px "Segoe UI", sans-serif'; g.textBaseline = 'top'; let y = 20; for (const l of Rooms.lines(t.title, 2, s => g.measureText(s).width)) { g.fillText(l, h + 6, y, w - h - 20); y += 42; }
    g.globalAlpha = .7; g.font = '26px "Segoe UI", sans-serif'; g.fillText(t.artist, h + 6, y + 6, w - h - 20); if (R.ctx.liked(t)) { g.globalAlpha = 1; g.fillText('\u2665', w - 40, h - 44); } },
  where(k) { return [Math.floor(k / ROWS) * PX, 1.5 + (1 - k % ROWS) * PZ]; },
  hit(x, y) { const r = R.ray(x, y); if (!r || r[1][1] <= 0) return null; const s = -r[0][1] / r[1][1], wx = r[0][0] + r[1][0] * s, wz = r[0][2] + r[1][2] * s, c = Math.round(wx / PX), row = Math.round(1 - (wz - 1.5) / PZ), k = c * ROWS + row;
    return c >= 0 && row >= 0 && row < ROWS && k < R.n && Math.abs(wx - c * PX) < CW / 2 && Math.abs(wz - this.where(k)[1]) < CH / 2 ? { k, part: '' } : null; },
  // every picture: put the things into the world and say where the eye is
  frame(f) { const cx = f.pos * PX; W.add(board, boardMat, new Float32Array([half * PX * 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 3, 0, cx, .01, 1.5, 1])); const n = [];
    for (let c = Math.max(0, Math.floor(f.pos - half - 1)); c <= Math.min(cols - 1, Math.ceil(f.pos + half + 1)); c++) for (let r = 0; r < ROWS; r++) { const k = c * ROWS + r; if (k >= R.n) break; const s = R.card(k, Math.abs(c - f.pos)); if (!s) continue;
      const I = inst[s.page] || (inst[s.page] = new Float32Array(16 * 200)), o = (n[s.page] || 0) * 16, [x, z] = this.where(k), lit = k === f.cur ? 1 : k === f.hover || k === f.sel ? .5 : 0; if (o >= I.length) continue;
      I.set([1, 0, 0, x, 0, 1, 0, 0, 0, 0, 1, z, s.cell, lit, 0, 0], o); n[s.page] = o / 16 + 1; }
    n.forEach((c, pg) => { if (c) W.many(card, mats[pg] || (mats[pg] = { emisMap: R.cards.pages[pg].tex, code: SURF, u: Rooms.cardU(R) }), inst[pg], c, {}, 'c' + pg); });
    return [{ eye: [cx, -D, this.eyeZ], at: [cx, 0, this.eyeZ], fov: FOV }]; },
  on(what, t, k) { if (what === 'like') R.fresh(t); },                                   // 'play', 'skip', 'like', 'press', 'let', 'alike'
  close() {},
};
});
