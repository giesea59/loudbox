# pack.py <id ...>: built/<id>.npz (light, as rig.py left it) -> built/<id>-a.webp (in the evening's light) -l.webp (its own lamps) -g.webp (its lamps on wall or ground) -u.webp (red: the white panel, green: how much evening light is left behind it, blue: what it covers) and built/<id>.json (how bright 255 is)
import sys, os, json
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)) + '/built/'
for i in sys.argv[1:]:
    sys.path.insert(0, H + '..'); from things import THINGS; T_ = THINGS[i]; z = np.load(H + i + '.npz'); inf = json.load(open(H + i + '.info.json')); J = dict(k=2); a = z['a']; al = np.clip(np.maximum(a[..., 3], z['l'][..., 3]) if 'l' in z else a[..., 3], 0, 1)
    def put(n, x, top):
        s = float(top); J[n] = round(s, 5); Image.fromarray((np.clip(x / s, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(H + f'{i}-{n}.webp', quality=92, method=6)
    put('a', a[..., :3], max(.02, np.percentile(a[..., :3].max(2)[al > .05], 99.9)))
    l = z['l'][..., :3]; put('l', l, min(3., max(.05, l.max()))) if 'l' in z else None
    u = np.zeros(a.shape[:2] + (3,), np.float32); u[..., 2] = al; u[..., 1] = 1
    if 'm' in z: u[..., 0] = np.clip(z['m'][..., 0], 0, 1)
    if 'g' in z: g = z['g'][..., :3]; put('g', g, min(6., max(.05, g.max())))
    if 'r' in z: r, r0 = z['r'][..., :3].mean(2), z['r0'][..., :3].mean(2); u[..., 1] = np.clip(np.where(r0 > 1e-5, r / np.maximum(r0, 1e-5), 1), 0, 1)
    if 'd' in z:   # how far the cloth's folds move the drawing, against a flat one (quad), 128 = not at all
        T = T_; bx, by, bw, bh = T['box']; q = np.array(inf.get('quad') or T['wall']['quad'], float); M, b = [], []
        for (x, y), (p, v) in zip(q, ((0, 0), (1, 0), (1, 1), (0, 1))): M += [[x, y, 1, 0, 0, 0, -p * x, -p * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [p, v]
        h = np.append(np.linalg.solve(M, b), 1).reshape(3, 3); d = z['d']; hh, ww = d.shape[:2]; X, Y = np.meshgrid(bx + (np.arange(ww) + .5) / 2, by + (np.arange(hh) + .5) / 2); w = h[2, 0] * X + h[2, 1] * Y + h[2, 2]; fl = np.stack([(h[0, 0] * X + h[0, 1] * Y + h[0, 2]) / w, (h[1, 0] * X + h[1, 1] * Y + h[1, 2]) / w], 2); on = d[..., 3] > .5; e = np.where(on[..., None], d[..., :2] - fl, 0)
        for _ in range(12):   # beyond the hem: go on with what is nearest, so that the edge has no holes
            s, c = np.zeros_like(e), np.zeros(on.shape)
            for a, r in ((0, 1), (0, -1), (1, 1), (1, -1)): s += np.roll(np.where(on[..., None], e, 0), r, a); c += np.roll(on, r, a)
            g = ~on & (c > 0); e[g] = s[g] / c[g][:, None]; on = on | g
        k = float(np.abs(e[on]).max()) * 1.02; J['d'] = round(k, 5); o = np.full(e.shape[:2] + (3,), 128, np.uint8); o[..., :2] = np.clip(e / k * 127 + 128, 0, 255); Image.fromarray(o).save(H + f'{i}-d.webp', lossless=True, method=6)
    if T_.get('sprite'):   # a thing that is laid over the picture as it is, shining by itself
        c = (a[..., :3] + l * T_['sprite'] * np.array([1., .80, .58])) / np.maximum(al, 1e-3)[..., None]; c = np.where(c > .62, .62 + .42 * (1 - np.exp(-(c - .62) / .42)), c); Image.fromarray((np.concatenate([np.clip(c, 0, 1) ** (1 / 2.2), al[..., None]], 2) * 255 + .5).astype(np.uint8)).save(H + f'{i}-s.webp', quality=92, method=6); bx, by = T_['box'][:2]; json.dump(dict(k=T_['K'], quad=[[round((x - bx) * T_['K']), round((y - by) * T_['K'])] for x, y in inf['quad']]), open(H + i + '.json', 'w')); [os.remove(H + f'{i}-{n}.webp') for n in 'alg' if os.path.exists(H + f'{i}-{n}.webp')]; print(i, 'sprite', c.shape); continue
    Image.fromarray((u * 255 + .5).astype(np.uint8)).save(H + f'{i}-u.webp', lossless=True, method=6); J.update({k: inf[k] for k in ('quad',) if k in inf}); J['k'] = T_.get('K', 2); json.dump(J, open(H + i + '.json', 'w')); print(i, J, {n: os.path.getsize(H + f'{i}-{n}.webp') for n in 'algu' if os.path.exists(H + f'{i}-{n}.webp')})
