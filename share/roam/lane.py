"""The lane: four shops, the rooms over them, the street between. x across, y along, z up, metres. build() gives the Kit with everything in it and the lamps."""
import numpy as np, math, json, os
from kit import Kit, V, MATS
PIC = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex/pics2.json' if os.environ.get('STREET') else 'tex/pics.json'))); LAMPS = []; SHEETS = []; FRONTS = []; pi = math.pi
W2, L = 4.1, 26.0; FL = [0, 4.05, 7.3, 10.55]
DARK = (.030, .028, .026); IRON = (.035, .036, .038); STONE = (.62, .58, .52); BRASS = (.78, .56, .26); STEEL = (.62, .62, .62); WHITE = (.82, .80, .74); OAK = (.95, .80, .62); WALN = (.42, .30, .22)
def lamp(K, u, v, z, col, W, r=.03, d=None, cone=None, vis=False):
    W *= 9. if v < -.12 and z < 3.7 else 5. if v < -.12 else 2.6 if W > 10 else 1.4
    p = V(u, v, z) @ K.B + K.O; LAMPS.append(dict(p=p.tolist(), c=list(col), w=W, r=r, d=None if d is None else (V(*d) @ K.B).tolist(), cone=cone))
WARM = (1, .66, .36); BULB = (1, .60, .29); COLD = (.80, 1, .95); 
# ---------------------------------------------------------------- walls and windows
def wall(K, u0, u1, z0, z1, holes, mat, col=(.5,) * 3, deep=.24, rev=None, v=0.):
    us = sorted({u0, u1, *[x for h in holes for x in h[:2]]}); zs = sorted({z0, z1, *[x for h in holes for x in h[2:4]]}); N_ = K.B[1]; id_ = K.plane((*np.round(N_, 3), round(float((K.O + v * N_) @ N_), 3))); R_ = K.B[0]   # all of one plane share it
    Q = lambda a, b, c, d: K.quad((a, v, c), (b, v, c), (b, v, d), (a, v, d), mat, col, n=(0, 1, 0), ch=(id_, [(float((K.O + V(x, v, y) @ K.B) @ R_), y) for x, y in ((a, c), (b, c), (b, d), (a, d))]))
    for a, b in zip(us, us[1:]):
        run = None
        for c, d in zip(zs, zs[1:]):
            inn = any(h[0] <= a + 1e-6 and h[1] >= b - 1e-6 and h[2] <= c + 1e-6 and h[3] >= d - 1e-6 for h in holes)
            if inn:
                if run: Q(a, b, *run); run = None
            else: run = (run[0], d) if run else (c, d)
        if run: Q(a, b, *run)
    m, k = rev or (mat, col)
    for a, b, c, d in [h[:4] for h in holes]:
        K.quad((a, v, c), (a, v - deep, c), (a, v - deep, d), (a, v, d), m, k, n=(1, 0, 0)); K.quad((b, v, c), (b, v - deep, c), (b, v - deep, d), (b, v, d), m, k, n=(-1, 0, 0)); K.quad((a, v, d), (b, v, d), (b, v - deep, d), (a, v - deep, d), m, k, n=(0, 0, -1)); (None if deep > 1 and c < .01 else K.quad((a, v, c), (b, v, c), (b, v - deep, c), (a, v - deep, c), m, k, n=(0, 0, 1)))
def sash(K, a, b, c, d, col=WHITE, open_=0., v=-.13, bars=1, stone=True, arch=False):
    """a window with two sashes that slide, its sill and what holds the wall over it"""
    w = .055; J = lambda x: x + K.R.normal(0, .0012)
    for q in ((a, a + w), (b - w, b)): K.box(*q, v - .09, v + .035, c, d, 'paint', col, skip='b')
    K.box(a, b, v - .09, v + .035, d - w, d, 'paint', col, skip='bt'); m = (c + d) / 2
    for z0, z1, y in ((c + .02 + open_, m + .02 + open_, v - .045), (m - .02, d - w, v)):
        for q in ((a + w, a + w + .045), (b - w - .045, b - w)): K.box(*q, y - .02, y + .02, z0, z1, 'paint', col, e=.005, skip='b')
        K.box(a + w + .0445, b - w - .0445, y - .02, y + .02, z0, z0 + .06, 'paint', col, e=.005, skip='b'); K.box(a + w + .0445, b - w - .0445, y - .02, y + .02, z1 - .042, z1, 'paint', col, e=.005, skip='b')
        for i in range(bars): u = a + w + (b - a - 2 * w) * (i + 1) / (bars + 1); K.box(u - .011, u + .011, y - .014, y + .014, z0, z1, 'paint', col, e=.004, skip='b')
        glass(K, a + w, b - w, y, z0 + .05, z1 - .04)
    if stone: K.box(a - .11, b + .11, v - .1, .075, c - .10, c + .012, 'plaster', STONE, e=.012, skip='b'); K.box(a - .13, b + .13, -.02, .022, d, d + .235, 'plaster', STONE, e=.014, skip='b')
def glass(K, a, b, v, c, d, dirt=.5): t = K.R.normal(0, .0016, 2); K.quad((a, v + t[0], c), (b, v - t[0], c), (b, v - t[0] + t[1], d), (a, v + t[0] + t[1], d), 'glass', (1, 1, 1), dirt, n=(0, 1, 0), big=False)
def room(K, a, b, z0, z1, deep, wallm, wallc, floorm='wood', floorc=(.9, .9, .9), ceil=(.62, .58, .50), v=-.30, skirt=WHITE, ceilm='plaster'):
    q = K.quad; e = v - deep; q((a, e, z0), (b, e, z0), (b, e, z1), (a, e, z1), wallm, wallc, n=(0, 1, 0)); q((a, v, z0), (a, e, z0), (a, e, z1), (a, v, z1), wallm, wallc, n=(1, 0, 0)); q((b, v, z0), (b, e, z0), (b, e, z1), (b, v, z1), wallm, wallc, n=(-1, 0, 0)); q((a, v, z0), (b, v, z0), (b, e, z0), (a, e, z0), floorm, floorc, n=(0, 0, 1)); q((a, v, z1), (b, v, z1), (b, e, z1), (a, e, z1), ceilm, ceil, n=(0, 0, -1))
    if skirt: K.box(a, b, e, e + .02, z0, z0 + .16, 'paint', skirt, e=.006, skip='bu'); K.box(a, a + .02, e, v, z0, z0 + .16, 'paint', skirt, e=.006, skip='lu'); K.box(b - .02, b, e, v, z0, z0 + .16, 'paint', skirt, e=.006, skip='ru')
def curtain(K, a, b, v, c, d, col, folds=9, amp=.035, mat='cloth', al=1., seed=0., nv=3):
    if mat != 'shade':   # it falls straight from its rail: tight pleats above, wider and softer below, no two alike
        q = np.random.default_rng(int(abs(seed) * 997 + abs(a) * 131 + folds)); w_ = q.uniform(.7, 1.35, folds + 1); s_ = np.concatenate([[0], np.cumsum(w_)]) / w_.sum(); am = q.uniform(.7, 1.2, folds + 2); ph = lambda x: float(np.interp(x, s_, np.arange(len(s_)))); dr = q.normal(0, .010, folds + 2)
        f = lambda x, y: (lambda p: (a + (b - a) * x + (1 - y) * float(np.interp(p, range(folds + 2), dr)), v + amp * (.62 + .50 * (1 - y) ** .7) * float(np.interp(p, range(folds + 2), am)) * (math.sin(p * 2 * pi) + .22 * math.sin(p * 4 * pi + 1.1)), c + (d - c) * y))(ph(x)); n0 = len(K.F); K.grid(f, max(8, int(folds * 6)), nv, mat, col, al, flip=True); SHEETS.append((n0, len(K.F))); return
    f = lambda x, y: (a + (b - a) * ((1 - x if mat == 'shade' else x) + .006 * math.sin(y * 7 + x * 40 + seed)), v + amp * (.75 + .35 * (1 - y)) * math.sin(x * folds * 2 * pi + .8 * math.sin(y * 2.3 + seed + x * 5)) + .3 * amp * math.sin(x * folds * 5.1 + seed), c + (d - c) * y); K.grid(f, max(8, int(folds * 7)), 7, mat, col, al, both=mat != 'shade')
# ---------------------------------------------------------------- what hangs on houses
def pipe(K, u, z0, z1, col=IRON, v=.085, r=.048):
    K.tube([(u, v, z0 + .22), (u, v, z1)], r, 'metal', col, n=12); K.tube([(u, v, z0 + .25), (u, v + .02, z0 + .13), (u, v + .10, z0 + .06), (u, v + .17, z0 + .04)], r * 1.05, 'metal', col, n=12)
    for z in np.arange(z0 + .7, z1, 1.85): K.turn(u, v, z, [(r, 0), (r + .013, .004), (r + .013, .07), (r, .075)], 'metal', col, n=12); K.box(u - .085, u + .085, 0, .03, z + .015, z + .055, 'metal', col, e=.004)
    K.box(u - .13, u + .13, .01, .23, z1 - .02, z1 + .24, 'metal', col, e=.02)
def cable(K, P, sag=.0, r=.007, n=14, col=DARK):
    pts = []
    for a, b in zip(P, P[1:]):
        for i in range(n): t = i / n; p = V(*a) * (1 - t) + V(*b) * t; p[2] -= sag * 4 * t * (1 - t); pts.append(p)
    K.tube(pts + [V(*P[-1])], r, 'plain', col, .55, n=6)
def cornice(K, a, b, z, k=1., col=STONE, mat='plaster', dent=True):
    for v, y0, y1 in ((.05, 0, .06), (.10, .06, .13), (.20, .22, .30), (.27, .30, .345), (.25, .345, .40)): K.box(a, b, -.05, v * k, z + y0 * k, z + y1 * k, mat, col, e=.012)
    K.box(a, b, -.08, .004, z - .02, z + .40 * k, mat, col, e=0)
    if dent:
        for u in np.arange(a + .06, b - .1, .19): K.box(u, u + .095, 0, .17 * k, z + .13 * k, z + .215 * k, mat, col, e=.008)
def gooseneck(K, u, z, col=(.05, .09, .07), W=16, reach=.62, tint=WARM):
    P = [(u, .02 + reach * t, z + .34 * math.sin(t * pi * .78) ** 1.0) for t in np.linspace(0, 1, 14)]; K.tube(P, .0115, 'plain', col, .3, n=8); K.turn(u, 0, z, [(.055, 0), (.055, .012), (.03, .028), (0, .03)], 'plain', col, .3, way='v', n=16); e = P[-1]; K.push(e[0], e[1], e[2], pitch=-.30)
    K.turn(0, 0, -.17, [(.158, 0), (.150, .006), (.118, .05), (.055, .105), (.036, .125), (.034, .175), (0, .18)], 'plain', col, .25, n=26); K.turn(0, 0, -.169, [(0, .10), (.05, .10), (.112, .049), (.15, .004)], 'plain', (.85, .83, .78), .4, n=26); K.turn(0, 0, -.115, [(0, 0), (.022, .006), (.030, .026), (.022, .05), (.013, .075)], 'glow', tint, .9, n=14); lamp(K, 0, .01, -.12, tint, W, .03); K.pop()
def lamphead(K, u, v, z, k=1., tint=(1, .55, .20), g=1.6):
    """six panes of old glass in iron, a hood that is white below, a flame. z: the hood's edge is .12 under it"""
    P = lambda r, i, h: (u + r * math.cos(i * pi / 3), v + r * math.sin(i * pi / 3), z + h); K.turn(u, v, z, [(.215 * k, -.125), (.208 * k, -.100), (.055 * k, .012), (.042 * k, .050), (.050 * k, .062), (.020 * k, .085), (0, .11)], 'metal', IRON, n=6, smooth=False); K.turn(u, v, z, [(0, -.006), (.050 * k, -.010), (.200 * k, -.112), (.214 * k, -.125)], 'plain', (.16, .15, .12), .5, n=6, smooth=False); K.turn(u, v, z - .53, [(.055 * k, -.02), (.098 * k, 0), (.104 * k, .022), (.088 * k, .032), (0, .034)], 'metal', IRON, n=6, smooth=False)
    for i in range(6):
        K.tube([P(.186 * k, i, -.12), P(.096 * k, i, -.50)], .0068, 'metal', IRON, n=6); a, b, c, d = P(.094 * k, i, -.50), P(.094 * k, i + 1, -.50), P(.184 * k, i + 1, -.122), P(.184 * k, i, -.122); K.quad(a, b, c, d, 'glass', (1, 1, 1), .8, n=(math.cos((i + .5) * pi / 3), math.sin((i + .5) * pi / 3), -.2), big=False)
    K.turn(u, v, z - .37, [(.0, 0), (.022, .012), (.036, .055), (.037, .09), (.028, .135), (.013, .18), (.006, .215), (0, .225)], 'glow', tint, g, n=16, fine=False); K.turn(u, v, z - .50, [(.018, 0), (.018, .11), (.026, .12), (.024, .135)], 'steel', BRASS, .3, n=12, fine=False)
def lantern(K, u, z, v=.75, W=60, tint=(1, .55, .20)):
    """an old street lamp on an iron arm"""
    K.box(u - .05, u + .05, 0, .03, z - .55, z + .12, 'metal', IRON, e=.01); K.tube([(u, .02, z), (u, v * .5, z + .13), (u, v, z + .15), (u, v, z + .06)], .017, 'metal', IRON, n=10, round_=5); K.tube([(u, .02, z - .48), (u, .18, z - .40), (u, v * .55, z - .02), (u, v * .6, z + .12)], .012, 'metal', IRON, n=8, round_=5); [K.turn(u, .03, z + q, [(.012, 0), (.012, .008), (0, .014)], 'metal', IRON, n=8, way='v', fine=False) for q in (.06, -.50)]
    lamphead(K, u, v, z - .06, .90, tint); lamp(K, u, v, z - .32, tint, W, .045)
def ac(K, u, z):
    K.box(u - .42, u + .42, .10, .42, z, z + .56, 'metal', (.62, .60, .54), e=.02); K.turn(u - .12, .422, z + .28, [(0, .01), (.05, .01), (.05, .004), (.225, .004), (.235, .014), (.245, .0)], 'plain', (.05, .05, .05), .5, n=26, way='v')
    for r in (.09, .13, .17, .21): K.turn(u - .12, .43, z + .28, [(r, 0), (r + .004, .004), (r, .008)], 'plain', (.35, .34, .31), .4, n=26, way='v')
    for q in (-.36, .30): K.tube([(u + q, 0, z - .02), (u + q, .44, z - .02)], .014, 'metal', IRON, n=6); K.tube([(u + q, 0, z - .30), (u + q, .40, z - .03)], .010, 'metal', IRON, n=6)
    cable(K, [(u + .36, .15, z + .1), (u + .47, .04, z - .3), (u + .47, .03, z - 1.28), (u + .47, -.02, z - 1.33)], r=.012, n=6, col=(.4, .38, .34)); K.turn(u + .47, 0, z - 1.33, [(.035, 0), (.034, .008), (.012, .012)], 'plain', (.4, .38, .34), .5, n=14, way='v', fine=False); [K.box(u + .445, u + .495, 0, .03, z - q, z - q + .012, 'metal', IRON, e=.002) for q in (.45, .95)]
def escape(K, a, b, z0, z1, floors):
    """iron stairs outside"""
    I = IRON; v1 = 1.02
    for fz in floors:
        for v in (.06, v1): K.box(a, b, v - .025, v + .025, fz - .09, fz, 'metal', I, e=.004)
        for u in np.arange(a, b + .01, .042): K.box(u - .004, u + .004, .06, v1, fz - .03, fz, 'metal', I, e=0)
        for u in (a, b): K.tube([(u, .0, fz - .75), (u, v1 * .85, fz - .08)], .016, 'metal', I, n=6); K.tube([(u, .03, fz + .95), (u, v1, fz + .95)], .014, 'metal', I, n=6); K.tube([(u, .03, fz + .5), (u, v1, fz + .5)], .008, 'metal', I, n=6)
        K.tube([(a, v1, fz + .95), (b, v1, fz + .95)], .016, 'metal', I, n=8); K.tube([(a, v1, fz + .12), (b, v1, fz + .12)], .008, 'metal', I, n=6)
        for u in np.arange(a, b + .01, .115): K.tube([(u, v1, fz), (u, v1, fz + .95)], .0065 if abs(u - a) > .05 else .015, 'metal', I, n=5, ends=False)
    for f0, f1 in zip(floors, floors[1:]):
        n = 13; ua, ub = b - .75, a + .55
        for q in (.62, .97): K.tube([(ua, q, f0), (ub, q, f1)], .014, 'metal', I, n=6); K.tube([(ua, q, f0 + .85), (ub, q, f1 + .85)], .012, 'metal', I, n=6)
        for i in range(1, n): t = i / n; u = ua + (ub - ua) * t; K.box(u - .09, u + .09, .62, .97, f0 + (f1 - f0) * t - .012, f0 + (f1 - f0) * t, 'metal', I, e=.002)
    f = floors[0]; [K.tube([(a + .3 + q, v1 + .05, f - 1.6), (a + .3 + q, v1 + .05, f + .9)], .012, 'metal', I, n=6) for q in (0, .36)]; [K.tube([(a + .3, v1 + .05, z), (a + .66, v1 + .05, z)], .009, 'metal', I, n=5) for z in np.arange(f - 1.5, f + .9, .29)]
