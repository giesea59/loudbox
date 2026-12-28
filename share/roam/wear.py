"""What makes the lane lived in: what the wind and people left, where water ran, what hangs on the shops' bare walls. Its own dice, so that nothing else moves when this changes."""
import numpy as np, math
from kit import V
import lane as A
from lane import PIC, KERB, W2, L, FL, G1, road_z, pi, lamp, frame, paper, DARK, IRON, BRASS, STEEL, OAK, WALN, BULB, WARM
R = np.random.default_rng(77); CARD = (.27, .185, .115)
pave = lambda x, y: .098 + (abs(x) - KERB) * .012 + .0035 * G1(x * 1.5 + 9, y * 1.3)
def ground(x, y): return road_z(x, y) + .004 if abs(x) < KERB else .108 if abs(x) < KERB + .17 else pave(x, y) + .003
world = lambda K: K.at((0, 0, 0), (1, 0, 0), (0, 1, 0))
west = lambda K: K.at((-W2, 0, 0), (0, 1, 0), (1, 0, 0))
east = lambda K: K.at((W2, 0, 0), (0, -1, 0), (-1, 0, 0))   # u is -y here
# ---------------------------------------------------------------- what lies about
def leaf(K, x, y, z=None, k=None):
    """two halves, folded a little along the middle, its edges lifted"""
    k = k or R.uniform(.032, .062); a = R.random() * 6.28; z = ground(x, y) if z is None else z; ca, sa = math.cos(a), math.sin(a); up = R.uniform(.05, .34) * k; fl = R.uniform(-.12, .30); c = np.array([(.24, .115, .028), (.17, .062, .020), (.30, .19, .045), (.10, .055, .025), (.12, .11, .035)][int(R.integers(5))]) * R.uniform(.5, 1.15); tip = R.uniform(.0, .45) * k; P = lambda u, v, h: (x + ca * u - sa * v, y + sa * u + ca * v, z + .002 + h + max(0, fl) * v * .3)
    for s in (-1, 1): q = [P(-k, 0, 0), P(-k * .25, s * k * .52, up), P(k * .45, s * k * .40, up * .8), P(k * 1.15, 0, tip)]; K.face(q if s < 0 else q[::-1], 'plain', tuple(c), R.uniform(.28, .6), n=(0, 0, 1), big=False)
def leaves(K):
    world(K); G = lambda y, s: .5 + .5 * math.sin(y * .83 + s * 2 + 1.3 * math.sin(y * .31 + s))
    n = 0
    while n < 620:   # by the kerbs, where water left them; thick in some places, none in others
        y, s = R.uniform(-8.5, L), 1 if R.random() < .5 else -1
        if R.random() > G(y, s) ** 2.2: continue
        leaf(K, s * (KERB - abs(R.normal(0, .10)) - .02), y); n += 1
    for _ in range(170): s = 1 if R.random() < .5 else -1; leaf(K, s * (W2 - .03 - abs(R.normal(0, .13))), R.choice([1.2, 9.0, 15.4, 22.6, 25.2, 5.6, 16.4]) + R.normal(0, .5))
    for _ in range(70): leaf(K, R.uniform(-3.9, 3.9), R.uniform(-8, L - .5))
    for y0 in (5.2, 17.4): [leaf(K, R.normal(0, .22), y0 + R.normal(0, .25), .000 if 0 else None) for _ in range(16)]
    for x, y in ((3.70, 8.05), (3.70, 8.75)): [leaf(K, x + R.normal(0, .26), y + R.normal(0, .26), k=R.uniform(.018, .03)) for _ in range(12)]
def crumple(K, x, y, z, r, col, a=.75, n=9, m=6):
    q = R.uniform(.66, 1.18, (n, m + 1)); f = lambda s, t: (lambda i, j: (lambda rr: (x + rr * math.sin(pi * t) * math.cos(2 * pi * s), y + rr * math.sin(pi * t) * math.sin(2 * pi * s), z + r * .8 - rr * .85 * math.cos(pi * t)))(r * q[i % n, j] if 0 < j < m else r * .9))(int(round(s * n)), int(round(t * m))); K.grid(f, n, m, 'plain', col, a)
