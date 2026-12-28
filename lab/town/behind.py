"""behind.py <town folder> <view> [picture to look at.png] : what lies behind the silhouettes of a nearer view, for the strip that opens beside them when the eye goes in (town/<view>-b.webp, as large as the picture).
   take.py laid a small, soft picture in there; from nearby that is a gray smear. Here the boards, stones and windows beside a thing go on behind it: the picture itself, mirrored at the thing's edge, as sharp as beside it. Only a narrow strip of
   it can ever be seen, so nobody sees that it is a mirror. 
   Paving stones that run away from us make swirls in a mirror: in the views in ROWS the ground beside a thing is laid in behind it as it is, moved over by a fixed way to the side or up, so that its rows stay straight. Far to near: what a nearer thing hides wins. Deeper in than anybody can look the soft colors stay. After take.py, halo.py, merge.py and cuts.py; needs TOWN_LAB (where mend.py is).
   Run it on the soft pictures take.py made (half the size of the view)."""
import sys, os, time, numpy as np
from PIL import Image
sys.path.insert(0, os.environ.get('TOWN_LAB', '.')); from mend import blur, grow
T, v = sys.argv[1], sys.argv[2]; f = lambda s: Image.open(f'{T}/{v}{s}.webp').convert('RGB'); P = np.asarray(f('')).astype(np.float32) / 255; H, W = P.shape[:2]; C = np.asarray(f('-c').resize((W, H), Image.BILINEAR)).astype(np.float32) / 255; B = np.asarray(f('-b').resize((W, H), Image.BICUBIC)).astype(np.float32) / 255; t0 = time.time()
DEEP, OUT, SKIP = 46, 30, 4   # how deep it is filled; how far beside the thing the picture itself is laid in; how much of the picture right at the edge has the thing's own light in it
ROWS = ('near-oldtown',)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def edge(a):   # for every point of a, the nearest point outside it (as far as DEEP goes), and how far that is
    qy, qx, d = np.where(a, np.nan, yy), np.where(a, np.nan, xx), np.where(a, 1e9, 0).astype(np.float32); ys, xs = np.nonzero(a & ~grow(~a, 1) | a & grow(~a, DEEP)); y0, y1, x0, x1 = max(0, ys.min() - 2), min(H, ys.max() + 3), max(0, xs.min() - 2), min(W, xs.max() + 3); s = slice(y0, y1), slice(x0, x1); qy, qx, d, Y, X = qy[s].copy(), qx[s].copy(), d[s].copy(), yy[s], xx[s]
    for n in range(DEEP + 6):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            sy, sx, st = np.roll(qy, (dy, dx), (0, 1)), np.roll(qx, (dy, dx), (0, 1)), np.roll(d, (dy, dx), (0, 1)); e = np.hypot(sy - Y, sx - X); m = (st < 1e8) & (e < d); qy[m], qx[m], d[m] = sy[m], sx[m], e[m]
    o = np.full((H, W), np.nan, np.float32), np.full((H, W), np.nan, np.float32), np.full((H, W), 1e9, np.float32); o[0][s], o[1][s], o[2][s] = qy, qx, d; return o
def take(y, x):   # the picture between its points
    y, x = np.clip(y, 0, H - 1.001), np.clip(x, 0, W - 1.001); a, b = y.astype(int), x.astype(int); u, w = (y - a)[:, None], (x - b)[:, None]; return (P[a, b] * (1 - w) + P[a, b + 1] * w) * (1 - u) + (P[a + 1, b] * (1 - w) + P[a + 1, b + 1] * w) * u
out = B.copy()
for i in range(3):
    a = grow(C[..., i] > .02, 2)
    if not a.any(): continue
    qy, qx, d = edge(a); band = a & (d <= DEEP); near = grow(a, OUT) & ~a; w = np.clip(blur(grow(a, OUT - 8).astype(np.float32), 5), 0, 1) * ~a; out += (P - out) * np.where(near, w, 0)[..., None]   # right beside it the picture itself
    vy, vx = np.where(band, qy - yy, 0), np.where(band, qx - xx, 0); k = blur(band.astype(np.float32), 5); vy, vx = blur(vy, 5) / np.maximum(k, 1e-3), blur(vx, 5) / np.maximum(k, 1e-3)   # a ragged edge doesn't make a ragged mirror
    y, x = np.nonzero(band); D = d[y, x]; ny, nx = vy[y, x], vx[y, x]; l = np.maximum(np.hypot(ny, nx), 1e-3); ny, nx = ny / l, nx / l; got = np.zeros(len(y), bool); X = np.zeros((len(y), 3), np.float32)
    if v in ROWS:
        k2 = blur(band.astype(np.float32), 14); wy, wx = blur(np.where(band, qy - yy, 0), 14)[y, x], blur(np.where(band, qx - xx, 0), 14)[y, x]; side = np.abs(wx) * 1.5 >= np.abs(wy); ey, ex = np.where(side, 0, np.sign(wy)), np.where(side, np.sign(wx), 0)
        for far in (DEEP + 6, 74, 104, 140):
            sy, sx = y + ey * far, x + ex * far; ok = (sy > 0) & (sx > 0) & (sy < H - 1) & (sx < W - 1); ok[ok] = ~a[sy[ok].astype(int), sx[ok].astype(int)]; m = ok & ~got; X[m] = take(sy[m], sx[m]); got |= m
    for far in (1, .6, .3, 0):   # mirrored; where that meets another thing, less deep
        r = D * (1 + far) + SKIP; sy, sx = y + ny * r, x + nx * r; ok = (sy > 0) & (sx > 0) & (sy < H - 1) & (sx < W - 1); ok[ok] = ~a[sy[ok].astype(int), sx[ok].astype(int)]; m = ok & ~got; X[m] = take(sy[m], sx[m]); got |= m
    F = out.copy(); F[y[got], x[got]] = X[got]; g = np.zeros((H, W), np.float32); g[y[got], x[got]] = np.clip((DEEP - D[got]) / 16, 0, 1); out += (F - out) * g[..., None]; print(f'{time.time() - t0:6.1f} s cut {i + 1}: {len(y)} points, {100 * got.mean():.0f} % mirrored', flush=True)
g = f'{T}/{v}-b.webp'; Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(g, 'WEBP', method=6, quality=78); print(v, 'behind', os.path.getsize(g) // 1024, 'KB', f'{time.time() - t0:.0f} s')
if len(sys.argv) > 3: Image.fromarray((np.clip(out, 0, 1) ** .7 * 255).astype(np.uint8)).save(sys.argv[3])
