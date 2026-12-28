# plates.py <folder with the raw pictures> <out folder> : makes the drive-in's plates out of the photographs of the seat.
#   raw: seat.png (dusk, small letters rubbed out), and where there is one: lit.jpg (night, the screen shining white), night.jpg (night, the screen dark), tail.jpg (night, all rear lamps on)
#   Every one is laid on seat.png first (moved, stretched and bent until its edges fall on the same places). What is missing is worked out from the dusk picture for the time being.
import sys, os, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from letters import clean
rub = lambda x: np.asarray(clean(Image.fromarray(np.uint8(np.clip(x, 0, 1) * 255 + .5)), grain=.8), np.float32) / 255   # the small letters on the cars
RAW, OUT = sys.argv[1:3]; W, H = 2496, 1664; SX, SY, SW, SH = 516, 157, 1463, 822
def opened(n):
    for e in ('png', 'jpg', 'jpeg'):
        p = os.path.join(RAW, f'{n}.{e}')
        if os.path.exists(p): return Image.open(p).convert('RGB')
def white(im):   # where the shining screen stands in a picture
    g = np.asarray(im.convert('L'), float); h, w = g.shape; r = [np.where(g[int(h * k)] > 200)[0] for k in (.25, .35, .45)]; c = [np.where(g[:int(h * .62), int(w * k)] > 200)[0] for k in (.35, .5, .65)]
    return np.median([v[0] for v in r]), np.median([v[-1] + 1 for v in r]), np.median([v[0] for v in c]), np.median([v[-1] + 1 for v in c])
FIT = None
def load(n):   # laid roughly on the seat: the screen of the shining night picture tells how (the others come from the same machine in the same size)
    global FIT; im = opened(n)
    if im is None or n == 'seat': return im
    if FIT is None: l = opened('lit'); x0, x1, y0, y1 = white(l); FIT = (l.size, (x1 - x0) / SW, (y1 - y0) / SH, x0, y0); print('screen in the night picture', x0, x1, y0, y1)
    size, kx, ky, x0, y0 = FIT; im = im if im.size == size else im.resize(size, Image.LANCZOS); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); g = np.pad(np.asarray(im, np.float32), ((24, 24), (24, 24), (0, 0)), mode='reflect'); return Image.fromarray(np.uint8(np.clip(bilinear(g, (X + .5) * kx + x0 - SX * kx - .5 + 24, (Y + .5) * ky + y0 - SY * ky - .5 + 24) + .5, 0, 255)))   # past its edge the picture is mirrored
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
arr = lambda im: np.asarray(im, np.float32) / 255
def blur(x, r):   # a soft lens, rows and then columns
    n = int(np.ceil(r * 3)); k = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * r * r)); k /= k.sum(); x = np.asarray(x, np.float32)
    for ax in (0, 1):
        y = np.zeros_like(x); p = np.pad(x, [(n, n) if i == ax else (0, 0) for i in range(x.ndim)], mode='edge')
        for i, w in enumerate(k): y += np.float32(w) * np.take(p, range(i, i + x.shape[ax]), axis=ax)
        x = y
    return x
ss = lambda p, q, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - p) / (q - p), 0, 1))
dusk = arr(load('seat')); near = arr(Image.open(os.path.join(OUT, 'near.webp')).convert('RGB')); sky = ss(.2, .6, near[..., 1]); hood = near[..., 2]
def edges(x):
    g = np.log(blur(x.mean(2), 1.2) + .02); gx = np.gradient(g, axis=1); gy = np.gradient(g, axis=0); return gx, gy
def shift(a, b, mask, r=9):   # how far b must be moved to lie on a, by the best match of the edges in a tile; the light may be different, so only the size of an edge counts
    fa = np.fft.rfft2(a * mask); fb = np.fft.rfft2(b * mask); c = np.fft.irfft2(fa * np.conj(fb), s=a.shape); c = np.fft.fftshift(c); cy, cx = a.shape[0] // 2, a.shape[1] // 2; w = c[cy - r:cy + r + 1, cx - r:cx + r + 1]; i = np.unravel_index(w.argmax(), w.shape); return i[1] - r, i[0] - r, w.max() / (np.abs(w).mean() + 1e-9)
def lay(x, name):
    ga = np.hypot(*edges(dusk)); gb = np.hypot(*edges(x)); n = 256; pts = []; rep = []
    for y in range(0, H - n + 1, 176):
        for xx in range(0, W - n + 1, 176):
            if (sky[y:y + n, xx:xx + n] > .5).mean() > .6 or (xx > SX - 40 and xx + n < SX + SW + 40 and y > SY - 40 and y + n < SY + SH + 40): continue
            win = np.outer(np.hanning(n), np.hanning(n)); a = ga[y:y + n, xx:xx + n]; b = gb[y:y + n, xx:xx + n]; dx, dy, q = shift(a - a.mean(), b - b.mean(), win); 
            if q > 3.2 and abs(dx) < 9 and abs(dy) < 9: pts.append((xx + n / 2, y + n / 2, dx, dy)); rep.append(np.hypot(dx, dy))
    P = np.array(pts); print(name, 'tiles', len(P), 'median move', np.median(P[:, 2:], 0) if len(P) else None, 'largest', max(rep) if rep else None)
    if len(P) < 6: return x
    # a smooth field through the tiles that agree with their neighbors
    yy, xx = np.mgrid[0:H:16, 0:W:16].astype(np.float32); num = np.zeros(yy.shape + (2,)); den = np.zeros(yy.shape) + 1e-6; med = np.median(P[:, 2:], 0)
    for px, py, dx, dy in P:
        near_ = P[np.hypot(P[:, 0] - px, P[:, 1] - py) < 400]; m = np.median(near_[:, 2:], 0)
        if np.hypot(dx - m[0], dy - m[1]) > 3: continue
        w = np.exp(-((xx - px) ** 2 + (yy - py) ** 2) / (2 * 150 ** 2)); num += w[..., None] * np.array([dx, dy]); den += w
    F = (num + 1e-3 * med) / (den[..., None] + 1e-3); fx = arr32(F[..., 0]); fy = arr32(F[..., 1]); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); return sample(x, X - fx, Y - fy)
