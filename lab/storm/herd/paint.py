"""step 3: what the skin is made of, on the picture (the left half, the right one is its mirror): python paint.py [size] -> work/skin.npz: relief, shade, bare skin, horn, hair"""
import sys, os, numpy as np, body, mesh, shape
from body import ss
from multiprocessing import Pool
N = 1024; NH = 2048
B = body.build('cow'); F = lambda x, y, z: np.minimum(B.f(x, y, z, True), B.eyeball(np.abs(x), y, z)); L = np.load('work/levels.npz')
def raster(T, U, P, NN, n):
    """which point of the body lies under every dot"""
    pos = np.zeros((n, n, 3), np.float32); nor = np.zeros((n, n, 3), np.float32); has = np.zeros((n, n), bool); u = U * n - .5
    for t in range(len(T)):
        a, b, c = u[t]; x0, y0 = np.maximum(np.floor(u[t].min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(u[t].max(0)).astype(int), n - 1); d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); v = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d; k = (v >= -.02) & (w >= -.02) & (v + w <= 1.02)
        if not k.any(): continue
        v, w = v[k], w[k]; i, j = Y[k], X[k]; q = 1 - v - w; pos[i, j] = P[T[t, 0]] * q[:, None] + P[T[t, 1]] * v[:, None] + P[T[t, 2]] * w[:, None]; nor[i, j] = NN[T[t, 0]] * q[:, None] + NN[T[t, 1]] * v[:, None] + NN[T[t, 2]] * w[:, None]; has[i, j] = True
    return pos, nor, has
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def normals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for i in range(3): np.add.at(n, T[:, i], f)
    n[np.abs(P[:, 0]) < 1e-5, 0] = 0; return unit(n)
def head(P): return body.frame(body.COW['head_o'], body.COW['head_a'])(P[:, 0], P[:, 1], P[:, 2])
VOL = np.random.default_rng(5).random((96, 96, 96)).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(np.int32); f = (p - i).astype(np.float32); f = f * f * (3 - 2 * f); r = 0; m = i % 96; m2 = (m + 1) % 96
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + VOL[(m2 if a else m)[:, 0], (m2 if b else m)[:, 1], (m2 if c else m)[:, 2]] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return r
def fbm(p, n=3):
    r, a, s = 0, .5, 0
    for k in range(n): r = r + noise(p * 2**k + 13.7 * k) * a; s += a; a *= .5
    return r / s
def stuff(P):
    """bare skin (rose or dark), horn; the seat of eye, nostril and mouth"""
    x, y, z = P.T; t, u, v = head(P); H = ss(-.05, .0, t) * ss(.95, 1.05, y); ey = B.eye; mu = ss(.418, .440, t + .050 * (1 - (np.abs(u) / .085)**2) * ss(.0, -.03, v) - .30 * np.maximum(-.115 - v, 0) - .22 * np.maximum(np.abs(u) - .066, 0) + .006 * np.sin(x * 90)) * H; ed = np.linalg.norm((np.stack([u, t, v], 1) - np.array([ey[0] + .012, ey[1], ey[2]])) * (.6, 1, 1.25), axis=1); lid = ss(.044, .034, ed) * H
    e0, a1, a2, a3 = B.earf; q = np.stack([u, t, v], 1) - e0; a = q @ a1; b = q @ a2; c = q @ a3; inner = ss(.03, .06, a) * ss(.205, .165, a) * ss(-.034, -.022, c) * ss(.050, .026, np.abs(b)) * H * .7
    ud = B.udder(x, y, z); un = ss(.016, .004, ud) * ss(.71, .66, z) if hasattr(B, 'udder') else 0; seat = ss(.05, .02, np.hypot(x, z - 1.13)) * ss(-.80, -.83, y) * ss(-.888, -.872, y) * .8; bare = np.clip(np.maximum.reduce([mu, lid * .8, inner, un, seat]), 0, 1)
    hoof = ss(.086, .078, z); dew = ss(.024, .016, np.hypot(y - np.where(y > 0, .459, -.793), z - .115)); ball = B.eyeball(np.abs(x), y, z) < .0022; no = ss(.021, .012, np.linalg.norm((np.stack([np.abs(u), t, v], 1) - np.array([.066, .474, -.053])) * (.75, .55, 1), axis=1)) * H; mouth = ss(.0070, .0015, np.abs(v - body.MOUTH(u, t))) * .8 * ss(.345, .36, t) * H
    return bare, np.maximum.reduce([hoof, dew, no, mouth, ball * 1.0]), ball, mu
