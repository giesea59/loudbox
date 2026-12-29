"""The kit's faces -> a place for every face on the map of light. Faces of one piece (kit.py: ch) lie together, however many they are; the rest have a small piece each."""
import numpy as np, sys, os, json, pickle, hashlib, glob
H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); from kit import MATS
W = 4096; ST = bool(os.environ.get('STREET'))   # STREET=1: the street beyond the arch instead of the lane
SH = [(-9.6, -4.2, .05, 8.55), (-7.9, -4.2, 8.65, 15.15), (4.2, 9.2, .05, 8.35), (4.2, 8.2, 8.45, 15.95), (4.2, 8.6, 16.7, 24.35)]
if ST:
    SH = []; u_ = 0.
    for w_ in (6.4, 7.2, 6.2, 6.6, 6.8): SH.append((16.6 - u_ - w_ + .03, 16.6 - u_ - .03, -25.6, -20.52)); u_ += w_
AWAY = 200.   # the tram is lit by itself, far from everything: its own lamps and the sky; what the street adds is worked out as it goes
class Built: pass
def build(fresh=False):
    """the faces and the lamps; kept in outs/built.pkl as long as no script changes"""
    out = H_ + ('/outs' if ST else '/out'); os.makedirs(out, exist_ok=True); f = out + '/built.pkl'; key = hashlib.md5(b''.join(open(p, 'rb').read() for p in sorted(glob.glob(H_ + '/*.py')) if os.path.basename(p) in ('kit.py', 'lane.py', 'rooms.py', 'wear.py', 'street.py', 'homes.py', 'wares.py', 'orpheum.py', 'tram.py', 'lived.py')) + open(H_ + ('/tex/pics2.json' if ST else '/tex/pics.json'), 'rb').read()).hexdigest()
    if not fresh and os.path.exists(f):
        k, F, L, nc, odd, lv = pickle.load(open(f, 'rb'))
        if k == key or os.environ.get('KEEP'): import lane; [setattr(lane, a, b) for a, b in lv.items()]; K = Built(); K.F, K.nc, K.odd = F, nc, odd; return K, L
    import lane, street
    if not ST: K, L = lane.build()
    else: K, L = street.build(); K.F = [((f_[0] + np.array([AWAY, 0, 0]), *f_[1:]) if f_[6].startswith('tram') else f_) for f_ in K.F]
    pickle.dump((key, K.F, L, K.nc, K.odd, {a: getattr(lane, a) for a in ('H', 'SWING', 'HANG', 'FAN', 'DRUM', 'TRACK', 'VU', 'COVER')}), open(f, 'wb'), 4); return K, L
def moving(g): return g.startswith('train')
def zone(c):
    for i, (x0, x1, y0, y1) in enumerate(SH):
        if x0 < c[0] < x1 and y0 < c[1] < y1 and c[2] < 3.62: return f'shop{i}'
    if c[0] > 100: return 'tram'
    if ST: return 'rooms' if (c[1] < -20.76 or c[1] > -8.24 and not (4.4 > abs(c[0]) and c[2] < 3.6)) and c[2] > 0 and abs(c[0]) < 26.6 and c[2] < 11 else 'lane'
    if c[1] < -9.02: return 'crown'
    return 'rooms' if (abs(c[0]) > 4.36 or c[1] > 26.36) and c[2] > 0 and c[1] > -.3 else 'lane'
def dens(f, D):   # dots of light to a metre
    c = f[0].mean(0); x, y, z = c; m = MATS[f[4]]; inside = abs(x) > 4.32 or y < -.3 or y > 26.4; k = .6 if m == 'steel' else 1.
    if m in ('glow', 'glass', 'shade'): return 0
    if x > 100: return D * .85 * k
    if ST:
        if x > 29.6: return D * (.42 if z < 5 else .28) * k
        if x < -28.2: return D * (.62 if z < 3.6 else .45) * k
        if y < -20.72 or y > -8.28: return D * (.70 if z < 3.7 and y < -20 else .52 if z < 3.7 else .36) * k
        return D * (.85 if z < 4.3 else .50 if z < 10.6 else .32) * k
    if y < -9.02: return D * .22 * k
    if not inside: return D * (1. if z < 4.3 else .55) * k
    return D * (.30 if z > 4.1 else .62) * k
