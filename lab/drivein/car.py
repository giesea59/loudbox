# The friend's car at the drive-in, as the phone shows it (phone/lot.jpg, lot-paint.webp, lot-hazard.jpg, lot-lights.jpg): one photograph of a plain
# silver car from behind becomes a picture and three layers that are laid over it. The paint is a map of where the paint is and how much light falls on
# it. The lamps aren't painted glows: each layer is the photograph lit once more, every stone and board as bright as its own surface sends light back.
#   python car.py <car.jpeg, 1856x2304> <phone folder> [preview folder]
import sys, numpy as np
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; pre = sys.argv[3] if len(sys.argv) > 3 else None; W, H = 1240, 1540
lin = lambda x: np.power(np.clip(x, 0, 1), 2.2); srgb = lambda x: np.power(np.clip(x, 0, 1), 1 / 2.2)
F = lambda a: Image.fromarray(a.astype(np.float32), 'F')
def blur(a, r):   # a soft lens: along the rows, then along the columns; wide ones on a smaller picture
    if a.ndim == 3: return np.dstack([blur(a[..., i], r) for i in range(a.shape[2])])
    a = a.astype(np.float32); hh, ww = a.shape
    if r > 9 and min(hh, ww) > 200: q = int(r // 4); s = np.asarray(F(a).resize((max(8, ww // q), max(8, hh // q)), Image.BOX)); return np.asarray(F(blur(s, r / q)).resize((ww, hh), Image.BICUBIC))
    n = max(1, int(np.ceil(r * 3))); k = np.exp(-.5 * (np.arange(-n, n + 1) / r) ** 2); k = (k / k.sum()).astype(np.float32)
    for axis in (0, 1): p = np.pad(a, [(n, n) if i == axis else (0, 0) for i in (0, 1)], mode='edge'); a = sum(v * np.take(p, np.arange(a.shape[axis]) + i, axis) for i, v in enumerate(k))
    return a
def small(a): return np.asarray(F(a).resize((W, H), Image.LANCZOS)) if a.ndim == 2 else np.dstack([small(a[..., i]) for i in range(a.shape[2])])
def rub(a, x0, y0, x1, y1, only_below=False):   # letters on a car's lid: the rows above and below grow together, with the grain of the place beside them
    n = y1 - y0; t = np.linspace(0, 1, n)[:, None, None]; top, bot = a[y0 - 5:y0, x0:x1].mean(0), a[y1:y1 + 5, x0:x1].mean(0); fill = blur(top[None] * (1 - t) * (not only_below) + bot[None] * (1 if only_below else t), 1.2)
    g = a[y0 - n - 6:y0 - 6, x0:x1]; g = g - blur(g, 2); m = np.ones((n, x1 - x0), np.float32); m[:, :3] *= np.array([.25, .5, .75]); m[:, -3:] *= np.array([.75, .5, .25]); a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m[..., None]) + (fill + g) * m[..., None]
