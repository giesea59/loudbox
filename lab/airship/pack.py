# pack.py: python pack.py <folder of deck.py's pictures> <rooms folder>: the deck's maps as three small files. AVIF with full colour, because the channels are numbers, not colours
import sys, numpy as np
from PIL import Image
src, dst = sys.argv[1:3]; rd = lambda n: np.asarray(Image.open(f'{src}/{n}.png').convert('RGBA')).astype(np.float32) / 255
c, f, s, k, l = [rd(n) for n in ('colour', 'facing', 'smooth', 'sky', 'lamp')]; H, W = c.shape[:2]; cov = c[..., 3]
def fill(a):                                            # beyond the edge the picture goes on, so that nothing dark or bright bleeds in
    a = a.copy()
    for y in range(H - 2, -1, -1): m = cov[y] < .5; a[y][m] = a[y + 1][m]
    return a
un = lambda a: np.where(cov[..., None] > .02, a[..., :3] / np.maximum(cov[..., None], .02), 0)      # (Blender's pictures are multiplied by how solid they are)
col, nor, smo = fill(np.clip(c[..., :3], 0, 1)), fill(np.clip(f[..., :3], 0, 1)), fill(np.clip(s[..., :3], 0, 1)); ro, me = smo[..., 0], smo[..., 1] > .5
b = np.stack([nor[..., 0], nor[..., 2], np.where(me, .5 + .5 * np.clip(ro, 0, 1), .496 * np.clip(ro, 0, 1))], -1); g = np.stack([np.sqrt(np.clip(fill(k)[..., 0], 0, 1)), np.sqrt(np.clip(fill(l)[..., 0], 0, 1)), cov], -1)   # (light as its root: the dark gets more steps)
im = lambda a: Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8))
import os
for n, a, q, sz in (('deck', col, 74, None), ('deck-face', b, 80, None), ('deck-light', g, 82, None)):
    x = im(a); x.save(f'{dst}/airship-{n}.avif', quality=q, subsampling='4:4:4', speed=3); print(n, x.size, os.path.getsize(f'{dst}/airship-{n}.avif') // 1024, 'KB')
