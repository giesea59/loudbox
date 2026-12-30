"""python pack.py <out of side.py> <rooms folder> <rig> <l|r> [scale]: two pictures (what stands behind, what stands out) and the shape.
   Upper part: light as s^3, with how solid it is. Lower part, half as big: own color (s^2), and the way it looks (truck's measure)."""
import sys, json, struct, numpy as np
from PIL import Image
src, dst, rig, side = sys.argv[1:5]; SC = float(sys.argv[5]) if len(sys.argv) > 5 else 1.; W, H = int(1376 * SC), int(1920 * SC)
def size(a, w, h): return np.stack([np.asarray(Image.fromarray(a[..., i].astype('f4')).resize((w, h), Image.BOX if a.shape[1] > w else Image.BICUBIC)) for i in range(a.shape[2])], -1)
def bleed(c, a, n=9):
    """the color goes on under the soft edge, so that small copies have no dark rim"""
    lv = [(c * a, a)]
    for _ in range(n): x, y = lv[-1]; h, w = x.shape[0] // 2, x.shape[1] // 2; lv.append((sum(x[i:2 * h:2, j:2 * w:2] for i in (0, 1) for j in (0, 1)) / 4, sum(y[i:2 * h:2, j:2 * w:2] for i in (0, 1) for j in (0, 1)) / 4))
    x = lv[-1][0] / np.maximum(lv[-1][1], 1e-5)
    for p, q in lv[-2::-1]: x = np.stack([np.asarray(Image.fromarray(x[..., k].astype('f4')).resize((p.shape[1], p.shape[0]), Image.BILINEAR)) for k in range(3)], -1); x = p + (1 - np.clip(q, 0, 1)) * x
    return x
rng = np.random.default_rng(1)
for part in ('base', 'parts'):
    b = np.load(f'{src}-{part}.npy').astype('f4'); b = np.nan_to_num(b); a = np.clip(b[..., 3:4], 0, 1); al = b[..., 4:7] + np.where(b[..., 10:11] > .3, b[..., 10:11] * .30, 0); n = b[..., 7:10]
    A = size(a, W, H); L = np.clip(bleed(size(b[..., :3], W, H) / np.maximum(A, 1e-3) * (A > 1e-3), A), 0, 1); a2 = size(a, W // 2, H // 2); C = bleed(size(al, W // 2, H // 2) / np.maximum(a2, 1e-3) * (a2 > 1e-3), a2); M = bleed(size(n, W // 2, H // 2) / np.maximum(a2, 1e-3) * (a2 > 1e-3), a2); M = M / np.maximum(np.linalg.norm(M, axis=-1, keepdims=True), 1e-3)
    o = np.zeros((H * 3 // 2, W, 4), 'f4'); o[:H, :, :3] = np.cbrt(L); o[:H, :, 3:] = A; o[H:, :W // 2, :3] = np.sqrt(np.clip(C, 0, 1)); o[H:, W // 2:, :3] = M * .5 + .5; o[H:, :, 3] = 1; o = np.clip(o * 255 + rng.random(o.shape) * (o[..., 3:] < 1.1) * np.array([1, 1, 1, 0]) - .0, 0, 255); o[..., 3] = np.round(np.clip(o[..., 3], 0, 255))
    f = f'{dst}/storm-side-{rig}-{side}-{part}.webp'; Image.fromarray(o.astype('uint8'), 'RGBA').save(f, quality=90, method=6, exact=True, alpha_quality=90); import os; print(f, os.path.getsize(f))
j = json.load(open(src + '.json')); h = json.dumps(j).encode(); h += b' ' * (-len(h) % 4); open(f'{dst}/storm-side-{rig}-{side}.bin', 'wb').write(struct.pack('<I', len(h)) + h + open(src + '.bin', 'rb').read())
