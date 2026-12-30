"""python packfront.py <out of front.py> <rooms folder> <rig>: two pictures (what stands behind, what stands out) and the shape with what moves.
   Upper four fifths of a picture: light as s^3, with how solid it is. The last fifth, half as fine across and a quarter as fine down: own color (s^2), and the way it looks (truck's measure)."""
import sys, json, struct, os, numpy as np
from PIL import Image
a = sys.argv
src, dst, rig = a[1:4]; Q = int(a[4]) if len(a) > 4 else 88
def size(a, w, h): return np.stack([np.asarray(Image.fromarray(a[..., i].astype('f4')).resize((w, h), Image.BOX if a.shape[1] > w else Image.BICUBIC)) for i in range(a.shape[2])], -1)
def bleed(c, a, n=9):
    """the color goes on under the soft edge, so that small copies have no dark rim"""
    lv = [(c * a, a)]
    for _ in range(n):
        x, y = lv[-1]; h, w = x.shape[0] // 2, x.shape[1] // 2
        if min(h, w) < 2: break
        lv.append((sum(x[i:2 * h:2, j:2 * w:2] for i in (0, 1) for j in (0, 1)) / 4, sum(y[i:2 * h:2, j:2 * w:2] for i in (0, 1) for j in (0, 1)) / 4))
    x = lv[-1][0] / np.maximum(lv[-1][1], 1e-5)
    for p, q in lv[-2::-1]: x = np.stack([np.asarray(Image.fromarray(x[..., k].astype('f4')).resize((p.shape[1], p.shape[0]), Image.BILINEAR)) for k in range(3)], -1); x = p + (1 - np.clip(q, 0, 1)) * x
    return x
rng = np.random.default_rng(1)
for part in ('base', 'parts'):
    b = np.nan_to_num(np.load(f'{src}-{part}.npy').astype('f4')); H, W = b.shape[:2]; H, W = H // 8 * 8, W // 8 * 8; al_ = np.clip(b[..., 3:4], 0, 1); al = b[..., 4:7] + np.where(b[..., 10:11] > .3, b[..., 10:11] * .30, 0); n = b[..., 7:10]
    A = size(al_, W, H); L = np.clip(bleed(size(b[..., :3], W, H) / np.maximum(A, 1e-3) * (A > 1e-3), A), 0, 1); w2, h2 = W // 2, H // 4; a2 = size(al_, w2, h2); C = bleed(size(al, w2, h2) / np.maximum(a2, 1e-3) * (a2 > 1e-3), a2); M = bleed(size(n, w2, h2) / np.maximum(a2, 1e-3) * (a2 > 1e-3), a2); M = M / np.maximum(np.linalg.norm(M, axis=-1, keepdims=True), 1e-3)
    o = np.zeros((H + h2, W, 4), 'f4'); o[:H, :, :3] = np.cbrt(L); o[:H, :, 3:] = A; o[H:, :w2, :3] = np.sqrt(np.clip(C, 0, 1)); o[H:, w2:, :3] = M * .5 + .5; o[H:, :, 3] = 1; o = np.clip(o * 255 + rng.random(o.shape) * np.array([1, 1, 1, 0]), 0, 255); o[..., 3] = np.round(o[..., 3])
    f = f'{dst}/storm-front-{rig}-{part}.webp'; Image.fromarray(o.astype('uint8'), 'RGBA').save(f, quality=Q, method=6, exact=True, alpha_quality=90); print(f, o.shape, os.path.getsize(f))
j = json.load(open(src + '.json')); h = json.dumps(j, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(f'{dst}/storm-front-{rig}.bin', 'wb').write(struct.pack('<I', len(h)) + h + open(src + '.bin', 'rb').read()); print('shape', os.path.getsize(f'{dst}/storm-front-{rig}.bin'))
