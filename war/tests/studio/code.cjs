// The number painted into a test film's pictures: 24 fields side by side at the lower edge (from 80 % to 98 % of the height), light or dark, and below them the same turned over.
// 16 fields the picture's number, 4 the film's, 4 a check. read() finds them again in any picture (luma or RGBA) if it knows where the film's picture lies in it.
const bits = (n, id) => { const v = [n >> 12 & 15, n >> 8 & 15, n >> 4 & 15, n & 15, id & 15], c = v.reduce((a, b) => a * 3 + b + 1, 7) & 15, o = []; for (const x of [...v, c]) for (let k = 3; k >= 0; k--) o.push(x >> k & 1); return o; };
const HUE = [[128, 128], [108, 150], [150, 108], [100, 118], [118, 160], [160, 118], [96, 138], [140, 96], [138, 150]];
exports.bits = bits;
// one picture as yuv420p. turn: the film is written lying down, a quarter turn to the left
exports.paint = (b, w, h, n, id, turn) => {
  const W = turn ? h : w, H = turn ? w : h, B = bits(n, id), Y = (x, y, v) => { if (turn) b[(w * (h - 1 - x)) + y] = v; else b[w * y + x] = v; }, y0 = Math.round(H * .8), y1 = Math.round(H * .89), y2 = Math.round(H * .98), px = Math.round((Math.sin(n / 20) * .35 + .5) * W), py = Math.round(H * .36), r = Math.round(H * .13);
  if (!turn) for (let y = 0; y < H; y++) { const v = 60 + Math.round(70 * y / H); b.fill(v, y * w, y * w + w); } else for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) Y(x, y, 60 + Math.round(70 * y / H));
  for (let y = -r; y < r; y++) { const q = Math.floor(Math.sqrt(r * r - y * y)); for (let x = -q; x < q; x++) if (px + x >= 0 && px + x < W) Y(px + x, py + y, 190); }
  for (let y = y0; y < y2; y++) for (let x = 0; x < W; x++) { const k = Math.floor(x * 24 / W), one = y < y1 ? B[k] : 1 - B[k]; Y(x, y, one ? 225 : 26); }
  b.fill(HUE[id % HUE.length][0], w * h, w * h * 5 / 4); b.fill(HUE[id % HUE.length][1], w * h * 5 / 4);
};
// lum(x, y): how light the picture is at a place; box: where the film's whole picture lies in it [x, y, w, h]. Gives { n, id } or null
exports.read = (lum, [x0, y0, w, h]) => {
  const o = []; for (let k = 0; k < 24; k++) { let a = 0, b = 0; for (const dx of [.35, .5, .65]) for (const dy of [.3, .5, .7]) { a += lum(x0 + w * (k + dx) / 24, y0 + h * (.8 + .09 * dy)); b += lum(x0 + w * (k + dx) / 24, y0 + h * (.89 + .09 * dy)); } if (Math.abs(a - b) < 9 * 6) return null; o.push(a > b ? 1 : 0); }
  let n = 0; for (let i = 0; i < 16; i++) n = n * 2 + o[i]; const id = o.slice(16, 20).reduce((s, x) => s * 2 + x, 0); return bits(n, id).join() === o.join() ? { n, id } : null;
};
