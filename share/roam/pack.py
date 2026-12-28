"""The kit's faces -> corners, triangles, and a place for every face on the light map."""
import numpy as np, sys, os, json, pickle
def sheets_(K):
    """which face belongs to which curtain, to which side of it: {id: (curtain, side, along which way it hangs)}"""
    import lane; R = {}
    for s, (a, b) in enumerate(lane.SHEETS): L = K.F[a:b]; q = np.concatenate([f[0] for f in L]); ax = int(np.ptp(q[:, 1]) > np.ptp(q[:, 0])); [R.__setitem__(id(f), (s, int(f[1].mean(0)[1 - ax] > 0), ax)) for f in L]
    return R
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import MATS
W = 4096; ST = bool(os.environ.get('STREET'))   # STREET=1: the street beyond the arch instead of the lane
SH = [(-9.6, -4.2, .05, 8.55), (-7.9, -4.2, 8.65, 15.15), (4.2, 9.2, .05, 8.35), (4.2, 8.2, 8.45, 15.95), (4.2, 8.6, 16.7, 24.35)]
if ST:
    SH = []; u_ = 0.
    for w_ in (6.4, 7.2, 6.2, 6.6, 6.8): SH.append((16.6 - u_ - w_ + .03, 16.6 - u_ - .03, -25.6, -20.52)); u_ += w_ + .02
AWAY = 200.   # the tram is lit by itself, far from everything: its own lamps and the sky; what the street adds is worked out as it goes
def build():
    import lane, street
    if not ST: return lane.build()
    K, L = street.build(); K.F = [((f[0] + np.array([AWAY, 0, 0]), *f[1:]) if f[6].startswith('tram') else f) for f in K.F]; return K, L
def moving(g): return g.startswith('train')
def zone(c):
    for i, (x0, x1, y0, y1) in enumerate(SH):
        if x0 < c[0] < x1 and y0 < c[1] < y1 and c[2] < 3.62: return f'shop{i}'
    if c[0] > 100: return 'tram'
    if ST: return 'rooms' if (c[1] < -20.76 or c[1] > -8.24 and not (4.4 > abs(c[0]) and c[2] < 3.6)) and c[2] > 0 and abs(c[0]) < 26.6 else 'lane'
    if c[1] < -9.02: return 'crown'
    return 'rooms' if (abs(c[0]) > 4.36 or c[1] > 26.36) and c[2] > 0 and c[1] > -.3 else 'lane'
def dens(f, D):   # dots of light to a metre
    c = f[0].mean(0); x, y, z = c; m = MATS[f[4]]; inside = abs(x) > 4.32 or y < -.3 or y > 26.4
    if m in ('glow', 'glass', 'shade', 'steel'): return 0
    if x > 100: return D * .8
    if ST:
        if y < -20.72 or y > -8.28: return D * (.62 if z < 4.05 and y < -20 else .30)
        return D * (.85 if z < 4.3 else .42) * (1 if abs(x) < 20 else .7)
    if y < -9.02: return D * .22
    if not inside: return D * (1. if z < 4.3 else .55)
    if z > 4.1: return D * .30
    return D * .62
WHOLE = {}
def fronts(K, Q):   # flat things that were cut into many: the light of each lies in one piece
    WHOLE.clear()
    for n, (a, b) in enumerate(Q): q = np.concatenate([f[0] for f in K.F[a:b]]); ax = int(np.ptp(q[:, 1]) > np.ptp(q[:, 0])); [WHOLE.__setitem__(id(f), (n, ax)) for f in K.F[a:b]]
