"""merge.py <view> <folder with the newly taken-in files> <picture of where something changed> <town folder> : puts the new masks, the light and what lies behind only where the picture changed; the rest of the view stays to the bit"""
import sys, os, io, subprocess, numpy as np
from PIL import Image
v, new, where, town = sys.argv[1:5]; g = Image.open(where).convert('L')
old = lambda s: Image.open(io.BytesIO(subprocess.run(['git', '-C', town, 'show', f'{os.environ.get("BASE", "HEAD")}:./{v}{s}.webp'], capture_output=True).stdout)).convert('RGB')
for s, kw in (('-b', dict(quality=int(os.environ.get('BQ', 80)))), ('-m', dict(lossless=True)), ('-g', dict(quality=88)), ('-s', dict(quality=80))):
    a, b = old(s), Image.open(f'{new}/{v}{s}.webp').convert('RGB'); m = np.asarray(g.resize(a.size, Image.BOX)).astype(np.float32) / 255
    for _ in range(3): p = np.pad(m, 1); m = np.maximum.reduce([p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
    m = (m > .02)[..., None] if s == '-m' else np.clip(m * 4, 0, 1)[..., None]; o = np.asarray(a) * (1 - m) + np.asarray(b) * m; f = f'{town}/{v}{s}.webp'; Image.fromarray((o + .5).astype(np.uint8)).save(f, 'WEBP', method=6, **kw); print(v + s, os.path.getsize(f) // 1024, 'KB')
import shutil; shutil.copy(f'{new}/{v}.webp', f'{town}/{v}.webp'); print(v, os.path.getsize(f'{town}/{v}.webp') // 1024, 'KB')
