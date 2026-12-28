"""Crown Street: what lies beyond the archway of the lane, made as finely as the lane itself. South side: a tailor, a night bakery, a bookshop, a noodle bar, a flower shop.
North side: the archway, back doors, a tram stop. The Orpheum closes the west end, a railway bridge the east. Same kit, same directions: x east, y north, z up, metres."""
import lane; from lane import *
from kit import Kit
X0, X1, YS, YN, KS, KN = -27., 27., -20.4, -9.05, -17.5, -11.6   # the ends, the two house fronts, the two kerbs
WOODD = (.16, .085, .045); FLOUR = (.80, .76, .68)
# ---------------------------------------------------------------- the ground
def srail(x, y): return min(abs(y - c - s * .72) for c in (-14.55,) for s in (-1, 1))
def sz(x, y): return -.03 + .020 * min(1, abs(y + 14.55) / 2.95) * 1.2 + .009 * G1(x * .9 + 5, y)
def spud(x, y):
    e = min(abs(y - KS), abs(y - KN)); g = max(0, 1 - e / .7) * .30 + max(0, 1 - srail(x, y) / .16) * .22; return float(np.clip(.38 + g + .27 * G2(x * .55 + 3, y * .8) + .05 * G1(x * 2.1, y * 2.3), 0, 1))
def ground(K):
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); nx, ny = 216, 26; K.group = 'road'; f = lambda i, j: (lambda x, y: (x, y, sz(x, y)))(X0 + (X1 - X0) * i / nx, KS + (KN - KS) * j / ny)
    for i in range(nx):
        for j in range(ny): q = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)]; K.F.append((np.array(q), np.repeat(V(0, 0, 1)[None], 4, 0), np.array([[p[0], p[1]] for p in q]) / SZ['setts'], [(.5, .5, .5, spud(p[0], p[1])) for p in q], 1, False, 'road', 1.))
    g_ = lambda i, j: (lambda x, y: (x, y, (lambda t: sz(x, KN) * (1 - t) + (-.029 + .013 * min(1, abs(x) / 1.3) ** 2) * t)((y - KN) / (-8.96 - KN))))(-2.64 + 5.28 * i / 22, KN + (-8.96 - KN) * j / 11)
    for i in range(22):   # and on to where the lane's own stones begin
        for j in range(11): q = [g_(i, j), g_(i + 1, j), g_(i + 1, j + 1), g_(i, j + 1)]; K.F.append((np.array(q), np.repeat(V(0, 0, 1)[None], 4, 0), np.array([[p[0], p[1]] for p in q]) / SZ['setts'], [(.5, .5, .5, spud(p[0], min(p[1], KN - .3)) + .05 * G2(p[0], p[1])) for p in q], 1, False, 'road', 1.))
    K.group = 'still'
    for s in (-1, 1): [K.box(min(s * 2.62, s * 2.79), max(s * 2.62, s * 2.79), KN + .17 + q * .82, KN + .165 + (q + 1) * .82, -.12, .105 + K.R.normal(0, .003), 'plaster', (.60, .60, .60), e=.018, skip='u') for q in range(3)]
    for s in (-1, 1):   # the tram's rails: a head, a groove
        y = -14.55 + s * .72; n = 54
        for i in range(n): x0, x1 = X0 + (X1 - X0) * i / n, X0 + (X1 - X0) * (i + 1) / n; z = max(sz(x0, y), sz(x1, y)) + .006; K.quad((x0, y - .035, z), (x1, y - .035, z), (x1, y + .022, z), (x0, y + .022, z), 'steel', (.36, .35, .34), .20, n=(0, 0, 1), big=False); K.quad((x0, y + .022, z - .001), (x1, y + .022, z - .001), (x1, y + .055, z - .001), (x0, y + .055, z - .001), 'metal', (.02, .02, .02), n=(0, 0, 1), big=False)
    K.group = 'pave'; R = K.R
    for (ya, yb, k) in ((YS - .35, KS - .17, 1), (KN + .17, YN + .35, -1)):
        for i in range(216):
            for j in range(8):
                x0, x1 = X0 + (X1 - X0) * i / 216, X0 + (X1 - X0) * (i + 1) / 216; y0, y1 = ya + (yb - ya) * j / 8, ya + (yb - ya) * (j + 1) / 8
                if k < 0 and -2.62 < (x0 + x1) / 2 < 2.62: continue   # the lane's own ground runs through here
                h = lambda x, y: .098 + .0035 * G1(x * 1.4 + 4, y * 1.5) + .010 * abs(y - (KS if k > 0 else KN)) * .5; wt = lambda x, y: float(np.clip(.42 + .24 * G2(x * .8 + 11, y) + .10 * max(0, 1 - abs(y - (KS if k > 0 else KN)) / .4), 0, 1)); q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; K.F.append((np.array([(x, y, h(x, y)) for x, y in q]), np.repeat(V(0, 0, 1)[None], 4, 0), np.array(q) / SZ['slab'], [(.5, .5, .5, wt(x, y)) for x, y in q], 2, False, 'pave', 1.))
    K.group = 'still'
    for y, a in ((KS - .17, 0), (KN, 1)):
        x = X0
        while x < X1:
            l = R.uniform(.85, 1.1); x1 = min(x + l, X1); dz = R.normal(0, .003)
            if not (a and -2.62 < x < 2.62): K.box(x + .003, x1 - .003, y, y + .17, -.12, .105 + dz, 'plaster', (.60, .60, .60), e=.018, skip='u')
            x = x1
    for x, y in ((-7.4, -16.9), (9.8, -12.2), (3.2, -14.0)): K.box(x - .26, x + .26, y - .26, y + .26, -.05, sz(x, y) + .008, 'metal', (.07, .07, .07), skip='u'); [K.box(x - .2, x + .2, y - .2 + i * .057, y - .172 + i * .057, 0, sz(x, y) + .014, 'metal', (.09, .09, .09), e=.003) for i in range(8)]
# ---------------------------------------------------------------- small things
def loaf(K, u, v, z, l, r, col=(.40, .185, .055), yaw=0., seed=0, cuts=3):
    """bread: a crust that is darker on top, cuts that burst open"""
    K.push(u, v, z, yaw=yaw); q = np.random.default_rng(seed).uniform(0, 6.28, 4)
    def f(x, y): t = y * 2 - 1; p = (1 - abs(t) ** 2.6) ** .5; a = x * 2 * pi; k = 1 + .05 * math.sin(5 * t + q[0]) + .04 * math.sin(3 * a + q[1]); c = .10 * max(0, math.sin((t + .1 * math.cos(a)) * cuts * pi + q[2])) ** 6 * max(0, math.sin(a)); return (l * .5 * t, r * p * k * math.cos(a) * 1.05, r * .78 * max(.0, p * k * math.sin(a) + .55 * p) * (1 - c))
    K.grid(f, 14, 14, 'cloth', tuple(np.array(col) * (1 + .25 * math.sin(q[3]))), 1.); K.pop()
def basket(K, u, v, z, w, d, h, col=(.42, .26, .12)):
    n = 26; P = [(u + w / 2 * np.sign(math.cos(a)) * abs(math.cos(a)) ** .5, v + d / 2 * np.sign(math.sin(a)) * abs(math.sin(a)) ** .5) for a in np.arange(n + 1) / n * 2 * pi]
    for i in range(int(h / .022)): k = 1 + .10 * i * .022 / h; K.tube([(u + (x - u) * k, v + (y - v) * k, z + .011 + i * .022 + .003 * (-1) ** (j + i)) for j, (x, y) in enumerate(P)], .011, 'cloth', tuple(np.array(col) * K.R.uniform(.8, 1.2)), n=5, ends=False)
def sack(K, u, v, z, r, h, col=(.62, .55, .42), seed=0):
    q = np.random.default_rng(seed).uniform(0, 6.28, 4)
    def f(x, y): a = x * 2 * pi; k = [0, .92, 1.05, 1.08, 1.02, .90, .60, .22, .30, .24][min(9, int(y * 9.99))]; k = np.interp(y * 9, range(10), [.55, .98, 1.08, 1.10, 1.04, .92, .62, .20, .30, .26]) * (1 + .07 * math.sin(3 * a + q[0] + y * 3) + .05 * math.sin(7 * a + q[1]) * (y > .4)); return (u + r * k * math.cos(a), v + r * .85 * k * math.sin(a), z + h * y + .02 * math.sin(2 * a + q[2]) * y)
    K.grid(f, 26, 18, 'cloth', col, 1.)
def books(K, u0, u1, v0, v1, z, R, hmax=.30, lean=.06):
    """a row of them: as many heights and colours as people have thoughts; a few lean, a few lie"""
    u = u0
    while u < u1 - .03:
        if R.random() < .06 and u < u1 - .3:   # a pile
            h = 0
            for _ in range(int(R.integers(2, 6))): t = R.uniform(.018, .045); w = R.uniform(.17, .23); K.box(u + R.uniform(0, .02), u + w, v0 + .02, v1 - R.uniform(.0, .03), z + h, z + h + t, 'cloth', tuple(np.array([(.30, .05, .04), (.05, .10, .20), (.07, .16, .09), (.45, .36, .20), (.10, .08, .07), (.42, .20, .05), (.55, .50, .42)][int(R.integers(7))]) * R.uniform(.7, 1.3)), e=.003); h += t
            u += .25; continue
        t = R.uniform(.014, .052); h = min(hmax, R.uniform(.17, .29)); d = R.uniform(.7, .98); c = np.array([(.30, .05, .04), (.05, .10, .20), (.07, .16, .09), (.45, .36, .20), (.10, .08, .07), (.42, .20, .05), (.55, .50, .42), (.18, .07, .16)][int(R.integers(8))]) * R.uniform(.7, 1.35); K.box(u, u + t, v0, v0 + (v1 - v0) * d, z, z + h, 'cloth', tuple(c), e=.003, skip='bu')
        if R.random() < .4: K.box(u + .002, u + t - .002, v0 + (v1 - v0) * d, v0 + (v1 - v0) * d + .001, z + h * .72, z + h * .80, 'steel' if R.random() < .5 else 'plain', (.70, .52, .22), .35, e=0, skip='blrut')
        u += t + (R.uniform(.05, .16) if R.random() < .035 else .0015)
def leaf_(K, p, an, el, l, wd, dp, col, tw=0., mat='plain', a=.42, cup=.35):
    ca, sa, ce, se = math.cos(an), math.sin(an), math.cos(el), math.sin(el)
    def f(x, y): s = (2 * x - 1) * wd * math.sin(pi * min(1, .06 + y * .94) ** .75); q = l * y; z_ = q * se - dp * l * y * y + abs(2 * x - 1) * wd * cup; return (p[0] + ca * q * ce - sa * s, p[1] + sa * q * ce + ca * s * math.cos(tw), p[2] + z_ + s * math.sin(tw) * .5)
    K.grid(f, 2, 6, mat, col, a, both=True)
BLOOM = dict(rose=((6, 1., 1.15), (5, .80, .78), (4, .56, .42), (3, .30, .12)), peony=((8, 1., 1.30), (7, .88, 1.0), (6, .72, .70), (5, .52, .42), (3, .30, .15)))
def bloom(K, c, up, s, kind, col, R):
    """petal by petal, the outer ones open; up: which way it looks"""
    up = np.asarray(up, float); up /= np.linalg.norm(up); xx = np.cross(up, (0, 1, .1)); xx /= np.linalg.norm(xx); yy = np.cross(up, xx); c = np.asarray(c, float); col = np.asarray(col, float)
    if kind == 'tulip': rings = ((3, 1., .3), (3, .90, .2))
    else: rings = BLOOM[kind]
    for g, (m, rd, ti) in enumerate(rings):
        for j in range(m):
            b = j / m * 2 * pi + g * (.52 if kind != 'tulip' else pi / 3) + R.normal(0, .10); pd = xx * math.cos(b) + yy * math.sin(b); sd = np.cross(up, pd); k = R.uniform(.86, 1.14); t_ = R.normal(0, .06); e = R.uniform(.92, 1.08)
            if kind == 'tulip': f = lambda x, y: c + pd * s * rd * (.22 + .72 * math.sin(.15 + y * 2.35)) * (1 - .30 * (2 * x - 1) ** 2) + sd * (2 * x - 1) * s * .80 * math.sin(pi * (.16 + .78 * y)) + up * s * (2.0 * e * y - .8 - .10 * (2 * x - 1) ** 2)
            else: f = lambda x, y: c + pd * s * 1.15 * rd * (.22 + .78 * math.sin(y * (ti + t_) + .22)) * (1 - .20 * (2 * x - 1) ** 2) + sd * (2 * x - 1) * s * .70 * rd ** .5 * math.sin(pi * (.13 + .76 * y)) * (1 + .05 * math.sin(y * 9 + x * 7)) + up * s * (1.15 * y * e * math.cos(ti * .75) - .35 + .10 * (len(rings) - g) * .3 + .07 * (2 * x - 1) ** 2)
            K.grid(f, 4, 5, 'cloth', lambda x, y: tuple(np.clip(col * k * (.52 + .62 * y) * (1 - .10 * g / len(rings)) + .05 * y * y, 0, 1)), 1., both=True)
    K.turn(c[0], c[1], c[2] - s * (.95 if kind == 'tulip' else .55), [(.0030, 0), (s * .30, s * .10), (s * .34, s * .22)], 'plain', (.06, .15, .04), .5, n=7) if kind != 'tulip' else None