def rubbish(K):
    world(K)
    for x, y, r in ((-2.18, 3.4, .030), (2.22, 11.2, .034), (-3.96, 16.75, .036), (-3.84, 17.0, .028), (3.95, 23.6, .032), (2.05, 6.3, .026), (-1.2, 13.4, .030)): crumple(K, x, y, ground(x, y) - .004, r, (.52, .49, .42) if r > .029 else (.44, .30, .16))
    def can(x, y, a, col, sq=.72):   # trodden on once
        z = ground(x, y) + .031 * sq; ca, sa = math.cos(a), math.sin(a); P = [(x + ca * t, y + sa * t, z + .002 * math.sin(t * 90)) for t in (-.058, -.054, -.02, .01, .052, .057)]; K.tube(P, [.024, .031, .031 * sq, .031 * sq, .031, .024], 'steel', col, .32, n=14)
    can(-2.10, 9.7, .5, (.55, .08, .06)); can(2.16, 19.3, 1.9, (.12, .28, .42)); can(3.92, 24.95 - .9, .2, (.62, .62, .62)); can(-3.95, 18.05, 1.3, (.30, .36, .10))
    def cup(x, y, z, a=None):   # paper, for coffee
        if a is None: K.turn(x, y, z, [(0, 0), (.028, 0), (.039, .098), (.041, .10)], 'plain', (.66, .62, .54), .6, n=16); K.turn(x, y, z + .035, [(.0322, 0), (.0365, .038)], 'plain', (.20, .10, .06), .7, n=16); K.turn(x, y, z + .098, [(.042, 0), (.042, .008), (.034, .013), (0, .013)], 'plain', (.05, .045, .04), .35, n=16)
        else: K.push(x, y, z + .036, yaw=a, roll=pi / 2 - .1); K.turn(0, 0, 0, [(0, 0), (.028, 0), (.039, .098), (.036, .098), (.026, .006), (0, .006)], 'plain', (.60, .56, .48), .6, n=14); K.pop()
    west(K); cup(4.05, -.02, .607); cup(17.35, .82, .112, .8); east(K); cup(-6.3, -.03, .678); cup(-19.0, .25, .108, 2.0)
    world(K)   # an evening paper, wet through
    for x, y, a, cell, w, h in ((2.62, 20.9, .5, 'news', .40, .55), (-2.0, 15.1, 1.9, 'news', .40, .55), (-3.2, 2.35, 2.7, 'g0', .26, .37), (1.35, 9.2, -.7, 'g4', .21, .30)):
        x0, y0, x1, y1 = PIC[cell]; ca, sa = math.cos(a), math.sin(a); n = 6; ph = R.random(4) * 6; f = lambda s, t: (lambda u, v: (x + ca * u - sa * v, y + sa * u + ca * v, ground(x + ca * u - sa * v, y + sa * u + ca * v) + .003 + .007 * (1 + math.sin(u * 19 + ph[0]) * math.sin(v * 15 + ph[1])) + .05 * max(0, s + t - 1.62)))((s - .5) * w, (t - .5) * h)
        for i in range(n):
            for j in range(n): p, q, r_, t = i / n, (i + 1) / n, j / n, (j + 1) / n; K.pic([f(p, r_), f(q, r_), f(q, t), f(p, t)], (x0 + (x1 - x0) * p, y0 + (y1 - y0) * r_, x0 + (x1 - x0) * q, y0 + (y1 - y0) * t), col=(.55, .53, .50))
    for _ in range(44):   # what smokers leave by the bar's door
        x, y = W2 - .22 - abs(R.normal(0, .30)), 7.55 + R.normal(0, .42); a = R.random() * 6.28; z = ground(x, y) + .004; e = (x + .026 * math.cos(a), y + .026 * math.sin(a), z); m = (x + .010 * math.cos(a), y + .010 * math.sin(a), z); K.tube([m, e], .0038, 'plain', (.46, .25, .09), .8, n=6); K.tube([m, (x - .012 * R.random() * math.cos(a), y - .012 * math.sin(a), z)], .0037, 'plain', (.62, .60, .55), .8, n=6)
    for _ in range(170): x = (1 if R.random() < .5 else -1) * R.uniform(KERB + .25, W2 - .1); y = R.uniform(-3, L); k = R.uniform(.007, .016); z = pave(x, y) + .0022; K.face([(x + k * math.cos(t) * R.uniform(.8, 1.1), y + k * math.sin(t) * R.uniform(.8, 1.1), z) for t in np.arange(7) / 7 * 6.28], 'plain', (.045, .043, .040) if R.random() < .7 else (.20, .19, .17), .7, n=(0, 0, 1), big=False)   # chewing gum, years of it
    for _ in range(20): x, y = R.uniform(2.6, 3.9), R.uniform(2.5, 8.0); K.turn(x, y, pave(x, y) + .002, [(.014, 0), (.0135, .004), (.011, .006), (0, .006)], 'steel', [(.7, .6, .3), (.6, .1, .08), (.6, .6, .6)][int(R.integers(3))], .35, n=9)
