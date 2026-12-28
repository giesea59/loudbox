# rubs the small letters off the cars: every box is filled row by row from the paint left and right of it, with grain like the picture's own
import sys, numpy as np
from PIL import Image, ImageFilter
B=[(207,1202,228,1224),(251,1202,272,1224),(296,1209,314,1224),(339,1202,358,1224),(383,1202,403,1224),
   (755,1168,772,1181),(783,1168,800,1181),(813,1171,829,1181),(839,1168,855,1181),(865,1168,884,1181),
   (524,1109,540,1119),(616,1109,628,1119),(524,1123,540,1133),(612,1121,628,1131),
   (1539,1164,1589,1175),(1767,1165,1813,1176),(1856,1112,1875,1122),(1950,1110,1977,1121),
   (1174,1110,1194,1118),(1436,1109,1454,1117),(2181,1196,2209,1204),(2156,1218,2233,1229)]
RNG = np.random.default_rng(3)
def fill(a, x0, y0, x1, y1, grain=1.6):
    h, w = y1 - y0, x1 - x0; l = np.median(a[y0:y1, x0 - 6:x0], 1); r = np.median(a[y0:y1, x1:x1 + 6], 1); t = np.linspace(0, 1, w)[None, :, None]; f = l[:, None] * (1 - t) + r[:, None] * t
    n = np.asarray(Image.fromarray(np.uint8(RNG.normal(128, 40, (h, w)).clip(0, 255))).filter(ImageFilter.GaussianBlur(.7)), float) - 128; n = n / max(n.std(), 1) * grain
    m = np.minimum(np.minimum(np.arange(w) + 1, w - np.arange(w))[None, :] / 2, np.minimum(np.arange(h) + 1, h - np.arange(h))[:, None] / 2).clip(0, 1)[..., None]
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m) + (f + n[..., None]) * m
def clean(im, grain=1.6):
    a = np.asarray(im.convert('RGB'), float).copy()
    for b in B: fill(a, *b, grain)
    return Image.fromarray(np.uint8(np.clip(a + .5, 0, 255)))
if __name__ == '__main__': clean(Image.open(sys.argv[1])).save(sys.argv[2])
