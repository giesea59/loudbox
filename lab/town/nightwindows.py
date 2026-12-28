"""nightwindows.py <town folder> [picture to look at.png] : which lights of 1-town go out late at night (draw.js puts out what has a number under .5 in the blue of 1-town-m.webp). After take.py and halo.py.
   take.py gave such numbers to everything small and warm, lit cobbles, street lamps and the lines on the road too: those became gray patches at midnight. Here only real windows keep them: small, upright, brighter than
   the wall round them, and no light on that wall. Everything else burns all night. Running it again changes nothing."""
import sys, numpy as np
from PIL import Image
T = sys.argv[1] + '/1-town'; im = Image.open(T + '-m.webp').convert('RGB'); M = np.asarray(im).copy(); P = np.asarray(Image.open(T + '.webp').convert('RGB').resize(im.size, Image.BOX)).astype(np.float32); h, w = M.shape[:2]
la, num = M[..., 1], M[..., 2].astype(int); mx, warm, red = P.max(2), P[..., 0] - P[..., 2], P[..., 0] - P[..., 1]
low = (num > 1) & (num < 128); on = low & (la > 30); grow = lambda a: (lambda p: p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])(np.pad(a, 1))
RAIL = np.interp(np.arange(w) * 2, [0, 420, 800, 1200, 1467, 1766, 2100, 2688], [1262, 1190, 1116, 1042, 976, 918, 878, 800]) / 2 - 8   # the viaduct: the quay, the road, the ships and the fair in front of it burn all night
STAY = [(0, 400, 2688, 560), (1520, 590, 1740, 650), (975, 440, 1010, 470), (1345, 770, 1690, 895), (1325, 560, 1490, 605), (490, 500, 745, 612)]   # the lamps round the haunted house, the tower's tip, the arena, the river's red lanterns, the road along the cliff, first of all the houses and lamps on the hills: each is a dot of light, not a pane (pixels of the picture)
LAMPS = [(1143, 542), (1323, 598), (607, 638), (44, 712), (440, 697), (550, 706), (595, 703), (1931, 715), (1987, 708), (2621, 697), (249, 765), (260, 778), (642, 775), (872, 725), (1033, 766), (1042, 766), (1807, 725), (1877, 722), (1980, 746), (154, 832), (443, 780), (565, 788), (571, 796), (584, 787),
  (1337, 837), (2312, 830), (2407, 809), (2604, 784), (510, 891), (1706, 840), (567, 911), (1540, 905), (91, 984), (428, 977), (529, 1011), (718, 1009), (931, 982), (988, 1010), (283, 1040), (411, 1072), (501, 1029), (591, 1127)]   # looked at one by one: lamps in the mist, over a street, behind leaves, their glow on a wall
seen, keep, n = np.zeros((h, w), bool), np.zeros((h, w), bool), 0
for y, x in zip(*np.nonzero(on)):
    if seen[y, x]: continue
    st, pts, k = [(y, x)], [], num[y, x]; seen[y, x] = True
    while st:
        a, b = st.pop(); pts.append((a, b))
        for q in range(max(0, a - 1), min(h, a + 2)):
            for r in range(max(0, b - 1), min(w, b + 2)):
                if on[q, r] and not seen[q, r] and num[q, r] == k: seen[q, r] = True; st.append((q, r))
    c = np.array(pts); (y0, x0), (y1, x1) = c.min(0), c.max(0) + 1; Y0, Y1, X0, X1 = max(0, y0 - 6), min(h, y1 + 6), max(0, x0 - 6), min(w, x1 + 6); m = np.zeros((Y1 - Y0, X1 - X0), bool); m[c[:, 0] - Y0, c[:, 1] - X0] = True
    ring = grow(grow(grow(grow(m)))) & ~grow(grow(m)); dark = ring & (la[Y0:Y1, X0:X1] < 30); ring = dark if dark.sum() > 2 else ring; a, u = mx[Y0:Y1, X0:X1], warm[Y0:Y1, X0:X1]; bh, bw = y1 - y0, x1 - x0
    if not (2 <= len(c) <= 40 and bw <= 6 and bh <= 9 and bw <= bh * 1.6 + 1 and len(c) > .55 * bh * bw and a[m].mean() > 1.6 * np.median(a[ring]) and np.median(a[ring]) < 84 and np.percentile(a[ring], 85) < 112 and u[ring].mean() < 34 and red[Y0:Y1, X0:X1][m].mean() < 78): continue
    if y1 > RAIL[x0] or any(a0 < x0 * 2 < a1 and b0 < y0 * 2 < b1 for a0, b0, a1, b1 in STAY): continue
    if any(abs((x0 + x1) - a0) < 14 and abs((y0 + y1) - b0) < 18 for a0, b0 in LAMPS): continue
    n += 1; keep[Y0:Y1, X0:X1] |= (num[Y0:Y1, X0:X1] == k) & grow(grow(grow(grow(grow(m)))))
g = low & ~keep; M[..., 2][g] = np.clip(140 + num[g] * .9, 0, 255); Image.fromarray(M).save(T + '-m.webp', 'WEBP', lossless=True, method=6, exact=True); print(n, 'windows go out,', int(g.sum()), 'points burn on')
if len(sys.argv) > 2:
    p = np.asarray(Image.open(T + '.webp').convert('RGB')).copy(); b = np.repeat(np.repeat(keep & (la > 30), 2, 0), 2, 1); p[grow(b) & ~b] = (0, 255, 80); Image.fromarray(p).save(sys.argv[2])