def bag(K, u, v, k=1., seed=0, col=(.013, .013, .015)):
    """full, tied at the neck; thin plastic goes in many small folds"""
    r = np.random.default_rng(seed); ph = r.random(12) * 6.28; W = .295 * k; HH = .47 * k; nu, nv = 40, 22; z = .108
    def f(s, t):
        a = 2 * pi * s; h = t ** .92; body = math.sin(min(1, h * 1.18 + .10) * pi * .80) ** .55 if h < .80 else 0; neck = .10 + .07 * abs(math.sin(a * 5 + ph[0])); b = body if h < .62 else body * (1 - ((h - .62) / .18) ** 1.4) + neck * ((h - .62) / .18) ** 1.4 if h < .80 else neck * (1 + 1.9 * max(0, h - .86) / .14); pl = .055 * math.sin(a * 9 + ph[1] + 3 * h) * h + .035 * math.sin(a * 17 + ph[2] - 5 * h) * h ** 1.4 + .11 * math.sin(a * 2 + ph[3]) + .075 * math.sin(a * 3 + h * 7 + ph[4]) + .028 * math.sin(a * 7 - h * 19 + ph[5]) + .018 * math.sin(a * 13 + h * 31 + ph[6]); g = W * max(.02, b * (1 + pl)); lean = .16 * k * h * math.cos(ph[7]); return (u + g * math.cos(a) + lean, v + g * math.sin(a) * .9, z + HH * h * (1 + .05 * math.sin(a * 3 + ph[8]) * (h < .8)))
    K.grid(f, nu, nv, 'plain', col, .20)
def carton(K, u, v, z, w, d, h, yaw=0., open_=False, label=None):
    K.push(u, v, z, yaw=yaw); K.box(-w / 2, w / 2, -d / 2, d / 2, 0, h, 'plain', CARD, .85, e=.004, skip='t' if open_ else ''); K.box(-.026, .026, -d / 2 - .001, d / 2 + .001, h * .72, h + .0012, 'plain', (.25, .19, .12), .28, e=0, skip='u')
    if open_: [K.quad((s * w / 2, -d / 2, h), (s * w / 2, d / 2, h), (s * (w / 2 + .10), d / 2, h - .05 * (1 + s)), (s * (w / 2 + .10), -d / 2, h - .05 * (1 + s)), 'plain', CARD, .85, big=False) for s in (-1, 1)]
    if label: K.pic([(-w * .1, d / 2 + .0012, h * .2), (-w * .1 + .15, d / 2 + .0012, h * .2), (-w * .1 + .15, d / 2 + .0012, h * .2 + .10), (-w * .1, d / 2 + .0012, h * .2 + .10)], PIC[label])
    K.pop()
def flat(K, u, w, h, n=3, tilt=.16, v=.05):   # boxes taken apart, leaning
    for i in range(n): K.push(u + R.normal(0, .06), v + .012 * i + math.sin(tilt) * h, .108, pitch=tilt + i * .012, roll=R.normal(0, .02)); K.box(-w / 2, w / 2, -.003, .003, 0, h * R.uniform(.8, 1.05), 'plain', tuple(np.array(CARD) * R.uniform(.72, 1.1)), .88, e=.001); K.pop()
def pallet(K, u, tilt=.17):
    K.push(u, .04 + math.sin(tilt) * 1.2, .108, pitch=tilt); C = (.62, .54, .44)
    for z in (.05, .20, .36, .52, .68, .84, 1.0, 1.13): K.box(-.40, .40, .10, .118, z - .045, z + .045, 'wood', tuple(np.array(C) * R.uniform(.7, 1.1)), e=.002)
    for x in (-.36, 0, .36): K.box(x - .045, x + .045, .018, .10, .0, 1.2, 'wood', C, e=.003)
    for z in (.05, .6, 1.13): K.box(-.40, .40, .0, .018, z - .05, z + .05, 'wood', C, e=.002)
    K.pop()
def beer(K, u, v, z, col, yaw=0., n=(5, 4), full=.8):
    """a plastic crate, brown bottles in it"""
    w, d, h = .40, .32, .26; K.push(u, v, z, yaw=yaw)
    for s in (-1, 1):
        for a, b in ((0, .11), (.16, .26)): K.box(-w / 2, w / 2, s * d / 2 - .006, s * d / 2 + .006, a, b, 'plain', col, .42, e=.003); K.box(s * w / 2 - .006, s * w / 2 + .006, -d / 2, d / 2, a, b, 'plain', col, .42, e=.003)
        for x in (-w / 2 + .02, -.06, .06, w / 2 - .02): K.box(x - .012, x + .012, s * d / 2 - .006, s * d / 2 + .006, .11, .16, 'plain', col, .42, e=.001)
        K.box(s * w / 2 - .006, s * w / 2 + .006, -d / 2, -d / 2 + .08, .11, .16, 'plain', col, .42, e=.001); K.box(s * w / 2 - .006, s * w / 2 + .006, d / 2 - .08, d / 2, .11, .16, 'plain', col, .42, e=.001)
    K.box(-w / 2, w / 2, -d / 2, d / 2, .0, .01, 'plain', col, .42, e=0)
    for i in range(n[0]):
        for j in range(n[1]):
            if R.random() < full: x, y = (i - (n[0] - 1) / 2) * .074, (j - (n[1] - 1) / 2) * .074; K.turn(x, y, .012, [(.028, 0), (.029, .12), (.028, .145), (.013, .19), (.012, .235), (.014, .237), (.014, .246), (.008, .246)], 'plain', (.085, .035, .010) if R.random() < .8 else (.02, .06, .025), .07, n=8)
    K.pop()
