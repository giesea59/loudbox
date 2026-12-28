"""skymasks.py <town folder> : where the sky ends in two nearer views (the red and the green of <view>-m.webp), after take.py, halo.py and merge.py. Running it again changes nothing.
   near-fair: take.py ended the sky where the sunset begins, so that at midnight an orange strip stayed behind the wheel. Here the sky goes down to the houses, the far shore and the trees, and the sunset isn't a lamp.
   near-downtown: the arena's beams and the haze round it shine through the edge of the sky; above it and below it they were made dark in two different ways, a torn line at midnight. Here they are one soft light from
   the stage up into the sky, and the hill behind them goes with the sky (a little less than whole: then it doesn't drift along with the clouds)."""
import sys, numpy as np
from PIL import Image, ImageFilter
T = sys.argv[1]; ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def read(v): P = Image.open(f'{T}/{v}.webp').convert('RGB'); m = Image.open(f'{T}/{v}-m.webp').convert('RGB'); L = np.asarray(P.filter(ImageFilter.GaussianBlur(1)).resize(m.size, Image.BOX)).astype(np.float32) / 255 @ np.float32([.3, .59, .11]); return np.asarray(m).copy(), L
def write(v, M): Image.fromarray(M).save(f'{T}/{v}-m.webp', 'WEBP', lossless=True, method=6, exact=True)
soft = lambda a, r: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

M, L = read('near-fair'); h, w = L.shape; yy = np.arange(h)[:, None] * 2; X = np.arange(w) * 2   # pixels of the picture
line = np.interp(X, [1320, 1331, 1332, 1383, 1384, 1417, 1418, 1441, 1442, 1451, 1452, 1469, 1470, 1735, 1760, 1800, 2040], [150, 150, 96, 96, 143, 143, 99, 99, 146, 146, 131, 131, 145, 145, 158, 163, 166])
for i, x in enumerate(X):
    if 1470 <= x < 1735 or x >= 2040:   # the painted edge itself: where the bright sky has ended for good
        d = L[62:92, i] < .36; line[i] = 124 + 2 * next((j for j in range(len(d) - 4) if d[j:j + 4].all()), 21)
at = X >= 1322; sky = np.clip((line[None] - yy) / 2 + .5, 0, 1); lo = (yy > 60) & (yy < 200) & at[None]; M[..., 0] = np.where(lo, sky * 255, M[..., 0]); M[..., 1] = np.where((yy < line[None] + 9) & (yy > 60) & at[None], 0, M[..., 1]); write('near-fair', M); print('near-fair: the sky ends at', int(line[at].min()), 'to', int(line[at].max()))

M, L = read('near-downtown'); h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w] * 2; box = ss(1600, 1660, xx) * ss(2090, 2030, xx); red = M[..., 0] / 255; green = M[..., 1] / 255
if .88 < red[210, 910] < .95: print('near-downtown: was done before'); sys.exit()
top = np.array([(np.nonzero(red[:, i] > .97)[0].max() if (red[:, i] > .97).any() else 0) for i in range(w)]) * 2; hill = yy > top[None] + 1   # everything under the last row of whole sky
def beside(on):   # how bright it is beside a beam: a low one of all points to the left and right, sky with sky and hill with hill
    A = np.where(on, L, 9)[150:240]; B = np.sort(np.stack([np.roll(A, k, 1) for k in range(-66, 67, 3)]), 0); n = (B < 8).sum(0); return np.take_along_axis(B, np.clip(n // 4, 0, 44)[None], 0)[0]
beam = np.zeros((h, w), np.float32)
for on in (hill, ~hill): b = beside(on); beam[150:240] = np.where(on[150:240], ss(.03, .20, L[150:240] - np.minimum(b, 1)), beam[150:240])   # how much brighter a beam is than what lies beside it: the same measure over the hill and in the sky
tall = lambda a, n, f: f(np.stack([np.roll(a, k, 0) for k in range(-(n // 2), n // 2 + 1)]), 0); beam = tall(tall(beam, 9, np.min), 9, np.max); beam = tall(tall(beam, 3, np.max), 3, np.min)   # a beam is long: what is thin and lies flat isn't one, and a gap at the hill's edge is closed
beam = soft(beam, .8); haze = ss(.17, .50, L) * ss(.55, .98, soft(hill.astype(np.float32), 6)) * ss(2000, 1900, xx); g = np.where(hill, np.maximum(np.maximum(haze, beam * ss(2040, 1980, xx)), np.where(yy > 440, green, 0)), beam); k = box * ss(300, 350, yy) * (yy < 462); green = np.where((np.abs(yy - top[None]) < 9) & (xx > 1960) & (xx < 2240), 0, green)
M[..., 1] = np.clip(green * (1 - k) + g * k, 0, 1) * 255; M[..., 0] = np.where(hill, np.maximum(red, box * ss(452, 424, yy) * .92), red) * 255; write('near-downtown', M); print('near-downtown: the beams go through')