# ---------------------------------------------------------------- a shop's front, of wood
def front(K, a, b, col, name, door=1, zt=3.08, kick=.55, lamps=3, board=None, dw=.98, tint=WARM, W=13, panes=None, base=None, odd=None):
    """returns (window from, to), (door from, to)"""
    c2 = tuple(x * .8 for x in col); P = lambda *q, **k: K.box(*q, 'paint', col, **k); zf = FL[1] - .30
    for u in (a, b - .30):   # pillars with a foot, a panel and a head
        P(u, u + .30, -.30, .055, 0, zf, skip='bu'); P(u - .02, u + .32, -.1, .085, 0, .24, e=.012, skip='bu'); P(u + .05, u + .25, .05, .072, .42, 1.55, e=.012, skip='b'); P(u + .05, u + .25, .05, .072, 1.70, zt - .12, e=.012, skip='b'); P(u - .02, u + .32, 0, .10, zt + .02, zt + .10, e=.015, skip='b'); P(u - .01, u + .31, 0, .20, zf - .02, zf + .32, e=.02, skip='b')
        for i in range(5): P(u + .04 + i * .045, u + .064 + i * .045, .055, .078, zt + .14, zf - .06, e=.006, skip='b')
    A, B = a + .30, b - .30; K.box(A, B, -.30, .015, zt, zf, 'paint', col, skip='b'); K.pic([(A + .02, .042, zt + .06), (B - .02, .042, zt + .06), (B - .02, .062, zf - .05), (A + .02, .062, zf - .05)], PIC[name]); K.box(A, B, 0, .040, zt + .03, zf - .02, 'paint', c2, e=.01, skip='b')
    for v, z0, z1 in ((.12, zf - .02, zf + .035), (.19, zf + .035, zf + .09), (.27, zf + .09, zf + .15), (.30, zf + .15, zf + .19)): P(a - .03, b + .03, -.02, v, z0, z1, e=.012, skip='b')
    K.quad((a - .03, .30, zf + .19), (b + .03, .30, zf + .19), (b + .03, -.02, zf + .25), (a - .03, -.02, zf + .25), 'metal', (.30, .32, .34)); P(A, B, -.02, .055, zt - .02, zt + .03, e=.012, skip='b')
    d0, d1 = (B - dw - .10, B - .10) if door > 0 else (A + .10, A + .10 + dw); w0, w1 = (A, d0 - .10) if door > 0 else (d1 + .10, B); vg = -.10
    P(w0, w1, -.26, -.02, 0, kick, e=.01, skip='b'); K.box(w0, w1, -.05, .03, 0, .13, *(base or ('plaster', STONE)), e=.012, skip='b'); n = panes or max(2, round((w1 - w0) / 1.35)); s = (w1 - w0) / n   # what the window stands on, with panels
    for i in range(n):
        u0, u1 = w0 + s * i + .09, w0 + s * (i + 1) - .09
        for q in ((u0, u1, .17, .20), (u0, u1, kick - .10, kick - .07)): P(q[0], q[1], -.03, .0, q[2], q[3], e=.008, skip='b')
        for q in ((u0, u0 + .03), (u1 - .03, u1)): P(q[0], q[1], -.03, .0, .20, kick - .10, e=.008, skip='b')
    P(w0 - .0, w1, -.26, .055, kick, kick + .055, e=.016); tr = zt - .56
    for i in range(n + 1): u = min(w1 - .03, max(w0 + .03, w0 + s * i)); P(u - .03, u + .03, vg - .05, vg + .06, kick + .05, zt, e=.012); K.box(u - .012, u + .012, vg + .05, vg + .078, kick + .05, zt, 'paint', col, e=.008)
    P(w0, w1, vg - .05, vg + .055, tr - .03, tr + .03, e=.012); P(w0, w1, vg - .05, vg + .05, zt - .05, zt, e=.01); P(w0, w1, vg - .05, vg + .05, kick + .05, kick + .10, e=.01)
    for i in range(n): glass(K, w0 + s * i, w0 + s * (i + 1), vg, kick + .08, tr, .35); glass(K, w0 + s * i, w0 + s * (i + 1), vg, tr, zt - .03, .7)
    # the door stands back a little
    vd = -.34; e0, e1 = d0 + .0, d1 - .0; P(d0 - .10, d0, vd - .06, .03, 0, zt, e=.01); P(d1, d1 + .10, vd - .06, .03, 0, zt, e=.01); P(d0, d1, vd - .05, vd + .06, 2.18, 2.27, e=.01); glass(K, d0, d1, vd, 2.26, zt - .02, .6); K.box(d0 - .1, d1 + .1, vd - .08, .10, -.0, .035, 'plaster', STONE, e=.015)
    for q in ((e0 + .015, e0 + .125), (e1 - .125, e1 - .015)): P(*q, vd - .025, vd + .025, .045, 2.17, e=.008)
    for q in ((.045, .30), (.86, 1.0), (2.04, 2.17)): P(e0 + .12, e1 - .12, vd - .025, vd + .025, *q, e=.008)
    P(e0 + .12, e1 - .12, vd - .012, vd + .008, .29, .87, e=.004); P(e0 + .19, e1 - .19, vd - .0, vd + .022, .37, .79, e=.014); glass(K, e0 + .12, e1 - .12, vd, .99, 2.05, .5); h = e0 + .07 if door > 0 else e1 - .07; K.tube([(h, vd + .025, .98), (h, vd + .08, 1.0), (h, vd + .085, 1.12), (h, vd + .08, 1.24), (h, vd + .025, 1.26)], .011, 'steel', BRASS, .28); K.box(e0 + .02, e1 - .02, vd + .02, vd + .030, .06, .26, 'steel', BRASS, .38, e=.002); K.box(h - .025, h + .025, vd + .02, vd + .030, .90, 1.30, 'steel', BRASS, .35, e=.003)
    if board: c = (e0 + e1) / 2; K.pic([(c - .15, vd + .02, 1.42), (c + .15, vd + .02, 1.42), (c + .15, vd + .02, 1.585), (c - .15, vd + .02, 1.585)], PIC[board])
    for i in range(lamps): (K.push(A + (B - A) * (i + .5) / lamps, 0, zf + .32, yaw=.16, roll=.07), gooseneck(K, 0, 0, W=W * .8, tint=(.80, .92, 1)), K.pop()) if i == odd else gooseneck(K, A + (B - A) * (i + .5) / lamps, zf + .32, W=W, tint=tint)   # odd: somebody put the wrong bulb in, and a ladder bent its arm
    return (w0, w1), (d0, d1)
# ---------------------------------------------------------------- small things
def pendant(K, u, v, z, top, col=(.06, .10, .09), W=14, tint=BULB, r=.17, k=1.):
    K.tube([(u, v, z + .2), (u, v, top)], .004, 'plain', DARK, .6, n=5); K.turn(u, v, z, [(r, 0), (r * .96, .008), (r * .80, .06), (r * .42, .125), (.035, .15), (.03, .21), (0, .215)], 'plain', col, .25, n=24); K.turn(u, v, z + .001, [(0, .125), (r * .38, .12), (r * .78, .058), (r * .95, .004)], 'plain', (.86, .82, .72), .45, n=24); K.turn(u, v, z + .015, [(0, 0), (.024, .008), (.032, .032), (.022, .058), (.013, .085)], 'glow', tint, 1.2 * k, n=14); lamp(K, u, v, z + .02, tint, W, .03)
def bottle(K, u, v, z, h, r, col, lab):
    p = [(0, 0), (r * .92, .0), (r, .012), (r, h * .55), (r * .86, h * .64), (r * .36, h * .75), (r * .33, h * .93), (r * .42, h * .935), (r * .42, h), (0, h)]; K.turn(u, v, z, p[:8], 'plain', col, .06, n=10); K.turn(u, v, z, p[7:], 'plain', [(.5, .4, .15), (.05, .05, .05), (.4, .05, .04)][int(K.R.integers(3))], .3, n=10); an = K.R.uniform(-.5, .5)
    c = PIC[f'l{lab}']; n = 5; q = r * 1.015
    for i in range(n): a0, a1 = [pi / 2 + an + 1.0 * (1 - 2 * (i + j) / n) for j in (0, 1)]; x0, y0, x1, y1 = c; xa, xb = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; K.pic([(u + q * math.cos(a0), v + q * math.sin(a0), z + h * .14), (u + q * math.cos(a1), v + q * math.sin(a1), z + h * .14), (u + q * math.cos(a1), v + q * math.sin(a1), z + h * .46), (u + q * math.cos(a0), v + q * math.sin(a0), z + h * .46)], (xa, y0, xb, y1))
def stool(K, u, v, z=0, flip=False, col=(.30, .05, .04)):
    K.push(u, v, z + (.74 if flip else 0), roll=pi if flip else 0, yaw=K.R.uniform(0, 3)); K.turn(0, 0, .66, [(0, 0), (.155, 0), (.168, .006)], 'plain', (.05, .04, .04), .5, n=48); K.turn(0, 0, .66, [(.168, .006), (.178, .020), (.180, .040), (.172, .058), (.150, .070), (.10, .078), (.05, .0815), (0, .082)], 'plain', col, .42, n=48); K.tube([(.1775 * math.cos(a), .1775 * math.sin(a), .674) for a in np.linspace(0, 2 * pi, 41)], .006, 'steel', STEEL, .3, n=7, ends=False)
    for i in range(4): a = i * pi / 2 + .4; K.tube([(.11 * math.cos(a), .11 * math.sin(a), .66), (.20 * math.cos(a), .20 * math.sin(a), 0)], .012, 'steel', STEEL, .3, n=7)
    K.tube([(.165 * math.cos(a), .165 * math.sin(a), .26) for a in np.linspace(0, 2 * pi, 21)], .008, 'steel', STEEL, .3, n=6, ends=False); K.pop()
def frame(K, u, v, z, w, h, cell, col=WALN, tilt=.02): K.box(u - w / 2 - .025, u + w / 2 + .025, v, v + .022, z - .025, z + h + .025, 'wood', col, e=.005, skip='b'); K.pic([(u - w / 2, v + .024, z), (u + w / 2, v + .024, z), (u + w / 2, v + .024, z + h), (u - w / 2, v + .024, z + h)], PIC[cell])
def paper(K, u, v, z, w, h, cell, turn=0., curl=.02):
    x0, y0, x1, y1 = PIC[cell]; ca, sa = math.cos(turn), math.sin(turn); n = 4; f = lambda x, y: (u + (x - .5) * w * ca - (y - .5) * h * sa, v + curl * (abs(x - .5) * 2) ** 4 * (.3 + y), z + (y - .5) * h * ca + (x - .5) * w * sa)
    for i in range(n): 
        for j in range(n): a, b, c, d = i / n, (i + 1) / n, j / n, (j + 1) / n; K.pic([f(a, c), f(b, c), f(b, d), f(a, d)], (x0 + (x1 - x0) * a, y0 + (y1 - y0) * c, x0 + (x1 - x0) * b, y0 + (y1 - y0) * d))
