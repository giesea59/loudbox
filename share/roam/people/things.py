"""python things.py make        the things that stand close to people, made finer than the lane itself: a desk lamp and clock parts, folded towels, two small bay trees -> out/desk.pkl, towels.pkl, plants.pkl
   python things.py drop <lane.bin>   takes what they replace out of the lane's shapes (the lane's light stays as it is)
Drawn, lit and written like the people (crowd.py)."""
import sys, os, math, pickle, numpy as np, crowd
from crowd import nm, code, decode, mean_normals, KIND, NB, HERE, LIT, tube as tube_
s_ = []; pi = math.pi; BRASS, STEEL = (.70, .47, .20), (.60, .60, .60)
# what goes: part of the lane, from, to, of what, how small a piece has to be
GONE = [('still:shop1', (-6.86, 9.14, .868), (-6.29, 10.6, 1.48), ('steel',), 1.), ('still:shop1', (-6.84, 9.6, 1.30), (-6.6, 9.86, 1.47), ('plain', 'glow'), .2), ('still:shop4', (5.92, 20.93, .888), (6.24, 22.28, 1.14), ('cloth',), .4)] + [(k, (3.2, 7.5, .36), (4.09, 9.3, 1.35), ('cloth', 'wood'), .45) for k in ('still:lane0d', 'still:lane1d')]
class Set:
    def __init__(s): s.P, s.U, s.X, s.F, s.N = [], [], [], [], []; s.o = 0
    def add(s, v, f, col, kind, uv=None, n=None): v = np.asarray(v, float); f = np.asarray(f, int); s.P.append(v); s.F.append(f + s.o); s.o += len(v); s.U.append(np.tile(code(col), (len(v), 1)) if uv is None else uv); s.X.append(np.full(len(v), KIND[kind])); s.N.append(mean_normals(v, f) if n is None else n)
    def save(s, name, at):
        P, U, X, F, N = np.concatenate(s.P), np.concatenate(s.U), np.concatenate(s.X), np.concatenate(s.F), np.concatenate(s.N); at = np.array([*at, 0.]); bi = np.zeros((len(P), 4), int); bw = np.zeros((len(P), 4)); bw[:, 0] = 1; Q = np.zeros((1, NB, 4)); Q[..., 3] = 1; q = dict(n=name, at=tuple(at)); col = decode(U); lf = X == KIND['leaf']; col[lf] = (.05, .12, .035)
        pickle.dump(dict(q=q, P=P - at[:3], N=N, U=U, X=X, F=F, bi=bi, bw=bw, Q=Q, Xs=np.zeros((1, NB, 3)), L=1., wv=P, wn=N, tex={}, speed=None), open(f'{HERE}/out/{name}.pkl', 'wb')); kd = np.array([1, 0, 0, 7, 13, 9, 8, 3, 13, 12, 11, 1, 1, 8])[X]; pickle.dump(dict(n=name, wv=P, wn=N, F=F, col=col, kind=kd, at=q['at'], lamp=None, walk=False), open(LIT + f'p-{name}.pkl', 'wb')); print(name, len(P), 'points', len(F), 'triangles', P.min(0).round(2), P.max(0).round(2))
def turned(c, up, pr, n=72, r=2):   # a profile (radius, height), its corners rounded, turned round up
    pr = np.array(pr, float); q = [pr[0]]
    for i in range(1, len(pr) - 1):
        a, b, d = pr[i - 1], pr[i], pr[i + 1]; e = min(np.linalg.norm(a - b), np.linalg.norm(d - b)) * .35; e = min(e, .004); p0, p1 = b + nm(a - b) * e, b + nm(d - b) * e
        for t in np.linspace(0, 1, r + 1): q.append(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t ** 2)
    return crowd.lathe(np.array(c, float), np.array(up, float), [*q, pr[-1]], n)