def bunch(K, u, v, z, kind, R, n=16, r=.15, h=.42):
    """flowers standing in a bucket"""
    P = dict(rose=((.55, .02, .03), .034), tulip=((.75, .34, .03), .030), daisy=((.80, .78, .70), .030), iris=((.16, .10, .48), .034), peony=((.72, .28, .34), .048), sun=((.80, .46, .02), .060), corn=((.08, .16, .55), .026))[kind]
    for i in range(n):
        a = R.uniform(0, 6.28); q = R.random() ** .5 * r; x, y = u + q * math.cos(a) * .45, v + q * math.sin(a) * .45; hx, hy, hz = u + q * math.cos(a) * 1.35, v + q * math.sin(a) * 1.35, z + h * R.uniform(.82, 1.12) - q * .4; K.tube([(x, y, z), ((x + hx) / 2, (y + hy) / 2, z + h * .55), (hx, hy, hz)], .0028, 'plain', (.05, .13, .04), .5, n=4, ends=False); c = np.array(P[0]) * R.uniform(.75, 1.25); s = P[1] * R.uniform(.8, 1.2)
        if kind in ('daisy', 'sun', 'corn'):
            for j in range(9): b = j / 9 * 2 * pi + R.normal(0, .1); leaf_(K, (hx, hy, hz), b, .30, s * 1.5, s * .28, .5, tuple(c), mat='cloth', cup=.1)
            K.turn(hx, hy, hz, [(s * .45, 0), (s * .40, s * .25), (0, s * .35)], 'cloth', (.10, .05, .02) if kind == 'sun' else (.60, .40, .04), n=9)
        else:
            if kind == 'iris':
                for j in range(3): b = j / 3 * 2 * pi + a; leaf_(K, (hx, hy, hz), b, .55, s * 1.9, s * .55, .95, tuple(c), mat='cloth', cup=.15); leaf_(K, (hx, hy, hz), b + pi / 3, 1.30, s * 1.6, s * .48, .22, tuple(c * 1.25 + .02), mat='cloth', cup=-.4); leaf_(K, (hx, hy, hz + s * .02), b, .62, s * .8, s * .12, .8, (.75, .50, .06), mat='cloth', cup=.1)
            else: q_ = (hx - x, hy - y); bloom(K, (hx, hy, hz), (q_[0] * 1.6, q_[1] * 1.6, h * .55), s * (1.05 if kind == 'tulip' else 1.25), kind, c, R)
        if R.random() < .7: leaf_(K, ((x + hx) / 2, (y + hy) / 2, z + h * .6), R.uniform(0, 6.28), .5, .11, .020, .6, tuple(np.array((.04, .12, .035)) * R.uniform(.7, 1.5)))
def bucket(K, u, v, z, r=.115, h=.24, col=(.42, .43, .43)): K.turn(u, v, z, [(r * .8, 0), (r, h), (r * 1.06, h), (r * 1.06, h + .012), (r * .97, h + .012), (r * .78, .03), (0, .03)], 'metal', col, n=20)
def formd(K, u, v, z, col=(.62, .54, .42), coat=None):
    """a tailor's dummy on its foot"""
    K.turn(u, v, z, [(.17, 0), (.17, .02), (.03, .05), (.016, .08), (.016, .82)], 'wood', WALN, n=18); Q = [(.115, .10, .80), (.165, .125, .86), (.175, .13, .95), (.150, .115, 1.06), (.135, .10, 1.14), (.155, .115, 1.24), (.180, .125, 1.34), (.185, .115, 1.42), (.150, .095, 1.485), (.075, .070, 1.52), (.062, .062, 1.56), (.066, .066, 1.60), (.0, .0, 1.615)]; Q = [(a_ * .94, b_ * .90, c_) for a_, b_, c_ in Q] if coat is not None else Q; zs = [q[2] for q in Q]
    K.grid(lambda x, y: (lambda s, a: (u + float(np.interp(s, range(13), [q[0] for q in Q])) * math.cos(a), v + float(np.interp(s, range(13), [q[1] for q in Q])) * math.sin(a) * (1 + .12 * math.sin(a) * (4.5 < s < 8)), z + float(np.interp(s, range(13), zs))))(y * 12, x * 2 * pi), 28, 24, 'cloth', col, 1.); K.turn(u, v, z + 1.60, [(.03, 0), (.04, .03), (.02, .055), (0, .06)], 'wood', WALN, n=12)
    if coat is not None:
        for s in (-1, 1):   # a jacket: two fronts that fall open, lapels, sleeves that hang
            K.grid(lambda x, y: (lambda s_, a: (u + s * (float(np.interp(s_, range(13), [q[0] for q in Q])) + .026 + .03 * max(0, 5 - s_) / 5) * math.sin(a), v + (float(np.interp(s_, range(13), [q[1] for q in Q])) + .030 + .02 * max(0, 5 - s_) / 5) * math.cos(a), z + float(np.interp(s_, range(13), zs)) - .10 * max(0, 3 - s_)))(y * 8.6, .10 + .05 * math.sin(y * 9) + x * (pi - .10)), 16, 22, 'cloth', coat, 1., both=True)
            K.grid(lambda x, y: (u + s * (.045 + .07 * math.sin(y * pi) ** .8 * (1 - x)), v + .150 + .012 * (1 - x), z + 1.20 + .30 * y), 3, 10, 'cloth', tuple(np.array(coat) * .8), 1., both=True); K.tube([(u + s * .185, v, z + 1.43), (u + s * .225, v + .01, z + 1.30), (u + s * .235, v + .03, z + 1.08), (u + s * .225, v + .07, z + .84)], [.050, .058, .052, .044], 'cloth', coat, n=14)
        [K.turn(u - .02, v + .158, z + h, [(.010, -.004), (.010, .004), (0, .005)], 'plain', (.04, .03, .02), .3, n=9, way='v') if False else K.box(u - .028, u - .012, v + .150, v + .157, z + h, z + h + .016, 'plain', (.04, .03, .02), .3, e=.003) for h in (1.14, 1.04)]
