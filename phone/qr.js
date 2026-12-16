// A QR code for the pairing address. Always the same kind (version 4, medium error correction), which holds
// 62 characters: the longest address here is 51.
export const QR_SIZE = 33;
const N = QR_SIZE, DATA = 64, EC = 18;   // 64 data bytes in two blocks of 32, each with 18 bytes of error correction

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
let GEN = [1];
for (let i = 0; i < EC; i++) { const g = [...GEN, 0]; GEN.forEach((c, j) => { g[j + 1] ^= mul(c, EXP[i]); }); GEN = g; }
function errorBytes(block) {
  const r = [...block, ...new Array(EC).fill(0)];
  for (let i = 0; i < block.length; i++) { const f = r[i]; if (f) GEN.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }
  return r.slice(block.length);
}
const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (_, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2,
  (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];

export function qrMatrix(text, onlyMask) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > DATA - 2) throw new Error("too long for this QR code");
  // the mode (4 = bytes), the length, the text, then padding
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8)); put(0, 4);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xEC; data.length < DATA; pad ^= 0xEC ^ 0x11) data.push(pad);
  const blocks = [data.slice(0, 32), data.slice(32)], ec = blocks.map(errorBytes), all = [];
  for (let i = 0; i < 32; i++) for (const b of blocks) all.push(b[i]);
  for (let i = 0; i < EC; i++) for (const b of ec) all.push(b[i]);

  // the fixed parts: three corner squares, the small one, the dotted lines, and room for the format
  const fixed = Array.from({ length: N }, () => new Array(N).fill(null));
  const square = (r0, c0, R) => { for (let r = -R; r <= R; r++) for (let c = -R; c <= R; c++) { const d = Math.max(Math.abs(r), Math.abs(c)), y = r0 + r, x = c0 + c; if (y >= 0 && x >= 0 && y < N && x < N) fixed[y][x] = R === 4 ? +(d !== 2 && d !== 4) : +(d !== 1); } };
  square(3, 3, 4); square(3, N - 4, 4); square(N - 4, 3, 4); square(26, 26, 2);
  for (let i = 8; i < N - 8; i++) fixed[6][i] = fixed[i][6] = +(i % 2 === 0);
  const spots = [];   // where each of the 15 format bits goes, twice
  for (let i = 0; i < 15; i++) {
    spots.push([i, i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, 8], [i, 8, i < 8 ? N - 1 - i : i === 8 ? 7 : 14 - i]);
  }
  for (const [, r, c] of spots) fixed[r][c] = 0;
  fixed[N - 8][8] = 1;

  let best = null;
  MASKS.forEach((mask, m) => {
    if (onlyMask != null && m !== onlyMask) return;
    const g = fixed.map((r) => r.slice());
    let k = 0, up = true;
    for (let right = N - 1; right > 0; right -= 2) {
      if (right === 6) right--;
      for (let i = 0; i < N; i++) for (const c of [right, right - 1]) {
        const r = up ? N - 1 - i : i;
        if (fixed[r][c] !== null) continue;
        const bit = k < all.length * 8 ? all[k >> 3] >> (7 - k % 8) & 1 : 0; k++;
        g[r][c] = bit ^ +(mask(r, c) === 0);
      }
      up = !up;
    }
    let f = m << 10;   // medium error correction is 00, then the mask
    for (let i = 14; i >= 10; i--) if (f >> i & 1) f ^= 0x537 << (i - 10);
    f = (m << 10 | f) ^ 0x5412;
    for (const [i, r, c] of spots) g[r][c] = f >> i & 1;
    // the easiest one to scan: few long runs and solid squares, about as much black as white
    let bad = 0, dark = 0;
    for (let r = 0; r < N; r++) {
      let a = 0, b = 0;
      for (let c = 0; c < N; c++) {
        dark += g[r][c];
        a = c && g[r][c] === g[r][c - 1] ? a + 1 : 1; bad += a === 5 ? 3 : a > 5 ? 1 : 0;
        b = c && g[c][r] === g[c - 1][r] ? b + 1 : 1; bad += b === 5 ? 3 : b > 5 ? 1 : 0;
        if (r && c && g[r][c] === g[r - 1][c] && g[r][c] === g[r][c - 1] && g[r][c] === g[r - 1][c - 1]) bad += 3;
      }
    }
    bad += 10 * Math.floor(Math.abs(dark / (N * N) - .5) * 20);
    if (!best || bad < best.bad) best = { bad, g };
  });
  return best.g;
}
// as one SVG path, a unit square per dark dot
export const qrPath = (text) => qrMatrix(text).map((row, r) => row.map((v, c) => v ? `M${c} ${r}h1v1h-1z` : "").join("")).join("");