def broom(K, u, v0=.42, h=1.38):
    K.tube([(u, .03, h), (u + .10, v0, .24)], .012, 'wood', (.8, .62, .42), n=8); K.push(u + .10, v0, .108, pitch=.0, yaw=.2); K.box(-.17, .17, -.03, .03, .10, .145, 'wood', (.5, .16, .10), e=.008)
    for i in range(20):
        for j in (-1, 0, 1): x = -.16 + .0168 * i; K.tube([(x, j * .018, .10), (x * 1.12 + R.normal(0, .004), j * .03 + R.normal(0, .004), .003)], [.0075, .009], 'plain', (.42, .33, .15), .9, n=4, ends=False)
    K.pop()
def round_sticker(K, u, v, r, z, cell, s, an, turn_=0.):   # stuck round a pipe
    x0, y0, x1, y1 = PIC[cell]; n = 5; da = s / r
    for i in range(n): a0, a1 = [an - da / 2 + da * (i + j) / n for j in (0, 1)]; q = [(u + (r + .0012) * math.cos(-a), v + (r + .0012) * math.sin(-a)) for a in (a0, a1)]; K.pic([(*q[0], z + turn_ * (i / n - .5) * s), (*q[1], z + turn_ * ((i + 1) / n - .5) * s), (*q[1], z + s + turn_ * ((i + 1) / n - .5) * s), (*q[0], z + s + turn_ * (i / n - .5) * s)], (x0 + (x1 - x0) * i / n, y0, x0 + (x1 - x0) * (i + 1) / n, y1))
def stuck(K, u, v, z, s, cell, t=0.):   # on something flat
    x0, y0, x1, y1 = PIC[cell]; k = (y1 - y0) / (x1 - x0); ca, sa = math.cos(t), math.sin(t); q = [(u + (a * ca - b * k * sa) * s, v, z + (a * sa + b * k * ca) * s) for a, b in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]; K.pic(q, PIC[cell])
def things(K):
    west(K); bag(K, 16.72, .36, 1.05, 1); bag(K, 17.22, .33, .88, 2); bag(K, 16.98, .74, .78, 3); flat(K, 17.95, .62, .95); pallet(K, 23.02 - .15); carton(K, 24.95, .42, .635, .36, .28, .22, .3, True)
    carton(K, 6.42, .30, .108, .46, .36, .36, -.12, label='parcel'); carton(K, 6.38, .31, .469, .36, .33, .14, .16)   # came after closing time
    A.crate(K, 5.35, .27, .108, .42, .34, .27, .06, (.62, .40, .28))   # records nobody wanted, with a note on
    y = .12
    for j in range(16): y += .0185; i = int(R.integers(64)); c = PIC[f's{i}']; K.pic([(5.195, y, .125), (5.505, y, .125), (5.505, y - .055, .43), (5.195, y - .055, .43)], c); K.quad((5.195, y - .055, .43), (5.505, y - .055, .43), (5.505, y - .061, .43), (5.195, y - .061, .43), 'plain', (.5, .47, .4), .8, big=False)
    stuck(K, 5.36, .458, .235, .25, 'n_free', -.03)
    for i, (z, a, s, c) in enumerate(((1.52, 1.4, .085, 'k1'), (1.40, .9, .07, 'k3'), (1.66, 1.9, .075, 'k6'), (1.27, 1.7, .09, 'k12'))): round_sticker(K, 8.6, .085, .048, z, c, s, -a, R.normal(0, .12))
    for i, (z, a, s, c) in enumerate(((1.60, 1.3, .08, 'k8'), (1.44, 1.8, .085, 'k2'), (1.75, 1.0, .06, 'k15'))): round_sticker(K, 15.2, .085, .048, z, c, s, -a, R.normal(0, .12))
    for u, z, s, c in ((22.98, 1.50, .085, 'k11'), (23.10, 1.40, .075, 'k5'), (22.99, 1.30, .09, 'k14')): stuck(K, u, .1615, z, s, c, R.normal(0, .15))
    [stuck(K, u, -.084, z, s, c, R.normal(0, .2)) for u, z, s, c in ((19.62, 1.42, .10, 'k9'), (19.80, 1.22, .09, 'k7'), (19.55, 1.18, .08, 'k0'), (22.25, 1.55, .11, 'k13'))]
    paper(K, 17.66, .004, 1.55, .30, .42, 'n_cat', turn=.05, curl=.03); paper(K, 17.98, .003, 1.86, .30, .42, 'g2', turn=-.03); paper(K, 24.0 - .02, .003, 1.78, .33, .47, 'g3', turn=.02)
    for _ in range(26): u, z, a, b = R.choice([17.8, 18.4, 23.4, 24.05]) + R.normal(0, .22), R.uniform(1.15, 2.0), R.uniform(.02, .10), R.uniform(.02, .07); K.face([(u - a, .0015, z - b * R.random()), (u + a * R.uniform(.3, 1), .0015, z - b), (u + a, .0015, z + b * R.random()), (u - a * R.uniform(0, .8), .0015, z + b)], 'plain', tuple(np.array((.42, .40, .34)) * R.uniform(.5, 1.1)), .85, n=(0, 1, 0), big=False)   # what's left of older ones
    paper(K, 9.13 + .46, -.31, 1.76, .24, .17, 'n_back', turn=-.05, curl=.012)   # inside the clock shop's door
    east(K); paper(K, -(8.4 - 1.62), -.088, 1.62, .23, .175, 'n_tuner', turn=.04, curl=.008); beer(K, -4.35, .28, .108, (.24, .032, .024), .05); beer(K, -4.33, .27, .372, (.24, .032, .024), -.07); beer(K, -4.86, .30, .108, (.25, .165, .03), .12, full=.5)
    broom(K, -16.22 - .0, .40); bag(K, -25.20, .84, .95, 5); bag(K, -24.42, .36, .80, 6); flat(K, -16.55, .5, .8, 2); paper(K, -24.62, .003, 1.72, .31, .44, 'g5', turn=-.04); paper(K, -26.45, .003, 1.36, .30, .42, 'g1', turn=.05)
    for i, (z, a, s, c) in enumerate(((1.50, 1.7, .08, 'k4'), (1.36, 1.2, .07, 'k10'), (1.63, 1.4, .085, 'k5'))): round_sticker(K, -16.05, .085, .048, z, c, s, -a, R.normal(0, .12))