def globe(K, u, v, z, r, col, hang=None): K.turn(u, v, z, [(0, -r)] + [(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(.15, pi - .15, 14)] + [(0, r)], 'glow', col, .16, n=26); K.tube([(u, v, z + r), (u, v, hang)], .004, 'plain', DARK, .5, n=5) if hang else None
def chochin(K, u, v, z, r, h, col=(.80, .045, .018), W=5, hang=3.3):
    """a paper lantern: ribs, a dark ring at either end, a lamp inside"""
    n = 13; pr = []
    for i in range(n * 3 + 1): t = i / (n * 3); k = (1 - (abs(2 * t - 1)) ** 2.4 * .52) * (1 - .035 * (i % 3 == 0)); pr.append((r * k, h * t))
    K.turn(u, v, z, pr, 'glow', col, .115, n=30); [K.turn(u, v, z + q, [(r * .50, -.012), (r * .52, 0), (r * .50, .016), (r * .3, .016)], 'plain', (.02, .02, .02), .4, n=22) for q in (0, h)]; K.tube([(u, v, z + h), (u, v, hang)], .004, 'plain', DARK, .5, n=5); lamp(K, u, v, z - .10, (1, .30, .10), W, r * .7)
def bulbs(K, P, r=.022, col=(1, .72, .40), g=1.3): [K.turn(p[0], p[1], p[2], [(0, -r), (r * .8, -r * .6), (r, 0), (r * .7, r * .7), (0, r)], 'glow', col, g, n=8) for p in P]
# ================================================================ the shops. a .. b their front, w the window
def tailor(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 4.2; R = K.R; room(K, r0, r1, 0, 3.45, D, 'paint', (.24, .27, .22), floorc=(.62, .48, .36), ceil=(.55, .50, .42)); back = -.30 - D; K.box(r0, r1, back, back + .03, 0, 1.0, 'wood', WALN, e=.008); K.box(r0, r1, back, back + .06, 1.0, 1.05, 'wood', WALN, e=.01)
    COL = [(.07, .09, .15), (.20, .20, .21), (.26, .15, .08), (.10, .17, .12), (.42, .36, .26), (.33, .05, .06), (.13, .11, .10), (.30, .31, .34), (.05, .05, .06), (.48, .30, .12)]
    for z in (1.25, 1.62, 1.99, 2.36, 2.73):   # bolts of cloth, their ends to the front
        K.box(r0 + .3, r1 - .3, back, back + .55, z - .03, z, 'wood', WALN, e=.006); u = r0 + .36
        while u < r1 - .48: r = R.uniform(.045, .085); c = tuple(np.array(COL[int(R.integers(10))]) * R.uniform(.8, 1.3)); L_ = R.uniform(.40, .56); K.push(u + r, back + .02, z + r); K.turn(0, 0, 0, [(r, 0), (r, L_ - .012), (r * .98, L_ - .003), (r * .27, L_ - .006), (r * .25, L_), (0, L_)], 'cloth', c, n=18, way='v'); K.turn(0, 0, 0, [(r * .24, L_ + .002), (0, L_ + .004)], 'plain', (.62, .52, .36), .7, n=10, way='v'); K.pop(); u += 2 * r + .008
    [K.box(r0 + .3 + (r1 - r0 - .6) * t - .015, r0 + .3 + (r1 - r0 - .6) * t + .015, back, back + .55, 1.05, 3.0, 'wood', WALN) for t in (0, .5, 1)]
    m = (r0 + r1) / 2; K.box(m - 1.35, m + 1.35, -3.05, -1.95, .84, .90, 'wood', OAK, e=.012); [K.box(m + x - .05, m + x + .05, y - .05, y + .05, 0, .84, 'wood', OAK) for x in (-1.25, 1.25) for y in (-2.95, -2.05)]; K.box(m - 1.3, m + 1.3, -2.95, -2.05, .22, .25, 'wood', OAK)   # where he cuts
    K.grid(lambda x, y: (m - 1.1 + 1.5 * x, -2.93 + 1.0 * y, .912 + .005 * math.sin(x * 14 - y * 5) + .006 * math.sin(4 * x - y * 9)), 24, 14, 'cloth', (.07, .10, .17), 1.); K.grid(lambda x, y: (m - 1.1 + 1.5 * x, -1.93 + .012 * math.sin(x * 22) * y, .905 - .42 * y), 40, 8, 'cloth', (.07, .10, .17), 1., both=True)
    [K.tube([(m - .3 + q * .02, -2.3 - .02 * q, .925), (m - .08, -2.42, .925), (m + .10, -2.52 + q * .03, .925)], .006, 'steel', STEEL, .2, n=6) for q in (-1, 1)]; [K.box(m + .55 + i * .12, m + .62 + i * .12, -2.6, -2.25 - .1 * i, .905, .912, 'wood', (.70, .55, .32)) for i in range(2)]; K.box(m + .95, m + 1.2, -2.8, -2.6, .90, .96, 'cloth', (.42, .05, .05), e=.02)
    # the machine by the window, black and gold, its lamp on
    x = w[0] + 1.15; K.box(x - .5, x + .5, -1.45, -.95, .72, .76, 'wood', WALN, e=.01); [K.tube([(x + s * .42, -1.38, 0), (x + s * .36, -1.2, .36), (x + s * .42, -1.02, .72)], .014, 'metal', IRON, n=7) for s in (-1, 1)]; [K.tube([(x + s * .42, -1.02, 0), (x + s * .36, -1.2, .36), (x + s * .42, -1.38, .72)], .014, 'metal', IRON, n=7) for s in (-1, 1)]; BL = (.012, .012, .014); K.box(x - .22, x + .22, -1.29, -1.11, .76, .79, 'plain', BL, .16, e=.012); K.box(x + .12, x + .20, -1.24, -1.16, .79, 1.02, 'plain', BL, .14, e=.02); K.tube([(x + .16, -1.20, 1.0), (x + .02, -1.20, 1.045), (x - .14, -1.20, 1.02), (x - .17, -1.20, .95)], [.045, .040, .036, .030], 'plain', BL, .14, n=14); K.tube([(x - .17, -1.20, .95), (x - .17, -1.20, .795)], .005, 'steel', STEEL, .2); K.turn(x + .225, -1.20, .95, [(.012, 0), (.012, .02), (.075, .02), (.075, .035), (.06, .035)], 'steel', BRASS, .25, n=22, way='u'); K.grid(lambda q, y: (x - .5 + .75 * q, -.98 - .5 * y, .772 + .05 * math.exp(-((q - .25) / .12) ** 2) * math.sin(y * pi) + .006 * math.sin(q * 20 + y * 6)), 22, 12, 'cloth', (.24, .13, .07), 1.); lamp(K, x - .1, -1.12, 1.10, BULB, 6, .02); K.tube([(x + .3, -1.4, .76), (x + .3, -1.4, 1.2), (x + .06, -1.22, 1.30)], .008, 'steel', BRASS, .3); K.turn(x + .02, -1.2, 1.20, [(.07, 0), (.05, .06), (.02, .09)], 'plain', (.05, .16, .12), .25, n=18); K.turn(x + .02, -1.2, 1.205, [(0, 0), (.02, .01), (0, .05)], 'glow', BULB, 1.2, n=10)
    # thread, a hundred colours, on pegs
    for i in range(11):
        for j in range(7): c = np.array([(.6, .05, .05), (.65, .35, .05), (.62, .55, .10), (.08, .30, .12), (.05, .18, .42), (.22, .08, .30), (.60, .58, .52), (.03, .03, .03), (.35, .18, .08), (.55, .22, .30), (.10, .32, .32)][(i + j // 3) % 11]) * (.7 + .1 * j); K.turn(r0 + .10, -1.0 - i * .115, 1.25 + j * .13, [(.012, 0), (.024, .002), (.024, .008), (.019, .010), (.020, .055), (.024, .057), (.024, .063), (0, .063)], 'cloth', tuple(c), n=9, way='z') if False else K.turn(r0 + .03, -1.0 - i * .115, 1.25 + j * .13, [(.026, 0), (.026, .008), (.021, .010), (.022, .056), (.026, .058), (.026, .066), (0, .066)], 'cloth', tuple(c), n=10, way='u')
    formd(K, w[1] - .55, -.62, .0 + .18, (.60, .52, .40), coat=(.055, .075, .13)); formd(K, w[1] - 1.45, -.80, .18, (.60, .52, .40), coat=(.25, .20, .14)); K.box(w[1] - 1.95, w[1] - .1, -1.15, -.25, 0, .18, 'wood', OAK, e=.012); formd(K, r1 - .55, -2.9, 0); frame(K, r1 - 1.1, back + .56, 1.6, .001, .001, 's9') if 0 else None
    [pendant(K, m + s * .8, -2.45, 2.35, 3.45, (.05, .10, .08), W=24, r=.19) for s in (-1, 1)]; pendant(K, w[1] - .95, -.75, 2.6, 3.45, (.5, .4, .2), W=15, r=.13); fill(K, m, -1.9, 3.0, 26)
def bakery(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 5.0; R = K.R; room(K, r0, r1, 0, 3.5, D, 'tile', (.66, .62, .54), floorm='tile', floorc=(.46, .40, .34), ceil=(.62, .56, .46), skirt=None); back = -.30 - D; m = (r0 + r1) / 2
    # the oven: brick all the way up, an iron door open, and the fire in it
    o0, o1 = m - 1.55, m + 1.55; K.box(o0, o1, back, back + .9, 0, 1.0, 'brick', (.52, .40, .34)); K.box(o0, o1, back, back + .9, 1.72, 3.5, 'brick', (.52, .40, .34)); [K.box(p, q, back, back + .9, 1.0, 1.72, 'brick', (.52, .40, .34)) for p, q in ((o0, m - .72), (m + .72, o1))]; K.box(m - .95, m + .95, back + .84, back + 1.12, .92, 1.0, 'plaster', (.42, .40, .38), e=.015)
    for i in range(13): t = pi * i / 12; K.push(m - math.cos(t) * .80, back + .92, 1.05 + math.sin(t) * .62, roll=0); K.box(-.055, .055, -.05, .03, -.045, .045, 'brick', (.60, .34, .24), e=.008); K.pop()
    K.quad((m - .72, back + .30, 1.0), (m + .72, back + .30, 1.0), (m + .72, back + .30, 1.72), (m - .72, back + .30, 1.72), 'plaster', (.10, .05, .03), n=(0, 1, 0)); K.box(m - .72, m + .72, back + .3, back + .9, .995, 1.0, 'plaster', (.20, .12, .08), e=0)
    for i in range(34): x = m - .62 + 1.24 * R.random(); y = back + .33 + .16 * R.random(); K.push(x, y, 1.0, yaw=R.random() * 6); K.box(-.05, .05, -.03, .03, 0, .03 + .05 * R.random(), 'glow', (1, .15 + .09 * R.random(), .015), .07 + .22 * R.random(), e=.01); K.pop()
    lamp(K, m, back + .72, 1.24, (1, .36, .10), 34, .12); [loaf(K, m - .45 + i * .30, back + .66 + .05 * (i % 2), 1.0, .26, .075, seed=i, yaw=pi / 2 + R.normal(0, .1)) for i in range(4)]
    [K.box(p, q, back + .90, back + .93, 1.02, 1.60, 'metal', (.10, .09, .09), e=.01) for p, q in ((m - 1.42, m - .80),)]; K.tube([(m + .95, back + 1.05, .2), (m + 1.35, back + 1.0, 2.9)], .016, 'wood', OAK, n=8); K.box(m + 1.22, m + 1.50, back + .98, back + 1.0, 2.6, 3.1, 'wood', OAK, e=.01)
    # racks of what is done
    for k, u0 in enumerate((r0 + .12, r1 - 1.12)):
        for x in (0, .98): [K.tube([(u0 + x, back + .12 + y, 0), (u0 + x, back + .12 + y, 2.35)], .014, 'steel', STEEL, .3, n=8) for y in (0, .60)]
        for j, z in enumerate(np.arange(.25, 2.3, .29)):
            K.box(u0, u0 + .98, back + .12, back + .72, z - .012, z, 'steel', STEEL, .35, e=.003); n = 5 if (j + k) % 3 else 9
            for i in range(n): loaf(K, u0 + .10 + i * (.80 / (n - 1)), back + .42 + R.normal(0, .01), z, .50 if n == 9 else .34, .034 if n == 9 else .078, col=[(.52, .27, .09), (.40, .19, .07), (.60, .36, .13)][int(R.integers(3))], yaw=pi / 2 + R.normal(0, .05), seed=int(R.integers(99)), cuts=6 if n == 9 else 3)
    # the bench he works at: flour, dough, a pin
    K.box(m - 1.5, m + 1.5, -3.0, -2.1, .84, .91, 'wood', (.60, .48, .34), e=.012); [K.box(m + x - .05, m + x + .05, y - .05, y + .05, 0, .84, 'wood', OAK) for x in (-1.4, 1.4) for y in (-2.9, -2.2)]; K.box(m - 1.45, m + 1.45, -2.95, -2.15, .25, .28, 'wood', OAK); [sack(K, m - 1.1 + i * .52, -2.55, .28, .20, .46, seed=i) for i in range(4)]
    Q = [(m + x, -2.55 + y, wd) for x, y, wd in ((-.95, .12, .13), (-.62, -.20, .10), (-.05, .05, .20), (.28, -.18, .12), (.05, .28, .15), (-.35, .22, .09))]   # flour, thrown by hand: dense where it fell, single grains further out
    for i in range(1500): cx, cy, wd = Q[int(R.integers(len(Q)))]; d = abs(R.normal(0, 1)); an = R.random() * 6.283; x_, y_ = cx + wd * d * math.cos(an), cy + wd * .7 * d * math.sin(an); rr = R.uniform(.0015, .0042) * (1.9 if d < .5 else 1.); K.grid((lambda cx, cy, rr, ph: lambda x, y: (cx + rr * (.05 + .95 * y) * math.cos(-x * 2 * pi) * (1 + .3 * math.sin(ph + x * 12.566)), cy + rr * (.05 + .95 * y) * math.sin(-x * 2 * pi), .9105 + .0012 * (1 - y)))(x_, y_, rr, i), 6, 1, 'cloth', (.66, .62, .54), 1.) if abs(y_ + 2.55) < .42 and abs(x_ - m) < 1.45 else None
    for i in range(7): x, y = m + .55 + (i % 4) * .20, -2.75 + (i // 4) * .22; K.turn(x, y, .91, [(.062, 0), (.078, .02), (.070, .05), (.035, .068), (0, .072)], 'cloth', (.74, .64, .48), n=16)
    K.tube([(m - .95, -2.35, .945), (m - .52, -2.42, .945)], .032, 'wood', (.70, .52, .34), n=14); [K.tube([(m - .95 - .10 + s * .0, -2.334, .945), (m - .95, -2.35, .945)], .013, 'wood', (.70, .52, .34), n=8) for s in (0,)]; K.turn(m - 1.2, -2.7, .91, [(.09, 0), (.15, .07), (.155, .10), (.14, .10), (.085, .02), (0, .02)], 'plain', (.60, .56, .48), .3, n=24)
    # the window: baskets of rolls, long loaves standing up, a tray of croissants
    K.box(w[0], w[1], -1.05, -.16, .55, .60, 'wood', OAK, e=.01); K.box(w[0], w[1], -1.05, -1.0, 0, .55, 'wood', OAK); u = w[0] + .42; k = 0
    while u < w[1] - .3:
        if k % 3 == 0: basket(K, u, -.60, .60, .62, .42, .16); [loaf(K, u + R.uniform(-.2, .2), -.60 + R.uniform(-.11, .11), .70 + .05 * (i // 7), .12, .046, col=(.62, .38, .14), yaw=R.random() * 6, seed=i, cuts=1) for i in range(15)]; u += .80
        elif k % 3 == 1: K.box(u - .30, u + .42, -.86, -.36, .60, .615, 'steel', STEEL, .3, e=.004); [K.grid((lambda cx, cy, q: lambda x, y: (lambda t, a: (cx + .062 * math.cos(t) * 1.15 + (.026 * math.sin(pi * y) ** .8 * (1 + .12 * math.sin(y * 28))) * math.cos(a) * math.cos(t), cy + .062 * math.sin(t) + (.026 * math.sin(pi * y) ** .8 * (1 + .12 * math.sin(y * 28))) * math.cos(a) * math.sin(t), .64 + .024 * math.sin(pi * y) ** .8 * math.sin(a)))(-.5 + y * (pi + 1.0), x * 2 * pi))(u - .20 + (i % 4) * .17, -.75 + (i // 4) * .15, 0), 9, 22, 'cloth', tuple(np.array((.62, .33, .10)) * R.uniform(.8, 1.15)), 1.) for i in range(12)]; u += .82
        else: basket(K, u, -.62, .60, .34, .34, .30); [loaf(K, 0, 0, 0, .01, .001) if 0 else (K.push(u + .10 * math.cos(i * 2.4), -.62 + .10 * math.sin(i * 2.4), .70, pitch=.12 * math.sin(i * 2.4), roll=pi / 2 + .14 * math.cos(i * 2.4)), loaf(K, -.27, 0, -.02, .60, .034, seed=i, cuts=7), K.pop()) for i in range(7)]; u += .62
        k += 1
    [pendant(K, m + x, -2.55, 2.45, 3.5, (.55, .52, .46), W=24, r=.20) for x in (-.85, .85)]; [pendant(K, x, -.62, 2.62, 3.5, (.10, .10, .10), W=11, r=.12) for x in (w[0] + .8, w[1] - .8)]; fill(K, m, -1.9, 3.1, 26, (1, .70, .40)); paper(K, r0 + .7, back + .012, 2.6, .34, .34, 'p_swap') if 0 else None
    K.box(r0 + .02, r0 + .05, -2.4, -1.2, 1.35, 2.05, 'plain', (.03, .035, .03), .8); [K.tube([(r0 + .052, -2.3 + .1 * q, 1.95 - .11 * i), (r0 + .052, -2.3 + .1 * q + R.uniform(.05, .09), 1.95 - .11 * i)], .004, 'plain', (.7, .68, .6), .9, n=4) for i in range(6) for q in range(9) if R.random() < .75]
def bookshop(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 4.6; R = K.R; room(K, r0, r1, 0, 3.5, D, 'paint', (.10, .16, .15), floorc=(.60, .40, .28), ceil=(.50, .44, .34)); back = -.30 - D; m = (r0 + r1) / 2
    def case(u0, u1, v0, v1, z1=3.05, along='u', key=0):   # a bookcase, filled
        q = np.random.default_rng(90 + key); K.box(u0, u1, v0, v0 + .015, 0, z1, 'wood', WOODD, e=.002); n = max(1, round((u1 - u0) / .95)); [K.box(u0 + (u1 - u0) * i / n - .014, u0 + (u1 - u0) * i / n + .014, v0, v1, 0, z1, 'wood', WALN, e=.004) for i in range(n + 1)]; zs = np.linspace(.12, z1 - .32, max(2, int(z1 / .345)))
        for z in [*zs, z1]: K.box(u0, u1, v0, v1, z - .022, z, 'wood', WALN, e=.004)
        K.box(u0 - .03, u1 + .03, v0, v1 + .03, z1, z1 + .07, 'wood', WALN, e=.012)
        for z in zs: [books(K, u0 + (u1 - u0) * i / n + .02, u0 + (u1 - u0) * (i + 1) / n - .02, v0 + .02, v1 - .02, z, q) for i in range(n)]
    case(r0 + .05, r1 - .05, back, back + .28, key=1); K.push(r0, -.9, 0, yaw=-pi / 2); case(0, 3.6, 0, .26, key=2); K.pop(); K.push(r1, -4.5, 0, yaw=pi / 2); case(0, 3.0, 0, .26, key=3); K.pop()
    # a ladder on wheels, on its rail
    K.tube([(r0 + .1, back + .36, 2.62), (r1 - .1, back + .36, 2.62)], .012, 'steel', BRASS, .25); x = m + .9; [K.tube([(x + s * .21, back + .92, .05), (x + s * .19, back + .37, 2.62)], .020, 'wood', OAK, n=8) for s in (-1, 1)]; [K.tube([(x - .20, back + .92 - .55 * (t + .5) / 8, .05 + 2.57 * (t + .5) / 8), (x + .20, back + .92 - .55 * (t + .5) / 8, .05 + 2.57 * (t + .5) / 8)], .015, 'wood', OAK, n=8) for t in range(8)]
    # low tables of new ones, a pile of fives
    for tx, ty in ((m - 1.1, -2.2), (m + 1.0, -1.9)):
        K.box(tx - .62, tx + .62, ty - .38, ty + .38, .70, .74, 'wood', OAK, e=.01); [K.box(tx + sx * .56 - .025, tx + sx * .56 + .025, ty + sy * .32 - .025, ty + sy * .32 + .025, 0, .70, 'wood', OAK) for sx in (-1, 1) for sy in (-1, 1)]
        for i in range(5):
            for j in range(2):
                c = np.array([(.45, .07, .05), (.06, .16, .30), (.62, .50, .22), (.10, .22, .14), (.62, .58, .50), (.20, .10, .22)][int(R.integers(6))]); h = 0
                for _ in range(int(R.integers(1, 7))): t = .026; K.push(tx - .48 + i * .24, ty - .18 + j * .34, .74 + h, yaw=R.normal(0, .05)); K.box(-.075, .075, -.11, .11, 0, t, 'cloth', tuple(c), e=.003); K.box(-.070, .078, -.106, .106, .003, t - .003, 'cloth', (.68, .64, .54), e=0) if _ == 0 else None; K.pop(); h += t + .001
                K.push(tx - .48 + i * .24, ty - .18 + j * .34, .74 + h); K.box(-.05, .05, .02, .035, .0004, .0010, 'plain', (.75, .70, .55), .7, e=0); K.pop()
    # the armchair by the lamp: somebody always reads here
    from rooms import armchair
    x, y = m - 1.55, -3.55; armchair(K, x, y, 0, 0., (.10, .19, .135))
    K.turn(x + .78, y - .1, 0, [(.15, 0), (.15, .02), (.012, .04), (.012, 1.42), (0, 1.43)], 'steel', BRASS, .3); K.turn(x + .78, y - .1, 1.36, [(.20, 0), (.12, .24)], 'glow', (1, .62, .30), .18, n=24); lamp(K, x + .70, y - .05, 1.46, WARM, 34, .06)
    # the window: books that face the street, a globe, and room for the cat
    K.box(w[0], w[1], -.85, -.16, .55, .60, 'wood', WOODD, e=.01); K.box(w[0], w[1], -.88, -.84, 0, .60, 'wood', WOODD); C_ = [(.50, .06, .05), (.05, .13, .28), (.70, .56, .22), (.08, .22, .15), (.66, .62, .52), (.25, .10, .26), (.62, .28, .06), (.04, .05, .07)]
    for row, (v, z, n) in enumerate(((-.70, .60, 9), (-.42, .60, 8))):
        for i in range(n):
            u = w[0] + .30 + (w[1] - w[0] - .6) * i / (n - 1) + R.normal(0, .02)
            if row and i in (3, 4): continue
            c = np.array(C_[(i * 3 + row * 5) % 8]); h = R.uniform(.22, .30); wd = h * .68; K.push(u, v, z + (.16 if row == 0 else 0), pitch=.24); K.box(-wd / 2, wd / 2, -.022, 0, 0, h, 'cloth', tuple(c), e=.003); c2 = tuple(1 - (1 - c) * .35) if c.max() < .4 else tuple(c * .18); K.box(-wd * .36, wd * .36, 0, .0012, h * .66, h * .86, 'plain', c2, .7, e=0); K.box(-wd * .22, wd * .22, 0, .0012, h * .12, h * .16, 'plain', c2, .7, e=0); K.turn(0, .001, h * .42, [(.0, .0008), (wd * .20, .0008)], 'plain', c2, .7, n=18, way='v'); K.pop()
        if row == 0: K.box(w[0] + .1, w[1] - .1, -.80, -.60, .60, .76, 'cloth', (.16, .03, .04), e=.01)
    u = w[1] - .42; K.turn(u, -.40, .60, [(.10, 0), (.10, .015), (.02, .03), (.014, .09)], 'wood', WALN, n=18); K.turn(u, -.40, .82, [(.135 * math.sin(t), -.135 * math.cos(t)) for t in np.linspace(.02, pi - .02, 18)], 'plain', (.12, .26, .32), .3, n=30); K.tube([(u + .155 * math.sin(t) * .3, -.40 + .0, .82 + .155 * math.cos(t)) if 0 else (u + .152 * math.sin(t), -.40, .82 - .152 * math.cos(t)) for t in np.linspace(0, pi, 18)], .005, 'steel', BRASS, .25)
    [globe(K, m + s * 1.35, -2.35, 2.62, .15, (1, .80, .54), hang=3.5) for s in (-1, 1)]; [lamp(K, m + s * 1.35, -2.35, 2.62, WARM, 30, .14) for s in (-1, 1)]; [lamp(K, q, -.35, 2.86, WARM, 9, .03) for q in (w[0] + .8, w[1] - .8)]; [K.turn(q, -.35, 2.9, [(.05, 0), (.05, .12), (0, .12)], 'steel', BRASS, .3, n=14) for q in (w[0] + .8, w[1] - .8)]; fill(K, m, -1.8, 3.0, 18)
CAT = None
def noodles(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 4.4; R = K.R; room(K, r0, r1, 0, 3.45, D, 'paint', (.34, .07, .045), floorm='tile', floorc=(.20, .19, .18), ceil=(.20, .10, .07)); back = -.30 - D; m = (r0 + r1) / 2; K.box(r0, r1, back, back + .02, 0, 3.45, 'tile', (.62, .56, .46), e=0)
    # the counter goes along the room; who eats sits with their back to the street
    c0, c1 = r0 + .5, r1 - .5; K.box(c0, c1, -2.75, -2.25, 1.00, 1.05, 'wood', (.62, .40, .22), e=.012); K.box(c0 + .05, c1 - .05, -2.70, -2.62, 0, 1.0, 'wood', (.30, .10, .06)); n = 14; [K.box(c0 + .08 + (c1 - c0 - .16) * i / n, c0 + .08 + (c1 - c0 - .16) * (i + .82) / n, -2.62, -2.60, .08, .95, 'wood', (.34, .12, .07), e=.006) for i in range(n)]
    K.box(c0, c1, -2.80, -2.75, 1.05, 1.10, 'wood', (.45, .26, .14), e=.008)
    for i, x in enumerate(np.linspace(c0 + .55, c1 - .55, 6)): stool(K, x, -1.92, col=(.40, .05, .03))
    # where it is cooked: a steel range with deep pots, a hood over it, bowls in piles
    K.box(c0, c1, back + .02, back + .78, .0, .88, 'steel', (.50, .50, .50), .38, e=.008); K.box(c0, c1, back + .02, back + .78, .88, .90, 'steel', (.55, .55, .55), .25, e=.004)
    for i, x in enumerate((m - 1.35, m - .70, m + .02)):
        r = (.24, .21, .24)[i]; h = (.42, .30, .38)[i]; K.turn(x, back + .42, .90, [(r * .97, 0), (r, .02), (r, h), (r * 1.05, h + .008), (r * 1.05, h + .016), (r * .96, h + .016), (r * .96, h - .06)], 'steel', (.60, .60, .60), .24, n=30); K.turn(x, back + .42, .90 + h - .06, [(0, 0), (r * .96, 0)], 'plain', ((.50, .32, .14), (.62, .55, .40), (.45, .16, .06))[i], .08, n=26); [K.tube([(x + s * r, back + .42 - .05, .90 + h * .75), (x + s * (r + .05), back + .42, .90 + h * .75), (x + s * r, back + .42 + .05, .90 + h * .75)], .008, 'steel', STEEL, .3, n=6) for s in (-1, 1)]; K.turn(x, back + .42, .895, [(r * .7, 0), (r * .72, .006)], 'glow', (.10, .25, 1), .5, n=20)
    K.quad((c0 + .2, back + .02, 2.62), (m + .6, back + .02, 2.62), (m + .6, back + .95, 2.18), (c0 + .2, back + .95, 2.18), 'steel', (.50, .50, .50), .35, n=(0, .5, .85), big=False); K.box(c0 + .2, m + .6, back + .92, back + .95, 2.08, 2.18, 'steel', (.55, .55, .55), .3, e=.004); K.box(c0 + .2, m + .6, back + .02, back + .30, 2.6, 3.45, 'steel', (.45, .45, .45), .4)
    for z in (1.42, 1.80, 2.18):
        K.box(m + .75, c1, back + .02, back + .32, z - .02, z, 'wood', (.40, .22, .12), e=.005); u = m + .86
        while u < c1 - .1:
            r = .078; k = int(R.integers(3, 8)); cc = [(.62, .60, .54), (.06, .12, .28), (.50, .08, .05), (.04, .04, .045)][int(R.integers(4))]
            for j in range(k): K.turn(u, back + .17, z + j * .026, [(r * .45, 0), (r * .5, .008), (r, .052), (r * .94, .052)], 'plain', cc, .18, n=18)
            u += .175
    # on the counter: bowls that steam, sticks, small bottles, a lucky cat
    for i, x in enumerate(np.linspace(c0 + .55, c1 - .55, 6)):
        if i in (1, 2, 4): K.turn(x, -2.42, 1.05, [(.045, 0), (.05, .01), (.095, .070), (.098, .078), (.088, .074)], 'plain', ((.05, .08, .20), (.50, .07, .04), (.62, .60, .54))[i % 3], .15, n=26); K.turn(x, -2.42, 1.112, [(0, 0), (.086, 0)], 'plain', (.48, .26, .09), .12, n=22); [K.tube([(x - .06 + .02 * q, -2.45 + .02 * math.sin(q * 3), 1.115), (x + .0, -2.41 + .02 * math.cos(q * 5), 1.122), (x + .055, -2.44 + .03 * math.sin(q * 7), 1.114)], .0035, 'cloth', (.74, .62, .36), n=5) for q in range(6)]; K.turn(x + .03, -2.40, 1.114, [(.022, 0), (.02, .008), (0, .010)], 'cloth', (.80, .74, .60), n=12)
        K.turn(x + .22, -2.62, 1.05, [(.035, 0), (.035, .10), (.031, .10)], 'plain', (.10, .06, .04), .4, n=14); [K.tube([(x + .22 + .01 * math.cos(q), -2.62 + .01 * math.sin(q), 1.06), (x + .22 + .028 * math.cos(q), -2.62 + .028 * math.sin(q), 1.27)], .003, 'wood', (.62, .44, .26), n=5) for q in range(7)]; K.turn(x + .31, -2.64, 1.05, [(.022, 0), (.024, .06), (.010, .085), (.010, .10), (0, .10)], 'plain', (.03, .015, .01) if i % 2 else (.40, .06, .03), .15, n=12)
    x = c1 - .22; K.turn(x, -2.5, 1.05, [(.06, 0), (.075, .04), (.062, .11), (.045, .13)], 'plain', (.72, .68, .60), .2, n=20); K.turn(x, -2.5, 1.205, [(0, -.055), (.045, -.035), (.058, 0), (.045, .035), (0, .05)], 'plain', (.72, .68, .60), .2, n=20); [K.turn(x + s * .034, -2.5, 1.245, [(.018, 0), (0, .032)], 'plain', (.72, .68, .60), .2, n=8) for s in (-1, 1)]; K.tube([(x + .055, -2.48, 1.12), (x + .075, -2.47, 1.20), (x + .062, -2.47, 1.27)], [.020, .019, .020], 'plain', (.72, .68, .60), .2, n=10); K.turn(x, -2.44, 1.145, [(.014, 0), (.016, .008), (0, .016)], 'steel', BRASS, .25, n=10)
    # what there is today, on wood; lanterns
    for i in range(9): K.box(c0 + .1 + i * .19, c0 + .24 + i * .19, back + .97 if 0 else back + .955, back + .967, 2.20, 2.52, 'wood', (.66, .50, .30), e=.004) if c0 + .24 + i * .19 < m + .55 else None; [K.box(c0 + .145 + i * .19 + R.uniform(-.012, .012), c0 + .195 + i * .19 + R.uniform(-.012, .012), back + .967, back + .9685, 2.24 + q * .062, 2.248 + q * .062 + R.uniform(.004, .03), 'plain', (.05, .02, .02), .8, e=0) for q in range(4)] if c0 + .24 + i * .19 < m + .55 else None
    [chochin(K, x, -.62, 2.28 + .04 * (i % 2), .17, .42, W=8) for i, x in enumerate(np.linspace(w[0] + .5, w[1] - .5, 5))]; [pendant(K, x, -2.35, 2.12, 3.45, (.03, .03, .03), W=20, r=.13) for x in (m - 1.6, m, m + 1.6)]; lamp(K, m - .5, back + .7, 2.02, (1, .86, .66), 34, .1); fill(K, m, -1.5, 3.0, 12, (1, .42, .20))
    # half a curtain over the door and the window
    for i in range(6): u = w[0] + .12 + i * (w[1] - w[0] - .24) / 6; wd = (w[1] - w[0] - .24) / 6 - .02; K.grid((lambda u, wd, i: lambda x, y: (u + wd * x, -.24 + .012 * math.sin(x * 9 + i) * (1 - y) + .02 * (1 - y), 2.02 + .42 * y))(u, wd, i), 10, 6, 'cloth', (.05, .07, .16), 1., both=True) if 0 else None
def flowers(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 4.2; R = K.R; room(K, r0, r1, 0, 3.5, D, 'plaster', (.52, .56, .46), floorm='tile', floorc=(.34, .33, .30), ceil=(.55, .54, .46), skirt=None); back = -.30 - D; m = (r0 + r1) / 2; KIN = ['rose', 'tulip', 'daisy', 'iris', 'peony', 'sun', 'corn']
    # three steps of buckets in the window, more along the walls
    for j, (v, z) in enumerate(((-.42, .30), (-.78, .52), (-1.14, .74))):
        K.box(w[0] + .02, w[1] - .02, v - .18, v + .18, 0, z, 'wood', (.30, .24, .18), e=.01); n = int((w[1] - w[0] - .2) / .34)
        for i in range(n): x = w[0] + .24 + (w[1] - w[0] - .48) * i / (n - 1); bucket(K, x, v, z, .11, .21); bunch(K, x, v, z + .03, KIN[(i * 2 + j * 3) % 7], R, n=13, r=.14, h=.40)
    for k, (u, s) in enumerate(((r0 + .32, 1), (r1 - .32, -1))):
        for i in range(5): bucket(K, u, -1.75 - i * .44, 0, .15, .34, (.10, .22, .18)); bunch(K, u, -1.75 - i * .44, .04, KIN[(i + k * 3) % 7], R, n=17, r=.19, h=.66)
    # the table where they are tied: paper on a roll, twine, scissors, cut stalks
    K.box(m - 1.1, m + 1.1, -3.0, -2.2, .86, .91, 'wood', OAK, e=.012); [K.box(m + x - .04, m + x + .04, y - .04, y + .04, 0, .86, 'wood', OAK) for x in (-1.0, 1.0) for y in (-2.9, -2.3)]; K.tube([(m + .35, -2.82, .99), (m + 1.0, -2.82, .99)], .055, 'cloth', (.52, .36, .20), n=18); K.grid(lambda x, y: (m + .38 + .58 * x, -2.76 + .5 * y, .913 + .06 * (1 - y) ** 6), 4, 12, 'cloth', (.52, .36, .20), 1., both=True); K.turn(m - .85, -2.75, .91, [(.05, 0), (.052, .01), (.052, .09), (.05, .10), (.02, .10)], 'cloth', (.62, .50, .30), n=16)
    [K.tube([(m - .4 + R.normal(0, .25), -2.5 + R.normal(0, .12), .915), (m - .4 + R.normal(0, .25), -2.5 + R.normal(0, .12), .917)], .003, 'plain', (.06, .16, .05), .5, n=4) for _ in range(22)]
    for z in (1.35, 1.85, 2.35):   # pots at the back
        K.box(r0 + .3, r1 - .3, back, back + .32, z - .03, z, 'wood', (.42, .36, .28), e=.006); u = r0 + .5
        while u < r1 - .45:
            h = R.uniform(.10, .15); K.turn(u, back + .17, z, [(.05, 0), (.07, h), (.076, h), (.076, h + .02), (.062, h + .02), (.05, h), (0, h)], 'plaster', [(.62, .25, .13), (.55, .54, .48), (.10, .16, .18)][int(R.integers(3))], n=16); k = int(R.integers(4)); c = np.array([(.045, .13, .035), (.09, .17, .04), (.05, .12, .06), (.035, .10, .03)][k])
            for _ in range([18, 26, 14, 20][k]): l = [.26, .15, .34, .18][k] * R.uniform(.7, 1.2); leaf_(K, (u, back + .17, z + h), R.uniform(0, 6.28), R.uniform(.5, 1.45), l, l * [.10, .26, .055, .20][k], [.55, .35, .30, .6][k] * R.uniform(.6, 1.3), tuple(c * R.uniform(.6, 1.6)))
            u += R.uniform(.24, .34)
    for i, x in enumerate((m - 1.9, m - .6, m + .7, m + 2.0)):   # ferns that hang
        z = 2.45 + .12 * (i % 2); y = -1.75 - .3 * (i % 2); K.turn(x, y, z, [(.03, -.12), (.12, -.08), (.15, .0), (.14, .0)], 'wood', (.30, .20, .12), n=16); [K.tube([(x + .14 * math.cos(q), y + .14 * math.sin(q), z), (x, y, z + .55)], .003, 'steel', STEEL, .4, n=4) for q in (0, 2.09, 4.19)]; K.tube([(x, y, z + .55), (x, y, 3.5)], .003, 'steel', STEEL, .4, n=4)
        for _ in range(46): l = R.uniform(.32, .55); leaf_(K, (x, y, z), R.uniform(0, 6.28), R.uniform(.1, 1.0), l, l * .085, R.uniform(1.1, 2.0), tuple(np.array((.05, .16, .045)) * R.uniform(.6, 1.5)))
    [pendant(K, m + x, -2.5, 2.5, 3.5, (.50, .50, .44), W=30, r=.19) for x in (-.8, .8)]; [pendant(K, x, -.75, 2.72, 3.5, (.08, .12, .10), W=17, r=.12) for x in (w[0] + .9, w[1] - .9)]; fill(K, m, -1.7, 3.1, 30, (1, .84, .62))
# ================================================================ the west end: The Orpheum
DOT = dict(O='01110 10001 10001 10001 10001 10001 01110', R='11110 10001 10001 11110 10100 10010 10001', P='11110 10001 10001 11110 10000 10000 10000', H='10001 10001 10001 11111 10001 10001 10001', E='11111 10000 10000 11110 10000 10000 11111', U='10001 10001 10001 10001 10001 10001 01110', M='10001 11011 10101 10101 10001 10001 10001')
def cinema(K):
    K.at((X0, YS - .35, 0), (0, 1, 0), (1, 0, 0)); W = -8.25 - (YS - .35); m = W / 2; CR = (.62, .55, .42); R = K.R; RED = (.42, .04, .035); GO = BRASS
    wall(K, 0, W, 4.7, 11.6, [(m - 3.9, m - 2.9, 6.0, 9.4), (m + 2.9, m + 3.9, 6.0, 9.4)], 'plaster', CR); wall(K, 0, W, 0, 3.55, [(m - 3.0, m + 3.0, 0, 3.55)], 'tile', (.10, .14, .13)); K.box(0, W, -.2, .02, 3.5, 4.75, 'plaster', CR)
    for i, (w_, z0, z1) in enumerate(((4.6, 11.6, 12.3), (3.5, 12.3, 12.95), (2.3, 12.95, 13.5))): K.box(m - w_, m + w_, -.35, .10, z0, z1, 'plaster', CR, e=.02); K.box(m - w_ - .05, m + w_ + .05, -.38, .16, z1 - .10, z1, 'plaster', STONE, e=.02)
    for u in np.arange(.5, W - .3, .46):
        if abs(u - m) < 1.15 or any(abs(u - m - s * 3.4) < .85 for s in (-1, 1)): continue
        K.box(u - .10, u + .10, .0, .10, 5.1, 11.2, 'plaster', tuple(np.array(CR) * 1.06), e=.04, skip='b')
    for s in (-1, 1): q = m + s * 3.4; [K.box(q - .5 + i * .25 - .012, q - .5 + i * .25 + .012, -.10, -.07, 6.0, 9.4, 'metal', IRON, e=.003) for i in range(5)]; [K.box(q - .5, q + .5, -.10, -.07, z - .012, z + .012, 'metal', IRON, e=.003) for z in np.arange(6.4, 9.4, .5)]; K.quad((q - .5, -.12, 6.0), (q + .5, -.12, 6.0), (q + .5, -.12, 9.4), (q - .5, -.12, 9.4), 'glow', (1, .52, .20), .05, n=(0, 1, 0)); K.box(q - .62, q + .62, -.02, .12, 5.86, 6.0, 'plaster', STONE, e=.02)
    # its name down the tower, letter under letter, in lamps
    K.box(m - .62, m + .62, .0, .55, 5.0, 11.9, 'metal', (.26, .03, .03), e=.02); K.box(m - .70, m + .70, .05, .50, 4.95, 5.05, 'steel', GO, .3); K.box(m - .70, m + .70, .05, .50, 11.85, 11.95, 'steel', GO, .3)
    for i, c in enumerate('ORPHEUM'):
        for r_, row in enumerate(DOT[c].split()):
            for q, on in enumerate(row):
                if on == '1': u, z = m - .32 + q * .16, 11.58 - i * .94 - r_ * .104; K.group = 'neon'; K.turn(u, .56, z, [(.036, 0), (.040, .02), (.028, .05), (0, .06)], 'glow', (1, .66, .30), 1.5, n=8, way='v'); K.group = 'still'
        lamp(K, m, .95, 11.2 - i * .93, (1, .58, .26), 26, .3)
    for s in (-1, 1):
        for i, z in enumerate(np.arange(5.2, 11.8, .22)): K.group = f'chase{i % 3}'; K.turn(m + s * .62, .30, z, [(.032, 0), (.034, .02), (.022, .045), (0, .052)], 'glow', (1, .72, .40), 1.4, n=7, way='u') if s > 0 else K.turn(m - .62, .30, z, [(.032, 0), (.034, -.02), (.022, -.045), (0, -.052)], 'glow', (1, .72, .40), 1.4, n=7, way='u')
    K.group = 'still'
    # the canopy, its letters, its lamps underneath
    A = [(m - 3.6, .02), (m - 2.9, 2.15), (m + 2.9, 2.15), (m + 3.6, .02)]; z0, z1 = 3.55, 4.62
    K.face([(A[0][0], A[0][1], z0), (A[3][0], A[3][1], z0), (A[2][0], A[2][1], z0), (A[1][0], A[1][1], z0)], 'plaster', (.60, .52, .40), n=(0, 0, -1)); K.face([(p[0], p[1], z1 + .10) for p in A], 'metal', (.12, .12, .12), n=(0, 0, 1))
    for (p, q) in ((A[0], A[1]), (A[1], A[2]), (A[2], A[3])):
        L_ = math.hypot(q[0] - p[0], q[1] - p[1]); yw = math.atan2(q[1] - p[1], q[0] - p[0]); K.push(p[0], p[1], 0, yaw=yw); f = 1 if p is not A[1] else 1
        K.box(0, L_, -.05, .0, z0, z1 + .10, 'metal', RED, e=.01); [K.box(-.02, L_ + .02, -.01, .07, z, z + .09, 'steel', GO, .28, e=.012) for z in (z0 - .02, z1 + .02)]; c = PIC['marquee']; wd = min(L_ - .2, (z1 - z0 - .22) * 4.35)
        K.quad((.08, .004, z0 + .10), (L_ - .08, .004, z0 + .10), (L_ - .08, .004, z1 - .02), (.08, .004, z1 - .02), 'plain', (.72, .69, .60), .5, n=(0, 1, 0)); K.pic([(L_ / 2 - wd / 2, .010, z0 + .11), (L_ / 2 + wd / 2, .010, z0 + .11), (L_ / 2 + wd / 2, .010, z1 - .03), (L_ / 2 - wd / 2, .010, z1 - .03)], c, .34); n = int(L_ / .15)
        for i in range(n):
            for z in (z0 + .03, z1 + .065): K.group = f'chase{i % 3}'; K.turn(.08 + (L_ - .16) * i / (n - 1), .07, z, [(.030, 0), (.032, .018), (.021, .042), (0, .048)], 'glow', (1, .74, .42), 1.4, n=7, way='v')
        K.group = 'still'; lamp(K, L_ / 2, .9, (z0 + z1) / 2, (1, .70, .42), 26 * L_ / 5, .4); K.pop()
    for i in range(9):
        for j in range(4): u = m - 2.7 + 5.4 * i / 8; v = .30 + j * .50; K.turn(u, v, z0 - .055, [(0, 0), (.035, .01), (.045, .035), (.04, .055)], 'glow', (1, .76, .46), 1.1, n=9); K.turn(u, v, z0 - .012, [(.075, 0), (.06, .012)], 'steel', GO, .3, n=12)
    [lamp(K, m + x, y, z0 - .22, (1, .70, .40), 42, .25) for x in (-1.9, 0, 1.9) for y in (.55, 1.55)]
    # the lobby: a booth in the middle, doors behind it, a red carpet, light
    room(K, m - 3.0, m + 3.0, 0, 3.5, 5.2, 'paint', (.36, .055, .045), floorm='cloth', floorc=(.42, .05, .05), ceil=(.62, .52, .38), v=-1.7, skirt=GO); [K.box(m + s * 3.0 - .05, m + s * 3.0 + .05, -1.75, .0, 0, 3.55, 'tile', (.10, .14, .13)) for s in (-1, 1)]; K.box(m - 3, m + 3, -1.8, .0, .0, .105, 'tile', (.45, .42, .36), e=.0); K.box(m - 3, m + 3, -1.8, .0, 3.45, 3.55, 'plaster', (.60, .52, .40), e=0)
    for x in (-2.35, -1.45, 1.45, 2.35):
        u0, u1 = m + x - .43, m + x + .43; [K.box(p, q, -1.78, -1.72, .10, 2.5, 'wood', (.32, .10, .06), e=.01) for p, q in ((u0, u0 + .10), (u1 - .10, u1))]; [K.box(u0, u1, -1.78, -1.72, a_, b_, 'wood', (.32, .10, .06), e=.01) for a_, b_ in ((.10, .42), (2.38, 2.5))]; glass(K, u0 + .10, u1 - .10, -1.75, .42, 2.38, .3); K.tube([(u0 + .16, -1.68, 1.35), (u1 - .16, -1.68, 1.0)], .016, 'steel', GO, .25)
    K.box(m - 3, m + 3, -1.8, -1.7, 2.5, 3.45, 'wood', (.32, .10, .06), e=.01); bx, by = m, -.95
    K.box(bx - .62, bx + .62, by - .62, by + .55, .10, 1.02, 'wood', (.34, .11, .06), e=.02); K.box(bx - .70, bx + .70, by - .66, by + .66, 1.02, 1.07, 'steel', GO, .28, e=.01); [K.tube([(bx + sx * .62, by + sy, 1.07), (bx + sx * .62, by + sy, 2.25)], .022, 'steel', GO, .28) for sx in (-1, 1) for sy in (-.60, .56)]; K.box(bx - .72, bx + .72, by - .70, by + .68, 2.25, 2.45, 'wood', (.34, .11, .06), e=.03); glass(K, bx - .60, bx + .60, by + .56, 1.34, 2.25, .2); lamp(K, bx, by, 2.14, BULB, 14, .06); K.turn(bx, by, 2.18, [(0, 0), (.07, .02), (.08, .06)], 'glow', BULB, .9, n=16)
    [K.turn(bx - .3 + i * .12, by + .30, 1.07, [(.045, 0), (.045, .035), (.012, .036)], 'cloth', c_, n=14) for i, c_ in enumerate(((.65, .20, .20), (.20, .45, .40), (.70, .55, .20)))]; [globe(K, m + x, -3.6, 2.7, .17, (1, .72, .44), hang=3.5) for x in (-1.6, 1.6)]; [lamp(K, m + x, -3.6, 2.6, WARM, 44, .16) for x in (-1.6, 1.6)]; K.box(m - 1.5, m + 1.5, -6.6, -6.0, 0, 1.05, 'wood', (.34, .11, .06), e=.02); K.box(m - 1.55, m + 1.55, -6.65, -5.95, 1.05, 1.10, 'steel', GO, .3); K.box(m + .2, m + 1.2, -6.5, -6.1, 1.10, 1.90, 'plain', (.60, .06, .05), .25, e=.02); K.box(m + .26, m + 1.14, -6.12, -6.095, 1.2, 1.8, 'glow', (1, .72, .36), .3)
    # what is on: frames with lamps round them
    for i, u in enumerate((.95, 2.05, W - 2.05, W - .95)):
        K.box(u - .42, u + .42, .02, .08, .80, 2.05, 'steel', GO, .30, e=.012); K.pic([(u - .36, .082, .86), (u + .36, .082, .86), (u + .36, .082, 1.99), (u - .36, .082, 1.99)], PIC[f'm{i}'], .10); lamp(K, u, .55, 2.45, (1, .74, .46), 9, .08); K.tube([(u - .3, .08, 2.18), (u - .3, .2, 2.22), (u + .3, .2, 2.22), (u + .3, .08, 2.18)], .008, 'steel', GO, .3); K.box(u - .32, u + .32, .16, .24, 2.20, 2.25, 'steel', GO, .3, e=.01); K.quad((u - .30, .17, 2.199), (u + .30, .17, 2.199), (u + .30, .23, 2.199), (u - .30, .23, 2.199), 'glow', BULB, .9, n=(0, 0, -1))
    for s in (-1, 1): cornice(K, 0 if s < 0 else m + 4.6, m - 4.6 if s < 0 else W, 11.5, 1.)
# ================================================================ the north side, the archway in it
def north(K):
    K.at((X0, YNF, 0), (1, 0, 0), (0, -1, 0)); g = -X0; B1, B2, B3 = (.44, .40, .38), (.52, .47, .42), (.38, .33, .31); R = K.R
    # a hardware shop, shut; what is in its window is seen by the lamps outside
    w, d = front(K, 0.2, 7.6, (.12, .10, .085), 'f_iron', door=1, lamps=2, W=11); r0, r1 = .32, 7.48; room(K, r0, r1, 0, 3.4, 3.0, 'paint', (.20, .18, .15), ceil=(.3, .28, .24)); lamp(K, 5.2, -2.6, 2.4, (1, .62, .32), 5, .05); K.box(w[0], w[1], -1.0, -.16, .55, .60, 'wood', OAK)
    for i in range(9): u = w[0] + .35 + i * (w[1] - w[0] - .7) / 8; k = i % 4; (K.turn(u, -.5, .60, [(.10, 0), (.13, .22), (.137, .22), (.137, .235)], 'metal', (.42, .43, .43), n=20) if k == 0 else [K.tube([(u + s * .16, -.62, .60), (u + s * .10, -.62, 2.1)], .016, 'wood', OAK, n=7) for s in (-1, 1)] + [K.tube([(u - .15 + q * .006, -.62, .85 + q * .22), (u + .15 - q * .006, -.62, .85 + q * .22)], .012, 'wood', OAK, n=6) for q in range(6)] if k == 1 else [K.turn(u - .1 + q * .1, -.42, .60, [(.04, 0), (.045, .01), (.045, .10), (.04, .11), (0, .11)], 'plain', [(.55, .08, .05), (.08, .24, .40), (.60, .48, .10)][q], .4, n=14) for q in range(3)] if k == 2 else [K.tube([(u - .06 + q * .06, -.55, .60), (u - .05 + q * .055, -.60, 1.55)], .013, 'wood', (.62, .46, .28), n=7) for q in range(3)])
    [K.box(r0 + .2 + i * .24, r0 + .4 + i * .24, -3.25, -3.05, z, z + .12, 'wood', (.40, .30, .20), e=.008) for i in range(27) for z in (.4, .55, .70, .85, 1.0, 1.15, 1.30, 1.45, 1.60)]
    house(K, 0, 7.8, [(1.5, 1.15, 1.75), (3.9, 1.15, 1.75), (6.3, 1.15, 1.75)], 'brick', B3, ['dark:3', 'drawn:0', 'far:11', 'dark:8', 'dark:12', 'drawn:5'], winc=(.42, .42, .38))
    # a house with a green door and steps, somebody home behind the ground floor window
    a, b = 7.8, 15.4; wall(K, a, b, 0, FL[1] - .32, [(a + .8, a + 1.8, .10, 2.55), (a + 2.8, a + 4.0, 1.0, 2.75), (a + 5.4, a + 6.6, 1.0, 2.75)], 'plaster', B2); K.box(a + .8, a + 1.8, -.18, -.13, .10, 2.15, 'paint', (.06, .20, .13)); [K.box(a + .90 + s * .42, a + 1.28 + s * .42, -.13, -.115, q, q + h, 'paint', (.06, .20, .13), e=.02) for s in (0, 1) for q, h in ((.28, .62), (1.05, .92))]; glass(K, a + .85, a + 1.75, -.15, 2.2, 2.5, .3); K.box(a + .8, a + 1.8, -.2, -.1, 2.15, 2.2, 'paint', WHITE); K.quad((a + .85, -.6, 2.2), (a + 1.75, -.6, 2.2), (a + 1.75, -.6, 2.5), (a + .85, -.6, 2.5), 'glow', (1, .62, .30), .10, n=(0, 1, 0)); K.box(a + .6, a + 2.0, -.1, .40, 0, .12, 'plaster', STONE, e=.015); K.turn(a + 1.65, -.11, 1.12, [(.03, 0), (.036, .02), (.02, .045), (0, .05)], 'steel', BRASS, .25, n=14, way='v'); K.box(a + .7, a + 1.9, .0, .34, 2.66, 2.78, 'plaster', STONE, e=.02)
    for u, k in ((a + 2.8, 'lampa'), (a + 5.4, 'plants')): sash(K, u, u + 1.2, 1.0, 2.75, WHITE, bars=1); upstairs(K, u, u + 1.2, 1.0, 2.75, k, .12, 3.4)
    lantern(K, a + 2.25, 3.0, v=.5, W=52); K.box(a, b, 0, .05, 0, .5, 'plaster', STONE, e=.012); house(K, a, b, [(a + 1.4, 1.15, 1.75), (a + 3.8, 1.15, 1.75), (a + 6.2, 1.15, 1.75)], 'plaster', B2, ['dark:28', 'dark:2', 'far:12', 'drawn:3', 'dark:19', 'dark:21'], winc=(.60, .58, .52), corn=.85)
    # over and beside the arch: the brick the lane goes through
    a, b = 15.4, 2 * g - 15.4 + .0; g0, g1 = g - 3.05, g + 3.05; wall(K, a, b, 0, FL[1] - .32, [(g0, g1, 0, 3.35), (a + 1.5, a + 2.6, 0, 2.4), (b - 3.6, b - 2.4, 1.0, 2.6)], 'brick', B1, deep=.55); K.box(g0 - .35, g1 + .35, -.1, .10, 3.35, 3.72, 'plaster', STONE, e=.02); [K.box(q - .35 if s < 0 else q, q if s < 0 else q + .35, -.1, .09, 0, 3.35, 'plaster', STONE, e=.02) for q, s in ((g0, -1), (g1, 1))]; K.box(a + 1.5, a + 2.6, -.20, -.15, 0, 2.4, 'paint', (.10, .13, .20)); [K.box(a + 1.62 + s * .47, a + 2.02 + s * .47, -.15, -.13, q, q + .85, 'paint', (.10, .13, .20), e=.02) for s in (0, 1) for q in (.25, 1.3)]; sash(K, b - 3.6, b - 2.4, 1.0, 2.6, (.42, .40, .36), bars=1); upstairs(K, b - 3.6, b - 2.4, 1.0, 2.6, 'lampa', 0, 3.4)
    lantern(K, g0 - .75, 3.05, v=.6, W=58); lantern(K, g1 + .75, 3.05, v=.6, W=58); house(K, a, b, [(a + 2.0, 1.15, 1.75), (a + 5.2, 1.15, 1.75), (g - 1.2, 1.15, 1.75), (g + 1.2, 1.15, 1.75), (b - 5.2, 1.15, 1.75), (b - 2.0, 1.15, 1.75)], 'brick', B1, ['far:13', 'dark:1', 'dark:5', 'drawn:1', 'dark:7', 'dark:10', 'dark:13', 'drawn:4', 'far:14', 'dark:16', 'dark:22', 'drawn:2'], winc=(.42, .40, .36))
    sg = word('LANTERN LANE') if all(c in 'OPEN' for c in 'LANTERN LANE') else None
    # the east part: a garage door, bills on the bricks, a side door
    a, b = 2 * g - 15.4, 2 * g - .0; wall(K, a, b, 0, FL[1] - .32, [(a + 1.0, a + 4.2, 0, 3.0), (a + 6.2, a + 7.4, 1.0, 2.6), (a + 9.0, a + 10.0, .1, 2.4), (a + 11.6, a + 12.8, 1.0, 2.6)], 'brick', B3); shutterdoor(K, a + 1.0, a + 4.2, 3.0, (.24, .10, .08)); K.box(a + .8, a + 4.4, -.02, .06, 3.0, 3.24, 'plaster', STONE, e=.015); K.box(a + 9.0, a + 10.0, -.18, -.13, .1, 2.4, 'paint', (.34, .06, .05)); [K.box(a + 9.12, a + 9.88, -.13, -.115, q, q + .85, 'paint', (.34, .06, .05), e=.02) for q in (.3, 1.35)]; K.box(a + 8.8, a + 10.2, -.1, .36, 0, .11, 'plaster', STONE, e=.015)
    for u, k in ((a + 6.2, 'cat'), (a + 11.6, 'tv')): sash(K, u, u + 1.2, 1.0, 2.6, (.50, .48, .42), bars=1); upstairs(K, u, u + 1.2, 1.0, 2.6, k, 0, 3.4)
    gooseneck(K, a + 2.6, 3.62, (.10, .10, .10), W=24, reach=.7); lantern(K, a + 10.6, 3.0, v=.5, W=50); [paper(K, a + 4.75 + (i % 3) * .40, .004, 1.62 - (i // 3) * .56, .36, .53, f'm{(i * 3 + 1) % 4}', turn=R.normal(0, .03)) for i in range(5)]
    house(K, a, b, [(a + 1.8 + i * 2.95, 1.15, 1.75) for i in range(5)], 'brick', B3, ['dark:4', 'drawn:0', 'dark:9', 'far:15', 'dark:11', 'dark:14', 'drawn:3', 'dark:20', 'dark:23', 'far:16'], winc=(.10, .12, .11)); [pipe(K, u, .1, 10.6) for u in (7.8, 15.4, 2 * g - 15.4)]; ac(K, a + 3.2, 5.3); ac(K, 5.1, 5.3)
YNF = -8.6
# ================================================================ the east end: a railway bridge, a house beyond it
def bridge(K):
    G_ = (.10, .16, .15); xb = X1 - 1.2; K.at((0, 0, 0), (1, 0, 0), (0, 1, 0))
    for y0, y1 in ((YS - .35, YS + 1.1), (YNF - 1.1, YNF + .1)): K.box(xb - 1.9, xb + 1.9, y0, y1, 0, 5.1, 'brick', (.44, .38, .34), e=.02); K.box(xb - 2.0, xb + 2.0, y0 - .06, y1 + .06, 5.0, 5.25, 'plaster', STONE, e=.02)
    for x in (xb - 1.75, xb + 1.75):   # two girders with rivets, plates between them
        K.box(x - .03, x + .03, YS - .3, YNF + .1, 5.25, 6.55, 'metal', G_, e=.004); [K.box(x - .16, x + .16, YS - .3, YNF + .1, z, z + .05, 'metal', G_, e=.006) for z in (5.25, 6.50)]
        for y in np.arange(YS, YNF, .98): K.box(x - .13, x + .13, y - .02, y + .02, 5.3, 6.5, 'metal', G_, e=.004); [K.turn(x - (.03 if x < xb else -.03), y + .12 + j * .245, z, [(.022, 0), (.018, .012), (0, .018)] if x > xb else [(.022, 0), (.018, -.012), (0, -.018)], 'metal', G_, n=6, way='u') for j in range(4) for z in (5.36, 6.44)]
    for y in np.arange(YS, YNF, .98): K.box(xb - 1.7, xb + 1.7, y - .05, y + .05, 5.30, 5.55, 'metal', G_, e=.006)
    K.box(xb - 1.7, xb + 1.7, YS - .3, YNF + .1, 5.56, 5.60, 'metal', (.07, .08, .08), e=0); [K.box(xb + s * .72 - .035, xb + s * .72 + .035, YS - 8, YNF + 8, 5.78, 5.92, 'metal', (.16, .12, .10)) for s in (-1, 1)]
    for y in (-17.2, -12.0): K.turn(xb, y, 5.13, [(0, 0), (.10, .02), (.13, .08), (.13, .16)], 'glow', (1, .72, .44), .9, n=18); lamp(K, xb, y, 4.95, (1, .68, .40), 60, .10)
    K.at((X1 + 9, YNF + 1, 0), (0, -1, 0), (-1, 0, 0)); B = (.42, .38, .36); W = 14; wall(K, 0, W, 0, FL[1] - .32, [(2, 3.2, 1., 2.6), (5.6, 6.7, 0, 2.4), (9.2, 10.4, 1., 2.6)], 'brick', B); house(K, 0, W, [(2.6 + i * 3.0, 1.15, 1.75) for i in range(4)], 'brick', B, ['drawn:5', 'dark:6', 'far:17', 'dark:17', 'dark:24', 'dark:26', 'drawn:1', 'dark:29'], winc=(.40, .38, .34)); [(sash(K, u, u + 1.2, 1., 2.6, (.4, .38, .34)), upstairs(K, u, u + 1.2, 1., 2.6, k, 0, 3.4)) for u, k in ((2, 'lampa'), (9.2, 'dark'))]; K.box(5.6, 6.7, -.2, -.15, 0, 2.4, 'paint', (.08, .08, .09)); lantern(K, 7.3, 3.0, v=.5, W=60)
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); [K.box(X1 + .7, X1 + 9, y, y + .3, 0, 5.6, 'brick', (.40, .36, .33), e=.02) for y in (YS - .3, YNF)]; K.box(X1, X1 + 9.2, YS - .3, YNF + .3, -.12, -.03, 'slab', (.40, .40, .40), .5, e=0)
# ================================================================ the tram: built round its own middle, it runs along x
TL, TW, TH = 10.6, 2.30, 3.25
def tram(K):
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); K.group = 'tram'; CREAM, GREEN, DK = (.62, .55, .40), (.035, .13, .085), (.03, .03, .032); h = TL / 2; w = TW / 2
    def ends(x):   # how the body narrows and rounds at either end
        t = max(0, abs(x) - (h - 1.15)) / 1.15; return w * (1 - .34 * t ** 2.2)
    n = 56; X = np.linspace(-h, h, n + 1); sm = lambda x: ends(x)
    def band(z0, z1, col, o0=0., o1=0., a=.22, holes=()):
        for i in range(n):
            x0, x1 = X[i], X[i + 1]
            if any(p < (x0 + x1) / 2 < q for p, q in holes): continue
            for s in (-1, 1): P = [(x0, s * (sm(x0) + o0), z0), (x1, s * (sm(x1) + o0), z0), (x1, s * (sm(x1) + o1), z1), (x0, s * (sm(x0) + o1), z1)]; K.face(P, 'plain', col, a, n=(-(sm(x1) - sm(x0)) / (x1 - x0), s, 0), big=False)
        for s in (-1, 1): e = sm(h); q = 10; [K.face([(s * (h + .16 * (1 - (2 * j / q - 1) ** 2) ** .5), -e + 2 * e * j / q, z0), (s * (h + .16 * (1 - (2 * (j + 1) / q - 1) ** 2) ** .5), -e + 2 * e * (j + 1) / q, z0), (s * (h + .16 * (1 - (2 * (j + 1) / q - 1) ** 2) ** .5), -e + 2 * e * (j + 1) / q, z1), (s * (h + .16 * (1 - (2 * j / q - 1) ** 2) ** .5), -e + 2 * e * j / q, z1)], 'plain', col, a, n=(s, 0, 0), big=False) for j in range(q) if not (z0 >= 1.44 and z1 <= 2.36)]
    band(.34, .50, DK, -.10, .0, .5); band(.50, 1.16, GREEN); band(1.16, 1.20, (.62, .46, .16), .012, .012, .25); band(1.20, 1.45, CREAM); band(2.36, 2.62, CREAM); band(2.62, 2.66, (.62, .46, .16), .012, .012, .25); band(2.66, 2.86, GREEN, 0, -.10)
    m = 9; W_ = np.linspace(-h + 1.05, h - 1.05, m + 1)   # posts between the windows, glass between the posts
    for i, x in enumerate([-h + .06, *W_, h - .06]): [K.box(x - .045, x + .045, s * sm(x) - .03, s * sm(x) + .012, 1.44, 2.37, 'plain', CREAM, .22, e=.008) for s in (-1, 1)]
    for i in range(m): [K.quad((W_[i], s * sm(W_[i]) - s * .012, 1.45), (W_[i + 1], s * sm(W_[i + 1]) - s * .012, 1.45), (W_[i + 1], s * sm(W_[i + 1]) - s * .012, 2.36), (W_[i], s * sm(W_[i]) - s * .012, 2.36), 'glass', (.5,) * 3, .25, n=(0, s, 0)) for s in (-1, 1)]; [K.box(W_[i], W_[i + 1], s * w - .02, s * w + .008, 2.08, 2.12, 'plain', CREAM, .22, e=.004) for s in (-1, 1)]
    for s in (-1, 1): e = sm(h); [K.box(min(s * h, s * (h + .16)), max(s * h, s * (h + .16)), y - .03, y + .03, 1.44, 2.37, 'plain', CREAM, .22, e=.01) for y in (-e + .03, -.28, .28, e - .03)]; K.quad((s * (h + .13), -e, 1.45), (s * (h + .13), e, 1.45), (s * (h + .13), e, 2.36), (s * (h + .13), -e, 2.36), 'glass', (.5,) * 3, .3, n=(s, 0, 0)); c = PIC['dest']; P = [(s * (h + .175), -s * -.46, 2.40), (s * (h + .175), s * -.46, 2.40), (s * (h + .175), s * -.46, 2.655), (s * (h + .175), -s * -.46, 2.655)]; P = P if s < 0 else P; K.face([P[0], P[1], P[2], P[3]], 'pic', (1, 1, 1), .8, n=(s, 0, 0), uv=np.array([(c[2], c[1]), (c[0], c[1]), (c[0], c[3]), (c[2], c[3])] if s > 0 else [(c[2], c[1]), (c[0], c[1]), (c[0], c[3]), (c[2], c[3])])); K.box(min(s * (h + .12), s * (h + .17)), max(s * (h + .12), s * (h + .17)), -.52, .52, 2.37, 2.69, 'plain', DK, .4, e=.01); K.turn(s * (h + .15), 0, .92, [(0, s * .035), (.10, s * .03), (.105, 0)], 'glow', (1, .80, .52), 1.9, n=20, way='u'); K.turn(s * (h + .14), 0, .92, [(.14, 0), (.13, s * .05), (.108, s * .045)], 'steel', BRASS, .3, n=22, way='u'); K.box(min(s * h, s * (h + .34)), max(s * h, s * (h + .34)), -.5, .5, .36, .46, 'metal', IRON, e=.03)
    # roof, its long lantern, the pantograph
    K.grid(lambda x, y: (-h + TL * x, -(sm(-h + TL * x) - .10) * math.cos(y * pi), 2.86 + .22 * math.sin(y * pi) ** .7), 30, 12, 'plain', (.30, .29, .26), .55); K.box(-h + 1.4, h - 1.4, -.55, .55, 3.05, 3.24, 'plain', CREAM, .4, e=.03); [K.quad((-h + 1.5 + i * .85, s * .553, 3.09), (-h + 2.2 + i * .85, s * .553, 3.09), (-h + 2.2 + i * .85, s * .553, 3.19), (-h + 1.5 + i * .85, s * .553, 3.19), 'glow', (1, .62, .30), .16, n=(0, s, 0)) for i in range(9) for s in (-1, 1)]
    [K.tube([(-.5, s * .42, 3.26), (.35, s * .30, 3.86), (-.15, s * .22, 4.62)], .016, 'metal', IRON, n=6) for s in (-1, 1)]; K.tube([(-.15, -.70, 4.60), (-.15, -.50, 4.66), (-.15, .50, 4.66), (-.15, .70, 4.60)], .018, 'steel', STEEL, .3, n=7)
    # inside: slatted benches facing one another, straps, lamps, two poles by the doors
    K.box(-h + .1, h - .1, -w + .06, w - .06, .48, .52, 'wood', (.42, .30, .20), e=0); K.grid(lambda x, y: (-h + .1 + (TL - .2) * x, (w - .06) * math.cos(y * pi) * 1., 2.52 + .28 * math.sin(y * pi) ** .8), 4, 10, 'plain', (.66, .60, .48), .6)
    for s in (-1, 1):
        K.box(-h + 1.3, h - 1.3, s * (w - .06), s * (w - .04), .52, 1.44, 'wood', (.46, .24, .12), e=0)
        for i in range(8): x = -h + 1.75 + i * 1.02; [K.box(x - .42 + q * .001, x + .42, s * (w - .52 + q * .085), s * (w - .455 + q * .085), .94, .965, 'wood', (.60, .36, .18), e=.006) for q in range(5)]; [K.box(x - .42, x + .42, s * (w - .10), s * (w - .075), 1.02 + q * .085, 1.085 + q * .085, 'wood', (.60, .36, .18), e=.006) for q in range(4)]; [K.box(x + e * .36 - .015, x + e * .36 + .015, s * (w - .48), s * (w - .12), .52, .94, 'metal', IRON) for e in (-1, 1)]
        K.tube([(-h + 1.2, s * .52, 2.42), (h - 1.2, s * .52, 2.42)], .013, 'steel', BRASS, .25); [K.tube([(-h + 1.6 + i * .46, s * .52, 2.42), (-h + 1.6 + i * .46, s * .52 + .01, 2.20)], .006, 'plain', (.20, .10, .05), .6, n=5) for i in range(17)]; [K.tube([(-h + 1.6 + i * .46 + .045 * math.cos(q), s * .52, 2.155 + .045 * math.sin(q)) for q in np.linspace(0, 6.28, 9)], .006, 'plain', (.66, .60, .48), .5, n=5, ends=False) for i in range(17)]
    [K.tube([(x, y, .52), (x, y, 2.5)], .015, 'steel', BRASS, .25) for x in (-h + 1.15, h - 1.15) for y in (-.42, .42)]
    for i in range(6): x = -h + 1.6 + i * 1.48; LAMPS.append(dict(p=[200. + x, 0., 2.50], c=[1, .66, .36], w=26., r=.07, d=None, cone=None)); K.turn(x, 0, 2.62, [(0, 0), (.06, .02), (.085, .07), (.08, .14)], 'glow', (1, .74, .44), 1.0, n=16)
    # what it stands on
    for x in (-2.6, 2.6): K.box(x - 1.0, x + 1.0, -.85, .85, .22, .46, 'metal', IRON, e=.02); [K.turn(x + e * .62, s * .74, .33, [(0, s * .05), (.30, s * .05), (.33, s * .03), (.33, -s * .03), (.36, -s * .04), (.36, -s * .06)], 'steel', (.22, .21, .20), .35, n=26, way='v') for e in (-1, 1) for s in (-1, 1)]
    K.group = 'still'
# ================================================================ what stands in the street
def lamppost(K, x, y, W=420.):
    K.turn(x, y, .10, [(.13, 0), (.13, .1), (.085, .18), (.085, .9), (.05, 1.0), (.045, 4.3), (.07, 4.34), (.03, 4.42), (.03, 4.5)], 'metal', IRON, n=16); [K.tube([(x, y, 4.0), (x + s * .20, y, 4.06), (x + s * .24, y, 4.0)], .012, 'metal', IRON, n=6) for s in (-1, 1)]; z = 5.02; K.turn(x, y, z, [(0, .05), (.03, .045), (.05, .0), (.21, -.10), (.225, -.12), (.2, -.12)], 'metal', IRON, n=6, smooth=False); K.turn(x, y, z - .54, [(0, 0), (.10, .0), (.11, .03), (.095, .04)], 'metal', IRON, n=6, smooth=False); [K.tube([(x + .2 * math.cos(i * pi / 3), y + .2 * math.sin(i * pi / 3), z - .12), (x + .1 * math.cos(i * pi / 3), y + .1 * math.sin(i * pi / 3), z - .5)], .008, 'metal', IRON, n=5) for i in range(6)]; K.turn(x, y, z - .38, [(0, 0), (.035, .02), (.05, .09), (.04, .16), (.015, .22), (.012, .26)], 'glow', (1, .55, .20), 1.8, n=14); lane.LAMPS.append(dict(p=[x, y, z - .3], c=[1, .55, .20], w=W, r=.05, d=None, cone=None))
def bench_(K, x, y, yaw): K.push(x, y, .10, yaw=yaw); [K.tube([(s * .70, .22, 0), (s * .70, .18, .42), (s * .70, -.20, .44), (s * .70, -.34, .86)], .022, 'metal', IRON, n=8) for s in (-1, 1)]; [K.box(-.85, .85, .18 - q * .10, .255 - q * .10, .43 + .004 * q, .455 + .004 * q, 'wood', (.42, .26, .15), e=.008) for q in range(4)]; [K.box(-.85, .85, -.265 - q * .045, -.245 - q * .045, .56 + q * .105, .64 + q * .105, 'wood', (.42, .26, .15), e=.008) for q in range(3)]; K.pop()
def furniture(K):
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); R = K.R
    for x, y in ((-19.5, -17.95), (-3.6, -17.95), (7.2, -17.95), (18.6, -17.95), (-13.0, -11.1), (5.2, -11.1), (15.6, -11.1)): lamppost(K, x, y)
    # where the tram stops: a glass roof on iron, a bench, the map, a flag that says so
    x0, x1, y = 8.6, 12.6, -9.9; [K.tube([(x, y, .1), (x, y, 2.45), (x, y - .25, 2.62)], .035, 'metal', (.05, .12, .10), n=10) for x in (x0, (x0 + x1) / 2, x1)]; K.box(x0 - .2, x1 + .2, y - 1.0, y + .2, 2.60, 2.64, 'metal', (.05, .12, .10), e=.01); [K.box(x0 - .2, x1 + .2, q, q + .05, 2.50, 2.62, 'metal', (.05, .12, .10), e=.01) for q in (y - 1.02, y + .17)]; [glass(K, p, q, y + .0, .55, 2.35, .7) for p, q in ((x0 + .05, x0 + 1.95), (x0 + 2.05, x1 - .05))] if 0 else None; K.push(0, y, 0, yaw=pi); [glass(K, -q, -p, 0, .55, 2.35, .7) for p, q in ((x0 + .05, x0 + 1.95), (x0 + 2.05, x1 - .05))]; K.pop(); [K.box(x0, x1, y - .02, y + .02, z, z + .04, 'metal', (.05, .12, .10), e=.006) for z in (.51, 2.35)]
    bench_(K, 10.3, y - .42, pi); K.push(x1 - .62, y - .035, 0, yaw=pi); K.pic([(.42, 0, 1.35), (-.42, 0, 1.35), (-.42, 0, 1.75), (.42, 0, 1.75)], PIC['map'], .05); K.box(-.44, .44, -.03, -.002, 1.33, 1.77, 'plain', DARK, .4); K.pop(); lamp(K, 10.6, y - .5, 2.42, (.86, .94, 1), 26, .12); K.box(9.9, 11.3, y - .55, y - .45, 2.56, 2.60, 'glow', (.86, .94, 1), .8, e=.01)
    K.turn(7.9, -11.25, .1, [(.06, 0), (.035, .06), (.03, 2.9), (0, 2.92)], 'metal', IRON, n=12)
    for s in (0, 1): K.push(7.9, -11.25, 0, yaw=pi / 2 + s * pi); a, b = (.04, .50) if s == 0 else (-.50, -.04); K.pic([(b, .012, 2.28), (a, .012, 2.28), (a, .012, 2.88), (b, .012, 2.88)], PIC['stop'], .06); K.pop()   # (in this frame the reader's right is on the left)
    # a telephone box, green and lit; a letter box; bins; a cart of the flower shop's; bikes
    x, y, C = -6.2, -9.75, (.05, .20, .13); K.box(x - .45, x + .45, y - .45, y + .45, .10, .22, 'metal', C, e=.02); [K.box(x + sx * .41 - .045, x + sx * .41 + .045, y + sy * .41 - .045, y + sy * .41 + .045, .2, 2.35, 'metal', C, e=.01) for sx in (-1, 1) for sy in (-1, 1)]; K.box(x - .47, x + .47, y - .47, y + .47, 2.33, 2.58, 'metal', C, e=.03); K.box(x - .40, x + .40, y - .40, y + .40, 2.58, 2.68, 'metal', C, e=.05); lamp(K, x, y, 2.24, BULB, 13, .08); K.turn(x, y, 2.30, [(0, 0), (.09, .01), (.10, .03)], 'glow', BULB, .9, n=16); K.box(x - .12, x + .12, y + .26, y + .36, 1.15, 1.62, 'plain', (.02, .02, .022), .25, e=.015); K.tube([(x - .12, y + .24, 1.60), (x - .16, y + .20, 1.45), (x - .13, y + .24, 1.30)], .022, 'plain', (.02, .02, .022), .25, n=9)
    for yw in range(4):
        K.push(x, y, 0, yaw=yw * pi / 2); K.pic([(.36, .472, 2.37), (-.36, .472, 2.37), (-.36, .472, 2.54), (.36, .472, 2.54)], PIC['tel'], .22)
        if yw != 0: [K.box(-.37, .37, .40, .43, z, z + .03, 'metal', C, e=.004) for z in np.arange(.5, 2.3, .30)]; [K.box(q - .015, q + .015, .40, .43, .22, 2.33, 'metal', C, e=.004) for q in (-.14, .14)]; glass(K, -.37, .37, .415, .24, 2.32, .5)
        K.pop()
    K.turn(-1.9 - 5.9, -11.2, .1, [(.24, 0), (.24, .08), (.21, .10), (.21, 1.16), (.235, 1.18), (.235, 1.26), (.17, 1.36), (0, 1.40)], 'metal', (.44, .035, .03), n=26); K.box(-7.92, -7.68, -11.42, -11.40, 1.04, 1.08, 'plain', (.01, .01, .01), .5, e=.003)
    bin_(K, 13.4, -10.0); bin_(K, -21.3, -9.4); bin_(K, 20.4, -19.8, lid=False); [crate(K, 19.7 + .5 * (i % 2), -19.9, .10 + .27 * (i // 2), yaw=R.normal(0, .15)) for i in range(4)]; bike(K, -16.6, -11.35, yaw=.03, lean=.10) if 0 else None
    # wires: what the tram runs under, what crosses the street
    cable(K, [(X0 + .4, -14.55, 5.05), (-9, -14.55, 4.98), (9, -14.55, 4.98), (X1 - 1.2, -14.55, 5.05)], sag=.0, r=.007); [cable(K, [(x, YS, 6.6), (x, -14.55, 5.05), (x, YNF, 6.6)], sag=.0, r=.005) for x in (-20, -9.6, 9.6, 20)]; cable(K, [(-15, YS, 7.6), (-12, YNF, 7.9)], sag=.5, r=.006); cable(K, [(1, YS, 8.6), (4, YNF, 8.2)], sag=.6, r=.007)
    # lamps on a string, from house to house
    for xa, xb, z in ((-12.5, -10.5, 6.2), (12.0, 13.8, 6.2)): n = 22; P = [(xa + (xb - xa) * i / n, YS + (YNF - YS) * i / n, z - 1.0 * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]; K.tube(P, .006, 'plain', DARK, .6, n=5, ends=False); bulbs(K, [(p[0], p[1], p[2] - .045) for p in P[1:-1]], r=.030, g=1.2); [lamp(K, *P[i], (1, .66, .36), 13, .1) for i in (4, 8, 11, 14, 18)]
    for i in range(60): leaf_(K, (R.uniform(X0 + 1, X1 - 2), R.choice([KS - .3, KN + .3, KS + .4]) + R.normal(0, .35), .115 if R.random() < .7 else .0), R.uniform(0, 6.28), .1, R.uniform(.05, .09), .025, .2, tuple(np.array((.34, .16, .04)) * R.uniform(.5, 1.4)), mat='cloth') if 0 else None
# ================================================================ all of it
SHOPS = [('f_thread', 6.4, (.12, .16, .12), tailor, 30, 1), ('f_oven', 7.2, (.42, .24, .05), bakery, 46, -1), ('f_books', 6.2, (.05, .07, .09), bookshop, 30, 1), ('f_noodle', 6.6, (.30, .05, .04), noodles, 26, -1), ('f_fern', 6.8, (.07, .11, .08), flowers, 28, 1)]
def build():
    lane.LAMPS.clear(); K = Kit(14); ground(K); K.at((16.6, YS, 0), (-1, 0, 0), (0, 1, 0)); u = 0.; WN = dict(f_thread=['drawn:1', 'dark:2', 'far:3', 'dark:0', 'dark:4', 'dark:6'], f_oven=['dark:6', 'dark:4', 'far:0', 'drawn:3', 'dark:9', 'dark:11'], f_books=['dark:3', 'far:7', 'dark:13', 'dark:20', 'drawn:5', 'dark:2'], f_noodle=['far:6', 'dark:8', 'drawn:0', 'dark:5', 'dark:14', 'dark:17'], f_fern=['dark:12', 'far:5', 'dark:3', 'drawn:2', 'dark:9', 'dark:16'])
    for nm, wd, c, fn, W, door in SHOPS: K.push(u); w, d = front(K, 0, wd, c, nm, door=door, lamps=3 if wd > 6.5 else 2, board='open' if 'open' in PIC else None); fn(K, 0, wd, w, d); K.pop(); house(K, u, u + wd + .02, [(u + wd * q, 1.15, 1.75) for q in (.2, .5, .8)], 'plaster' if nm in ('f_oven', 'f_fern') else 'brick', dict(f_thread=(.46, .42, .40), f_oven=(.60, .50, .38), f_books=(.40, .36, .36), f_noodle=(.50, .44, .40), f_fern=(.50, .54, .48))[nm], WN[nm], winc=dict(f_books=(.10, .13, .14), f_noodle=(.38, .10, .07)).get(nm, (.55, .52, .46)), corn=.9 if nm in ('f_oven',) else 1.); u += wd + .02
    # and on, either way, to the ends of the street
    for a, b, B, k in ((u, 16.6 - X0 + .0, (.42, .38, .36), ['dark:1', 'far:8', 'dark:7', 'drawn:4', 'dark:18', 'dark:21', 'far:9', 'dark:22']), (16.6 - X1 + .0, -.02, (.36, .34, .34), ['drawn:2', 'dark:23', 'blind', 'dark:24', 'dark:26', 'far:10', 'dark:27', 'drawn:1'])):
        L_ = b - a; wall(K, a, b, 0, FL[1] - .32, [(a + 1.0, a + 2.0, .1, 2.45), (a + 3.4, a + 4.7, 1.0, 2.75), (a + 6.4, a + 7.7, 1.0, 2.75)], 'brick', B); K.box(a + 1.0, a + 2.0, -.18, -.13, .1, 2.45, 'paint', (.12, .05, .16) if a > 0 else (.05, .10, .20)); [K.box(a + 1.1 + s * .42, a + 1.48 + s * .42, -.13, -.115, q, q + .82, 'paint', (.12, .05, .16) if a > 0 else (.05, .10, .20), e=.02) for s in (0, 1) for q in (.3, 1.35)]; K.box(a + .8, a + 2.2, -.1, .36, 0, .11, 'plaster', STONE, e=.015); [(sash(K, q, q + 1.3, 1.0, 2.75, (.52, .50, .44), bars=1), upstairs(K, q, q + 1.3, 1.0, 2.75, kk, .1, 3.4)) for q, kk in ((a + 3.4, k[1]), (a + 6.4, k[3]))]; lantern(K, a + 2.5, 3.0, v=.5, W=52); house(K, a, b, [(a + L_ * q, 1.15, 1.75) for q in (.12, .37, .63, .88)], 'brick', B, k, winc=(.52, .50, .44)); pipe(K, a + .1 if a > 0 else b - .1, .1, 10.6)
    cinema(K); north(K); bridge(K); furniture(K); tram(K); return K, lane.LAMPS
if __name__ == '__main__':
    import sys, time; t = time.time(); K, L = build(); print('faces', len(K.F), 'lamps', len(L), round(time.time() - t, 1))
