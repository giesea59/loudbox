# tex.py: the asphalt of the new streets (town/roam/asphalt.webp, -n, -h): crushed stone in tar, 2.4 m wide, worn; drawn from numbers. It comes round again without a seam.
# Also writes city/means.json: the middle colour (linear) of every surface, for the light tracer.       python share/roam/city/tex.py
import json, os
import numpy as np
from PIL import Image
H_ = os.path.dirname(os.path.abspath(__file__)); T = os.path.join(H_, '../../../town/roam/'); N = 1024; rng = np.random.default_rng(9)
def wrap(a): return (a + .5) % 1 - .5
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); xx = (xx + .5) / N; yy = (yy + .5) / N
def stones(n, seed):       # Worley: the nearest and second nearest middle and which one
    r = np.random.default_rng(seed); px = (np.arange(n)[None, :] + r.random((n, n))) / n; py = (np.arange(n)[:, None] + r.random((n, n))) / n; ci = (xx * n).astype(int); cj = (yy * n).astype(int); a = np.full((N, N), 9., np.float32); b = a.copy(); w = np.zeros((N, N), int)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            i = (ci + di) % n; j = (cj + dj) % n; d = np.hypot(wrap(px[j, i] - xx), wrap(py[j, i] - yy)) * n; m = d < a; b = np.where(m, a, np.minimum(b, d)); w = np.where(m, j * n + i, w); a = np.where(m, d, a)
    return a, b, r.random(n * n)[w], r.random(n * n)[w]
def soft(k, seed):         # clouds
    f = np.fft.fftfreq(N) * N; R = np.hypot(*np.meshgrid(f, f)); s = np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * np.exp(-(R / k) ** 2) * (R > 0); a = np.fft.ifft2(s).real; return a / a.std()
a, b, k, k2 = stones(230, 1); a2, b2, q, q2 = stones(110, 2); edge = np.clip((b - a) * 2.6, 0, 1); edge2 = np.clip((b2 - a2) * 3.2, 0, 1); big = (q > .70)
h = np.where(big, edge2 ** .6 * (.72 + .28 * q2), edge ** .7 * (.40 + .42 * k)); worn = np.clip(.5 + .22 * soft(5, 3), 0, 1); h = h * (.72 + .28 * worn)
tone = np.where(big, .72 + .50 * q2, .66 + .44 * k2); fine = np.clip(1 + .10 * soft(300, 7), .7, 1.3); lum = (.30 + .70 * np.clip(h * 1.35, 0, 1)) * tone * fine * (1 + .05 * soft(8, 8)); warm = np.where(big, q - .85, k - .5)[..., None] * np.array([.16, .02, -.16]); col = lum[..., None] * (1 + warm); col = col / col.reshape(-1, 3).mean(0) * .42; col = np.clip(col, .02, 1)
Image.fromarray((np.clip(col, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(T + 'asphalt.webp', quality=82, method=6)
# rows run downwards, v upwards: the picture is turned over when it is read
hm = h * .0045; s = 2.4 / N; gx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) / (2 * s); gy = -(np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) / (2 * s); l = np.sqrt(1 + gx * gx + gy * gy); rough = np.clip(.80 + .10 * (1 - h) - .16 * worn * (h > .6), .3, 1)
Image.fromarray((np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, rough], -1) * 255 + .5).clip(0, 255).astype(np.uint8)).save(T + 'asphalt-n.webp', quality=88, method=6)
hh = np.clip(h * .55 + .30 + .07 * soft(4, 11), 0, 1); Image.fromarray((np.repeat(hh[..., None], 3, -1) * 255).astype(np.uint8)).save(T + 'asphalt-h.webp', quality=80, method=6)
M = {}
for n in ['brick', 'setts', 'slab', 'plaster', 'paint', 'wood', 'metal', 'tile', 'cloth', 'asphalt']: M[n] = [round(float(v), 4) for v in ((np.asarray(Image.open(T + n + '.webp').convert('RGB').resize((256, 256))) / 255.) ** 2.2).reshape(-1, 3).mean(0)]
json.dump(M, open(os.path.join(H_, 'means.json'), 'w')); print(M, [os.path.getsize(T + f) for f in ('asphalt.webp', 'asphalt-n.webp', 'asphalt-h.webp')])