# strokes for neon: letters in a box .7 wide, 1 high
def arc(cx, cy, r, a0, a1, n=12, ry=None): return [(cx + r * math.cos(a), cy + (ry or r) * math.sin(a)) for a in np.linspace(math.radians(a0), math.radians(a1), n)]
GLY = dict(H=[[(0, 0), (0, 1)], [(.62, 0), (.62, 1)], [(0, .52), (.62, .52)]], A=[[(0, 0), (.35, 1), (.7, 0)], [(.13, .36), (.57, .36)]], B=[[(0, 0), (0, 1), (.35, 1), *arc(.35, .76, .24, 90, -90), (.05, .52)], [(.38, .52), *arc(.38, .26, .26, 90, -90), (0, 0)]], R=[[(0, 0), (0, 1), (.36, 1), *arc(.36, .74, .26, 90, -90), (.05, .48)], [(.34, .48), (.66, 0)]], L=[[(0, 1), (0, 0), (.6, 0)]], O=[arc(.35, .5, .35, 90, 450, 30, .5)], W=[[(0, 1), (.2, 0), (.38, .75), (.56, 0), (.76, 1)]], N=[[(0, 0), (0, 1), (.62, 0), (.62, 1)]], T=[[(0, 1), (.66, 1)], [(.33, 1), (.33, 0)]], E=[[(.58, 1), (0, 1), (0, 0), (.58, 0)], [(0, .52), (.48, .52)]], P=[[(0, 0), (0, 1), (.36, 1), *arc(.36, .73, .27, 90, -90), (.05, .46)]], S=[[*arc(.32, .74, .26, 30, 270, 14), *arc(.32, .25, .27, 90, -150, 14)]], I=[[(.1, 0), (.1, 1)]], D=[[(0, 0), (0, 1), (.25, 1), *arc(.25, .5, .42, 90, -90, 18, .5), (0, 0)]])
def neon(K, u, v, z, strokes, k, col, g=1., r=.0085, W=None, group='neon'):
    was = K.group; K.group = group
    for s in strokes:
        P = [(u + x * k, v, z + y * k) for x, y in s]; Q = [P[0]]
        for a, b in zip(P, P[1:]):
            m = max(1, int(math.dist(a, b) / .05)); Q += [tuple(V(*a) + (V(*b) - V(*a)) * (i + 1) / m) for i in range(m)]
        Q = [(Q[0][0], v - .035, Q[0][2])] + Q + [(Q[-1][0], v - .035, Q[-1][2])]; K.tube(Q, r, 'glow', col, g * .42, n=7)
    K.group = was
    for s in strokes:
        for p in (s[0], s[-1], s[len(s) // 2]): K.tube([(u + p[0] * k, v - .05, z + p[1] * k), (u + p[0] * k, v - .012, z + p[1] * k)], .008, 'plain', (.6, .6, .58), .3, n=6)
def word(t, gap=.22): 
    x, S = 0., []
    for c in t:
        if c == ' ': x += .5; continue
        S += [[(x + a, b) for a, b in s] for s in GLY[c]]; x += (.76 if c == 'W' else .2 if c == 'I' else .68) + gap
    return S, x - gap
# ---------------------------------------------------------------- the shops
def records(K, a, b, w, d):
    TEAL = (.045, .095, .10); r0, r1, D = a + .12, b - .12, 5.0; room(K, r0, r1, 0, 3.55, D, 'paint', TEAL, floorc=(.8, .8, .8), ceil=(.09, .10, .10)); R = K.R; back = -.30 - D
    for x in np.arange(r0 + .35, r1 - .4, .345):   # sleeves on the back wall, on little ledges
        for j, z in enumerate((1.62, 2.02, 2.42)):
            i = int(R.integers(64)); K.pic([(x, back + .05, z), (x + .312, back + .05, z), (x + .312, back + .025, z + .312), (x, back + .025, z + .312)], PIC[f's{i}'])
    for z in (1.60, 2.0, 2.40): K.box(r0 + .3, r1 - .3, back, back + .08, z - .02, z, 'wood', OAK, e=.003)
    def bin_(u, v, wd, dp, h=.78):   # a wooden trough full of records you leaf through
        K.box(u, u + wd, v - dp, v, 0, h - .22, 'wood', WALN, skip='u'); K.box(u, u + wd, v - .02, v, h - .24, h, 'wood', OAK, skip='u'); K.box(u, u + .02, v - dp, v, h - .24, h + .06, 'wood', OAK, skip='u'); K.box(u + wd - .02, u + wd, v - dp, v, h - .24, h + .06, 'wood', OAK, skip='u'); K.box(u, u + wd, v - dp, v - dp + .02, h - .24, h + .16, 'wood', OAK, skip='u'); n = max(1, round((wd - .04) / .335)); s = (wd - .04) / n
        for i in range(n):
            y = v - .03
            if i: K.box(u + .02 + i * s - .006, u + .02 + i * s + .006, v - dp, v, h - .2, h + .02, 'wood', OAK)
            k = int(R.integers(64)); m = int((dp - .10) / .013)
            for j in range(m):
                y -= (dp - .10) / m; t = .22 + .05 * R.random() if j else .16; k = int(R.integers(64)); z0 = h - .23 + R.normal(0, .003); x0 = u + .03 + i * s + R.normal(0, .003); zt = z0 + .312; c = PIC[f's{k}']; f = .0 if j < 1 or R.random() < .06 else .78
                K.pic([(x0, y - .312 * f * math.sin(t), z0 + .312 * f), (x0 + .312, y - .312 * f * math.sin(t), z0 + .312 * f), (x0 + .312, y - .312 * math.sin(t), z0 + .312 * math.cos(t)), (x0, y - .312 * math.sin(t), z0 + .312 * math.cos(t))], (c[0], c[1] + (c[3] - c[1]) * f, c[2], c[3])); K.quad((x0, y - .312 * math.sin(t), z0 + .312 * math.cos(t)), (x0 + .312, y - .312 * math.sin(t), z0 + .312 * math.cos(t)), (x0 + .312, y - .006 - .312 * math.sin(t), z0 + .310 * math.cos(t)), (x0, y - .006 - .312 * math.sin(t), z0 + .310 * math.cos(t)), 'plain', (.55, .52, .46), .8, big=False)
    bin_(w[0] + .25, -1.75, 2.72, .62); bin_(w[0] + .25, -3.05, 2.72, .62); bin_(r1 - 1.55, -3.4, 1.4, .55) if d[0] > w[0] else None
    # in the window: three decks on a bench, sleeves leaning, one record held up to look at
    K.box(w[0], w[1], -.86, -.16, .56, .62, 'wood', OAK); K.box(w[0], w[1], -.86, -.83, 0, .56, 'paint', (.05, .09, .10), skip='u')
    def deck(u, v, z, nr): 
        K.box(u - .23, u + .23, v - .18, v + .18, z, z + .10, 'wood', WALN, e=.012); K.box(u - .222, u + .222, v - .172, v + .172, z + .10, z + .108, 'steel', (.5, .5, .5), .42, e=.002); K.group = f'spin{nr}'; K.turn(u - .045, v, z + .108, [(.158, 0), (.160, .004), (.160, .022), (.154, .026), (0, .026)], 'steel', (.75, .75, .75), .25, n=40); K.lathe_disc(u - .045, v, z + .137, .151, PIC['disc']); K.group = 'still'; K.turn(u - .045, v, z + .135, [(.0036, 0), (.0036, .012), (0, .014)], 'steel', STEEL, .2, n=8); K.turn(u + .165, v - .10, z + .108, [(.034, 0), (.034, .02), (.018, .028), (.016, .05), (0, .052)], 'steel', STEEL, .3); K.tube([(u + .165, v - .13, z + .150), (u + .165, v - .02, z + .152), (u + .150, v + .055, z + .149), (u + .075, v + .098, z + .147)], .0052, 'steel', STEEL, .22); K.box(u + .055, u + .083, v + .088, v + .108, z + .137, z + .150, 'plain', (.03, .03, .03), .3, e=.003); K.turn(u + .175, v + .12, z + .108, [(.016, 0), (.016, .012), (0, .013)], 'steel', STEEL, .3)
    m = (w[0] + w[1]) / 2; deck(m - 1.45, -.50, .62, 0); deck(m + 1.35, -.50, .62, 1)
    for i, x in enumerate((-.72, -.33, .06, .45)): t = .20; z = .625; K.pic([(m + x - .19, -.40 - .06 * (i % 2), z), (m + x + .19, -.40 - .06 * (i % 2), z), (m + x + .19, -.40 - .06 * (i % 2) - .38 * math.sin(t), z + .38 * math.cos(t)), (m + x - .19, -.40 - .06 * (i % 2) - .38 * math.sin(t), z + .38 * math.cos(t))], PIC[f's{[4, 1, 10, 17][i]}'], mat='pic'); (COVER.append([(V(*q) @ K.B + K.O).tolist() for q in ((m + x - .19, -.398, z), (m + x + .19, -.398, z), (m + x + .19, -.398 - .38 * math.sin(t), z + .38 * math.cos(t) + .001), (m + x - .19, -.398 - .38 * math.sin(t), z + .38 * math.cos(t) + .001))]) if i == 2 else None); K.box(m + x - .05, m + x + .05, -.62, -.60, z, z + .30, 'wood', OAK)
    # an amplifier with two needles, valves glowing on top
    u = m + .92; K.box(u - .2, u + .2, -.72, -.36, .62, .76, 'steel', (.35, .33, .30), .4, e=.01); [K.pic([(u + x, -.357, .655), (u + x + .10, -.357, .655), (u + x + .10, -.357, .705), (u + x, -.357, .705)], PIC['vu'], a=.75) for x in (-.13, .03)]; [VU.append(dict(p=(V(u + x + .05, -.3555, .656) @ K.B + K.O).tolist(), x=K.B[0].tolist(), n=K.B[1].tolist())) for x in (-.13, .03)]
    for x in (-.13, -.05, .04, .13): K.turn(u + x, -.52, .76, [(.017, 0), (.019, .01), (.019, .045), (.012, .062), (0, .068)], 'glow', (1, .33, .08), .035, n=10)
    lamp(K, u, -.5, .84, (1, .4, .1), .25, .02)
    # behind: a counter, somebody's tea, a till
    K.box(r1 - 2.6, r1 - .5, -4.75, -4.15, 0, 1.0, 'wood', WALN, skip='u'); K.box(r1 - 2.66, r1 - .44, -4.80, -4.08, 1.0, 1.05, 'wood', OAK); K.box(r1 - 1.1, r1 - .72, -4.7, -4.35, 1.05, 1.27, 'plain', (.32, .30, .26), .5, e=.02); K.turn(r1 - 1.7, -4.35, 1.05, [(.034, 0), (.040, .005), (.042, .09), (.038, .09), (.036, .02), (0, .02)], 'plain', (.75, .73, .66), .2)
    for i, x in enumerate(np.linspace(r0 + 1.3, r1 - 1.3, 3)): pendant(K, x, -2.3, 2.42, 3.55, (.60, .20, .08), W=26, r=.20)
    pendant(K, m - 1.0, -.62, 2.50, 3.55, (.05, .05, .05), W=12, r=.12); pendant(K, m + 1.0, -.62, 2.50, 3.55, (.05, .05, .05), W=12, r=.12)
    paper(K, w[1] - .30, -.17, 1.35, .42, .42, 'p_loud'); paper(K, d[0] + (.28 if d[0] > w[0] else .6), -.40, 0, .01, .01, 'p_loud')
    fill(K, m, -2.6, 3.1, 34)
    for j in range(4): neon(K, m, -.24, 1.92, [arc(0, 0, .09 + .062 * j, 20 + 25 * j, 340 - 25 * j, 34)], 1., [(1, .10, .16), (1, .16, .05), (1, .10, .16), (.25, .35, 1)][j], 1.0, r=.0065); 
    K.tube([(m, -.24, 2.25), (m, -.24, 3.3)], .002, 'plain', DARK, .6, n=4); lamp(K, m, -.22, 1.92, (1, .12, .12), 3.2, .15)
def fill(K, u, v, z, W, tint=(1, .66, .36)): lamp(K, u, v, z, tint, W, .35)
def lathe_disc(s, u, v, z, r, cell, n=48):
    x0, y0, x1, y1 = cell; cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2; an = np.arange(n + 1) / n * 2 * pi
    q = [(math.cos(t), math.sin(t)) for t in an[:-1]]; s.face([(u + r * x, v + r * y, z) for x, y in q], 'pic', (1, 1, 1), .0, n=(0, 0, 1), uv=np.array([[cx + rx * x, cy + ry * y] for x, y in q]), big=False)
Kit.lathe_disc = lathe_disc
def clockface(K, u, v, z, r, i, col, t, deep=.06, sec=True, lit=.0):
    K.turn(u, v, z, [(r * 1.10, 0), (r * 1.13, .008), (r * 1.13, deep * .7), (r * 1.06, deep), (r * 1.0, deep * .92), (r * .985, deep * .55), (0, deep * .55)], 'plain' if col[0] < .6 or col[1] > .6 else 'steel', col, .3, n=40, way='v'); x0, y0, x1, y1 = PIC[f'c{i}']; cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 * .985, (y1 - y0) / 2 * .985; n = 40; an = np.arange(n + 1) / n * 2 * pi; y = v + deep * .57; K.group, was = 'still', K.group
    q = [(math.cos(t), math.sin(t)) for t in an[:-1]]; K.face([(u + r * .985 * a, y, z + r * .985 * b) for a, b in q], 'pic', (1, 1, 1), lit, n=(0, 1, 0), uv=np.array([[cx + rx * a, cy + ry * b] for a, b in q]), big=False)
    H.append(dict(p=(V(u, y + .006, z) @ K.B + K.O).tolist(), x=K.B[0].tolist(), n=K.B[1].tolist(), r=r, t=t, dark=i % 12 in (2, 4, 6, 10), sec=sec)); K.group = was
H = []; SWING = []; VU = []; COVER = []
def pend(K, u, v, z, l, r=.045, per=1.6):
    g = f'pend{len(SWING)}'; was = K.group; K.group = g; K.box(u - .004, u + .004, v - .002, v + .002, z - l, z, 'steel', BRASS, .3, e=0); K.turn(u, v - .006, z - l, [(0, 0), (r * .8, .001), (r, .006), (r * .8, .011), (0, .014)], 'steel', BRASS, .2, n=22, way='v'); K.group = was; SWING.append(dict(g=g, p=(V(u, v, z) @ K.B + K.O).tolist(), n=K.B[1].tolist(), per=per, amp=.13 if l > .4 else .24, ph=float(K.R.random() * 6)))
def wallclock(K, u, v, z, i, t, h=.75):   # a case with a door of glass, a pendulum behind it
    w = .15; W_ = (.30, .17, .10) if i % 2 else (.16, .10, .07); K.box(u - w, u + w, v, v + .015, z - h * .62, z + h * .30, 'wood', W_)
    for q in ((u - w, u - w + .028), (u + w - .028, u + w)): K.box(*q, v, v + .115, z - h * .62, z + h * .30, 'wood', W_, e=.004)
    K.box(u - w - .02, u + w + .02, v, v + .135, z + h * .30, z + h * .335, 'wood', W_, e=.01); K.box(u - w - .02, u + w + .02, v, v + .135, z - h * .655, z - h * .62, 'wood', W_, e=.01); K.box(u - w * .7, u + w * .7, v, v + .11, z + h * .335, z + h * .39, 'wood', W_, e=.018); K.turn(u, v + .06, z - h * .655, [(0, -.09), (.016, -.08), (.022, -.05), (.012, -.03), (.05, 0)], 'wood', W_, n=14); clockface(K, u, v + .02, z + h * .10, .118, i, (.7, .52, .24), t, .03, sec=False); pend(K, u, v + .055, z - .03, h * .42, .034, per=1.0 + .5 * K.R.random())
def clocks(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 3.4; W_ = (.40, .37, .29); room(K, r0, r1, 0, 3.45, D, 'paint', W_, floorc=(.75, .62, .5), ceil=(.45, .42, .35)); back = -.30 - D; R = K.R; K.box(r0, r1, back, back + .03, 0, .95, 'wood', WALN, e=.008); K.box(r0, r1, back, back + .06, .95, 1.0, 'wood', WALN, e=.012)
    G = [(.55, 2.55, .24), (1.18, 2.72, .15), (1.62, 2.32, .20), (.98, 2.12, .13), (2.20, 2.70, .18), (2.72, 2.42, .26), (3.32, 2.72, .13), (3.42, 2.24, .15), (3.92, 2.60, .22), (.50, 1.62, .15), (4.50, 2.72, .13), (4.55, 2.30, .17), (1.36, 1.72, .10), (3.86, 2.08, .10), (5.0, 2.62, .16), (5.15, 2.18, .11)]
    for i, (u, z, r) in enumerate(G):
        if r0 + u + r < r1: clockface(K, r0 + u, back + .0, z, r, i % 12, [(.70, .52, .24), (.05, .05, .055), (.75, .74, .70), (.42, .05, .04), (.62, .62, .62), (.10, .22, .20)][(i * 5) % 6], (1.9 + (0 if i % 4 else R.normal(0, .6))) % 12, .06 + .03 * R.random())
    for i, u in enumerate((1.98, 2.36, 3.02, 3.5)): wallclock(K, r0 + u - .08, back, 1.62, i + (8 if i % 2 else 3), 1.9 + R.normal(0, .02))
    def tall(u, v, i):   # as high as a man
        C = (.34, .20, .11); K.box(u - .25, u + .25, v, v + .30, 0, .50, 'wood', C, e=.012); K.box(u - .28, u + .28, v, v + .33, .0, .10, 'wood', C, e=.015); K.box(u - .27, u + .27, v, v + .32, .50, .55, 'wood', C, e=.015); K.box(u - .19, u + .19, v, v + .02, .55, 1.55, 'wood', (.12, .08, .06)); [K.box(u + s * .19 - .02, u + s * .19 + .02, v, v + .25, .55, 1.55, 'wood', C) for s in (-1, 1)]; K.box(u - .27, u + .27, v, v + .32, 1.55, 1.61, 'wood', C, e=.015); K.box(u - .24, u + .24, v, v + .29, 1.61, 2.10, 'wood', C, e=.01); K.box(u - .29, u + .29, v, v + .34, 2.10, 2.16, 'wood', C, e=.018); K.turn(u, v + .17, 2.16, [(.09, 0), (.05, .03), (.03, .05), (.045, .09), (0, .13)], 'steel', BRASS, .25); clockface(K, u, v + .29, 1.855, .185, i, (.70, .52, .24), 1.9, .02, sec=False); pend(K, u, v + .12, 1.50, .78, .075, 1.98); [K.tube([(u + x, v + .16, 1.5), (u + x, v + .16, 1.02 - x)], .022, 'steel', BRASS, .25) for x in (-.09, .09)]
    tall(r1 - .55, back + .02, 9)
    # the window: a stepped stand with clocks for the shelf, cloth over it
    c = (.20, .035, .05); K.box(w[0], w[1], -.75, -.16, .58, .62, 'cloth', c); K.box(w[0], w[1], -.95, -.72, .58, .82, 'cloth', c); K.box(w[0], w[1], -.96, -.93, 0, .58, 'paint', (.2, .16, .1)); m = w[0]
    for i, u in enumerate(np.linspace(w[0] + .28, w[1] - .28, 6)):
        z = .62 if i % 2 else .82; v = -.50 if i % 2 else -.86; k = (.075, .10, .085)[i % 3]; col = [(.38, .22, .12), (.70, .52, .24), (.06, .12, .11), (.12, .08, .06)][i % 4]
        if i % 3 == 0: K.turn(u - .001, v, z, [(k * 1.5, 0), (k * 1.5, .03), (k * 1.3, .04)], 'wood', col, n=24); K.push(u, v, z + .04); K.box(-k * 1.25, k * 1.25, -.05, .05, 0, k * 2.0, 'wood', col, e=.02); K.turn(0, 0, k * 2, [(k * 1.25, -.02), (k * .9, .03), (0, .045)], 'wood', col, n=24); clockface(K, 0, .045, k * 1.08, k * .92, (i * 5) % 12, (.70, .52, .24), 1.9, .02, sec=False); K.pop()
        else: [K.tube([(u + s * k * .75, v, z), (u + s * k * .5, v, z + k * .5)], .008, 'steel', BRASS, .25) for s in (-1, 1)]; clockface(K, u, v - .03, z + k * 1.35, k, (i * 5 + 1) % 12, [(.75, .74, .70), (.42, .05, .04), (.10, .30, .28)][i % 3], 1.9, .07); [K.turn(u + s * k * .62, v + .0, z + k * 2.42, [(.0, .035), (.028, .025), (.036, 0), (0, 0)], 'steel', BRASS, .2, n=14) for s in (-1, 1)]
    # the bench at the back where they are mended, its lamp still on
    x = r0 + 1.15; q = back + .93; K.box(x - .75, x + .75, q, q + .62, .82, .87, 'wood', OAK); [K.box(x + s * .68 - .03, x + s * .68 + .03, q + e, q + .06 + e, 0, .82, 'wood', OAK) for s in (-1, 1) for e in (.05, .51)]; K.box(x - .72, x + .72, q + .56, q + .59, .30, .82, 'wood', OAK)
    K.tube([(x - .62, q + .50, .87), (x - .62, q + .50, 1.20), (x - .34, q + .30, 1.46), (x - .16, q + .16, 1.44)], .010, 'steel', BRASS, .3); K.turn(x - .62, q + .50, .87, [(.07, 0), (.07, .012), (.02, .02), (0, .03)], 'steel', BRASS, .3, n=22); K.push(x - .13, q + .13, 1.345, pitch=.25); K.turn(0, 0, 0, [(.085, 0), (.075, .05), (.03, .09), (0, .1)], 'plain', (.04, .16, .10), .2, n=22); K.turn(0, 0, .012, [(0, 0), (.022, .01), (.026, .03), (0, .06)], 'glow', BULB, 1.3, n=12); K.pop(); lamp(K, x - .12, q + .14, 1.31, BULB, 6, .025)
    for i in range(18): K.turn(x - .35 + R.random() * 1.0, q + .10 + R.random() * .42, .87, [(0, 0), (.004 + .03 * R.random(), 0), (.02, .004 + .008 * R.random()), (0, .012)], 'steel', BRASS if i % 2 else STEEL, .3, n=12)
    K.box(x + .30, x + .66, q + .08, q + .36, .87, .876, 'cloth', (.10, .22, .16)); clockface(K, x + .47, q + .36, .975, .095, 4, (.42, .05, .04), 1.9, .03, sec=False); [K.tube([(x + .16 + i * .022, q + .40 + .02 * math.sin(i * 3), .876), (x + .17 + i * .022, q + .52 + .02 * math.sin(i * 5), .880)], .004, 'plain', c_, .4, n=6) for i, c_ in enumerate(((.5, .06, .03), (.5, .06, .03), (.05, .12, .30), (.45, .30, .04)))]
    K.turn(x, back + .48, .555, [(0, 0), (.15, 0), (.165, .012), (.165, .035), (.14, .055), (0, .06)], 'plain', (.10, .055, .03), .5, n=24); [K.tube([(x + .10 * math.cos(i), back + .48 + .10 * math.sin(i), .555), (x + .17 * math.cos(i), back + .48 + .17 * math.sin(i), 0)], .011, 'wood', WALN, .4, n=8) for i in (.8, 2.37, 3.94, 5.51)]
    fill(K, (r0 + r1) / 2, -1.6, 3.0, 26)
    pendant(K, (r0 + r1) / 2, -1.7, 2.62, 3.45, (.62, .60, .52), W=30, r=.19); [pendant(K, x_, -.55, 2.55, 3.45, (.05, .09, .07), W=11, r=.11) for x_ in (w[0] + .7, w[1] - .7)]
def bar(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 4.6; C = (.12, .030, .028); room(K, r0, r1, 0, 3.55, D, 'paint', C, floorc=(.55, .45, .38), ceil=(.05, .04, .035)); back = -.30 - D; R = K.R; K.box(r0, r1, back, back + .025, 0, 1.05, 'wood', (.28, .15, .10))
    c0, c1 = r0 + .5, r1 - .7; K.box(c0, c1, -3.25, -2.72, 0, 1.04, 'wood', (.34, .18, .11), skip='u'); K.box(c0 - .06, c1 + .06, -3.32, -2.58, 1.04, 1.10, 'wood', (.45, .22, .12), e=.016); K.tube([(c0, -2.50, .20), (c1, -2.50, .20)], .02, 'steel', BRASS, .22, n=12); n = 7; [K.box(c0 + (c1 - c0) * i / n + .08, c0 + (c1 - c0) * (i + 1) / n - .08, -2.725, -2.70, .22, .88, 'wood', (.40, .21, .13), e=.016) for i in range(n)]
    for z in (1.22, 1.62, 2.02): K.box(c0 + .2, c1 - .2, back, back + .20, z - .028, z, 'wood', (.3, .16, .1), e=.004); K.box(c0 + .2, c1 - .2, back + .01, back + .03, z - .045, z - .03, 'glow', (1, .55, .2), .55, e=0); lamp(K, (c0 + c1) / 2 - 1.4, back + .10, z - .06, (1, .55, .22), 2.2, .05); lamp(K, (c0 + c1) / 2 + 1.4, back + .10, z - .06, (1, .55, .22), 2.2, .05)
    K.box(c0 + .2, c1 - .2, back + .002, back + .008, 1.22, 2.40, 'steel', (.75, .72, .66), .06, e=0)
    for z in (1.22, 1.62, 2.02):
        u = c0 + .28
        while u < c1 - .28: h = R.uniform(.24, .33); r = R.uniform(.031, .043); bottle(K, u, back + .09 + R.normal(0, .008), z, h, r, [(.02, .055, .025), (.20, .08, .02), (.10, .035, .012), (.35, .33, .28), (.03, .06, .10), (.30, .15, .03)][int(R.integers(6))], int(R.integers(12))); u += r * 2 + R.uniform(.008, .05)
    for i, u in enumerate(np.linspace(c0 + .5, c1 - .5, 6)): stool(K, u, -2.95 if i in (0, 1, 4) else -2.25, 1.10 if i in (0, 1, 4) else 0, flip=i in (0, 1, 4))
    for u, v in ((w[0] + .9, -1.15), (w[0] + 2.9, -1.35)): 
        K.turn(u, v, 0, [(.22, 0), (.21, .02), (.04, .05), (.03, .10), (.03, .70), (.10, .72)], 'metal', IRON, n=20); K.turn(u, v, .72, [(0, 0), (.33, 0), (.34, .012), (.33, .026), (0, .026)], 'wood', (.42, .22, .13), n=34); K.turn(u + .1, v + .08, .746, [(.03, 0), (.034, .08), (.031, .08), (.028, .006), (0, .006)], 'plain', (.5, .48, .44), .08, n=16)
        for s in (0, 2.1, 4.1): x, y = u + .42 * math.cos(s), v + .42 * math.sin(s) * .7; stool(K, u + .15 * math.cos(s), v + .15 * math.sin(s), .75, flip=True) if s == 2.1 else stool(K, x, y)
    x = r0 + .62; K.push(x, -1.9, 0, yaw=-pi / 2); K.box(-.72, .72, -.30, .30, .0, 1.18, 'plain', (.022, .018, .017), .14, e=.02); K.box(-.72, .72, .28, .55, .58, .70, 'plain', (.022, .018, .017), .14, e=.015); K.box(-.62, .62, .30, .53, .70, .715, 'plain', (.80, .78, .70), .2, e=.003); [K.box(-.62 + .0238 * i + .015, -.62 + .0238 * i + .027, .30, .44, .714, .727, 'plain', (.02, .02, .02), .2, e=.002) for i in range(51) if i % 7 not in (2, 6)]; [K.box(s * .66 - .05, s * .66 + .05, .28, .53, 0, .58, 'plain', (.022, .018, .017), .14) for s in (-1, 1)]; K.pop()   # a piano, its lid up
    for u in np.linspace(c0 + .7, c1 - .7, 4): pendant(K, u, -2.92, 2.02, 3.55, (.30, .19, .06), W=9, r=.115)
    K.turn((r0 + r1) / 2, -1.5, 3.05, [(0, 0), (.07, .0), (.09, .04), (.09, .12), (.03, .15), (.015, .16), (.015, .5)], 'steel', BRASS, .3); K.group = 'fan'
    for i in range(4): K.push((r0 + r1) / 2, -1.5, 3.10, yaw=i * pi / 2); K.box(.08, .25, -.02, .02, -.005, .005, 'steel', BRASS, .3); K.box(.22, .78, -.075, .075, -.004, .006, 'wood', (.4, .22, .14)); K.pop()
    K.group = 'still'; FAN.append((V((r0 + r1) / 2, -1.5, 3.1) @ K.B + K.O).tolist())
    m = (w[0] + w[1]) / 2; S = [arc(0, 0, .15, 0, 360, 26, .11), [(.145, .03), (.145, .92)], [(.145, .92), *arc(.145, .60, .30, 80, -28, 12)]]; neon(K, m - 1.0, -.24, 1.42, S, .95, (.10, .55, 1), 1.0, r=.0085); B_, wd = word('BAR'); neon(K, m - .45, -.24, 1.58, B_, .46, (1, .07, .16), 1.0, r=.0085); lamp(K, m - .9, -.2, 1.8, (.10, .5, 1), 3.0, .16); lamp(K, m + .1, -.2, 1.8, (1, .08, .16), 4.5, .22)
    curtain(K, w[0], w[1], -.20, .62, 1.18, (.16, .02, .025), folds=22, amp=.018); K.tube([(w[0], -.20, 1.20), (w[1], -.20, 1.20)], .009, 'steel', BRASS, .22)
    frame(K, r1 - 1.15, back, 1.5, .5, .5, 'p_live'); frame(K, r0 + .35, back, 1.5, .34, .34, 's16')
    fill(K, m, -1.7, 3.0, 30, (1, .56, .30)); fill(K, m, -.9, 2.9, 9, (1, .56, .30))
FAN = []
def toys(K, a, b, w, d):
    r0, r1, D = a + .12, b - .12, 3.6; C = (.30, .43, .42); room(K, r0, r1, 0, 3.45, D, 'paint', C, floorc=(.9, .8, .7), ceil=(.55, .5, .4)); back = -.30 - D; R = K.R
    for z in (.45, .98, 1.51, 2.04):
        K.box(r0 + .1, r1 - .1, back, back + .34, z - .03, z, 'paint', (.55, .10, .06), e=.005); u = r0 + .18
        while u < r1 - .5:
            q = R.random()
            if q < .55: wd = R.uniform(.28, .50); h = min(.44, wd * R.uniform(.62, .95)); i = int(R.integers(12)); y = back + .30 - R.random() * .04; K.box(u, u + wd, back + .06, y, z, z + h, 'plain', (.5, .3, .16), .6, e=.003); K.pic([(u, y + .001, z), (u + wd, y + .001, z), (u + wd, y + .001, z + h), (u, y + .001, z + h)], PIC[f't{i}'])
            elif q < .72: wd = .16; rocket(K, u + .08, back + .2, z, R.uniform(.30, .44), [(.55, .06, .04), (.72, .70, .62), (.08, .22, .36)][int(R.integers(3))])
            elif q < .9: wd = .20; robot(K, u + .1, back + .2, z, .95 + .55 * R.random(), [(.45, .47, .50), (.10, .30, .32), (.60, .42, .08)][int(R.integers(3))])
            else: wd = .17; [K.box(u + .01 + x, u + .075 + x, back + .15, back + .215, z + y, z + y + .062, 'plain', [(.6, .08, .05), (.08, .25, .45), (.7, .5, .08), (.12, .35, .16)][int(R.integers(4))], .5, e=.004) for x, y in ((0, 0), (.07, 0), (.035, .064))]
            u += wd + R.uniform(.02, .07)
    railway(K, w[0] + .05, w[1] - .05, -1.42, -.17, .60)
    pendant(K, (r0 + r1) / 2 - 1.2, -2.3, 2.5, 3.45, (.55, .06, .04), W=22, r=.19); pendant(K, (r0 + r1) / 2 + 1.2, -2.3, 2.5, 3.45, (.55, .06, .04), W=22, r=.19)
    for i, u in enumerate(np.linspace(w[0] + .5, w[1] - .5, 3)): rocket(K, u, -.95, 2.02 + .1 * (i % 2), .30, [(.72, .70, .62), (.55, .06, .04), (.70, .45, .06)][i], hang=3.45)
    fill(K, (r0 + r1) / 2, -1.9, 3.0, 34)
    paper(K, w[0] + .30, -.17, 2.2, .34, .34, 'p_trains'); K.box(w[0], w[1], -.13, -.12, 0, 0, 'plain')
def rocket(K, u, v, z, h, col, hang=None):
    k = h / .34; was = K.group
    if hang: K.group = f'hang{len(HANG)}'; HANG.append(dict(g=K.group, p=(V(u, v, hang) @ K.B + K.O).tolist())); K.tube([(u, v, z + h), (u, v, hang)], .0012, 'plain', DARK, .7, n=4)
    K.push(u, v, z, yaw=K.R.uniform(0, 1.5)); K.turn(0, 0, .045 * k, [(0, 0), (.022 * k, 0), (.030 * k, .02 * k), (.048 * k, .09 * k), (.050 * k, .14 * k), (.040 * k, .20 * k), (.020 * k, .262 * k), (.004 * k, .29 * k), (0, .30 * k)], 'plain', col, .22, n=20); K.turn(0, 0, .12 * k, [(.0505 * k, 0), (.0515 * k, .004), (.0515 * k, .02 * k), (.0505 * k, .024 * k)], 'plain', (.75, .55, .1), .25, n=20)
    for i in range(3): K.push(0, 0, 0, yaw=i * 2 * pi / 3); K.box(.030 * k, .085 * k, -.004, .004, .0, .075 * k, 'plain', (.6, .08, .05) if col[0] > .6 else (.72, .7, .62), .3, e=.002); K.pop()
    K.pop(); K.group = was
def robot(K, u, v, z, k, col):
    K.push(u, v, z, yaw=K.R.uniform(-.5, .5), k=k); q = lambda *a, c=col, r=.28, **e: K.box(*a, 'plain', c, r, e=.006); D_ = (.05, .05, .055); [q(s * .035 - .022, s * .035 + .022, -.035, .045, 0, .022, c=D_) for s in (-1, 1)]; [q(s * .035 - .014, s * .035 + .014, -.015, .015, .02, .09) for s in (-1, 1)]; q(-.062, .062, -.04, .04, .088, .20); q(-.04, .04, .04, .044, .11, .17, c=(.75, .7, .55)); [K.turn(-.02 + .02 * i, .044, .14, [(.007, 0), (.007, .004), (0, .005)], 'plain', [(.7, .06, .04), (.8, .6, .08), (.1, .4, .3)][i], .2, n=10, way='v') for i in range(3)]; q(-.042, .042, -.035, .035, .208, .275); [K.turn(s * .018, .035, .245, [(.012, 0), (.012, .005), (0, .007)], 'glow', (1, .5, .12), .35, n=12, way='v') for s in (-1, 1)]; [q(s * .075 - .011, s * .075 + .011, -.013, .013, .10, .19) for s in (-1, 1)]; K.tube([(0, 0, .275), (0, 0, .31)], .002, 'steel', STEEL, .3, n=5); K.turn(0, 0, .31, [(0, 0), (.006, .006), (0, .012)], 'plain', (.7, .06, .04), .2, n=8); K.pop()
HANG = []; TRACK = []
def railway(K, a, b, v0, v1, z):
    """a small country with a railway going round it; the hills are hollow for the tunnel"""
    R = K.R; w, dp = b - a, v1 - v0; cu, cv = (a + b) / 2, (v0 + v1) / 2; K.box(a, b, v0, v1, z - .10, z - .005, 'wood', WALN, skip='u'); K.box(a, b, v0, v0 + .02, 0, z - .1, 'paint', (.3, .06, .04)); ru, rv = w / 2 - .22, dp / 2 - .17
    def way(t): c, s = math.cos(t), math.sin(t); q = 3.2; return (cu + ru * math.copysign(abs(c) ** (2 / q), c), cv + rv * math.copysign(abs(s) ** (2 / q), s))
    T = np.array([way(t) for t in np.linspace(0, 2 * pi, 721)]); L_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(T, axis=0), axis=1))]); at = lambda s: np.array([np.interp(s % L_[-1], L_, T[:, i]) for i in (0, 1)]); TRACK.append(dict(o=K.O.tolist(), b=K.B.tolist(), z=z + .012, p=T[::6].tolist(), l=float(L_[-1])))
    nz = lambda x, y: .5 + .5 * math.sin(x * 9 + 1.3 * math.sin(y * 11)) * math.cos(y * 13 + x * 4)
    def ground(x, y):
        u, v = a + (b - a) * x, v0 + (v1 - v0) * y; m1 = math.exp(-((u - a - .42) / .36) ** 2 - ((v - v0 - .26) / .30) ** 2) * .36; m2 = math.exp(-((u - b + .50) / .40) ** 2 - ((v - v0 - .22) / .26) ** 2) * .24; h = m1 + m2 + .03 * nz(u, v) * math.exp(-((v - v0 - .4) / .35) ** 2); dt = np.min(np.hypot(T[::12, 0] - u, T[::12, 1] - v)); f = min(1, max(0, (dt - .055) / .09)); f = f * f * (3 - 2 * f); keep = h > .16; return (u, v, z + (h if keep else h * f))
    col = lambda x, y: (lambda g, s: tuple(np.array((.075, .13, .035)) * (1 - s) * (.7 + .6 * g) + np.array((.20, .17, .11)) * s))(nz(x * w * 3, y * 4), max(0, min(1, (nz(x * 9, y * 7) - .82) * 6))); K.grid(ground, 90, 34, 'cloth', col, 1.)
    for s in np.arange(0, L_[-1], .034): p, q = at(s), at(s + .01); d = (q - p) / np.linalg.norm(q - p); K.push(p[0], p[1], z + .004, yaw=math.atan2(d[1], d[0])); K.box(-.006, .006, -.030, .030, 0, .006, 'wood', (.35, .24, .17), e=.001, skip='u'); K.pop()
    for o in (-.0165, .0165):
        P = []
        for s in np.linspace(0, L_[-1], 200): p, q = at(s), at(s + .01); d = (q - p) / np.linalg.norm(q - p); P.append((p[0] - d[1] * o, p[1] + d[0] * o, z + .0125))
        K.tube(P, .0022, 'steel', STEEL, .25, n=5, ends=False)
    def house(u, v, k, c, rc, yaw=0): g = ground((u - a) / w, (v - v0) / dp)[2]; K.push(u, v, g - .004, yaw=yaw, k=k); K.box(-.07, .07, -.05, .05, 0, .085, 'plaster', c, e=.002); [K.quad((-.08, s * .06, .080), (.08, s * .06, .080), (.08, 0, .135), (-.08, 0, .135), 'plain', rc, .6, big=False) for s in (-1, 1)]; [K.face([(s * .07, -.05, .085), (s * .07, .05, .085), (s * .07, 0, .13)], 'plaster', c, n=(s, 0, 0), big=False) for s in (-1, 1)]; K.box(.03, .045, -.02, -.005, .10, .155, 'brick', (1, 1, 1), e=.002); [K.box(x - .011, x + .011, .0495, .0512, .035, .062, 'glow', (1, .58, .22), .50, e=0) for x in (-.042, .042)]; K.box(-.010, .010, .0495, .052, 0, .040, 'plain', (.2, .05, .03), .5, e=.001); K.pop(); lamp(K, u, v + .09 * k, g + .05, (1, .6, .25), .06, .01)
    for i, x in enumerate(np.linspace(.27, .74, 6)): house(a + w * x, cv + (.02 if i % 2 else -.17) + .02 * R.normal(), .95 + .2 * R.random(), [(.75, .70, .58), (.62, .40, .30), (.70, .66, .62), (.50, .55, .52)][i % 4], [(.28, .06, .035), (.10, .10, .12), (.22, .08, .05)][i % 3], R.normal(0, .25))
    house(a + w * .50, cv + .20, 1.25, (.70, .62, .46), (.07, .12, .10))
    for i in range(64):   # trees of wire and flock
        u, v = a + .1 + R.random() * (w - .2), v0 + .06 + R.random() * (dp - .12); g = ground((u - a) / w, (v - v0) / dp)
        if np.min(np.hypot(T[::12, 0] - u, T[::12, 1] - v)) < .07 and g[2] < z + .15 or abs(v - cv) < .30 and .22 * w < u - a < .80 * w and R.random() < .85: continue
        k = R.uniform(.7, 1.5); c = tuple(np.array((.035, .085, .025)) * R.uniform(.7, 1.6)); K.tube([(u, v, g[2] - .005), (u, v, g[2] + .03 * k)], .0025, 'plain', (.12, .08, .05), .8, n=5)
        if i % 3: K.turn(u, v, g[2] + .015 * k, [(0, 0), (.026 * k, .006), (.012 * k, .032 * k), (.019 * k, .034 * k), (.007 * k, .062 * k), (.012 * k, .064 * k), (0, .10 * k)], 'cloth', c, n=9)
        else: K.turn(u, v, g[2] + .022 * k, [(0, 0), (.020 * k, .008), (.030 * k, .026 * k), (.022 * k, .046 * k), (0, .056 * k)], 'cloth', c, n=9)
    # the train: an engine and four cars, each built round nothing and put on the rails by whoever draws it
    def car(nr, f): K.group = f'train{nr}'; K.stack.append((K.O, K.B)); K.O, K.B = V(0, 0, 0), np.eye(3); f(); K.pop(); K.group = 'still'
    wheels = lambda X: [K.turn(x, s * .0155, .010, [(.0095, -.0025), (.010, 0), (.0095, .0025), (0, .003)], 'steel', (.3, .3, .3), .3, n=12, way='v') for x in X for s in (-1, 1)]
    def engine(): c = (.035, .11, .075); K.box(-.062, .062, -.018, .018, .014, .022, 'plain', (.42, .04, .03), .25, e=.002); K.turn(-.018, 0, .038, [(0, 0), (.0165, 0), (.0165, .076), (.015, .079), (0, .080)], 'plain', c, .16, n=18, way='u'); K.box(-.060, -.018, -.020, .020, .022, .066, 'plain', c, .16, e=.002); K.box(-.066, -.012, -.023, .023, .066, .070, 'plain', (.03, .03, .03), .3, e=.002); K.turn(.046, 0, .052, [(.005, 0), (.0045, .014), (.0075, .024), (0, .024)], 'plain', (.03, .03, .03), .3, n=12); K.turn(.016, 0, .053, [(.007, 0), (.007, .006), (0, .011)], 'steel', BRASS, .2, n=12); K.turn(.062, 0, .047, [(.004, 0), (.005, .006), (0, .0065)], 'glow', (1, .75, .42), 1.0, n=10, way='u'); wheels((-.045, -.02, .012, .038)); [K.box(-.050, -.030, s * .0202 - .0004, s * .0202 + .0004, .046, .060, 'glow', (1, .5, .15), .3, e=0) for s in (-1, 1)]
    def coach(): c = (.42, .045, .03); K.box(-.062, .062, -.019, .019, .014, .056, 'plain', c, .18, e=.003); K.box(-.064, .064, -.0205, .0205, .056, .062, 'plain', (.70, .66, .55), .3, e=.004); K.box(-.0625, .0625, -.0194, .0194, .031, .0325, 'plain', (.75, .55, .15), .3, e=0); [K.box(-.052 + .0165 * i, -.041 + .0165 * i, s * .0194 - .0004, s * .0194 + .0004, .037, .050, 'glow', (1, .66, .30), .55, e=0) for i in range(7) for s in (-1, 1)]; wheels((-.048, -.034, .034, .048))
    car(0, engine); car(1, coach)