# ---------------------------------------------------------------- where water runs
def streak(K, u, w, z1, l, mat, col, k=.45, tint=(1, 1, 1), v=.003):
    """a run of dirt on a wall: the wall's own surface over it once more, darker towards the middle, nothing at its edges"""
    nz = 3; us = (u - w / 2, u - w * .12, u + w * .12, u + w / 2); zs = [z1 - l * t for t in (0, .22, .6, 1)]; amt = [k * .9, k, k * .55, 0]; col = np.array(col); P = lambda i, j: (us[i], v, zs[j]); C = lambda i, j: tuple(col * (1 - (amt[j] if i in (1, 2) else 0) * np.array(tint)))
    for i in range(3):
        for j in range(nz):
            q = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; n0 = len(K.F); K.quad(*[P(*x) for x in q], mat, tuple(col), n=(0, 1, 0), big=False); f = K.F[-1]; w0 = np.array(P(*q[0])) @ K.B + K.O; cc = [(*C(*x), 1.) for x in q]; cc = cc if np.allclose(f[0][0], w0) else cc[::-1]; K.F[-1] = (*f[:3], cc, *f[4:])
def runs(K, off, wins, mat, col, floors=(1, 2), z0=None):
    """under both ends of every sill"""
    for f in floors:
        for u, w, h in wins:
            z = FL[f] + .88 - .10
            for s in (-1, 1): streak(K, off + u + s * (w / 2 + R.uniform(.02, .07)), R.uniform(.13, .24), z, R.uniform(.7, 1.45) if f == 2 else R.uniform(.35, .75), mat, col, R.uniform(.45, .72))
            if R.random() < .5: streak(K, off + u + R.uniform(-.3, .3) * w, R.uniform(.10, .2), z, R.uniform(.3, .8), mat, col, R.uniform(.3, .55))
def water(K):
    west(K); runs(K, 0, [(u, 1.05, 1.75) for u in (1.5, 3.35, 5.25, 7.1)], 'brick', (.5,) * 3); runs(K, 8.6, [(1.7, 1.2, 1.7), (4.9, 1.2, 1.7)], 'plaster', (.42, .47, .47)); B = (.36, .32, .31); runs(K, 15.2, [(u, 1.2, 1.75) for u in (1.7, 4.5, 7.3, 10.1)], 'brick', B)
    for u, z, l in ((15.32, 3.2, 2.6), (22.95, 1.15, .9), (18.3 - .36, 5.0, 1.0), (24.0, .96, .8), (25.45, .96, .7)): streak(K, u, R.uniform(.14, .3), z, l, 'brick', B, .5, (.7, 1, 1.25) if z in (5.0, 1.15) else (1, 1, 1))
    east(K); runs(K, -8.4, [(u, 1.1, 1.75) for u in (1.3, 3.2, 5.2, 7.1)], 'brick', (.42, .40, .42)); runs(K, -16.0, [(u, 1.15, 1.7) for u in (1.45, 3.8, 6.15)], 'plaster', (.62, .50, .36)); B = (.55, .50, .46); runs(K, -27.0, [(u, 1.2, 1.75) for u in (2., 4.4, 6.8, 9.2)], 'brick', B)
    K.at((-W2 - 1, L, 0), (1, 0, 0), (0, -1, 0)); runs(K, 0, [(u, 1.2, 1.75) for u in (2.4, 5.1, 7.8)], 'brick', (.46, .42, .40)); [streak(K, u, .2, .9, .75, 'brick', (.46, .42, .40), .5) for u in (1.72, 3.1, 7.12, 8.5)]; [streak(K, u, .22, 2.66, 1.6, 'brick', (.46, .42, .40), .42) for u in (4.08, 6.14)]
    K.at((W2 + 1, 0, 0), (-1, 0, 0), (0, 1, 0)); runs(K, 0, [(u, 1.2, 1.75) for u in (2.4, 5.1, 7.8)], 'brick', (.44, .40, .38))