base = np.array(Image.open(src).convert('RGB')).astype(np.float32) / 255; h, w, _ = base.shape; MID = 927.6
for box in ((108, 1209, 262, 1225), (372, 1147, 422, 1157, True), (1806, 1208, 1856, 1220)): rub(base, *box)
lum = base.mean(2); ys = np.where(lum[:, w // 2] > .96)[0]; ys = ys[(ys > h * .1) & (ys < h * .5)]; xs = np.where(lum[(ys[0] + ys[-1]) // 2] > .96)[0]; print('screen: left %.2f%% top %.2f%% width %.2f%% height %.2f%%' % (xs[0] / w * 100, ys[0] / h * 100, (xs[-1] - xs[0] + 1) / w * 100, (ys[-1] - ys[0] + 1) / h * 100))
Image.fromarray((small(base).clip(0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/lot.jpg', quality=86, optimize=True, progressive=True)
B = lin(base); Y = (B * np.array([.2126, .7152, .0722])).sum(2); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); ax = np.abs(xx - MID)   # the car is the same left and right

# ---------- where the paint is ----------
S = 3
def shape(draw):   # drawn three times as large, for soft edges
    i = Image.new('L', (w * S, h * S), 0); d = ImageDraw.Draw(i); draw(d); return np.asarray(i.resize((w, h), Image.BOX)).astype(np.float32) / 255
both = lambda p: [[(x * S, y * S) for x, y in p], [((2 * MID - x) * S, y * S) for x, y in p]]
def fill(d, p, v=255):
    for q in both(p): d.polygon(q, fill=v)
ROOF = [(570, 1158), (577, 1143), (588, 1127), (601, 1113), (615, 1103), (631, 1094), (650, 1088), (680, 1082), (715, 1077), (760, 1073), (810, 1070), (860, 1068.6), (928, 1068), (995, 1068.6), (1045, 1070), (1095, 1073), (1140, 1077), (1175, 1082), (1205, 1088), (1224, 1094), (1240, 1101), (1254, 1109), (1267, 1119), (1277, 1130), (1285, 1143), (1291, 1156), (1297, 1172), (1294, 1176),
        (1289, 1168), (1278, 1160), (1262, 1152), (1240, 1144), (1215, 1138.5), (1193, 1138.5), (1155, 1133), (1105, 1128.5), (1055, 1125), (1015, 1123.5), (975, 1122), (928, 1121.5), (880, 1122), (840, 1123.5), (800, 1125), (750, 1128.5), (700, 1133), (662, 1138.5), (632, 1145), (606, 1154), (586, 1163.5), (570, 1172), (566, 1170)]
BODY = [(497, 1361), (506, 1368), (530, 1371.5), (600, 1369.5), (680, 1366.5), (800, 1363.5), (928, 1361.5), (1055, 1363.5), (1175, 1366.5), (1255, 1369.5), (1325, 1371.5), (1346, 1368), (1358, 1360), (1364, 1354), (1371, 1364), (1388, 1380), (1405, 1395), (1420, 1411), (1438, 1433), (1455, 1461), (1470, 1487), (1484, 1514), (1494, 1539), (1500, 1559), (1505, 1579), (1510.5, 1600), (1513.5, 1625), (1514.5, 1650), (1513.5, 1675), (1510.5, 1700), (1505.5, 1725), (1500, 1746), (1497, 1756), (1491, 1766), (1475, 1771.5), (1425, 1773),
        (1295, 1773), (1155, 1771.5), (928, 1770.5), (700, 1771.5), (560, 1773), (430, 1773.5), (378, 1770.5), (366, 1765), (361, 1757), (357, 1748), (352, 1733), (347.5, 1714), (343.5, 1690), (342.5, 1660), (344, 1630), (348, 1600), (353, 1575), (360, 1550), (373, 1520), (389, 1490), (409, 1458), (429, 1429.5), (449, 1401.5), (469, 1382.5), (487, 1367)]
SKIRT = [(381, 1838.5), (430, 1840), (700, 1843), (928, 1844), (1155, 1843), (1425, 1840.5), (1475, 1839.5), (1465, 1850), (1454, 1861), (1446, 1869), (1415, 1875), (1295, 1884), (1105, 1890), (928, 1891), (750, 1890), (560, 1884), (440, 1876), (418, 1870), (403, 1860), (391, 1849)]
def full(d, p, v=255): d.polygon([(x * S, y * S) for x, y in p], fill=v)
def paint(d):
    full(d, ROOF); full(d, BODY); full(d, SKIRT)
    for cx, cy, r in ((424.500, 1670.500, 63.500), (547, 1670, 34), (550.500, 1669, 35)):
        for x in (cx, 2 * MID - cx): d.ellipse([(x - r) * S, (cy - r) * S, (x + r) * S, (cy + r) * S], fill=0)
    d.ellipse([(MID - 14.500) * S, 1519.500 * S, (MID + 14.500) * S, 1540 * S], fill=0); d.rounded_rectangle([782 * S, 1620.500 * S, 1075 * S, 1729 * S], radius=9 * S, fill=0)
m = blur(shape(paint), .8); ref = np.percentile(Y[(m > .9) & (yy > 1380) & (yy < 1600)], 60); shine = np.clip(Y - ref * 1.9, 0, 1) * .5; D = np.clip((Y - shine) / ref, 0, 2.6); print('mid light %.3f' % ref)
la = np.dstack([srgb(small(D) / 2.6), srgb(small(shine)), np.zeros((H, W)), small(m)]).clip(0, 1); la[la[..., 3] < .004] = 0
Image.fromarray((la * 255 + .5).astype(np.uint8)).save(f'{out}/lot-paint.webp', quality=92, alpha_quality=95, method=6)

# the whole car cut out, for the small ones on the PC
CUT = [[(492, 1358), (500, 1330), (549, 1205), (566, 1150), (580, 1130), (592, 1117), (601, 1113), (928, 1068), (1267, 1118), (1285, 1126), (1297, 1145), (1306, 1166), (1331, 1236), (1356, 1306), (1367, 1346), (1372, 1365)],
       [(357, 1744), (345, 1757), (333, 1775), (322, 1791), (321, 1802), (332, 1816), (352, 1829), (381, 1839), (928, 1848), (1475, 1840), (1506, 1830), (1523, 1818), (1534, 1804), (1535, 1793), (1526, 1780), (1515, 1764), (1503, 1748), (928, 1700)],
       [(421, 1860), (421, 1938), (440, 1964), (470, 1972), (545, 1968), (566, 1950), (567, 1870)], [(1302, 1870), (1303, 1950), (1322, 1968), (1395, 1972), (1428, 1964), (1445, 1938), (1446, 1860)]]
cut = blur(shape(lambda d: [full(d, p) for p in [ROOF, BODY, SKIRT] + CUT]), .9); c8 = (small(cut).clip(0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(np.dstack([np.zeros_like(c8)] * 3 + [c8])).save(f'{out}/lot-cut.webp', quality=60, alpha_quality=90, method=6)

# ---------- the lamps ----------
near = blur(Y, 34) + .004; skin = np.clip(Y / near, 0, 3)[..., None]; tone = np.clip(B / (B.max(2, keepdims=True) + .01), .35, 1); give = skin * tone   # how much of a light every spot sends back, and in which color
disc = lambda cx, cy, r, soft=2.: np.clip((r - np.hypot(ax - (MID - cx), yy - cy)) / soft + .5, 0, 1)
ell = lambda cx, cy, rx, ry: np.exp(-(((ax - (MID - cx)) / rx) ** 2 + ((yy - cy) / ry) ** 2)); step = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
ground = step(yy, 1838, 1905) * (1 - blur(shape(lambda d: (full(d, BODY), full(d, SKIRT), fill(d, [(408, 1868), (560, 1880), (560, 1968), (430, 1968)]))), 3))   # the gravel behind the car
def layer(add): out_ = srgb(B + add); s = base; return np.clip((out_ - s) / (1 - s * .985), 0, 1)
col = lambda *c: np.array(c, np.float32)
def lamp(cx, cy, r, color, hot, power, spill, pool, mirror):
    d = np.hypot(ax - (MID - cx), yy - cy); lens = disc(cx, cy, r); inside = np.clip(1 - d / r, 0, 1); glass = np.clip(Y / (blur(Y * lens, 9) / (blur(lens, 9) + .01) + .002), .45, 1.9)[..., None]
    a = lens[..., None] * glass * (color * (.55 + .5 * inside[..., None]) + hot * (inside[..., None] ** 1.6)) * power
    around = (1 - lens) * m * (r / np.maximum(d, r)) ** 2.6 * spill; a = a + around[..., None] * give * color * .5
    mx, my, mr, mh = mirror; a = a + (ell(mx, my, mr, mh) * 1.5 * power * .55 + ell(mx, my + 14, mr * 1.5, 16) * .16 * spill)[..., None] * color * np.clip(give, .4, 1.4) * step(yy, 1772, 1779)[..., None]
    a = a + (ground * pool * (ell(cx - 14, 1985, 250, 105) + .45 * ell(cx, 1925, 150, 46)))[..., None] * give * color
    v = a.max(2); return a + blur(a, 13) * .10 + blur(a, 46) * .05   # (what a lens makes of a bright spot, no more)
AMBER, RED = col(1, .40, .035), col(1, .035, .02)
hazard = lamp(548, 1670, 31, AMBER, col(.7, .75, .30), 1.05, .55, .115, (556, 1790, 25, 5))
tail = lamp(420.500, 1674, 20, RED, col(.45, .16, .10), .95, .0, .040, (446, 1791.500, 50, 4)) + (disc(424.500, 1670.500, 60) * step(yy, 1674, 1682) * .16)[..., None] * RED * np.clip(skin, .5, 1.5)
# the headlights are on the far side: what they light is ahead of the car, the gravel and the timber under the screen, seen beside the car and through its windows
car = blur(shape(lambda d: (full(d, ROOF), full(d, BODY), fill(d, [(492, 1360), (500, 1330), (570, 1150), (600, 1112), (929, 1068), (929, 1370)]))), 1.2)
glass = blur(shape(lambda d: fill(d, [(520, 1352), (560, 1200), (585, 1172), (640, 1152), (929, 1139), (929, 1345)])), 1.5); wide = blur(B, 2.2); dirt = step(wide[..., 0] - wide[..., 2] * .92, .004, .016) * step(wide.mean(2), .022, .040)
through = glass * dirt * step(yy, 1146, 1156) * (1 - step(yy, 1236, 1252)); timber = shape(lambda d: fill(d, [(578, 1056), (929, 1056), (929, 1136), (578, 1136)])) * (1 - car)
beside = (1 - car) * step(yy, 1150, 1166) * step(ax, 0, 1) * (1 - step(ax, 470, 640)) * (1 - step(yy, 1215, 1330))
HEAD = col(1, .86, .62); beam = ell(770, 1175, 210, 70) + .5 * ell(928, 1190, 420, 90)
front = (timber * (.10 + .55 * ell(752, 1118, 150, 60)) * .55 + through * beam * .62 + beside * (.55 * ell(700, 1185, 330, 62)) * .8)[..., None] * give * HEAD * .72
for name, a in (('hazard', hazard), ('lights', tail + front)):
    L = small(layer(a)).clip(0, 1); Image.fromarray((L * 255 + .5).astype(np.uint8)).save(f'{out}/lot-{name}.jpg', quality=88, optimize=True)
    if pre: Image.fromarray(((1 - (1 - small(base).clip(0, 1)) * (1 - L)) * 255 + .5).astype(np.uint8)).save(f'{pre}/pre-{name}.png')
if pre:   # as the page paints it (lotPaint in party-films.js)
    b = lin(small(base)); a = la[..., 3:4]
    for i, c in enumerate(('B3262E', 'E3B23C', '3B6FB6', 'EDE6D6', '3A3D44', '2E8C8A')):
        P = lin(np.array([int(c[j:j + 2], 16) for j in (0, 2, 4)]) / 255); p = np.minimum(1, P * lin(la[..., 0:1]) * 1.6 + lin(la[..., 1:2])); Image.fromarray((srgb(b * (1 - a) + p * a) * 255 + .5).astype(np.uint8)).save(f'{pre}/pre-paint{i}.png')