def arr32(f): return np.asarray(Image.fromarray(np.float32(f), 'F').resize((W, H), Image.BICUBIC))
def sample(x, X, Y): return bilinear(x, X, Y)
def bilinear(x, X, Y):
    X = np.clip(X, 0, x.shape[1] - 1.001); Y = np.clip(Y, 0, x.shape[0] - 1.001); x0 = X.astype(int); y0 = Y.astype(int); fx = (X - x0)[..., None]; fy = (Y - y0)[..., None]; return (x[y0, x0] * (1 - fx) + x[y0, x0 + 1] * fx) * (1 - fy) + (x[y0 + 1, x0] * (1 - fx) + x[y0 + 1, x0 + 1] * fx) * fy
def screen(x, v):   # nothing of the white screen stays, not even a fringe: the frame's inner edge runs on for two dots
    x = x.copy(); r = 3; x[SY - r:SY + SH + r, SX - r:SX + SW + r] = v; return x
def save(x, n, q=90, lossless=False): p = os.path.join(OUT, n + '.webp'); Image.fromarray(np.uint8(np.clip(x, 0, 1) * 255 + .5)).save(p, quality=q, method=6, lossless=lossless, use_sharp_yuv=True); print(n, os.path.getsize(p))
frame = dusk[SY - 14:SY - 6, SX:SX + SW].mean((0, 1)); save(screen(dusk, frame), 'dusk', 95)
def rim(x, n=11):   # the night pictures are a few dots narrower: their edges are made out of the dusk picture in the light of the dots beside them
    x = x.copy(); g = blur(x, 3) / np.maximum(blur(D, 3), 1e-4)
    for a, b in ((slice(0, n), slice(n + 6, n + 14)), (slice(W - n, W), slice(W - n - 14, W - n - 6))): x[:, a] = D[:, a] * np.minimum(np.median(g[:, b], 1), 3)[:, None]
    return x
D = lin(dusk); nr, lr, tr = load('night'), load('lit'), load('tail'); rng = np.random.default_rng(5)
if nr is not None: N = rim(lin(rub(lay(arr(nr), 'night'))))
else:
    y = D.mean(2, keepdims=True); N = (D * .35 + y * .65) * np.array([.030, .040, .062]); N = np.where(sky[..., None] > .02, N * (1 - sky[..., None]) + sky[..., None] * np.array([.0022, .0036, .0085]) * (1 + 1.6 * np.linspace(0, 1, H)[:, None, None]), N)
    s = np.zeros((H, W)); k = rng.integers(0, H * W, 5200); s.flat[k] = rng.pareto(1.6, 5200).clip(0, 14) * .035; s = blur(s, .75) * 4; N += (s * sky)[..., None] * np.array([.85, .92, 1])
if nr is not None:   # the night sky: the compression left little squares in its dark; it is made anew out of its own large tones and its own stars
    m = (sky > .98).astype(np.float32); small = lambda x, k=8: x[:H // k * k, :W // k * k].reshape(H // k, k, W // k, k, -1).mean((1, 3)); M = small(m); y = N.mean(2); sm = small(np.minimum(N, np.percentile(N[m > .5], 97, axis=0)) * m[..., None]); base = blur(sm, 7) / np.maximum(blur(M, 7), 1e-3)
    base = np.dstack([arr32(base[..., i]) for i in range(3)]); soft_ = blur(y, 6); star = np.maximum(y - soft_ * 1.55 - .004, 0); star = star * (star > .0025); S = N / np.maximum(y, 1e-5)[..., None] * star[..., None] * 1.25; k = ss(.75, 1, sky)[..., None]; N = N * (1 - k) + (base + S) * k
if lr is not None:
    B = rim(lin(rub(lay(arr(lr), 'lit')))); L = np.maximum(B - N * .5, 0); L *= (1 - sky)[..., None]
else:
    y = D.mean(2); L = np.dstack([D[..., 0] * .8, D[..., 1] * .95, D[..., 2] * 1.1]) * (.25 + 1.0 * ss(.12, .5, y))[..., None] * (1 - sky)[..., None]
if tr is not None: T = np.maximum(rim(lin(rub(lay(arr(tr), 'tail')))) - N, 0); T *= (1 - sky)[..., None]
else: T = np.zeros_like(N)
save(screen(enc(N), .05), 'night', 97); save(screen(enc(L), 0), 'lit', 95); save(screen(enc(T), 0), 'tail', 92)