DRUM = []
def blob(K, u, v, z, r, col, seed):
    q = np.random.default_rng(seed).uniform(0, 6.28, 6); f = lambda x, y: (lambda a, e: (lambda k: (u + r * k * math.cos(a) * math.sin(e), v + r * .8 * k * math.sin(a) * math.sin(e), z + r * k * math.cos(e)))(1 + .20 * math.sin(3 * a + q[0] + 2 * e) + .16 * math.sin(5 * e + q[1] + 2 * a) + .09 * math.sin(9 * a + q[2]) * math.sin(e)))(-x * 2 * pi, .02 + y * (pi - .04)); K.grid(f, 22, 13, 'cloth', col, 1.)
def washer(K, u, v, z, nr, w=.74, h=1.02, load=None, on=True):
    """a machine with its round window; the washing goes round in it"""
    E = (.66, .68, .68); K.box(u - w / 2 + .004, u + w / 2 - .004, v - .72, v, z, z + h, 'plain', E, .32, e=.012, skip='bf'); cz = z + h * .46; r = .235; N_ = 48; hw = w / 2 - .016
    n0 = len(K.F)
    for i in range(N_):   # its front, with a round hole
        def edge(a): c, q = math.cos(a), math.sin(a); k = min(hw / max(abs(c), 1e-6), ((z + h - .012 - cz) if q > 0 else (cz - z - .012)) / max(abs(q), 1e-6)); return (u + c * k, v, cz + q * k)
        a0, a1 = i / N_ * 2 * pi, (i + 1) / N_ * 2 * pi; R0 = r + .03; K.quad((u + R0 * math.cos(a0), v, cz + R0 * math.sin(a0)), edge(a0), edge(a1), (u + R0 * math.cos(a1), v, cz + R0 * math.sin(a1)), 'plain', E, .32, n=(0, 1, 0), big=False)
    for a0 in (math.atan2(z + h - .012 - cz, hw), math.atan2(-(cz - z - .012), hw)):
        for m_ in (0, 1):   # the corners the round walk cuts off
            q = a0 if not m_ else pi - a0; i = math.floor((q % (2 * pi)) / (2 * pi) * N_); K.face([edge(i / N_ * 2 * pi), (u + (hw if not m_ else -hw), v, z + h - .012 if a0 > 0 else z + .012), edge((i + 1) / N_ * 2 * pi)], 'plain', E, .32, n=(0, 1, 0), big=False)
    FRONTS.append((n0, len(K.F)))   # one piece on the map of light, or it shows how it was cut
    K.box(u - w / 2 + .03, u + w / 2 - .03, v, v + .012, z + h - .20, z + h - .04, 'steel', (.60, .60, .60), .34, e=.004); K.box(u - w / 2 + .05, u - .08, v + .012, v + .02, z + h - .17, z + h - .07, 'plain', (.05, .05, .055), .25, e=.003)
    [K.turn(u + .02 + .085 * i, v + .012, z + h - .12, [(.024, 0), (.022, .018), (0, .019)], 'plain', [(.62, .10, .06), (.72, .72, .70), (.72, .72, .70), (.10, .30, .42)][i], .3, n=18, way='v') for i in range(4)]
    K.box(u - w / 2 + .075, u - w / 2 + .075 + .11, v + .0205, v + .021, z + h - .135, z + h - .10, 'glow', (1, .10, .04) if on else (.2, .02, .01), .35, e=0)
    K.turn(u, v, cz, [(r + .060, 0), (r + .062, .014), (r + .040, .034), (r + .008, .036), (r, .026), (r - .012, .004)], 'steel', (.72, .72, .72), .20, n=40, way='v'); K.turn(u, v - .34, cz, [(r + .03, .345), (r + .03, 0), (0, 0)][::-1], 'steel', (.50, .51, .52), .38, n=30, way='v')
    K.box(u + r + .012, u + r + .052, v + .03, v + .062, cz - .055, cz + .055, 'steel', (.72, .72, .72), .25, e=.008); K.turn(u, v - .02, cz, [(r - .01, .02), (r * .8, .042), (r * .45, .058), (0, .064)], 'glass', (1, 1, 1), .15, n=26, way='v')
    if load:
        K.group = f'drum{nr}'; [K.turn(u, v - .30, cz, [(r + .012, .20 * j / 1), (r + .012, .20 * j + .012)], 'steel', (.4, .4, .4), .4, n=24, way='v') for j in (0, 1)]
        for j in range(3): K.push(u, v - .19, cz, roll=j * 2 * pi / 3); K.box(-.022, .022, -.13, .13, -r - .02, -r + .035, 'steel', (.6, .6, .6), .35, e=.01); K.pop()
        n = len(load)
        for j, c in enumerate(load): a = 3.9 + 1.5 * j / max(1, n - 1) + (.2 if j % 2 else 0); q = .115 + .02 * (j % 2); blob(K, u + q * math.cos(a), v - .16 - .05 * (j % 2), cz + q * math.sin(a), .085 + .018 * (j % 3), c, nr * 9 + j)
        K.group = 'still'; DRUM.append(dict(g=f'drum{nr}', p=(V(u, v, cz) @ K.B + K.O).tolist(), n=K.B[1].tolist(), sp=[1., .92, 1.06, .85, 3.4, 1.1][nr % 6]))