# ---------------------------------------------------------------- the shops' bare walls
def left(K, r0, v): K.push(r0, v, 0, yaw=-pi / 2)    # along the wall u goes to the back
def right(K, r1, v): K.push(r1, v, 0, yaw=pi / 2)    # ... and here to the street
def speaker(K, u, v, z, w=.30, h=.50, d=.24, col=WALN):
    K.box(u - w / 2, u + w / 2, v, v + d, z, z + h, 'wood', col, e=.006); y = v + d + .001; K.box(u - w / 2 + .015, u + w / 2 - .015, v + d - .002, y + .002, z + .015, z + h - .015, 'plain', (.030, .028, .026), .8, e=.001); r = w * .36
    for zz, q in ((z + h * .32, r), (z + h * .72, r * .52)): K.turn(u, y + .002, zz, [(q * 1.12, 0), (q * 1.10, .006), (q, .006), (q * .92, .001), (q * .4, -.0005), (q * .30, .010), (0, .016)], 'plain', (.07, .065, .06), .5, n=20, way='v')
def radio(K, u, v, z, w=.34, col=(.35, .10, .05)):
    h = w * .60; K.box(u - w / 2, u + w / 2, v, v + .15, z, z + h, 'plain', col, .28, e=.018); K.box(u - w * .44, u + w * .10, v + .149, v + .152, z + h * .14, z + h * .86, 'cloth', (.50, .40, .24), e=.001); K.turn(u + w * .28, v + .151, z + h * .58, [(w * .13, 0), (w * .13, .004), (0, .005)], 'plain', (.70, .64, .48), .3, n=20, way='v'); [K.turn(u + w * q, v + .151, z + h * .20, [(.013, 0), (.012, .014), (0, .015)], 'steel', BRASS, .3, n=10, way='v') for q in (.20, .36)]
def shelf(K, a, b, z, d=.24, col=OAK):
    K.box(a, b, 0, d, z - .028, z, 'wood', col, e=.003); [(K.box(x - .012, x + .012, 0, d * .85, z - .05, z - .028, 'metal', IRON, e=.002), K.box(x - .012, x + .012, 0, .02, z - .22, z - .028, 'metal', IRON, e=.002)) for x in (a + .15, b - .15)]
def plant(K, u, v, z, h=.30, n=26, long_=.55, wd=.12, col=(.045, .12, .035), pot=(.55, .24, .14), r=.13):
    K.turn(u, v, z, [(r * .72, 0), (r * .95, h * .9), (r * 1.04, h * .9), (r * 1.04, h), (r * .88, h), (r * .82, h * .92), (0, h * .92)], 'plaster', pot, n=20)
    for j in range(n):
        an, el, l = R.random() * 6.28, R.uniform(.55, 1.42), long_ * R.uniform(.5, 1.15); w = l * wd; dp = R.uniform(.25, .6); c0 = tuple(np.array(col) * R.uniform(.6, 1.6)); ca, sa, ce, se = math.cos(an), math.sin(an), math.cos(el), math.sin(el); tw = R.normal(0, .4)
        def lf(x, y): s = (2 * x - 1) * w * math.sin(pi * min(1, .06 + y * .94) ** .75); a = l * y; z_ = a * se - dp * l * y * y + abs(2 * x - 1) * w * .3; return (u + ca * a * ce - sa * s, v + sa * a * ce + ca * s * math.cos(tw), z + h * .92 + z_ + s * math.sin(tw) * .5)
        K.grid(lf, 2, 7, 'plain', c0, .40, both=True)
def sconce(K, u, z, tint=BULB, W=15):
    K.turn(u, 0, z, [(.045, 0), (.045, .010), (.02, .02), (0, .02)], 'steel', BRASS, .25, way='v', n=16); K.tube([(u, .01, z), (u, .09, z - .02), (u, .13, z + .03)], .008, 'steel', BRASS, .25); K.turn(u, .13, z + .02, [(.075, 0), (.045, .13)], 'glow', tint, .085, n=20); K.turn(u, .13, z + .02, [(.046, .13), (0, .13)], 'glow', tint, .2, n=20); lamp(K, u, .17, z + .20, tint, W, .05)