def charts(F, D=60., tidy=False, sheets=None):
    """per face: u, v of its corners on the map for baking (whole dots) and for drawing (middles of dots); height of the map"""
    n = len(F); wh = np.zeros((n, 2), int); own = {}; big = []
    def flat(i, k):   # a face as it lies on its map: the ground from above, a curtain from the front
        return F[i][0][:, [k[3], 2]] if k[0] == 'sheet' else F[i][0][:, [k[2], 2]] if k[0] == 'front' else F[i][0][:, :2]
    for i, f in enumerate(F):
        d = dens(f, D); p = f[0]
        if d == 0: continue
        if sheets and id(f) in sheets: k_ = sheets[id(f)]; own.setdefault(('sheet', k_[0], k_[1], k_[2]), []).append(i); continue
        if id(f) in WHOLE: own.setdefault(('front', *WHOLE[id(f)]), []).append(i); continue
        if f[6] in ('road', 'pave') and MATS[f[4]] in ('setts', 'slab'): own.setdefault((f[6], int(np.sign(p[:, 0].mean())) if f[6] == 'pave' else 0), []).append(i); continue
        if len(p) == 4: a = max(np.linalg.norm(p[1] - p[0]), np.linalg.norm(p[2] - p[3])); b = max(np.linalg.norm(p[3] - p[0]), np.linalg.norm(p[2] - p[1])); wh[i] = np.clip(np.ceil([a * d + 1, b * d + 1]), 2, 1500)
        else: wh[i] = 2 if len(p) == 3 else 4   # of a round lid's circle two dots by two would miss the middles
    items = [(int(wh[i, 1]), int(wh[i, 0]), i) for i in range(n) if wh[i, 0]]; rect = {}
    for k, L in own.items():
        q = np.concatenate([flat(i, k) for i in L]); lo, hi = q.min(0), q.max(0); d_ = 22. if k[0] == 'sheet' else D; w, h = int((hi[1] - lo[1]) * d_) + 2, int((hi[0] - lo[0]) * d_) + 2 if k[0] == 'sheet' else int((hi[0] - lo[0]) * d_) + 1; w = w if k[0] == 'sheet' else w - 1; rect[k] = (lo, hi, w, h); items.append((h, w, k))
    def near(k):   # pieces of one size lie by those that are near them and look the same way, so that their light doesn't bleed into something else's when it is packed
        if isinstance(k, tuple): return (0, 0, 0, 0, 0)
        c = F[k][0].mean(0); n_ = F[k][1].mean(0); a = int(np.abs(n_).argmax()); return (*np.floor(c / 1.2).astype(int).tolist(), a, int(n_[a] > 0))
    items.sort(key=(lambda t: (-t[0], -t[1], *near(t[2]))) if tidy else (lambda t: (-t[0], -t[1]))); x = y = row = 0; pos = {}
    for h, w, k in items:
        if x + w > W: x = 0; y += row; row = 0
        if row == 0: row = h
        pos[k] = (x, y); x += w
    H = y + row; bake, draw = [None] * n, [None] * n; Z = np.zeros((1, 2))
    for i, f in enumerate(F):
        m = len(f[0])
        if i in pos:
            x, y = pos[i]; w, h = wh[i]
            if m == 4: q = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)
            elif m == 3: q = np.array([(0, 0), (1, 0), (.5, 1)], float)
            else: t = np.arange(m) / m * 2 * np.pi; q = np.stack([.5 + .5 * np.cos(t), .5 + .5 * np.sin(t)], 1)
            bake[i] = q * (w - .6, h - .6) + (x + .3, y + .3); draw[i] = q * (w - 1, h - 1) + (x + .5, y + .5)   # a little in from its edges, so that no piece reaches into the next
        else: bake[i] = draw[i] = np.zeros((m, 2)) - 3
    for k, L in own.items():
        lo, hi, w, h = rect[k]; x, y = pos[k]
        for i in L: q = (flat(i, k) - lo) / (hi - lo); q = q[:, ::-1]; bake[i] = q * (w - .6, h - .6) + (x + .3, y + .3); draw[i] = q * (w - 1, h - 1) + (x + .5, y + .5)
    return bake, draw, H, pos, wh, rect
if __name__ == '__main__':
    K, L = build(); b, d, H, p, wh, r = charts([f for f in K.F if not moving(f[6])], float(sys.argv[1]) if len(sys.argv) > 1 else 60.); print('faces', len(K.F), 'map', W, H, 'Mdots', W * H / 1e6)