def tubes(K, u0, u1, v, z, W=42):   # a long fluorescent light
    K.box(u0, u1, v - .05, v + .05, z + .03, z + .09, 'plain', (.75, .76, .74), .4, e=.006); K.tube([(u0 + .03, v, z), (u1 - .03, v, z)], .016, 'glow', COLD, .62, n=10); [K.box(q - .02, q + .02, v - .03, v + .03, z - .02, z + .03, 'plain', (.7, .7, .68), .4) for q in (u0 + .02, u1 - .02)]; n = max(2, round((u1 - u0) / .7)); [lamp(K, u0 + (u1 - u0) * (i + .5) / n, v, z - .03, COLD, W / n, .10) for i in range(n)]
def chair(K, u, v, yaw=0., col=(.72, .22, .03)):
    K.push(u, v, 0, yaw=yaw); f = lambda x, y: (lambda s: (.225 * (2 * x - 1) * (1 - .12 * s), (.20 - .40 * min(1, y * 1.9)) - (.10 * max(0, y - .52) * 2), .445 - .035 * math.sin(min(1, y * 1.9) * pi) * (1 - (2 * x - 1) ** 2) + .055 * abs(2 * x - 1) ** 3 + max(0, (y - .46) / .54) ** 1.15 * .40))(max(0, y - .5) * 2); K.grid(f, 14, 20, 'plain', col, .32, both=True)
    for s in (-1, 1): K.tube([(s * .20, .20, 0), (s * .17, .15, .43), (s * .17, -.16, .43), (s * .20, -.24, 0)], .0105, 'steel', STEEL, .25, n=8)
    K.pop()
def NELL(K): p = (V(5.02 - .0, 21.69, 0) - K.O) @ np.linalg.inv(K.B); return p[0], p[1], 0.
def gig(K):
    """a double bass in its soft case, leaned on the wall"""
    N = V(.020, .022, .026); Z = [(0, .05, .05), (.03, .10, .07), (.09, .22, .11), (.22, .285, .125), (.42, .295, .125), (.60, .235, .115), (.74, .205, .110), (.88, .225, .110), (1.02, .215, .100), (1.14, .130, .080), (1.24, .075, .060), (1.42, .060, .050), (1.62, .058, .048), (1.74, .066, .052), (1.82, .058, .048), (1.86, .030, .03)]; zz, ww, dd = map(np.array, zip(*Z)); e = lambda q: math.copysign(abs(q) ** .72, q)
    K.push(0, 0, 0, pitch=.13); g = lambda h: (float(np.interp(h, zz, ww)), float(np.interp(h, zz, dd)))
    f = lambda x, y: (lambda h, a: (e(math.cos(a)) * (g(h)[0] + .004 * math.sin(h * 37 + 3 * math.cos(a))), .14 + e(math.sin(a)) * g(h)[1], h))(y * 1.86, -x * 2 * pi); K.grid(f, 40, 60, 'plain', tuple(N), .62); K.grid(lambda x, y: (lambda h: ((x - .5) * 1.3 * g(h)[0], .14 + g(h)[1] + .016 * min(1, 9 * min(x, 1 - x, y, 1 - y)), h))(.20 + .34 * y), 12, 12, 'plain', tuple(N * 1.5), .7)
    K.tube([(-.07, .27, .98), (-.05, .31, 1.0), (.05, .31, 1.0), (.07, .27, .98)], .012, 'plain', (.03, .03, .035), .5); [K.tube([(s * (g(h)[0] * .985), .14 + g(h)[1] * .30, h) for h in np.linspace(.06, 1.80, 40)], .0045, 'plain', (.30, .28, .24), .5, n=6) for s in (-1, 1)]; K.pop()
