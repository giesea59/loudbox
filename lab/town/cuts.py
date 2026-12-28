"""cuts.py <town folder> : what take.py cut too short in the nearer views, by hand: the stone edge of a roof that stayed behind while the roof came nearer, a drainpipe, a gap of four pixels between two things that stand together.
   Outlines in pixels of the view; red and green go up to the second silhouette (draw.js). After take.py, halo.py and merge.py, before behind.py. Running it again changes nothing."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
T = sys.argv[1]; ADD = {
  'near-oldtown': [[(150, 358), (190, 358), (192, 366), (201, 371), (265, 407), (340, 450), (409, 490), (415, 497), (415, 505), (400, 505), (388, 494), (300, 441), (200, 386), (168, 376)],   # the brick house: its roof's stone edge
    [(398, 500), (412, 500), (411, 560), (410, 620), (411, 656), (398, 656)], [(738, 776), (749, 776), (752, 822), (755, 862), (757, 950), (759, 1012), (738, 1012)]],   # its drainpipe; the right edge of the shed
  'near-fair': [[(1585, 850), (1600, 850), (1600, 1010), (1585, 1010)]] }   # between the glass tank and the target board
for v, L in ADD.items():
    f = f'{T}/{v}-c.webp'; im = Image.open(f).convert('RGB'); k = im.size[0] / 2688 * 4; m = Image.new('L', (im.size[0] * 4, im.size[1] * 4)); d = ImageDraw.Draw(m)
    for p in L: d.polygon([(x * k, y * k) for x, y in p], fill=255)
    a = np.asarray(im).copy(); q = np.asarray(m.resize(im.size, Image.BOX)); a[..., :2] = np.maximum(a[..., :2], q[..., None]); Image.fromarray(a).save(f, 'WEBP', lossless=True, method=6, exact=True); print(v, os.path.getsize(f) // 1024, 'KB')