def record_walls(K):
    west(K); r0, r1 = .12, 8.48; back = -5.30
    right(K, r1, -.30)   # the wall that looks at the arch: u = 0 at the glass, negative to the back
    def tapes(u0, z0, nx, nz):   # hundreds of them, backs out
        w = .0185; h = .112; K.box(u0 - .03, u0 + nx * w + .03, 0, .015, z0 - .03, z0 + nz * h + .01, 'wood', OAK, e=.002)
        for j in range(nz + 1): K.box(u0 - .03, u0 + nx * w + .03, 0, .085, z0 + j * h - .012, z0 + j * h, 'wood', OAK, e=.002)
        [K.box(u - .03, u, 0, .085, z0 - .012, z0 + nz * h, 'wood', OAK, e=.002) for u in (u0, u0 + nx * w + .03)]; P = [(.55, .10, .06), (.05, .07, .12), (.62, .58, .48), (.55, .34, .06), (.06, .20, .20), (.04, .04, .045), (.35, .33, .30), (.22, .08, .20)]
        for j in range(nz):
            i = 0
            while i < nx:
                if R.random() < .07: i += int(R.integers(1, 4)); continue
                c = tuple(np.array(P[int(R.integers(8))]) * R.uniform(.7, 1.15)); u = u0 + i * w; z = z0 + j * h; K.quad((u + .001, .068, z), (u + w - .001, .068, z), (u + w - .001, .068, z + .094), (u + .001, .068, z + .094), 'plain', c, .35, n=(0, 1, 0), big=False); K.quad((u + .004, .0685, z + .02), (u + w - .004, .0685, z + .02), (u + w - .004, .0685, z + .07), (u + .004, .0685, z + .07), 'plain', tuple(np.array((.34, .32, .28)) * R.uniform(.4, 1.1)) if sum(c) < .9 else (.08, .07, .07), .6, n=(0, 1, 0), big=False); i += 1
    tapes(-3.05, 1.02, 62, 9)
    for u, z, w, h, c in ((-1.18, 1.42, .50, .706, 'g3'), (-.58, 1.60, .42, .593, 'g1'), (-.60, .92, .36, .509, 'g4'), (-1.20, .84, .36, .36, 's21')): frame(K, u, 0, z, w, h, c, (.10, .09, .08))
    shelf(K, -3.1, -.35, 2.42); [radio(K, u, .03, 2.42, w, c) for u, w, c in ((-2.80, .36, (.35, .10, .05)), (-2.32, .30, (.58, .54, .44)), (-1.28, .40, (.08, .16, .17)))]; [speaker(K, u, .0, 2.42) for u in (-1.86, -.72)]
    K.pop(); left(K, r0, -.30)
    for u, z, w, h, c in ((.75, 1.30, .55, .777, 'g2'), (1.42, 1.52, .42, .593, 'g0'), (1.42, .90, .42, .42, 's37'), (2.05, 1.36, .50, .706, 'g5')): frame(K, u, 0, z, w, h, c, (.10, .09, .08))
    shelf(K, .5, 3.9, 2.42); u = .62
    while u < 3.7:   # a yard of backs of records
        w = R.uniform(.005, .012); K.box(u, u + w, .01, .01 + R.uniform(.19, .215), 2.42, 2.42 + .312, 'plain', tuple(R.uniform(.03, .5, 3) * R.uniform(.4, 1)), .6, e=0, skip='bu'); u += w + (0 if R.random() > .01 else .25)
    sconce(K, 2.75, 1.85); speaker(K, 3.4, .02, 0, .42, 1.05, .34); plant(K, 4.3, .42, 0, .34, 30, .85, .13, r=.18); K.pop()
    K.box(1.3, 7.2, back, back + .22, 2.86, 2.89, 'wood', OAK, e=.003); u = 1.55   # high at the back
    for w, k in ((.30, 0), (.36, 1), (.30, 0), (.42, 1), (.32, 1), (.30, 0), (.34, 1), (.30, 0), (.38, 1)): (speaker(K, u + w / 2, back + .01, 2.89, w, .46, .20) if not k else radio(K, u + w / 2, back + .02, 2.89, w, [(.35, .10, .05), (.60, .56, .46), (.05, .05, .055), (.40, .26, .07), (.10, .20, .16)][int(R.integers(5))])); u += w + R.uniform(.14, .34)
    K.quad((2.4, -2.46, .004), (5.6, -2.46, .004), (5.6, -1.86 + .0, .004), (2.4, -1.86, .004), 'cloth', (.22, .06, .045), n=(0, 0, 1)); [K.box(x, x + .015, -2.46, -1.86, .001, .0065, 'cloth', (.5, .42, .28), e=0) for x in (2.4, 2.46, 5.525, 5.585)]
    K.push(7.9, -1.25, 0, yaw=.5); C = (.20, .075, .05); K.box(-.33, .33, -.30, .30, .20, .42, 'cloth', C, e=.05); K.box(-.33, .33, -.42, -.24, .22, .92, 'cloth', C, e=.06); [K.box(s * .36 - .07, s * .36 + .07, -.36, .28, .18, .58, 'cloth', C, e=.04) for s in (-1, 1)]; [K.tube([(x, y, .2), (x * 1.08, y * 1.08, 0)], .014, 'wood', WALN, n=6) for x in (-.3, .3) for y in (-.3, .25)]; K.pop()   # to sit and listen in
