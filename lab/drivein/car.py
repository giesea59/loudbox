# The friend's car at the drive-in, as the phone shows it (phone/lot*.jpg, lot-paint.webp): four photographs of the same car from the same place
# (plain silver; its paint magenta; the hazard lamps on; the lights on) become a picture and three layers that are laid over it.
#   python car.py <folder with car.jpeg, magenta.jpeg, hazard.jpeg, lights.jpeg> <phone folder> [preview folder]
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]; pre = sys.argv[3] if len(sys.argv) > 3 else None
W, H = 1240, 1540
load = lambda n: np.asarray(Image.open(f'{src}/{n}.jpeg').convert('RGB')).astype(np.float32) / 255
lin = lambda x: np.power(np.clip(x, 0, 1), 2.2); srgb = lambda x: np.power(np.clip(x, 0, 1), 1 / 2.2)
def blur(a, r):
    if a.ndim == 2: return np.asarray(Image.fromarray(a.astype(np.float32), 'F').filter(ImageFilter.GaussianBlur(r)))
    return np.dstack([blur(a[..., i], r) for i in range(a.shape[2])])
def small(a): return np.dstack([np.asarray(Image.fromarray(a[..., i].astype(np.float32), 'F').resize((W, H), Image.LANCZOS)) for i in range(a.shape[2])]) if a.ndim == 3 else np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((W, H), Image.LANCZOS))
def rub(a, x0, y0, x1, y1):   # letters on a car's lid: the rows above and below grow together, with the grain of the place beside them
    n = y1 - y0; t = np.linspace(0, 1, n)[:, None, None]; top, bot = a[y0 - 5:y0, x0:x1].mean(0), a[y1:y1 + 5, x0:x1].mean(0); fill = blur(top[None] * (1 - t) + bot[None] * t, 1.2)
    g = a[y0 - n - 6:y0 - 6, x0:x1]; g = g - blur(g, 2); m = np.ones((n, x1 - x0), np.float32); m[:, :3] *= np.array([.25, .5, .75]); m[:, -3:] *= np.array([.75, .5, .25]); a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m[..., None]) + (fill + g) * m[..., None]
base = load('car'); h, w, _ = base.shape
for box in ((108, 1209, 262, 1225), (374, 1146, 420, 1158), (1806, 1208, 1856, 1220)): rub(base, *box)
# where the screen is, as shares of the picture (for party-films.css)
lum = base.mean(2); row = lum[:, w // 2] > .96; ys = np.where(row)[0]; ys = ys[(ys > h * .1) & (ys < h * .5)]; xs = np.where(lum[(ys[0] + ys[-1]) // 2] > .96)[0]; print('screen: left %.2f%% top %.2f%% width %.2f%% height %.2f%%' % (xs[0] / w * 100, ys[0] / h * 100, (xs[-1] - xs[0] + 1) / w * 100, (ys[-1] - ys[0] + 1) / h * 100))
Image.fromarray((small(base).clip(0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/lot.jpg', quality=86, optimize=True, progressive=True)
# the paint: where the magenta picture is magenta and the silver one isn't
mg = load('magenta'); key = lambda a: (np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) / (a.max(2) + .06); k = key(mg) - key(base).clip(0); m = np.clip((k - .16) / .30, 0, 1); yy, xx = np.mgrid[0:h, 0:w]; m *= ((xx > w * .165) & (xx < w * .835) & (yy > h * .455) & (yy < h * .84)); m = blur(m, 1.1)
Y = (lin(base) * np.array([.2126, .7152, .0722])).sum(2); ref = np.percentile(Y[m > .9], 62); shine = np.clip(Y - ref * 1.55, 0, 1) * .85; D = np.clip((Y - shine) / ref, 0, 2.6); print('paint covers %.1f%%, mid light %.3f' % (m.mean() * 100, ref))
la = np.dstack([srgb(small(D) / 2.6), srgb(small(shine)), np.zeros((H, W)), small(m)]).clip(0, 1); la[la[..., 3] < .004] = 0
Image.fromarray((la * 255 + .5).astype(np.uint8), 'RGBA').save(f'{out}/lot-paint.webp', quality=92, alpha_quality=95, method=6, exact=False)
# lamps: what each adds to the silver picture, as a layer for "screen"; what the painter changed by accident is left out: only the lamp's own color, and only where it is really brighter
def lamp(name, tint, zone, lo=.012):
    a = load(name); add = (a - base) / (1 - base * .98); add = add * (add > 0); c = (add * np.array(tint)).sum(2) / sum(tint); keep = np.clip((blur(c, 5) - lo) / .03, 0, 1) * blur(zone.astype(np.float32), 26); add = add * keep[..., None]; soft = blur(add, 5); add = np.where((c > .12)[..., None], add, soft * .75 + add * .25); return small(add).clip(0, 1)
Z = lambda x0, y0, x1, y1: (xx > w * x0) & (xx < w * x1) & (yy > h * y0) & (yy < h * y1)
for name, tint, zone in (('hazard', (1, .6, .0), Z(.10, .60, .90, .99)), ('lights', (1, .7, .5), Z(.0, .44, 1, .99))):
    try: L = lamp(name, tint, zone)
    except FileNotFoundError: print('no', name); continue
    Image.fromarray((L * 255 + .5).astype(np.uint8)).save(f'{out}/lot-{name}.jpg', quality=84, optimize=True)
    if pre: b = small(base); Image.fromarray(((1 - (1 - b.clip(0, 1)) * (1 - L)) * 255 + .5).astype(np.uint8)).save(f'{pre}/pre-{name}.png')
if pre:   # as the page paints it (lotPaint in party-films.js)
    b = lin(small(base)); a = la[..., 3:4]
    for i, c in enumerate(('B3262E', 'E3B23C', '3B6FB6', 'EDE6D6', '3A3D44', '2E8C8A')):
        P = lin(np.array([int(c[j:j + 2], 16) for j in (0, 2, 4)]) / 255); p = np.minimum(1, P * lin(la[..., 0:1]) * 1.6 + lin(la[..., 1:2])); Image.fromarray((srgb(b * (1 - a) + p * a) * 255 + .5).astype(np.uint8)).save(f'{pre}/pre-paint{i}.png')