def flow(P, Nn):
    """which way the hair lies"""
    x, y, z = P.T; t, u, v = head(P); g = np.stack([x * .25, np.full(len(x), -1.0), -.55 - .9 * ss(1.25, .8, z)], 1); leg = ss(.72, .56, z)[:, None]; g = g * (1 - leg) + np.array([0, -.12, -1.0]) * leg; a = body.COW['head_a']; up = np.array([0, -np.cos(a), -np.sin(a)]); c = np.stack([u, t - .11, v * 0], 1); H = (ss(-.05, .02, t) * ss(.95, 1.05, y))[:, None]; hy = np.cos(a); hz = np.sin(a); rad = c[:, :1] * np.array([1, 0, 0]) + c[:, 1:2] * np.array([0, hy, hz]); hd = unit(rad) * .9 + np.array([0, -.1, -.55]); g = g * (1 - H) + hd * H
    w = np.stack([noise(P * 9 + k * 31.3) - .5 for k in range(3)], 1); w2 = np.stack([noise(P * 34 + k * 17.3) - .5 for k in range(3)], 1); g = unit(g) + w * .75 + w2 * .55; g = g - Nn * (g * Nn).sum(1)[:, None]; return unit(g)
def work(P0):
    P = mesh.onto(F, P0, 2, .008); n = unit(mesh.grad(F, P, .0012)); ao = 0
    for r, k in ((.012, .16), (.03, .24), (.08, .24), (.17, .20), (.32, .16)): q = P + n * r; ao = ao + k * np.clip(1 - np.minimum(F(q[:, 0], q[:, 1], q[:, 2]), 9) / r, 0, 1)
    return P, n, ao
def hair(a):
    P, Nn = a; g = flow(P, Nn); r = 0; s = 0
    for (cell, ln, k, am) in ((.0021, .026, 13, .62), (.0062, .050, 11, .38)):
        h = 0; w = 0
        for i in range(k): q = i / (k - 1); e = np.sin(np.pi * (.12 + .86 * q)); h = h + e * noise((P + g * ln * (q - .5)) / cell + 7 * am); w += e
        r = r + am * (h / w - .5) * np.sqrt(k) * .9
    return r.astype(np.float32)
def spread(img, has, n=10):
    """the edge of every island runs on a little, so that no seam shines through from afar"""
    img = img.copy(); has = has.copy()
    for _ in range(n):
        s = np.zeros_like(img); c = np.zeros(has.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): h = np.roll(has, (dy, dx), (0, 1)); s += np.roll(img, (dy, dx), (0, 1)) * (h[..., None] if img.ndim == 3 else h); c += h
        new = ~has & (c > 0); img[new] = (s / np.maximum(c, 1)[..., None] if img.ndim == 3 else s / np.maximum(c, 1))[new]; has |= new
    return img, has
if __name__ == '__main__':
    import time; t0 = time.time(); P, T, U = L['P0'], L['T0'], L['U0']; NN = normals(P, T); pool = Pool(9); jobs = lambda *a: [tuple(q[i:i + 12000] for q in a) if len(a) > 1 else a[0][i:i + 12000] for i in range(0, len(a[0]), 12000)]
    pos, nor, has = raster(T, U, P, NN, N); r = pool.map(work, jobs(pos[has].astype(float))); hp = np.concatenate([a[0] for a in r]); hn = np.concatenate([a[1] for a in r]); ao = np.concatenate([a[2] for a in r]); print('relief', has.sum(), round(time.time() - t0)); lo = unit(nor[has]); bare, horn, ball, mu = stuff(hp)
    d = np.clip(hn - lo, -1, 1); Dn = np.zeros((N, N, 3)); Dn[has] = d; Ms = np.zeros((N, N, 3)); Ms[has] = np.stack([1 - np.clip(ao * .95, 0, .95), bare, horn], 1); Dn, _ = spread(Dn, has); Ms, _ = spread(Ms, has)
    pos2, nor2, has2 = raster(T, U, P, NN, NH); h = np.concatenate(pool.map(hair, jobs(pos2[has2].astype(float), unit(nor2[has2]).astype(float)))); Hh = np.zeros((NH, NH)); Hh[has2] = np.clip(.5 + h * .62, 0, 1); Hh[~has2] = .5; Hh, _ = spread(np.where(has2, Hh, 0), has2, 8); Hh[~_] = .5; print('hair', h.std(), round(time.time() - t0)); np.savez_compressed('work/skin.npz', relief=Dn.astype(np.float32), mask=Ms.astype(np.float32), hair=Hh.astype(np.float32), has=has)
    from PIL import Image; s = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); o = Image.new('RGB', (2048, 1024)); o.paste(s(Dn * .5 + .5), (0, 0)); o.paste(s(Ms), (1024, 0)); o.save('work/skin.png'); s(Hh).save('work/hair.png')