def bar_walls(K):
    east(K); K.push(-8.4); r0, r1 = .12, 8.28
    def side(at_, wall, sg, G, S):
        at_(K, wall, -.32); a, b = (0, 4.55) if sg > 0 else (-4.55, 0); K.box(a, b, 0, .022, .16, 1.10, 'wood', (.28, .15, .10), e=.003, skip='b'); K.box(a, b, 0, .05, 1.10, 1.14, 'wood', (.34, .18, .11), e=.008, skip='b'); n = 7
        for i in range(n): x0, x1 = a + (b - a) * i / n + .06, a + (b - a) * (i + 1) / n - .06; K.box(x0, x1, .02, .034, .28, .98, 'wood', (.32, .17, .11), e=.010, skip='b')
        for u, z, w, h, c in G: frame(K, sg * u, 0, z, w, h, c, [(.10, .06, .04), (.34, .24, .10), (.05, .045, .04)][int(R.integers(3))])
        [sconce(K, sg * u, 1.86, (1, .58, .26), 17) for u in S]; K.pop()
    side(left, r0, 1, ((.62, 1.44, .44, .62, 'g3'), (1.72, 1.52, .38, .54, 'g5'), (2.22, 1.40, .34, .48, 'g0'), (2.20, 1.98, .30, .30, 's13'), (1.72, 2.20, .30, .42, 'g2'), (.66, 2.20, .36, .36, 's4'), (3.45, 1.45, .40, .565, 'g1'), (3.42, 2.16, .32, .32, 's22')), (1.18, 2.80, 4.05))
    side(right, r1, -1, ((.55, 1.40, .42, .593, 'g0'), (.56, 2.14, .32, .32, 's40'), (1.60, 1.38, .48, .678, 'g4'), (2.18, 1.66, .34, .48, 'g3'), (2.18, 1.24, .30, .30, 's9'), (1.62, 2.20, .30, .42, 'g1'), (3.55, 1.44, .42, .593, 'g2')), (1.06, 2.80))
    back = -4.90; K.push(0, back, 0); frame(K, 6.98, 0, 1.55, .78, .66, 'menu', (.16, .09, .06)); K.pop()
    K.box(1.2, 7.2, back, back + .20, 2.62, 2.65, 'wood', (.3, .16, .10), e=.004)   # up there: a row of big old bottles and a horn nobody plays
    for u in np.arange(1.4, 7.0, .47): h = R.uniform(.22, .36); r = R.uniform(.06, .095); K.turn(u + R.normal(0, .06), back + .10, 2.65, [(0, 0), (r, 0), (r, h * .55), (r * .5, h * .72), (r * .22, h * .78), (r * .22, h * .96), (r * .30, h), (0, h)], 'plain', [(.02, .06, .03), (.22, .10, .02), (.28, .27, .22), (.05, .09, .12), (.40, .30, .18)][int(R.integers(5))], .08, n=16)
    K.tube([(1.7, -2.98, 2.42), (6.5, -2.98, 2.42)], .010, 'steel', BRASS, .22, n=8); [K.tube([(x, -2.98, 2.42), (x, -2.98, 3.5)], .006, 'steel', BRASS, .22, n=6) for x in (1.8, 4.1, 6.4)]   # glasses, hanging upside down
    for u in np.arange(1.95, 6.3, .118):
        if R.random() < .86: K.turn(u, -2.98, 2.205, [(.031, 0), (.037, .035), (.034, .085), (.006, .108), (.0045, .18), (.032, .205), (.032, .208)], 'plain', (.42, .44, .44), .05, n=10)
    plant(K, 7.72, -1.1, 0, .36, 34, .95, .10, (.03, .085, .03), (.09, .08, .075), .19); K.pop()
def clock_walls(K):
    west(K); K.push(8.6); r0, r1 = .12, 6.48; right(K, r1, -.30)
    for u, z, r, i in ((-.55, 2.42, .22, 1), (-1.08, 2.62, .14, 7), (-1.0, 2.14, .16, 3), (-1.58, 2.40, .20, 6), (-.62, 1.86, .13, 10), (-2.05, 2.66, .12, 4), (-2.10, 2.22, .17, 9)): A.clockface(K, u, 0, z, r, i, [(.70, .52, .24), (.05, .05, .055), (.42, .05, .04), (.62, .62, .62)][i % 4], (1.9 + (R.normal(0, .5) if i in (3, 4) else 0)) % 12, .07)
    A.wallclock(K, -1.32, 0, 1.52, 5, 1.9); K.pop(); K.pop()
def crumbs(K):
    """a bulb gone cold in one lamp, its arm bent"""
def all_(K):
    was = K.R; K.R = R; K.group = 'still'; leaves(K); rubbish(K); things(K); water(K); record_walls(K); bar_walls(K); clock_walls(K); K.R = was