def laundry(K, a, b, w, d):
    R = K.R; r0, r1, D = a + .12, b - .12, 4.0; C = (.50, .60, .60); back = -.30 - D; room(K, r0, r1, 0, 3.45, D, 'paint', C, floorm='tile', floorc=(.36, .37, .36), ceil=(.62, .63, .60), skirt=None)
    for q in (((r0, back + .012, 0), (r1, back + .012, 0), (0, 1, 0)), ((r0 + .012, -.30, 0), (r0 + .012, back, 0), (1, 0, 0)), ((r1 - .012, -.30, 0), (r1 - .012, back, 0), (-1, 0, 0))): p0, p1, n_ = q; K.quad(p0, p1, (p1[0], p1[1], 1.35), (p0[0], p0[1], 1.35), 'tile', (.62, .64, .62), n=n_)
    K.box(r0, r1, back, back + .025, 1.35, 1.40, 'plain', (.50, .07, .05), .3, e=.008); n = int((r1 - r0 - .5) / .76); s0 = (r0 + r1) / 2 - n * .38
    LOAD = [[(.60, .10, .07), (.75, .73, .68), (.12, .20, .42), (.75, .73, .68)], [(.10, .22, .20), (.70, .55, .10), (.74, .72, .66), (.35, .10, .22)], [(.74, .73, .70), (.76, .74, .70), (.70, .69, .66)], [(.08, .12, .28), (.10, .16, .36), (.32, .36, .42), (.60, .22, .06)]]; k = 0
    for i in range(n):
        u = s0 + .76 * (i + .5); ld = LOAD[(i * 3) % 4] if i not in (1, 5) else None; washer(K, u, back + .80, .12, k, load=ld, on=ld is not None); k += ld is not None; l2 = LOAD[(i * 5 + 1) % 4] if i in (0, 2, 4, 7) else None; washer(K, u, back + .80, 1.16, k, load=l2, on=l2 is not None); k += l2 is not None
    K.box(s0 - .02, s0 + n * .76 + .02, back, back + .78, 0, .12, 'paint', (.10, .10, .11), skip='b'); K.box(s0 - .02, s0 + n * .76 + .02, back, back + .74, 2.18, 2.24, 'plain', (.50, .07, .05), .3, e=.01)
    # a table to fold on, somebody's washing, a basket on wheels, chairs by the window
    m = (w[0] + w[1]) / 2; K.box(m - 1.3, m + 1.1, -2.35, -1.62, .84, .89, 'plain', (.62, .60, .54), .3, e=.012); [K.tube([(m + x, y, 0), (m + x, y, .84)], .02, 'steel', STEEL, .28, n=10) for x in (-1.2, 1.0) for y in (-2.25, -1.72)]
    for i, (x, h, cs) in enumerate(((-.95, 6, ((.72, .70, .66), (.40, .50, .56))), (-.45, 4, ((.52, .10, .07), (.74, .72, .68))), (.02, 7, ((.75, .73, .70), (.72, .70, .60))))):
        for j in range(h): K.box(m + x - .17 + R.normal(0, .006), m + x + .17 + R.normal(0, .006), -2.12 + R.normal(0, .006), -1.84 + R.normal(0, .006), .892 + j * .034, .924 + j * .034, 'cloth', cs[j % 2], e=.012)
    x, y = m + 1.75, -1.55; [K.tube([(x + a_ * .30, y + b_ * .22, .14), (x + a_ * .33, y + b_ * .25, .74)], .010, 'steel', STEEL, .25, n=8) for a_ in (-1, 1) for b_ in (-1, 1)]; [K.tube([(x - q, y - q * .76, z), (x + q, y - q * .76, z), (x + q, y + q * .76, z), (x - q, y + q * .76, z), (x - q, y - q * .76, z)], .008, 'steel', STEEL, .25, n=6) for q, z in ((.33, .74), (.30, .36))]; K.box(x - .29, x + .29, y - .21, y + .21, .38, .70, 'cloth', (.30, .38, .44), e=.05); [blob(K, x + q_, y + p_, .70 + h_, r_, c, 70 + i) for i, (q_, p_, h_, r_, c) in enumerate(((-.17, -.08, .02, .13, (.70, .68, .62)), (.16, -.09, .02, .13, (.12, .20, .42)), (-.13, .10, .02, .12, (.12, .20, .42)), (.14, .10, .02, .13, (.72, .70, .66)), (.0, .0, .07, .13, (.74, .72, .68)), (-.02, .12, .06, .09, (.60, .16, .10))))]; [K.turn(x + a_ * .30, y + b_ * .22 - .015, .06, [(.05, 0), (.05, .03), (0, .03)], 'plain', (.05, .05, .05), .5, n=14, way='v') for a_ in (-1, 1) for b_ in (-1, 1)]
    for i in range(5): ya = R.normal(0, .07); chair(K, w[0] + .55 + i * .62, -.62, yaw=pi + ya) if abs((K.O + V(w[0] + .55 + i * .62, -.62, 0) @ K.B)[1] - 21.69) > .4 else chair(K, *NELL(K))
    clockface(K, r0 + .75, back, 2.72, .19, 1, (.05, .05, .055), 1.9, .05); paper(K, r1 - .7, back + .03, 2.75, .46, .46, 'p_dance'); paper(K, w[1] - .30, -.17, 1.5, .36, .36, 'p_cat')
    tubes(K, r0 + .7, (r0 + r1) / 2 - .4, -2.7, 3.28, 24); tubes(K, (r0 + r1) / 2 + .4, r1 - .7, -2.7, 3.28, 24); tubes(K, r0 + .9, (r0 + r1) / 2 - .3, -1.1, 3.28, 24); tubes(K, (r0 + r1) / 2 + .3, r1 - .9, -1.1, 3.28, 24)
    o, wd = word('OPEN'); neon(K, w[1] - 1.75, -.22, 2.02, o, .24, (1, .09, .05), .9, r=.0075); lamp(K, w[1] - 1.4, -.18, 2.1, (1, .12, .06), 1.6, .14)