def charts(F, D=60.):
    """per face: u, v of its corners on the map for baking and for drawing (middles of dots); the height of the map; the pieces: [x, y, w, h, [faces], turned]; where the finest rows begin"""
    n = len(F); own = {}; P = []
    for i, f in enumerate(F):
        d = dens(f, D)
        if d == 0: continue
        if len(f) > 8 and f[8] is not None: own.setdefault(f[8][0], []).append((i, d)); continue
        p = f[0]
        if len(p) == 4: a = max(np.linalg.norm(p[1] - p[0]), np.linalg.norm(p[2] - p[3])); b = max(np.linalg.norm(p[3] - p[0]), np.linalg.norm(p[2] - p[1])); q = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float); w, h = np.clip(np.ceil([a * d + 1, b * d + 1]), 2, 1500).astype(int)
        elif len(p) == 3: q = np.array([(0, 0), (1, 0), (.5, 1)], float); w = h = 2
        else: t = np.arange(len(p)) / len(p) * 2 * np.pi; q = np.stack([.5 + .5 * np.cos(t), .5 + .5 * np.sin(t)], 1); r = np.ptp(p, 0).max(); w = h = int(np.clip(np.ceil(r * d) + 1, 4, 200))
        if h > w: w, h = h, w; q = q[:, ::-1]
        P.append([0, 0, int(w), int(h), [i], [q]])
    for k, L in own.items():
        q = [np.asarray(F[i][8][1], float) for i, _ in L]; a = np.concatenate(q); lo = a.min(0); sz = np.ptp(a, 0) + 1e-9; d = min(max(x[1] for x in L), 48. if sz.max() > 20 else 99.); d = min(d, 4000 / sz.max()); w, h = np.maximum(np.ceil(sz * d + 1), 2).astype(int); q = [(x - lo) / sz for x in q]
        if h > w: w, h = h, w; q = [x[:, ::-1] for x in q]
        P.append([0, 0, int(w), int(h), [i for i, _ in L], q])
    # large ones first, each into the free place it fills best; what's small in rows after them, like by like
    def near(p): f = F[p[4][0]]; c = f[0].mean(0); m = f[1].mean(0); a = int(np.abs(m).argmax()); return (f[4], *np.floor(c / 1.2).astype(int).tolist(), a, int(m[a] > 0))
    big = sorted((p for p in P if p[3] > 20), key=lambda p: (-p[3], -p[2])); mid = sorted((p for p in P if 4 < p[3] <= 20), key=lambda p: (-p[3], near(p))); small = sorted((p for p in P if p[3] <= 4), key=lambda p: (-p[3], near(p))); free = []; y = 0; left = []
    for p in big:
        w, h = p[2], p[3]; c = [f for f in free if f[2] >= w and f[3] >= h]
        if c: f = min(c, key=lambda f: min(f[2] - w, f[3] - h)); free.remove(f)
        else: f = [0, y, W, h]; y += h
        p[0], p[1] = f[0], f[1]; a, b = f[2] - w, f[3] - h; g = a > b; free += [q for q in ([f[0] + w, f[1], a, f[3] if g else h], [f[0], f[1] + h, w if g else f[2], b]) if q[2] > 0 and q[3] > 0]
    def rows(L, zones, y):   # shelves: first in what is left over, then below
        zones = sorted(zones, key=lambda f: (-f[3], -f[2])); x = r = 0; z = None; bot = False; i = 0
        for p in L:
            w, h = p[2], p[3]; ok = False
            while not ok:
                if z and x + w <= z[2] and h <= z[3]: ok = True; break
                if z: z[1] += r; z[3] -= r; x = 0   # the next shelf of this place
                if z and z[3] >= h and z[2] >= w: r = h; continue
                z = next((q for q in zones if q[2] >= max(w, 40) and q[3] >= h), None)
                if z: zones.remove(z); z = list(z); x = 0; r = h
                else: z = [0, y, W, 10 ** 6]; bot = True; x = 0; r = h
            p[0], p[1] = z[0] + x, z[1]; x += w; r = max(r, h)
            if bot: y = max(y, z[1] + r)
        return y
    y = rows(mid, free, y); fine = y; y = rows(small, [], y); H = y; bake, draw = [None] * n, [None] * n
    for x, y, w, h, I, q in P:
        for i, a in zip(I, q): bake[i] = a * (w - .6, h - .6) + (x + .3, y + .3); draw[i] = a * (w - 1, h - 1) + (x + .5, y + .5)   # a little in from its edges, so that no piece reaches into the next
    for i, f in enumerate(F):
        if bake[i] is None: bake[i] = draw[i] = np.zeros((len(f[0]), 2)) - 3
    return bake, draw, H, P, fine
if __name__ == '__main__':
    K, L = build(); b, d, H, P, fine = charts([f for f in K.F if not moving(f[6])], float(sys.argv[1]) if len(sys.argv) > 1 else 60.); A = np.array([(p[2], p[3]) for p in P]); print('faces', len(K.F), 'pieces', len(P), 'map', W, H, 'Mdots', round(W * H / 1e6, 1), 'filled', round((A.prod(1)).sum() / W / H, 3), 'fine rows from', fine); [print(f'{lo}..{hi} high: {((A[:, 1] >= lo) & (A[:, 1] < hi)).sum()} pieces, {A[(A[:, 1] >= lo) & (A[:, 1] < hi)].prod(1).sum() / 1e6:.2f} Mdots') for lo, hi in ((2, 3), (3, 5), (5, 21), (21, 100), (100, 5000))]