def ball(c, r, n=24, sc=(1, 1, 1)): v, f = crowd.lathe(np.zeros(3), np.array([0, 0, 1.]), [(r * math.sin(t) + 1e-5, -r * math.cos(t)) for t in np.linspace(0, pi, n // 2)], n); return v * sc + c, f
def gear(c, r, th, teeth, arms, rng, hub=.2):   # flat, teeth round it, cut out between the arms
    m = teeth * 4; ph = np.arange(m) % 4; a = (np.arange(m) // 4 + np.array([0, .16, .44, .60])[ph]) / teeth * 2 * pi; R = r * np.where((ph == 1) | (ph == 2), 1., 1 - 2.2 / teeth); ri = r * .74; rh = r * hub; k = arms * 2 * pi; open_ = (np.cos(a * arms) < .55); ro = np.where(open_, ri, ri); rin = np.where(open_, rh * 1.35, rh * 1.35); V, F = [], []; o = 0
    def ring(ra, rb, za, zb): nonlocal o; V.extend(np.stack([np.cos(a) * ra, np.sin(a) * ra, np.full(m, za)], 1)); V.extend(np.stack([np.cos(a) * rb, np.sin(a) * rb, np.full(m, zb)], 1)); [F.extend([(o + i, o + (i + 1) % m, o + m + (i + 1) % m), (o + i, o + m + (i + 1) % m, o + m + i)]) for i in range(m)]; o += 2 * m
    def spoke(z, up):
        nonlocal o
        for i in range(m):
            if open_[i] or open_[(i + 1) % m]: continue
            j = (i + 1) % m; V.extend([(math.cos(a[q]) * w, math.sin(a[q]) * w, z) for q, w in ((i, rh * 1.3), (j, rh * 1.3), (j, ri), (i, ri))]); F.extend([(o, o + 3, o + 2), (o, o + 2, o + 1)] if up else [(o, o + 2, o + 3), (o, o + 1, o + 2)]); o += 4
    ring(R, R, 0, th * .85); ring(R, R - th * .15, th * .85, th); ring(R - th * .15, ri, th, th); ring(ri, ri, th, 0); spoke(th * .9, True)
    for i in range(m):   # the sides of the arms
        j = (i + 1) % m
        if open_[i] != open_[j]: q = i if open_[j] else j; V.extend([(math.cos(a[q]) * w, math.sin(a[q]) * w, z) for w, z in ((rh * 1.3, 0), (ri, 0), (ri, th * .9), (rh * 1.3, th * .9))]); F.extend([(o, o + 1, o + 2), (o, o + 2, o + 3)]); o += 4
    V, F = np.array(V, float), np.array(F); no = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ce = V[F].mean(1); fl = np.abs(no[:, 2]) > np.linalg.norm(no[:, :2], axis=1); F = np.where(((no[:, 2] < 0) & fl)[:, None], F[:, ::-1], F); V, F = [tuple(x) for x in V], [tuple(x) for x in F]
    F = [t if k >= 2 * m or no[k][0] * ce[k][0] + no[k][1] * ce[k][1] >= 0 else t[::-1] for k, t in enumerate(F)]   # its rim looks outwards
    v, f = turned((0, 0, 0), (0, 0, 1), [(rh * 1.4, 0), (rh * 1.4, th * 1.7), (rh * .5, th * 1.7), (rh * .5, th * 3.2), (0, th * 3.2)], 16, 1); F = np.concatenate([np.array(F), f + o]); V = np.concatenate([np.array(V), v]); return V + c, F
def desk():
    s = Set(); r = np.random.default_rng(4); z = .870; b = np.array([-6.37, 9.25, z])
    s.add(*turned(b, (0, 0, 1), [(.0, 0), (.070, 0), (.072, .006), (.066, .013), (.030, .019), (.016, .030), (.0115, .044), (0, .046)], 96), BRASS, 'steel')
    J = np.array([b + [0, 0, .035], b + [0, 0, .335], [-6.585, 9.515, 1.468], [-6.728, 9.722, 1.452]])
    for i in range(3): s.add(*tube_(J[i] + (J[i + 1] - J[i]) * np.linspace(0, 1, 6)[:, None], .0072, 28), BRASS, 'steel')
    for i in (1, 2): d = nm(np.cross(J[i] - J[i - 1], J[i + 1] - J[i])); s.add(*turned(J[i] - d * .013, d, [(0, 0), (.0125, 0), (.0135, .004), (.0135, .022), (.0125, .026), (0, .026)], 40), BRASS, 'steel'); s.add(*turned(J[i] + d * .013, d, [(.006, 0), (.0075, .002), (.0075, .007), (0, .008)], 24), STEEL, 'steel')
    ax = nm(np.array([.16, -.20, 1.])); c = np.array([-6.735, 9.733, 1.338]); green = (.022, .115, .062)
    s.add(*turned(c, ax, [(.0855, 0), (.0868, .001), (.0868, .004), (.0845, .006), (.082, .022), (.074, .046), (.060, .068), (.042, .084), (.026, .092), (.0245, .100), (.0245, .112), (.021, .1165), (0, .117)], 88, 4), green, 'enamel'); s.add(*turned(c, ax, [(.0855, 0), (.083, .003), (.0800, .022), (.072, .045), (.058, .066), (.040, .081), (0, .087)][::-1], 88, 3), (.72, .70, .62), 'enamel'); s.add(*turned(c + ax * .100, ax, [(.0262, 0), (.0262, .006)], 64), BRASS, 'steel')
    v, f = turned(c, ax, [(0, .014), (.012, .016), (.021, .026), (.024, .038), (.020, .052), (.013, .064), (.013, .080)], 32, 3); s.add(v, f, (1., .62, .30), 'glow')
    # movements taken apart: wheels, pinions, screws, a spring barrel
    for i in range(24):
        for _ in range(60):
            p = np.array([r.uniform(-6.72, -6.44), r.uniform(9.52, 10.10), z + .0008]); q = r.choice([.011, .014, .019, .024, .031])
            if all(np.linalg.norm(p[:2] - o[:2]) > q + w + .004 for o, w in s_): break
        s_.append((p, q)); s.add(*gear(p, q, .0022, int(q * 1000 * 1.3 + 9), r.choice([4, 5, 6]), r), np.array(BRASS if r.random() < .75 else STEEL) * r.uniform(.8, 1.1), 'steel')
    for i in range(26): p = np.array([r.uniform(-6.74, -6.40), r.uniform(9.45, 10.14), z]); s.add(*turned(p, nm(np.array([r.normal(0, .05), r.normal(0, .05), 1.])), [(0, 0), (.0026, 0), (.0026, .0014), (.0012, .0018), (.0012, .0052), (0, .0054)], 16, 1), STEEL if i % 3 else BRASS, 'steel')
    a = np.array([-6.52, 10.115, z + .0045]); d = nm(np.array([1., .35, 0])); s.add(*turned(a, d, [(0, 0), (.0040, .001), (.0045, .006), (.0045, .040), (.0030, .046), (.0014, .048), (.0014, .100), (0, .102)], 24, 2), STEEL, 'steel'); s.add(*turned(a - d * .002, d, [(0, 0), (.0052, 0), (.0052, .009), (0, .010)], 24, 2), (.35, .03, .02), 'enamel')   # a small screwdriver
    e = np.array([-6.66, 10.05, z]); s.add(*turned(e, (0, 0, 1), [(.012, 0), (.0165, .001), (.0170, .022), (.0150, .025), (.0135, .024), (.0125, .003), (.0118, .001)], 48, 2), (.02, .02, .022), 'plain')   # an eyeglass
    s.save('desk', (-6.6, 9.8, z))

def smooth_noise(r, n=6): k = r.normal(0, 1, (n, 2)) * np.linspace(4, 22, n)[:, None]; p = r.random(n) * 6.28; w = 1 / np.linspace(1, 3, n); return lambda x, y: sum(w[i] * np.sin(x * k[i, 0] + y * k[i, 1] + p[i]) for i in range(n)) / w.sum()
def strip(s, sec, y0, y1, col, bulge, noise, r, ny=11, er=.005):
    """a closed outline in x and z drawn along y, its two ends rounded in"""
    sec = np.array(sec); t = np.roll(sec, -1, 0) - np.roll(sec, 1, 0); no = nm(np.stack([t[:, 1], -t[:, 0]], 1)); ys = np.r_[y0 + er * (1 - np.cos(np.linspace(0, pi / 2, 4)))[:-1] * 1., np.linspace(y0 + er, y1 - er, ny), (y1 - er * (1 - np.cos(np.linspace(0, pi / 2, 4)))[:-1])[::-1]]; ins = np.r_[er * (1 - np.sin(np.linspace(0, pi / 2, 4)))[:-1], np.zeros(ny), er * (1 - np.sin(np.linspace(0, pi / 2, 4)))[:-1][::-1]]; m = len(sec); V = []
    for y, i in zip(ys, ins): p = sec - no * min(i, .0040); V.append(np.stack([p[:, 0] + .0016 * noise(p[:, 1] * 9 + 3, np.full(m, y)), np.full(m, y) + .0025 * noise(p[:, 0] + 7, p[:, 1] * 30), p[:, 1] + bulge(p[:, 0], y)], 1))
    V = np.concatenate(V); k = len(ys); F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m) for i in range(k - 1) for j in range(m)] + [(i * m + j, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(k - 1) for j in range(m)]; h = m // 2
    for e in (0, (k - 1) * m): F += [((e + j, e + m - 1 - j, e + j + 1) if e == 0 else (e + j, e + j + 1, e + m - 1 - j)) for j in range(h)] + [((e + j + 1, e + m - 1 - j, e + m - 2 - j) if e == 0 else (e + j + 1, e + m - 2 - j, e + m - 1 - j)) for j in range(h - 1)]
    F = np.array(F); vol = np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum(); F = F if vol > 0 else F[:, ::-1]; s.add(V, F, col, 'towel')
def towels():
    s = Set(); r = np.random.default_rng(8); W, R_, B = (.74, .72, .67), (.46, .085, .060), (.30, .40, .47)
    for y, cols, h in ((21.12, (W, W, W, W, W, W, W), .034), (21.585, (R_, W, R_, W), .034), (22.09, (W, B, W, B, W, B), .034)):
        z = .891; tilt = smooth_noise(r)
        for i, c in enumerate(cols):
            c = np.array(c) * r.uniform(.93, 1.05); x0, x1 = 5.940 + r.normal(0, .005), 6.222 + r.normal(0, .005); y0, y1 = y - .17 + r.normal(0, .005), y + .17 + r.normal(0, .005); t = .0098; H = h - .0012; nz = smooth_noise(r); bulge = lambda x, yy, i=i: .0022 * nz(np.asarray(x), np.asarray(yy)) * 1. - .0030 * np.clip((np.abs(yy - y) - .13) / .04, 0, 1) ** 2 * (i > 0) + .0016 * i * tilt(np.asarray(x), np.asarray(yy))
            a = np.linspace(-pi / 2, pi / 2, 9); cz = z + H / 2; ro, ri = H / 2, H / 2 - t; nx = 11; xs = np.linspace(x1 - .004, x0 + ro, nx); e = lambda zc: [(x1 - .004 + .0045 * math.cos(q), zc + t / 2 * math.sin(q)) for q in np.linspace(-pi / 2, pi / 2, 5)]
            sec = [(x, z) for x in xs] + [(x0 + ro - ro * math.cos(q), cz + ro * math.sin(q)) for q in a[1:-1]] + [(x, z + H) for x in xs[::-1]] + e(z + H - t / 2)[::-1][1:-1] + [(x, z + H - t) for x in xs] + [(x0 + ro - ri * math.cos(q), cz + ri * math.sin(q)) for q in a[::-1][1:-1]] + [(x, z + t) for x in xs[::-1]] + e(z + t / 2)[::-1][1:-1]
            strip(s, sec, y0, y1, c, bulge, nz, r)
            q = H - 2 * t - .0016; x2 = x0 + ro * .9; xs2 = np.linspace(x2, x1 - .010, nx); sec = [(x, z + t + .0008) for x in xs2] + [(x1 - .010 + .005 * math.cos(b), z + H / 2 + q / 2 * math.sin(b)) for b in a[1:-1]] + [(x, z + t + .0008 + q) for x in xs2[::-1]] + [(x2 - .005 * math.cos(b), z + H / 2 + q / 2 * math.sin(b)) for b in a[::-1][1:-1]]; strip(s, sec, y0 + .003, y1 - .004, c * .97, bulge, nz, r); z += h
    s.save('towels', (6.08, 21.6, .89))
def leaf(s, p, d, up, l, w, idx, curl, fold):
    nx, ny = 5, 8; x = np.linspace(-1, 1, nx); y = np.linspace(0, 1, ny); d = nm(d); sd = nm(np.cross(d, up)); up = np.cross(sd, d); V, UV = [], []
    for b in y:
        wd = w * (math.sin(pi * min(1, .04 + b * .96) ** .85) ** .8 if 0 < b < 1 else .06)
        for a in x: V.append(p + d * l * (b - .12 * curl * b * b) + sd * a * wd + up * (abs(a) * wd * fold - curl * l * b * b * .45 + .06 * w * math.sin(b * 9 + idx) * abs(a))); UV.append(((a + 1) / 2, (idx % 16 + .02 + .96 * b) / 16))
    F = [t for i in range(ny - 1) for j in range(nx - 1) for q in [(i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j)] for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]; s.add(V, F, (0, 0, 0), 'leaf', np.array(UV))
def plants():
    s = Set(); r = np.random.default_rng(21)
    for k, yy in enumerate((8.05, 8.75)):
        b = np.array([3.70, yy, .385]); top = b + [r.normal(0, .015), r.normal(0, .015), .30]; t = np.linspace(0, 1, 9)[:, None]; stem = b + (top - b) * t + np.array([.012, -.008, 0]) * np.sin(t * 5); s.add(*tube_(stem, .0105, 14), (.16, .105, .065), 'plain'); C = np.array([3.70, yy, .80]); tips = []
        for i in range(46):   # branches out of the top of the stem, each a bow towards its own spot on a round crown
            an = i * 2.39996 + r.normal(0, .25); el = math.asin(np.clip(-.35 + 1.33 * (i + .5) / 46 + r.normal(0, .06), -1, 1)); rad = r.uniform(.20, .29) * (1.08 if k else 1.); e = C + rad * np.array([math.cos(an) * math.cos(el), math.sin(an) * math.cos(el), 1.12 * math.sin(el)]); a = stem[r.integers(5, 9)]; m = (a + e) / 2 + [0, 0, .05]; q = np.linspace(0, 1, 9)[:, None]; B = a * (1 - q) ** 2 + 2 * m * q * (1 - q) + e * q * q; s.add(*tube_(B, .0028, 6), (.13, .11, .055), 'plain')
            for j in range(13):   # leaves along it, turned by a third each time, the last ones at the tip
                f = .28 + .72 * (j + .5) / 13; g = min(7, int(f * 8)); p = B[g] + (B[g + 1] - B[g]) * (f * 8 - g); d = nm(B[g + 1] - B[g]); u = nm(np.cross(d, [.3, .2, 1.])); w = np.cross(d, u); th = j * 2.4 + i; o = u * math.cos(th) + w * math.sin(th); dr = nm(d * r.uniform(.5, 1.1) + o * r.uniform(.6, 1.) + nm(p - C) * .35 + [0, 0, .15]); l = r.uniform(.048, .078) * (.75 if j > 10 else 1); leaf(s, p, dr, nm(np.array([0, 0, 1.]) + nm(p - C) * .5 + r.normal(0, .18, 3)), l, l * r.uniform(.17, .22), int(r.integers(0, 16)), r.uniform(.1, .8), r.uniform(.15, .5))
        z = b[2]; an = np.linspace(0, 2 * pi, 49)[:-1]; nz = smooth_noise(r); rr = np.linspace(0, .166, 14); V = [(b[0] + q * math.cos(a), b[1] + q * math.sin(a), z + .010 + .006 * float(nz(q * math.cos(a) * 9, q * math.sin(a) * 9)) + .003 * r.normal()) for q in rr for a in an]; F = [t for i in range(13) for j in range(48) for g in [(i * 48 + j, i * 48 + (j + 1) % 48, (i + 1) * 48 + (j + 1) % 48, (i + 1) * 48 + j)] for t in ((g[0], g[2], g[1]), (g[0], g[3], g[2]))]; s.add(V, F, (.050, .034, .022), 'paper')   # earth
    s.save('plants', (3.70, 8.4, .4))
def drop(f):
    from lanebin import Lane; L = Lane(f); n = 0
    for k, lo, hi, mats, big in GONE:
        c = [q for q in L.comps(k, lo, hi) if q['mat'] in mats and (q['hi'] - q['lo']).max() < big]; fs = np.concatenate([q['f'] for q in c]) if c else np.zeros(0, int); n += len(fs); print(k, mats, len(c), 'pieces', len(fs)); L.drop(k, fs)
    L.save()
if __name__ == '__main__':
    if sys.argv[1] == 'make': os.makedirs(HERE + '/out', exist_ok=True); desk(); towels(); plants()
    else: drop(sys.argv[2])