# ---------------------------------------------------------------- the rooms upstairs
def upstairs(K, a, b, c, d, kind, z0, z1, side=0, lo=None, hi=None):
    """what's behind one window (or a pair): a .. b its opening, z0 .. z1 the storey, lo .. hi as far as its room may reach"""
    import rooms as RM; ra, rb = max(a - .75, lo if lo is not None else -99), min(b + .75, hi if hi is not None else 99); f, t = z0 + .25, z1 - .12; k, _, x = kind.partition(':'); R0 = K.R; K.R = np.random.default_rng(int(abs((K.O @ V(3, 7, 0) + a * 13) * 10) + z0 * 100) % 99991)
    if k in RM.ROOMS: RM.ROOMS[k](K, ra, rb, a, b, c, d, f, t); K.R = R0; return
    if k == 'dark': RM.nobody(K, a, b, c, d, f, t, int(x or side), seed=a + z0); K.R = R0; return
    if k == 'drawn': x = x.split(',') if x else ['0']; q = int(x[0]); RM.drawn(K, a, b, c, d, f, t, *[((.60, .24, .10), 17), ((.52, .46, .32), 15), ((.18, .32, .30), 20), ((.50, .14, .16), 18), ((.58, .50, .20), 13), ((.24, .26, .42), 22)][q % 6], gap=[0, .05, 0, .03, .08, 0][q % 6], folds=[11, 13, 9, 12, 10, 14][q % 6], seed=q); K.R = R0; return
    if k == 'far': q = int(x); RM.plainroom(K, ra, rb, a, b, c, d, f, t, [(.46, .24, .12), (.18, .28, .26), (.40, .36, .24), (.36, .14, .12), (.22, .24, .34), (.50, .42, .30)][q % 6], q % 4, tint=[(1, .62, .32), (1, .72, .46), (1, .56, .28)][q % 3], W=[24, 20, 28, 18][q % 4]); K.R = R0; return
    K.R = R0
    R = K.R; w = b - a; WALLS = dict(tv=(.10, .14, .18), lampa=(.34, .24, .13), dark=(.08, .08, .09), plants=(.26, .30, .20), red=(.20, .10, .08), band=(.16, .13, .12), cat=(.38, .28, .17), dance=(.40, .27, .17), paint=(.42, .40, .34))
    RM.shell(K, ra, rb, f, t, tuple(np.array(WALLS.get(kind, (.25, .2, .15))) * (1. if kind != 'plants' else 1.3))); m = (a + b) / 2; f = z0 + .25
    if kind in ('band', 'cat', 'dance'):   # drawn curtains or blinds, lit from behind: who's there is only a shadow on them (life.js moves it)
        K.group = 'shade_' + kind; n0 = len(K.F)
        if kind == 'band': K.quad((a + .05, -.22, c + .05), (b - .05, -.22, c + .05), (b - .05, -.22, d - .02), (a + .05, -.22, d - .02), 'shade', (.80, .70, .50), 1, n=(0, 1, 0), big=False, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
        else: curtain(K, a - .05, b + .05, -.24, c - .02, d + .02, (.82, .72, .54) if kind == 'cat' else (.75, .50, .36), folds=6 if kind == 'cat' else 8, amp=.018, mat='shade', seed=side)
        for i in range(n0, len(K.F)): w_, nn, uv, c_, *rest = K.F[i]; q = (w_ - K.O) @ K.B.T; K.F[i] = (w_, nn, np.stack([q[:, 0] - m, q[:, 2] - c], 1), (*c_[:3], float(side % 2)), *rest)   # its places in metres from the middle of the sill
        K.group = 'still'; lamp(K, m, -1.9, f + 1.9, (1, .62, .30), 26, .08)
    elif kind == 'tv': K.box(m - .5, m + .5, -2.9, -2.6, f, f + .5, 'wood', WALN); K.box(m - .42, m + .42, -2.88, -2.80, f + .5, f + 1.02, 'plain', (.02, .02, .02), .2); K.quad((m - .39, -2.795, f + .54), (m + .39, -2.795, f + .54), (m + .39, -2.795, f + .98), (m - .39, -2.795, f + .98), 'glow', (.45, .65, 1), .8, n=(0, 1, 0)); lamp(K, m, -2.5, f + .8, (.42, .62, 1), 16, .25); curtain(K, a - .1, a + w * .26, -.24, c - .3, d + .02, (.30, .34, .36), folds=4)
    elif kind == 'plants':
        K.box(a, b, -.62, -.28, c - .06, c - .03, 'wood', OAK)
        B0 = c - .03; SP = [(u, -.44, B0, i, 1.) for i, u in enumerate(np.linspace(a + .16, b - .16, 4))] + [(m + .62 * (i / 2 - 1), -2.98, f + 1.02, (i * 3 + 1) % 4, 1.15) for i in range(5)] + [(m - .5 + .33 * i, -3.05, f + 1.62, (i + 2) % 4, 1.) for i in range(4)] + [(ra + .32, -2.2, f, 1, 2.6), (rb - .34, -1.75, f, 2, 2.9), (m - .05, -1.30, t - .82, 3, 1.5), (ra + .36, -1.2, f, 0, 2.0)]
        for u, v0_, B0, i, kz in SP:
            h = R.uniform(.09, .13) * kz; K.turn(u, v0_, B0, [(.045 * kz, 0), (.062 * kz, h), (.068 * kz, h), (.068 * kz, h + .02), (.055 * kz, h + .02), (.05 * kz, h), (0, h)], 'plaster', (.62, .25, .13), n=18)
            for j in range([20, 34, 15, 28][i % 4]):   # leaves that hang over by their own weight
                an, el, l = R.random() * 6.28, R.uniform(.45, 1.45), [R.uniform(.20, .42), R.uniform(.10, .20), R.uniform(.26, .50), R.uniform(.12, .26)][i % 4] * kz; wd = l * [.10, .26, .055, .20][i % 4]; dp = [.55, .35, .30, .6][i % 4] * R.uniform(.6, 1.3); c0 = tuple(np.array([(.045, .13, .035), (.09, .17, .04), (.05, .12, .06), (.035, .10, .03)][i % 4]) * R.uniform(.6, 1.6)); ca, sa, ce, se = math.cos(an), math.sin(an), math.cos(el), math.sin(el); tw = R.normal(0, .5)
                def leaf(x, y): s = (2 * x - 1) * wd * math.sin(pi * min(1, .06 + y * .94) ** .75); a = l * y; z_ = a * se - dp * l * y * y + abs(2 * x - 1) * wd * .35; return (u + ca * a * ce - sa * s, v0_ + sa * a * ce + ca * s * math.cos(tw), B0 + h - .005 + z_ + s * math.sin(tw) * .5)
                K.grid(leaf, 2, 7, 'plain', c0, .42, both=True)
        RM.shelf(K, m - .75, m + .75, f + 1.02, d=.36); RM.shelf(K, m - .75, m + .55, f + 1.62, d=.28); K.tube([(m - .05, -1.30, t - .82), (m - .05, -1.30, t)], .003, 'plain', DARK, .5, n=5); RM.table(K, m + .30, -2.15, f, .30, .72); K.turn(m + .28, -2.15, f + .72, [(0, 0), (.075, 0), (.08, .13), (.05, .15), (.05, .13)], 'plain', (.12, .30, .28), .3, n=24); K.tube([(m + .35, -2.15, f + .76), (m + .46, -2.15, f + .84), (m + .52, -2.15, f + .92)], [.014, .010, .016], 'plain', (.12, .30, .28), .3, n=10); lamp(K, m, -.62, d - .12, (1, .70, .74), 11, .06); lamp(K, m + .2, -2.1, t - .5, WARM, 15, .1); K.box(m - .3, m + .3, -.72, -.66, d - .06, d - .03, 'glow', (1, .72, .9), .8)
    elif kind == 'lampa':
        curtain(K, a - .12, a + w * .22, -.24, c - .3, d + .03, (.62, .52, .36), folds=4); curtain(K, b - w * .2, b + .12, -.24, c - .3, d + .03, (.62, .52, .36), folds=4, seed=2); K.turn(m + .2, -1.1, f, [(.15, 0), (.15, .02), (.012, .04), (.012, 1.35), (0, 1.36)], 'steel', BRASS, .3); K.turn(m + .2, -1.1, f + 1.3, [(.20, 0), (.12, .26)], 'glow', (1, .62, .30), .16, n=24); lamp(K, m + .2, -1.1, f + 1.42, WARM, 30, .07); frame(K, m - .35, -3.24, f + 1.35, .55, .42, 's9'); K.box(m - 1., m - .1, -3.2, -2.3, f, f + .42, 'cloth', (.20, .08, .06), e=.08); K.box(m - 1., m - .1, -3.24, -3.0, f + .3, f + .9, 'cloth', (.20, .08, .06), e=.08); [K.box(m + .75 + i * .001, m + 1.0, -3.2 + i * .045, -3.165 + i * .045, f + 1.2, f + 1.2 + R.uniform(.18, .27), 'cloth', tuple(R.uniform(.03, .35, 3))) for i in range(18)]
    elif kind == 'blind':   # slats, one end let down further than the other; somebody works late behind them
        h = d - c - .08; n = int(h * .80 / .042); lamp(K, m + .1, -1.5, f + 1.7, (1, .70, .40), 24, .07); K.box(a + .05, b - .05, -.25, -.20, d - .06, d - .02, 'plain', (.6, .58, .52), .4)
        for i in range(n): t = (i + 1) / n; sl = .10 * t ** 1.6; z = d - .07 - .042 * i; q = R.normal(0, .004); K.quad((a + .06, -.238, z - .013 - sl * .2 + q), (b - .06, -.238, z - .013 - sl * 1.5), (b - .06, -.212, z + .010 - sl * 1.5), (a + .06, -.212, z + .010 - sl * .2 + q), 'plain', (.58, .55, .47), .45, n=(0, 1, .6), big=False)
        [K.tube([(a + .06 + (w - .12) * x, -.225, d - .05), (a + .06 + (w - .12) * x, -.225, d - .07 - .042 * n - .02 - .13 * x)], .0018, 'plain', (.5, .48, .42), .7, n=4) for x in (.15, .85)]; K.box(m - .9, m + .9, -3.2, -2.9, f + .9, f + .93, 'wood', OAK); [K.box(m - .8 + i * .055, m - .76 + i * .055, -3.15, -2.95, f + .93, f + .93 + R.uniform(.2, .3), 'cloth', tuple(R.uniform(.05, .4, 3))) for i in range(26)]
    elif kind == 'dark': curtain(K, a - .1, b + .1, -.24, c - .1, d + .03, (.22, .22, .24), folds=9)
def house(K, a, b, wins, mat, col, kinds, winc=WHITE, corn=1., string=True, rev=None, floors=(1, 2), roof=None):
    off0 = K.off; K.off = off0 if mat == 'plaster' and off0[0] else V(*(K.Q.random(2) * (3, 0) if mat == 'plaster' else np.round(K.Q.random(2) * (10, 0)) * .225)); holes = [(u - w / 2, u + w / 2, FL[f] + .88, FL[f] + .88 + h) for f in floors for u, w, h in wins]; top = 10.75; wall(K, a, b, FL[1] - .32, top, holes, mat, col, rev=rev); n = 0
    ro = sorted(range(len(wins)), key=lambda i: wins[i][0])
    for f in floors:
        for i, (u, w, h) in enumerate(wins):
            k = kinds[n % len(kinds)]; z = FL[f] + .88; p = ro.index(i); mid = lambda j: (wins[ro[j]][0] + wins[ro[j]][1] / 2 + wins[ro[j + 1]][0] - wins[ro[j + 1]][1] / 2) / 2; lo = a + .08 if p == 0 else mid(p - 1) + .02; hi = b - .08 if p == len(wins) - 1 else mid(p) - .02
            q = p
            while kinds[(n - p + q + 1) % len(kinds)] == '+' and q < len(wins) - 1: q += 1; hi = b - .08 if q == len(wins) - 1 else mid(q) - .02   # a room with two windows
            sash(K, u - w / 2, u + w / 2, z, z + h, winc, bars=1 if w < 1.15 else 2 if w < 1.5 else 3)
            if k != '+': upstairs(K, u - w / 2, wins[ro[q]][0] + wins[ro[q]][1] / 2, z, z + h, k, FL[f], FL[f] + 3.25, side=n, lo=lo, hi=hi)
            n += 1
    cornice(K, a, b, top - .05, corn)
    if roof: import homes; homes.roof(K, a, b, roof, mat, col, top)
    else: K.box(a, b, -.25, .03, top + .33, top + .95, mat, col, e=.01); K.box(a - .02, b + .02, -.30, .08, top + .95, top + 1.05, 'plaster', STONE, e=.015)
    K.off = off0
    if string: K.box(a, b, -.02, .055, FL[2] + .30, FL[2] + .42, 'plaster', STONE, e=.012)
# ---------------------------------------------------------------- the ground
def fnoise(seed):
    R = np.random.default_rng(seed); k = R.normal(0, 1, (26, 2)) * np.linspace(.35, 2.4, 26)[:, None]; p = R.random(26) * 6.28; A = 1 / np.linspace(1, 4.2, 26); return lambda x, y: float((A * np.sin(k[:, 0] * x + k[:, 1] * y + p)).sum() / A.sum() * 2.6)
G1, G2 = fnoise(3), fnoise(8); KERB = 2.35
def road_z(x, y): return -.035 + .020 * min(1, abs(x) / KERB) * 1.6 + .009 * G1(x, y)
def pud(x, y):   # how deep the water stands (.5: level with the middle of the stones), by the gutters most of all
    e = abs(x); g = max(0, 1 - e / .75) * .30 + max(0, 1 - (KERB - e) / .5) * .26; return float(np.clip(.40 + g + .26 * G2(x * .8, y * .7) + .05 * G1(x * 2.2, y * 2.2), 0, 1))
def street(K):
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); nx, ny = 26, 150; X = np.linspace(-KERB, KERB, nx + 1); Yy = np.linspace(-9, L + 1.0, ny + 1); f = lambda s, t: (-KERB + 2 * KERB * s, -9 + (L + 10) * t, road_z(-KERB + 2 * KERB * s, -9 + (L + 10) * t)); P = [[f(i / nx, j / ny) for j in range(ny + 1)] for i in range(nx + 1)]; K.group = 'road'
    for i in range(nx):
        for j in range(ny): q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]; m = (V(*q[0]) + V(*q[2])) / 2; K.F.append((np.array(q), np.repeat(V(0, 0, 1)[None], 4, 0), np.array([[p[1], p[0]] for p in q]) / SZ['setts'], [(.5, .5, .5, pud(p[0], p[1])) for p in q], 1, False, 'road', 1.))
    K.group = 'pave'
    for s in (-1, 1):
        y = -9.
        while y < L + 1: l = K.R.uniform(.85, 1.1); y1 = min(y + l, L + 1.0); dz = K.R.normal(0, .003); K.box(min(s * KERB, s * (KERB + .17)), max(s * KERB, s * (KERB + .17)), y + .003, y1 - .003, -.12, .105 + dz, 'plaster', (.60, .60, .60), e=.018, skip='u'); y = y1
        for j in range(150):
            for i in range(6):
                x0, x1 = KERB + .17 + (W2 + .35 - KERB - .17) * i / 6, KERB + .17 + (W2 + .35 - KERB - .17) * (i + 1) / 6; y0, y1 = -9 + (L + 10) * j / 150, -9 + (L + 10) * (j + 1) / 150; q = [(s * a, b) for a, b in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; q = q if s > 0 else q[::-1]; h = lambda x, y: .098 + (abs(x) - KERB) * .012 + .0035 * G1(x * 1.5 + 9, y * 1.3); wt = lambda x, y: float(np.clip(.41 + .24 * G2(x + 30, y * .8) + .10 * max(0, 1 - (abs(x) - KERB - .17) / .3), 0, 1)); K.F.append((np.array([(x, y, h(x, y)) for x, y in q]), np.repeat(V(0, 0, 1)[None], 4, 0), np.array([[y, x] for x, y in q]) / SZ['slab'], [(.5, .5, .5, wt(x, y)) for x, y in q], 2, False, 'pave', 1.))
    K.group = 'still'
    for y in (5.2, 17.4): K.box(-.24, .24, y - .24, y + .24, -.05, -.012, 'metal', (.07, .07, .07), skip='u'); [K.box(-.2, .2, y - .19 + i * .055, y - .165 + i * .055, -.02, -.006, 'metal', (.09, .09, .09), e=.003) for i in range(8)]
SZ = dict(setts=2.4, slab=2.4)
def bin_(K, u, v, h=.92, r=.27, lid=True, col=(.42, .43, .44)):
    z = .105; p = [(0, 0), (r * .88, 0), (r * .9, .03)]; [p.extend([(r * (.9 + .1 * i / 6) + (.006 if i % 2 else 0), .06 + (h - .1) * i / 12)]) for i in range(13)]; K.turn(u, v, z, p + [(r * 1.04, h - .03), (r * 1.05, h - .01), (r * 1.0, h)], 'metal', col, n=28)
    if lid: K.push(u, v, z + h, pitch=K.R.normal(0, .06), roll=K.R.normal(0, .05)); K.turn(0, 0, 0, [(r * 1.08, -.03), (r * 1.09, .01), (r * .8, .05), (r * .3, .085), (0, .09)], 'metal', col, n=28); K.tube([(-.07, 0, .085), (-.06, 0, .12), (.06, 0, .12), (.07, 0, .085)], .009, 'metal', col, n=6); K.pop()
def crate(K, u, v, z, w=.44, d=.32, h=.26, yaw=0., col=(.8, .72, .6)):
    K.push(u, v, z, yaw=yaw); [K.box(-w / 2, w / 2, s * d / 2 - .007, s * d / 2 + .007, i * h / 3 + .008, (i + 1) * h / 3 - .008, 'wood', col, e=.002) for s in (-1, 1) for i in range(3)]; [K.box(s * w / 2 - .009, s * w / 2 + .009, -d / 2, d / 2, i * h / 3 + .008, (i + 1) * h / 3 - .008, 'wood', col, e=.002) for s in (-1, 1) for i in range(3)]; [K.box(a - .015, a + .015, b - .015, b + .015, 0, h, 'wood', col, e=.002) for a in (-w / 2 + .02, w / 2 - .02) for b in (-d / 2 + .02, d / 2 - .02)]; K.box(-w / 2, w / 2, -d / 2, d / 2, .0, .012, 'wood', col, e=0); K.pop()
def bike(K, u, v, yaw=0., col=(.05, .13, .10), lean=.16):
    K.push(u, v, .105, yaw=yaw, pitch=lean); R_ = .335; T = lambda *p, r=.0135, m='plain', c=col, a=.25: K.tube(p, r, m, c, a, n=8)
    for x in (-.52, .52):
        K.tube([(x + R_ * math.cos(t), 0, R_ + R_ * math.sin(t)) for t in np.linspace(0, 2 * pi, 41)], .0155, 'plain', (.02, .02, .02), .7, n=8, ends=False); K.tube([(x + (R_ - .02) * math.cos(t), 0, R_ + (R_ - .02) * math.sin(t)) for t in np.linspace(0, 2 * pi, 41)], .008, 'steel', STEEL, .25, n=6, ends=False); K.turn(x, -.03, R_, [(.02, 0), (.02, .06), (0, .06)], 'steel', STEEL, .3, n=10, way='v'); [K.tube([(x + .018 * math.cos(t), s * .02, R_ + .018 * math.sin(t)), (x + (R_ - .02) * math.cos(t + .35 * s), 0, R_ + (R_ - .02) * math.sin(t + .35 * s))], .0012, 'steel', STEEL, .3, n=4, ends=False) for i, t in enumerate(np.linspace(0, 2 * pi, 29)[:-1]) for s in ((-1) ** i,)]; K.tube([(x + (R_ + .035) * math.cos(t), 0, R_ + (R_ + .035) * math.sin(t)) for t in np.linspace(.35 if x < 0 else 1.0, 2.7 if x < 0 else 3.5, 14)], [.02] * 14, 'plain', col, .25, n=6)
    bb, st, hd, hl = (-.08, 0, .30), (-.24, 0, .80), (.33, 0, .84), (.36, 0, .72); T((-.52, 0, R_), bb); T((-.52, 0, R_), st, r=.009); T(bb, st, r=.015); T(bb, hl, r=.016); T(st, hd, r=.0145); T((.32, 0, .90), hl, r=.018); T(hl, (.42, 0, .5), (.52, 0, R_), r=.012); T(st, (-.27, 0, .90), r=.012, m='steel', c=STEEL); K.box(-.40, -.15, -.055, .055, .90, .945, 'plain', (.10, .05, .03), .5, e=.02); T((.31, 0, .90), (.33, 0, 1.0), r=.011, m='steel', c=STEEL); T((.20, -.27, .98), (.33, -.22, 1.02), (.37, -.05, 1.0), (.37, .05, 1.0), (.33, .22, 1.02), (.20, .27, .98), r=.011, m='steel', c=STEEL); [K.tube([(.19, s * .27, .98), (.09, s * .27, .965)], .015, 'plain', (.10, .05, .03), .6) for s in (-1, 1)]; K.turn(-.08, .03, .30, [(.095, 0), (.095, .004), (0, .004)], 'steel', STEEL, .3, n=26, way='v'); T((-.08, .05, .30), (.05, .06, .20), r=.009, m='steel', c=STEEL); T((-.08, -.05, .30), (-.21, -.06, .40), r=.009, m='steel', c=STEEL); K.turn(.43, 0, .80, [(.0, 0), (.035, .02), (.045, .06), (0, .065)], 'steel', STEEL, .2, n=14, way='u'); K.box(.36, .58, -.14, .14, .84, 1.02, 'wood', (.8, .6, .4), e=.01); K.pop()
def shutterdoor(K, a, b, z1, col):   # a big door of ribbed iron, down
    n = int(z1 / .075); g = lambda x, y: (b - (b - a) * x, -.10 + .012 * math.sin(y * n * 2 * pi), .10 + (z1 - .1) * y); K.grid(g, 2, n * 6, 'metal', col); [K.box(q - .05, q + .05, -.16, .0, 0, z1, 'metal', IRON) for q in (a, b)]; K.box(a - .1, b + .1, -.34, .06, z1, z1 + .34, 'metal', col, e=.02)
def board(K, u, v, cell='p_live'):   # stands on the pavement, painted both sides
    for s in (-1, 1): K.push(u, v, 0, yaw=-s * pi / 2, pitch=0); K.push(0, .26, 0, pitch=.24); K.box(-.29, .29, -.012, .012, .06, .98, 'wood', (.16, .13, .11), e=.004); K.pic([(-.25, .014, .17), (.25, .014, .17), (.25, .014, .93), (-.25, .014, .93)], PIC[cell]); K.pop(); K.pop()
def crown(K):
    """the wider street at the end of the passage: seen through it only, so it's simpler"""
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); n = 40; Q = lambda x, y, z: (x, y, z)
    for i in range(n):
        for j in range(12): x0, x1 = -17 + 34 * i / n, -17 + 34 * (i + 1) / n; y0, y1 = -17.5 + 8.5 * j / 12, -17.5 + 8.5 * (j + 1) / 12; q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; K.F.append((np.array([(x, y, -.03) for x, y in q]), np.repeat(V(0, 0, 1)[None], 4, 0), np.array([[x, y] for x, y in q]) / SZ['setts'], [(.42, .42, .42, float(np.clip(.47 + .22 * G2(x * .6, y * .9), 0, 1))) for x, y in q], 1, True, 'still', 1.))
    K.box(-17, 17, -20.4, -17.5, -.1, .10, 'slab', (.5, .5, .5), .40, e=.02)
    OVER = dict(f_thread=([(q, 1.15, 1.75) for q in (.2, .5, .8)], 'brick', (.46, .42, .40), ['dark:1', 'far:3', 'dark:2', 'dark:0', 'dark:4', 'drawn:1'], (.55, .52, .46), {}),
        f_oven=([(.27, 1.75, 1.80), (.73, 1.75, 1.80)], 'plaster', (.66, .56, .42), ['far:0', 'dark:6', 'dark:4', 'drawn:3'], (.62, .60, .54), dict(corn=1.2)),
        f_books=([(q, .80, 2.0) for q in (.14, .38, .62, .86)], 'brick', (.20, .27, .36), ['dark:3', 'dark:7', 'far:7', 'dark:13', 'dark:20', 'dark:2', 'dark:9', 'drawn:5'], (.70, .68, .62), dict(corn=.9)),
        f_noodle=([(q, 1.0, 1.60) for q in (.22, .72)], 'plaster', (.46, .20, .12), ['drawn:0', 'dark:8', 'dark:5', 'far:6'], (.60, .56, .46), dict(corn=.7, string=False)),
        f_fern=([(q, 1.15, 1.65) for q in (.18, .50, .82)], 'plaster', (.38, .48, .42), ['dark:12', 'dark:3', 'far:5', 'drawn:2', 'dark:9', 'dark:16'], (.72, .70, .64), {}))
    K.at((16.6, -20.4, 0), (-1, 0, 0), (0, 1, 0)); u = 0.
    for nm, wd, c, ic, tint, W in (('f_thread', 6.4, (.12, .16, .12), (.30, .28, .20), WARM, 30), ('f_oven', 7.2, (.42, .24, .05), (.62, .44, .22), (1, .70, .36), 46), ('f_books', 6.2, (.05, .07, .09), (.26, .34, .36), (.92, .95, 1), 30), ('f_noodle', 6.6, (.30, .05, .04), (.40, .22, .14), WARM, 26), ('f_fern', 6.8, (.07, .11, .08), (.30, .36, .28), (1, .86, .66), 28)):
        K.push(u); w, d = front(K, 0, wd, c, nm, door=1, lamps=2); r0, r1 = .12, wd - .12; room(K, r0, r1, 0, 3.4, 3.2, 'paint', ic, ceil=(.6, .56, .48)); [lamp(K, r0 + (r1 - r0) * q, -1.9, 2.7, tint, W * dict(f_oven=.30, f_noodle=.32, f_fern=.45).get(nm, .5), .2) for q in (.28, .72)]; [pendant(K, r0 + (r1 - r0) * q, -1.4, 2.5, 3.4, (.1, .1, .1), W=3, r=.16) for q in (.25, .5, .75)]
        import rooms; rooms.over(K, nm, r0, r1, w, d)
        K.pop(); q, mat, col, kinds, winc, kw = OVER[nm]; house(K, u, u + wd, [(u + wd * x, w_, h_) for x, w_, h_ in q], mat, col, kinds, winc=winc, **kw)
        for x, w_, h_ in q:   # what makes one front not the other
            for fl in (1, 2):
                a, b, z = u + wd * x - w_ / 2, u + wd * x + w_ / 2, FL[fl] + .88
                if nm == 'f_noodle': [K.box(e0, e1, .0, .035, z - .02, z + h_ + .02, 'paint', (.07, .20, .17), e=.006) or [K.box(e0 + .03, e1 - .03, .035, .045, z + .03 + r_ * .062, z + .070 + r_ * .062, 'paint', (.08, .23, .19), e=.004) for r_ in range(int(h_ / .062))] for e0, e1 in ((a - w_ / 2 - .03, a - .03), (b + .03, b + w_ / 2 + .03))]
                if nm == 'f_fern': K.box(a - .02, b + .02, .03, .24, z - .02, z + .16, 'wood', (.30, .34, .30), e=.006); [blob(K, a + (b - a) * (r_ + .5) / 6, .14 + K.R.normal(0, .02), z + .20, K.R.uniform(.08, .13), (.035, .10, .04), int(K.R.integers(99))) or blob(K, a + (b - a) * (r_ + .5) / 6 + K.R.normal(0, .04), .20, z + .25, K.R.uniform(.03, .05), [(.60, .10, .10), (.70, .62, .60), (.64, .30, .42)][r_ % 3], int(K.R.integers(99))) for r_ in range(6)]
                if nm == 'f_oven': K.turn((a + b) / 2, .02, z + h_ + .10, [(.01, 0), (.10, .02), (.13, .05), (.0, .08)], 'plaster', STONE, n=18, way='v'); K.box(a - .16, b + .16, .0, .09, z + h_ + .20, z + h_ + .28, 'plaster', STONE, e=.02); K.box(a - .10, b + .10, .02, .30, z - .04, z, 'plaster', STONE, e=.01); [K.tube([(a - .06 + (w_ + .12) * r_ / 9, .27, z), (a - .06 + (w_ + .12) * r_ / 9, .27, z + .42)], .008, 'metal', IRON, n=6) for r_ in range(10)]; K.box(a - .09, b + .09, .255, .285, z + .42, z + .45, 'metal', IRON, e=.005)
        if nm == 'f_books': escape(K, u + wd * .30, u + wd * .72, 3.4, 10, [FL[1] + .55, FL[2] + .55])
        if nm == 'f_thread': ac(K, u + wd * .35, 5.3); pipe(K, u + .12, .1, 10.6)
        if nm == 'f_noodle': K.push(u + wd - .12, .0, 0); K.box(-.07, .07, .10, .72, 4.55, 7.35, 'metal', (.10, .02, .02), e=.01); [K.tube([(0, 0, z), (0, .12, z)], .02, 'metal', IRON, n=8) for z in (4.9, 7.0)]; [(K.push(s_ * .072, .41, 6.86 - i_ * .53, yaw=-s_ * pi / 2), neon(K, 0, .012, 0, word(ch)[0], .40, (1, .20, .10), .9, r=.012), K.pop()) for s_ in (-1, 1) for i_, ch in enumerate('HOTEL')]; K.pop(); lamp(K, u + wd - .12, .9, 5.9, (1, .22, .10), 14, .4)
        u += wd + .02
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0))
    for x, y in ((-3.6, -17.9), (6.4, -17.9), (-8.5, -9.3)):   # lamp posts
        K.turn(x, y, .10, [(.13, 0), (.13, .1), (.085, .18), (.085, .9), (.05, 1.0), (.045, 4.3), (.07, 4.34), (.03, 4.42), (.03, 4.5)], 'metal', IRON, n=14); z = 5.02; K.turn(x, y, z, [(0, .05), (.03, .045), (.05, .0), (.21, -.10), (.225, -.12), (.2, -.12)], 'metal', IRON, n=6, smooth=False); K.turn(x, y, z - .54, [(0, 0), (.10, .0), (.11, .03), (.095, .04)], 'metal', IRON, n=6, smooth=False); [K.tube([(x + .2 * math.cos(i * pi / 3), y + .2 * math.sin(i * pi / 3), z - .12), (x + .1 * math.cos(i * pi / 3), y + .1 * math.sin(i * pi / 3), z - .5)], .008, 'metal', IRON, n=5) for i in range(6)]; K.turn(x, y, z - .38, [(0, 0), (.035, .02), (.05, .09), (.04, .16), (.015, .22), (.012, .26)], 'glow', (1, .55, .20), 1.8, n=14); LAMPS.append(dict(p=[x, y, z - .3], c=[1, .55, .20], w=420., r=.05, d=None, cone=None))
