"""windows.py <folder with the pictures> : more people are at home on Crown Street. Lays the lit windows and the lamp on the bricks out of a second picture (the same street, asked for with more light in the houses) into the empty one.
   Every window is laid exactly over the dark one (each piece looks for its own place). Not where an artist's sign can hang. Changes near-downtown-clean.png, writes near-downtown-lit.png (where)"""
import sys, os, numpy as np
from PIL import Image
if sys.argv[2:3] == ['numbers']:   # windows.py <folder> numbers <town/near-downtown-m.webp>, after merge.py: every window burns as one, and most of them go on at midnight (draw.js puts out lamps with a low number)
    f = sys.argv[3]; M = np.asarray(Image.open(f).convert('RGB')).copy(); r = np.random.default_rng(4); c = 1.0435 / 2
    for x0, y0, x1, y1 in ((562, 205, 626, 304), (300, 344, 358, 446), (420, 344, 476, 446), (566, 344, 628, 442), (56, 676, 116, 832), (2310, 384, 2356, 462), (2160, 488, 2204, 562), (2306, 488, 2350, 562), (2396, 488, 2440, 562), (850, 580, 890, 650), (92, 1086, 176, 1165), (296, 205, 350, 304), (416, 205, 470, 304)):
        q = M[round(y0 * c):round(y1 * c), round(x0 * c):round(x1 * c)]; q[..., 2] = np.where(q[..., 1] > 24, r.integers(134, 250), q[..., 2])
    Image.fromarray(M).save(f, 'WEBP', lossless=True, method=6); print('most stay lit'); sys.exit()
sys.path.insert(0, os.environ.get('TOWN_LAB', '.')); from mend import blur, poly
D = sys.argv[1] + '/near-downtown'; P = np.asarray(Image.open(D + '-dark.png').convert('RGB')).astype(np.float32) / 255; H, W = P.shape[:2]; im = Image.open(D + '-lit.jpeg').convert('RGB'); k = W / im.width; Q = np.asarray(im.resize((W, round(im.height * k)), Image.LANCZOS)).astype(np.float32) / 255; c = 1.0435
# x0, y0, x1, y1 of a piece (in a 2576 wide copy), how far its light reaches round it
A = [(562, 205, 626, 304, 14), (300, 344, 358, 446, 10), (420, 344, 476, 446, 10), (566, 344, 628, 442, 14), (56, 676, 116, 832, 12), (2310, 384, 2356, 462, 8), (2400, 384, 2446, 462, 8), (2160, 488, 2204, 562, 8), (2232, 488, 2276, 562, 8), (2306, 488, 2350, 562, 8), (2396, 488, 2440, 562, 8), (2158, 592, 2202, 664, 8), (845, 485, 890, 560, 6), (950, 520, 1006, 600, 6), (850, 580, 890, 650, 6), (892, 660, 940, 720, 6), (1012, 455, 1090, 535, 8), (92, 1086, 176, 1165, 60)]
g = lambda a: blur(a.mean(2), 1); out, where = P.copy(), np.zeros((H, W), np.float32); E = lambda a: np.hypot(*np.gradient(np.log(a + .02)))
eP, eQ = E(g(P)), E(g(Q))
for x0, y0, x1, y1, r in A:
    x0, y0, x1, y1 = [round(v * c) for v in (x0, y0, x1, y1)]; m = r + 26; X0, X1, Y0, Y1 = max(24, x0 - m), min(W - 24, x1 + m), max(24, y0 - m), min(H - 24, y1 + m); a = eP[Y0:Y1, X0:X1]; ring = np.ones(a.shape, bool); ring[y0 - Y0 + 5:y1 - Y0 - 5, x0 - X0 + 5:x1 - X0 - 5] = False; best = (-9, 0, 0)
    for dy in range(-22, 23):
        for dx in range(-6, 7):
            if Y0 + dy < 0 or Y1 + dy > Q.shape[0]: continue
            b = eQ[Y0 + dy:Y1 + dy, X0 + dx:X1 + dx]
            if b.shape != a.shape: continue
            u, v = a[ring] - a[ring].mean(), b[ring] - b[ring].mean(); s = float((u * v).sum() / np.sqrt((u * u).sum() * (v * v).sum() + 1e-9))
            if s > best[0]: best = (s, dx, dy)
    s, dx, dy = best; b = Q[Y0 + dy:Y1 + dy, X0 + dx:X1 + dx]; p = P[Y0:Y1, X0:X1]; yy, xx = np.mgrid[Y0:Y1, X0:X1]; e = np.maximum(np.maximum(x0 - xx, xx - x1), np.maximum(y0 - yy, yy - y1)); t = np.clip(1 - np.maximum(e, 0) / max(r, 1), 0, 1); t = t * t * (3 - 2 * t); core = np.clip(blur((b.max(2) - p.max(2) > .05).astype(np.float32), 1.6) * 3, 0, 1) if r < 20 else np.ones(t.shape, np.float32); w = t * (np.maximum(core, .35 * t) if r < 20 else 1); o = np.maximum(b, p * .92) if r >= 20 else b
    out[Y0:Y1, X0:X1] = out[Y0:Y1, X0:X1] * (1 - w[..., None]) + o * w[..., None]; where[Y0:Y1, X0:X1] = np.maximum(where[Y0:Y1, X0:X1], w); print((x0, y0), 'fits', round(s, 2), 'moved', dx, dy)
sv = lambda a, f: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f); sv(out, D + '-clean.png'); sv(np.maximum(where, np.asarray(Image.open(D + '-gone.png').convert('L')).astype(np.float32) / 255), D + '-lit.png')