def build():
    import pack; SHEETS.clear(); FRONTS.clear(); K = Kit(4); street(K)
    # ---- west: records, clocks, an old workshop
    K.at((-W2, 0, 0), (0, 1, 0), (1, 0, 0)); w, d = front(K, 0, 8.6, (.050, .085, .115), 'f_records', door=1, lamps=3); records(K, 0, 8.6, w, d); house(K, 0, 8.6, [(1.5, 1.05, 1.75), (3.35, 1.05, 1.75), (5.25, 1.05, 1.75), (7.1, 1.05, 1.75)], 'brick', (.5, .5, .5), ['band', 'band', 'blind', 'cat', 'stars', '+', 'dark:2', 'telly'], winc=(.62, .60, .54))
    K.at((-W2, 8.6, 0), (0, 1, 0), (1, 0, 0)); w, d = front(K, 0, 6.6, (.33, .30, .22), 'f_clocks', door=-1, lamps=2, board='open'); clocks(K, 0, 6.6, w, d); house(K, 0, 6.6, [(1.7, 1.2, 1.7), (4.9, 1.2, 1.7)], 'plaster', (.42, .47, .47), ['piano', 'kitchen', 'dark:1', 'read'], winc=(.10, .13, .13), corn=.8)
    K.at((-W2, 15.2, 0), (0, 1, 0), (1, 0, 0)); B = (.36, .32, .31); wall(K, 0, 11.8, 0, FL[1] - .32, [(1.2, 2.25, 0, 2.35), (4.0, 7.4, 0, 3.05), (8.9, 10.2, 1.0, 2.5)], 'brick', B); house(K, 0, 11.8, [(1.7, 1.2, 1.75), (4.5, 1.2, 1.75), (7.3, 1.2, 1.75), (10.1, 1.2, 1.75)], 'brick', B, ['dance', 'dance', 'studio', 'dark:3', 'dark:0', 'boxes', 'dark:14', 'drawn:0'], winc=(.09, .10, .09)); shutterdoor(K, 4.0, 7.4, 3.05, (.12, .19, .20)); K.box(1.2, 2.25, -.16, -.12, 0, 2.35, 'paint', (.10, .20, .13)); [K.box(1.32, 2.13, -.12, -.105, q, q + .75, 'paint', (.10, .20, .13), e=.02) for q in (.3, 1.25)]; sash(K, 8.9, 10.2, 1.0, 2.5, (.10, .11, .10), bars=3); upstairs(K, 8.9, 10.2, 1.0, 2.5, 'cycles', 0, 3.3, lo=7.7, hi=11.6); K.box(3.7, 7.7, -.02, .05, 3.42, 3.62, 'plaster', STONE)
    escape(K, 5.9, 8.75, 3.2, 10, [FL[1] + .55, FL[2] + .55]); lantern(K, 2.9, 3.55, W=75); gooseneck(K, 5.7, 3.75, (.10, .10, .10), W=22, reach=.8)
    for u, z, s, c in ((2.75, 1.62, .42, 'p_cat'), (3.22, 1.70, .40, 'p_loud'), (3.25, 1.24, .38, 'p_dance'), (2.72, 1.12, .40, 'p_drummer'), (8.15, 1.66, .46, 'p_trains'), (8.2, 1.14, .40, 'p_room')): paper(K, u, .004, z, s, s, c, turn=K.R.normal(0, .04))
    pipe(K, 8.6 - 15.2, .1, 10.6); pipe(K, .0, .1, 10.6, (.05, .06, .055)); K.box(7.72, 7.98, 0, .16, 1.15, 1.62, 'metal', (.40, .40, .37), e=.012); K.tube([(7.85, .05, 1.62), (7.85, .05, 3.35), (7.75, .05, 3.5), (3.9, .05, 3.52)], .014, 'metal', (.4, .4, .38), n=8); ac(K, 3.1, 5.35)
    # ---- east: the bar, the toys, the back of something
    K.at((W2, 8.4, 0), (0, -1, 0), (-1, 0, 0)); w, d = front(K, 0, 8.4, (.022, .022, .024), 'f_bar', door=-1, lamps=3, kick=.62); bar(K, 0, 8.4, w, d); house(K, 0, 8.4, [(1.3, 1.1, 1.75), (3.2, 1.1, 1.75), (5.2, 1.1, 1.75), (7.1, 1.1, 1.75)], 'brick', (.42, .40, .42), ['sewing', '+', 'dark:6', 'sea', 'drawn:2', 'dark:9', 'guitars', '+'], winc=(.07, .08, .08))
    K.at((W2, 16.0, 0), (0, -1, 0), (-1, 0, 0)); w, d = front(K, 0, 7.6, (.34, .045, .030), 'f_toys', door=1, lamps=3, odd=1); toys(K, 0, 7.6, w, d); house(K, 0, 7.6, [(1.45, 1.15, 1.7), (3.8, 1.15, 1.7), (6.15, 1.15, 1.7)], 'plaster', (.62, .50, .36), ['tree', 'plants', 'dark:4', 'dark:13', 'child', 'drawn:4'], winc=(.55, .52, .45), corn=.9)
    K.at((W2, 27.0, 0), (0, -1, 0), (-1, 0, 0)); B = (.55, .50, .46); wall(K, 0, 2.6, 0, FL[1] - .32, [(.75, 1.7, 0, 2.3)], 'brick', B); wall(K, 10.3, 11, 0, FL[1] - .32, [], 'brick', B); K.push(2.6); w, d = front(K, 0, 7.7, (.40, .46, .46), 'f_laundry', door=1, lamps=3, tint=(1, .80, .56)); laundry(K, 0, 7.7, w, d); K.pop(); house(K, 0, 11, [(2., 1.2, 1.75), (4.4, 1.2, 1.75), (6.8, 1.2, 1.75), (9.2, 1.2, 1.75)], 'brick', B, ['dark:7', 'birds', 'drawn:3', 'redroom', 'bath', 'dark:10', 'desk', '+'], winc=(.42, .40, .36)); K.box(.75, 1.7, -.16, -.12, 0, 2.3, 'paint', (.25, .06, .05)); [K.box(.87, 1.58, -.12, -.105, q, q + .75, 'paint', (.25, .06, .05), e=.02) for q in (.3, 1.2)]
    pipe(K, 10.95, .1, 10.6); pipe(K, 2.52, .1, 10.6, (.10, .09, .08)); gooseneck(K, 1.22, 2.95, (.05, .05, .05), W=20, reach=.45); ac(K, 5.6, 5.3); ac(K, 8.0, 8.55); [paper(K, u, .004, z, s, s, c, turn=K.R.normal(0, .05)) for u, z, s, c in ((2.12, 1.62, .42, 'p_swap'), (.36, 1.66, .4, 'p_cat'))]
    # ---- the far end: a house across, a gate through the near one
    K.at((-W2 - 1, L, 0), (1, 0, 0), (0, -1, 0)); B = (.46, .42, .40); wall(K, 0, 10.2, 0, FL[1] - .32, [(4.3, 5.9, 0, 2.7), (1.7, 3.1, 1.0, 2.6), (7.1, 8.5, 1.0, 2.6)], 'brick', B); house(K, 0, 10.2, [(2.4, 1.2, 1.75), (5.1, 1.2, 1.75), (7.8, 1.2, 1.75)], 'brick', B, ['dark:16', 'boat', 'drawn:1', 'far:2', 'dark:8', 'dark:11'], winc=(.50, .48, .42)); [(sash(K, u, u + 1.4, 1.0, 2.6, (.42, .40, .36), bars=2), upstairs(K, u, u + 1.4, 1.0, 2.6, k, 0, 3.4)) for u, k in ((1.7, 'drawn:5'), (7.1, 'dark:3'))]
    [K.box(4.3 + s * .8, 5.08 + s * .84, -.17, -.12, .0, 2.7, 'paint', (.06, .10, .16)) for s in (0, 1)]; [K.box(4.42 + s * .8, 4.98 + s * .8, -.12, -.105, q, q + .9, 'paint', (.06, .10, .16), e=.02) for s in (0, 1) for q in (.3, 1.45)]; K.box(4.3, 5.9, -.24, -.19, 0, 2.7, 'paint', (.05, .05, .05), e=0); K.box(4.0, 6.2, -.1, .10, 2.7, 2.95, 'plaster', STONE, e=.02); K.box(3.9, 6.3, -.1, .55, .0, .16, 'plaster', STONE, e=.02); lantern(K, 3.7, 3.35, v=.6, W=60); lantern(K, 6.5, 3.35, v=.6, W=60)
    K.at((W2 + 1, 0, 0), (-1, 0, 0), (0, 1, 0)); B = (.44, .40, .38); g0, g1 = 5.1 - 3.05, 5.1 + 3.05; wall(K, 0, 10.2, 0, FL[1] - .32, [(g0, g1, 0, 3.35)], 'brick', B, deep=8.); house(K, 0, 10.2, [(2.4, 1.2, 1.75), (5.1, 1.2, 1.75), (7.8, 1.2, 1.75)], 'brick', B, ['dark:21', 'far:1', 'dark:19', 'drawn:2', 'dark:12', 'drawn:4'], winc=(.42, .40, .36)); K.box(g0 - .1, g1 + .1, -.2, .08, 3.35, 3.68, 'plaster', STONE, e=.02); [lamp(K, 5.1, v, 3.1, WARM, 40, .06) for v in (-2.5, -6)]; [K.turn(5.1, v, 3.14, [(0, 0), (.07, .02), (.11, .08), (.12, .20)], 'glow', WARM, 1.0, n=18) for v in (-2.5, -6)]
    crown(K)
    # a clock that sticks out over the pavement, with a face either way; a board on two legs
    K.at((-W2, 8.62, 0), (0, 1, 0), (1, 0, 0)); K.box(-.05, .05, 0, .03, 4.32, 4.78, 'metal', IRON); K.tube([(0, .02, 4.70), (0, .92, 4.70)], .016, 'metal', IRON); K.tube([(0, .02, 4.38), (0, .30, 4.42), (0, .52, 4.68)], .012, 'metal', IRON); [K.tube([(0, .62 + q, 4.70), (0, .62 + q, 4.60)], .008, 'metal', IRON) for q in (-.12, .12)]; K.turn(0, .62, 4.27, [(.36, -.075), (.375, -.06), (.375, .06), (.36, .075)], 'plain', (.03, .055, .05), .25, n=44, way='u')
    for s in (-1, 1): K.push(s * .072, .62, 4.27, yaw=-s * pi / 2); clockface(K, 0, 0, 0, .325, 1, (.03, .055, .05), 1.9, .03, lit=.32); K.pop(); lamp(K, 0, .62 + s * .0, 4.27, (1, .86, .62), .9, .2) if s > 0 else None
    K.at((-W2, 7.0, .105), (0, 1, 0), (1, 0, 0)); board(K, .1, .98)
    # ---- things that stand about
    K.at((-W2, 0, 0), (0, 1, 0), (1, 0, 0)); bin_(K, 16.05, .36); bin_(K, 18.62, .38, lid=False); crate(K, 24.9, .4, .105, yaw=.2); crate(K, 24.95, .42, .37, yaw=-.1); crate(K, 25.42, .36, .105, yaw=-.3); bike(K, 21.4 + 4.9, .55, yaw=.0) if 0 else None; bike(K, 23.72, .50, yaw=.20, lean=.27)
    K.at((W2, 0, 0), (0, -1, 0), (-1, 0, 0)); bin_(K, -24.95, .40); bin_(K, -25.55, .38, h=.8); crate(K, -17.0, .34, .105, .5, .34, .28); [K.turn(-u, .40, .105, [(.0, 0), (.14, 0), (.19, .30), (.205, .30), (.205, .34), (.17, .34), (.165, .29), (0, .28)], 'plaster', (.60, .26, .15), n=26) for u in (8.05, 8.75)]
    for u in (8.05, 8.75):
        for j in range(230): R = K.R; an, el, r = R.random() * 6.28, R.uniform(-.2, 1.5), R.uniform(.10, .30); p = V(-u + r * math.cos(an) * math.cos(el), .40 + r * math.sin(an) * math.cos(el), .72 + r * math.sin(el) * 1.25); q = R.normal(0, 1, 3); q /= np.linalg.norm(q); e = np.cross(q, R.normal(0, 1, 3)); e /= np.linalg.norm(e); l = R.uniform(.03, .055); c = tuple(np.array((.030, .085, .028)) * R.uniform(.5, 1.7)); K.face([p - q * l, p + e * l * .4, p + q * l, p - e * l * .4], 'cloth', c, n=(p - V(-u, .4, .6)), big=False); o_ = p - V(-u, .4, .6); o_ = o_ / np.linalg.norm(o_) * .0018; K.face([p - q * l - o_, p - e * l * .4 - o_, p + q * l - o_, p + e * l * .4 - o_], 'cloth', c, n=-(p - V(-u, .4, .6)), big=False)
        K.tube([(-u, .4, .38), (-u + .01, .4, .75)], .012, 'wood', (.4, .3, .2), n=6)
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0))   # wires over the lane, a line of washing high up
    cable(K, [(-W2, 7.4, 6.9), (W2, 9.1, 7.3)], sag=.35, r=.009); cable(K, [(-W2, 7.4, 6.75), (W2, 12.2, 6.6)], sag=.42, r=.007); cable(K, [(-W2, 15.3, 7.9), (W2, 14.6, 7.6)], sag=.25, r=.010); cable(K, [(-W2, 19.0, 6.4), (W2, 22.4, 6.9)], sag=.5, r=.008); cable(K, [(-W2 + .04, 15.3, 7.9), (-W2 + .05, 26, 7.95)], sag=.10, r=.008); cable(K, [(W2 - .04, 0, 3.98), (W2 - .05, 8.3, 7.2)], sag=.2, r=.007)
    K.at((W2, 5.38, .108), (0, -1, 0), (-1, 0, 0)); K.push(0, .30, 0); gig(K); K.pop()
    import wear; wear.all_(K)
    keep = np.array([not any(MATS[f[4]] in mats and (f[0].min(0) >= lo).all() and (f[0].max(0) <= hi).all() for lo, hi, mats in GONE) for f in K.F]); at_ = np.concatenate([[0], np.cumsum(keep)]); K.F = [f for f, k in zip(K.F, keep) if k]
    for Q in (SHEETS, FRONTS): Q[:] = [(int(at_[a]), int(at_[b])) for a, b in Q]
    pack.fronts(K, FRONTS)
    return K, LAMPS
# made finer in people/things.py: the lamp and the clock parts on the bench, the folded towels, the two small trees
GONE = [((-6.86, 9.14, .868), (-6.29, 10.6, 1.48), ('steel',)), ((-6.84, 9.6, 1.30), (-6.6, 9.86, 1.47), ('plain', 'glow')), ((5.92, 20.93, .888), (6.24, 22.28, 1.14), ('cloth',)), ((3.2, 7.5, .36), (4.09, 9.3, 1.35), ('cloth', 'wood'))]
