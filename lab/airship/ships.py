# ships.py: other airships (x forward, y left, z up; the middle of the envelope is 0), the raider, the deck cannon, the lever and what carries the little brass ship on its rod
import math, random
import numpy as np
from kit import *
import balloon as B
TAU = 2 * math.pi
def curve(pts, x):                       # a round line through points (x, value)
    pts = sorted(pts); X = [p[0] for p in pts]; Y = [p[1] for p in pts]; n = len(X); d = [(Y[i + 1] - Y[i]) / (X[i + 1] - X[i]) for i in range(n - 1)]; m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]
    if x <= X[0]: return Y[0]
    if x >= X[-1]: return Y[-1]
    i = max(k for k in range(n) if X[k] <= x); i = min(i, n - 2); h = X[i + 1] - X[i]; t = (x - X[i]) / h; return (1 + 2 * t) * (1 - t) ** 2 * Y[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * Y[i + 1] + t * t * (t - 1) * h * m[i + 1]
def skin(prof, x0, x1, nx, n, col, ribs, rings, squash=1., bulge=0., mat=HULLC, inside=False):
    """an envelope: prof(x) is its radius; ribs: how many strips of cloth round it, rings: how many frames along it; col(x, a) its colour. Closer rings at the ends"""
    xs = [x0 + (x1 - x0) * (.5 - .5 * math.cos(math.pi * i / nx)) * .55 + (x1 - x0) * i / nx * .45 for i in range(nx + 1)]; p = Part()
    for i, x in enumerate(xs):
        r = max(prof(x), .0005)
        for k in range(n + 1):
            a = TAU * k / n; f = (a * ribs / TAU) % 1 - .5; q = r * (1 + bulge * (1 - 4 * f * f)); p.P.append(np.array((x, q * math.sin(a), q * squash * math.cos(a)))); p.U.append((a * ribs / TAU, (x - x0) / (x1 - x0) * rings))
    for i in range(nx):
        for k in range(n):
            c = col((xs[i] + xs[i + 1]) / 2, TAU * (k + .5) / n); j = i * (n + 1) + k; p.face((j, j + 1, j + n + 2, j + n + 1), c if isinstance(c, tuple) and len(c) > 3 else at(c, mat, 0, 0, 70))
    return p if not inside else p.flip()
def prop(c, r, blades, col, n=1, hub=.18, wide=.16, d=1):
    """a propeller at c that turns round x"""
    p = Part(); p.add(lathe([(0, .06 * r * 4), (hub * r * .6, .04 * r * 4), (hub * r, .0), (hub * r, -.05 * r * 4), (0, -.05 * r * 4)][::-1], 8 if n else 5, at('#b98a3c', BRASS), rot('y', math.pi / 2)))
    for b in range(blades):
        rows = []
        for t in ((.12, .5, .95) if not n else (.12, .3, .55, .8, .97, 1.0)): tw = math.radians(62 - 44 * t) * d; w = wide * r * (math.sin(math.pi * min(1, t * .85 + .12)) ** .6 if t < 1 else .3); rows.append([(math.sin(tw) * w * s, math.cos(tw) * w * s, t * r) for s in (-.5, .5)])
        q = grid(rows, at(col, VARNISH, sm=70)); q.add(q.copy().flip().move(t=(.0012, 0, 0))); p.add(q.move(rot('x', TAU * b / blades)))
    return p.move(t=c)
def fin(shape, th, col, M, t, edge=None, stripe=None):
    """a tail fin: shape in (x, out), rounded at its front; the rudder is another colour"""
    p = Part(); m = slab([(x, 0, z) for x, z in shape], th, at(col, CANVAS, .35, 0, 20), us=6); p.add(m)
    if edge: p.add(tube([(x, 0, z) for x, z in shape], th * .75, 5, at(edge, PAINT, 0, 0, 80), closed=True))
    return p.move(M, t)

# ---------- the liner: ribs of duralumin under silver cloth, four engines, two decks of windows ----------
def liner(l):
    R = lambda x: curve([(2.20, 0), (2.16, .075), (2.05, .165), (1.80, .295), (1.40, .405), (.85, .480), (.25, .505), (-.45, .490), (-1.05, .420), (-1.55, .300), (-1.95, .165), (-2.20, .070), (-2.28, 0)], x); p = Part(); n, nx = [(48, 44), (24, 22), (14, 11)][l]
    silver, red, cream = '#d5d3cc', '#a92a26', '#e9e1cc'
    def col(x, a):
        up = math.cos(a)
        if x > 2.02: return at('#b98a3c', BRASS, 0, 0, 70)
        if abs(up + .30) < .10 and x > -1.9: return red
        return cream if up < -.38 else silver
    p.add(skin(R, -2.28, 2.20, nx, n, col, 24, 26, bulge=.012 if l == 0 else 0))
    # the long car under it: a rounded box that grows out of the belly
    W = lambda x: curve([(1.52, .02), (1.46, .070), (1.30, .112), (1.0, .125), (-.5, .125), (-.95, .100), (-1.10, .02)], x); Hh = lambda x: curve([(1.52, .02), (1.44, .10), (1.25, .165), (.9, .175), (-.5, .175), (-.95, .11), (-1.10, .02)], x)
    xs = np.linspace(-1.10, 1.52, [30, 14, 6][l]); m = [7, 5, 3][l]; rows = []
    for x in xs:
        w, h, z0 = W(x), Hh(x), -R(x) + .035; rows.append([(x, w * math.copysign(abs(math.cos(t)) ** .45, math.cos(t)), z0 - (h + .035) * abs(math.sin(t)) ** .45) for t in np.linspace(math.pi, 2 * math.pi, 2 * m + 1)])
    p.add(grid([r[::-1] for r in rows], at('#5a2f1e', VARNISH, 0, 0, 40), us=6, vs=40))
    rnd = random.Random(8)
    if l < 2:
        for s in (-1, 1):
            for k, (z, h, st) in enumerate(((.060, .038, .062), (.122, .034, .062))):
                for x in np.arange(-.72, 1.14, st if l == 0 else st * 2):
                    w = W(x) + .0025; zz = -R(x) - z; d = (st * .60 if l == 0 else st * 1.35) / 2; q = Part(); g = at('#ffd9a0', GLASS, rnd.choice([.2, .5, .8, .9, 1.]), 0, 0); q.P = [np.array(v) for v in ((x - d, s * w, zz - h / 2), (x + d, s * w, zz - h / 2), (x + d, s * w, zz + h / 2), (x - d, s * w, zz + h / 2))]; q.U = [(0, 0), (1, 0), (1, 1), (0, 1)]; q.F = [(0, 1, 2, 3)[::-s]]; q.A = [g]; p.add(q)
            for z in (.028, .091, .150): p.add(tube([(x, s * (W(x) + .003), -R(x) - z) for x in np.linspace(-.80, 1.22, 12 if l == 0 else 5)], .0045, 4, at('#d9c08a', BRASS, 0, 0)))
        for a in np.linspace(-1.05, 1.05, 7 if l == 0 else 3):          # the bridge's windows, all round its nose
            x = 1.40 + .062 * math.cos(a); y = .104 * math.sin(a); z = -R(1.36) - .066; t = np.array((-math.sin(a) * .7, math.cos(a), 0)) * (.0145 if l == 0 else .034); c = np.array((x + .012, y * 1.04, z)); u = np.array((0, 0, .026)); q = Part(); q.P = [c - t - u, c + t - u, c + t + u, c - t + u]; q.U = [(0, 0), (1, 0), (1, 1), (0, 1)]; q.F = [(0, 1, 2, 3)]; q.A = [at('#ffd9a0', GLASS, .9, 0, 0)]; p.add(q)
    P = []
    for x in (.62, -.72):                                                # engines on their arms
        for s in (-1, 1):
            r = R(x); c = np.array((x, s * (r * .80 + .200), -r * .62 - .035)); body = lathe([(0, .175), (.026, .170), (.050, .135), (.060, .070), (.060, -.060), (.050, -.130), (.030, -.165), (0, -.170)][::-1], [16, 10, 6][l], at('#a3a29c', PAINT, .1, 0, 60), rot('y', math.pi / 2), c); p.add(body)
            for dx in (-.055, .060): p.add(tube([c + (dx, 0, .02), (x + dx * 1.6, s * r * .74, -r * .60)], .010, 5 if l == 0 else 3, at('#8d8c86', PAINT)), tube([c + (dx, 0, -.01), (x + dx * 1.6, s * r * .42, -r * .88)], .008, 5 if l == 0 else 3, at('#8d8c86', PAINT)))
            if l == 0: p.add(tube([c + (.04, 0, -.058), c + (.0, 0, -.080), c + (-.08, 0, -.084)], .011, 6, at('#3a3330', IRON)), lathe([(.030, .177), (.034, .172), (.034, .166)], 12, at('#b98a3c', BRASS), rot('y', math.pi / 2), c))
            k = len(P) + 1; q = c + (-.185, 0, 0); P.append([round(float(v), 4) for v in q]); p.add(prop(q, .165, 3, '#6d3f22', 0 if l == 2 else 1).bone(k))
    F_ = [(-1.22, .28), (-1.42, .50), (-1.62, .66), (-1.80, .70), (-1.92, .68), (-1.93, .20)]; G = [(-1.955, .22), (-1.945, .69), (-2.04, .66), (-2.10, .52), (-2.12, .20)]
    for k in range(4): M = rot('x', math.pi / 2 * k); p.add(fin(F_, .020, '#d8d3c4', M, (0, 0, 0), '#b7b2a4' if l < 2 else None), fin(G, .016, red, M, (0, 0, 0), '#8f2320' if l == 0 else None))
    if l < 2:
        p.add(lathe([(0, .13), (.012, .12), (.016, .05), (.055, .0)][::-1], 10, at('#c89a4a', BRASS), rot('y', math.pi / 2), (2.165, 0, 0)))                # where she is moored
        p.add(box((.35, 0, .512), (.17, .10, .030), at('#6a4a30', PLANK), .004)); p.add(*[wire([(.265 + .17 * i / 4, s * .050, .522), (.265 + .17 * i / 4, s * .050, .566)], .003, at('#d9c08a', BRASS)) for i in range(5) for s in (-1, 1)], *[wire([(.265, s * .050, .566), (.435, s * .050, .566)], .003, at('#d9c08a', BRASS)) for s in (-1, 1)])
        for i, k in enumerate((0, 2) if l == 0 else ()): f = B.person(k, 2); f.A = [(a[0], a[1], 0, 0, *a[4:]) for a in f.A]; p.add(f.paint(['#2b3550', '#6a4a30'][i]) .move(rot('z', 1.3 + 2 * i) * .115, (.31 + .08 * i, 0, .49)))
        for s, c in ((1, '#ff3a22'), (-1, '#35ff7a')): p.add(ball((.62, s * (.62), -.30), .014, 6, at(c, LAMP, 1.)))
        p.add(ball((-2.29, 0, .0), .013, 6, at('#fff2d0', LAMP, 1.)), ball((1.30, 0, -R(1.3) - .185), .013, 6, at('#ffe2a8', LAMP, 1.)))
        p.add(tube([(-2.10, 0, .64), (-2.16, 0, .90)], .006, 4, at('#8d8c86', PAINT))); q = grid([[(-2.16 - .30 * t, 0, .88 - .13 * z) for z in (0, .5, 1)] for t in np.linspace(0, 1, 7)], at('#a92a26', CANVAS, .9, 5, 60)); p.add(q, q.copy().flip().move(t=(0, .001, 0)))
        for s in (-1, 1): p.add(wire([(2.02, s * .03, -.17), (1.6, s * .02, -.62), (1.42, 0, -.62)], .0028, at('#6a5a48', ROPE)))
    return p, P

# ---------- hulls of wood ----------
def hull(st, ns, nx, x0, x1, plank, dark, rows_ends=True):
    """st(x): half its breadth, how deep, how high its side. Returns the outside, and the way of its upper edge"""
    p = Part(); xs = np.linspace(x0, x1, nx + 1); top = {1: [], -1: []}; S = [(1 - math.cos(t * math.pi / 2), t) for t in np.linspace(0, 1, ns + 1)]
    for s in (1, -1):
        rows = []
        for x in xs:
            b, k, h = st(x); r = []
            for t in np.linspace(0, 1, ns + 1): y = b * (1 - (1 - t) ** 2.3) * (1 - .10 * max(0, t - .6) / .4); r.append((x, s * max(y, .004), k + (h - k) * (t ** 1.18)))
            rows.append(r); top[s].append(r[-1])
        g = grid(rows if s < 0 else [r[::-1] for r in rows], plank, uv=(lambda u, v: (v * (x1 - x0) * 5, u * 12)) if s < 0 else (lambda u, v: (v * (x1 - x0) * 5, 12 - u * 12))); p.add(g)
    return p, top, xs
def deckof(st, xs, dz, wood, inn):
    p = Part(); rows = [[(x, -st(x)[0] * .885, st(x)[2] - dz), (x, 0, st(x)[2] - dz + .008), (x, st(x)[0] * .885, st(x)[2] - dz)] for x in xs]; p.add(grid(rows, wood, uv=lambda u, v: (v * 8, u * 10)))
    for s in (-1, 1): r = [[(x, s * st(x)[0] * .880, st(x)[2] - dz - .004), (x, s * st(x)[0] * .880, st(x)[2])] for x in xs]; p.add(grid(r if s > 0 else [q[::-1] for q in r], inn, uv=lambda u, v: (v * 8, u * 2)))
    return p
def crew(l, who, scale, z):
    p = Part()
    for x, y, face, kind, c in who: f = B.person(kind, min(2, l + 1)); hat = kind; f.A = [((np.array(a[0]) * .55 + np.array(hexc(c)) * .45).tolist() if a[2] > .2 or a[1] == LEATHER else a[0], a[1], 0, 0, *a[4:]) for a in f.A]; f.A = [(tuple(a[0]), *a[1:]) for a in f.A]; p.add(f.move(rot('z', face) * scale, (x, y, z(x) - .36 * scale)))
    return p
def ropes(l, pairs, r=.0045, col='#5a4630'):
    return Part().add(*[wire([a, b], r, at(col, ROPE, 0, 0), 4 if l == 0 else 3) for a, b in pairs])
def lantern(c, s, l, col='#ffb868'):
    p = Part(); n = 8 if l == 0 else 5; p.add(lathe([(.6, -1.1), (.75, -1.), (.75, -.8)], n, at('#8a6a34', BRASS)), lathe([(.62, -.8), (.75, 0), (.6, .8)], n, at(col, LAMP, 1.)), lathe([(.8, .8), (.3, 1.4), (.15, 1.7), (0, 1.7)], n, at('#8a6a34', BRASS))); return p.move(np.eye(3) * s, c)
def gunport(c, s, l, scale=1., open_=True):
    """one gun: its port with a frame and a lid, the barrel looking out"""
    p = Part(); f = at('#5e1a14', PAINT, 0, 0, 30); w = .036 * scale; x, y, z = c; p.add(box((x, y - s * .006, z), (w * 1.7, .008, w * 1.6), at('#0c0908', IRON, 0, 0, 0)))
    if l == 0:
        for dx, dz, sx, sz in ((0, w * .92, w * 2.1, .010), (0, -w * .92, w * 2.1, .010), (w * .95, 0, .010, w * 1.8), (-w * .95, 0, .010, w * 1.8)): p.add(box((x + dx, y + s * .002, z + dz), (sx, .012, sz), f, .002))
        p.add(box((x, y + s * .026, z + w * 1.30), (w * 1.9, .007, w * 1.5), f, .002, rot('x', s * 1.0)))
    p.add(lathe([(.0, -.02), (.0165 * scale, -.02), (.0140 * scale, .055), (.0175 * scale, .062), (.0175 * scale, .070), (.0085 * scale, .070), (.0085 * scale, .050), (0, .05)], [10, 6, 5][l], at('#3a3a3e', IRON, 0, 0, 40), rot('x', -s * math.pi / 2), (x, y + s * .004, z))); return p

# ---------- the raider ----------
def raider(l):
    p = Part(); n, nx = [(40, 40), (22, 20), (14, 11)][l]; black, red, bone_ = '#2a2428', '#7c1a1a', '#cbbd9c'
    R = lambda x: curve([(1.30, 0), (1.26, .055), (1.12, .150), (.86, .278), (.50, .385), (.06, .440), (-.40, .420), (-.80, .320), (-1.08, .185), (-1.22, .070), (-1.26, 0)], x)
    def col(x, a):
        if x > 1.13: return at('#4a4448', IRON, .3, 0, 60)
        f = math.sin(x * 6.4 + .9)
        return red if f > .72 or x < -1.02 else black
    e = skin(R, -1.26, 1.30, nx, n, col, 16, 13, bulge=.030 if l == 0 else 0); p.add(e)
    # the ribs under the cloth: they are what is left when it burns
    q = Part(); rb = at('#6b5a44', VARNISH, 0, 4, 60)
    for x in np.linspace(-1.05, 1.08, 11 if l == 0 else 6): r = R(x) * .985 - .014; q.add(tube([(x, r * math.sin(t), r * math.cos(t)) for t in np.linspace(0, TAU, (24 if l == 0 else 12) + 1)[:-1]], .0095, 4 if l == 0 else 3, rb, closed=True))
    for k in range(8 if l == 0 else 6): t = TAU * k / (8 if l == 0 else 6); q.add(tube([(x, (R(x) * .985 - .014) * math.sin(t), (R(x) * .985 - .014) * math.cos(t)) for x in np.linspace(-1.08, 1.10, 18 if l == 0 else 8)], .0080, 4 if l == 0 else 3, rb))
    p.add(q)
    # hull: high at both ends, a ram at the bow, a castle at the stern
    st = lambda x: (curve([(-.86, .118), (-.74, .150), (-.4, .178), (0, .182), (.35, .160), (.62, .100), (.80, .035), (.88, .004)], x), -.985 + curve([(-.86, .16), (-.70, .055), (-.4, .01), (0, 0), (.4, .012), (.68, .075), (.84, .20), (.88, .27)], x), -.660 + curve([(-.86, .150), (-.5, .060), (-.1, .008), (.2, .006), (.55, .045), (.88, .130)], x))
    pl, dk = at('#5b3a22', PLANK, 0, 0, 60), at('#3a2416', PLANK, 0, 0, 60); h, top, xs = hull(st, [9, 5, 3][l], [30, 14, 7][l], -.86, .88, pl, dk); p.add(h); p.add(deckof(st, xs, .070, at('#7a5636', PLANK, 0, 0, 40), dk))
    b, k, hh = st(-.86); tr = Part(); tr.P = [np.array(v) for v in ((-.86, -b, hh), (-.86, b, hh), (-.86, b * .9, k + .20), (-.86, b * .5, k + .05), (-.86, 0, k), (-.86, -b * .5, k + .05), (-.86, -b * .9, k + .20))]; tr.U = [(v[1] * 8, v[2] * 12) for v in tr.P]; tr.F = [tuple(range(7))]; tr.A = [pl]; p.add(tr)
    gold, dkr = at('#a5752c', BRASS, 0, 0, 60), at('#6a1613', PAINT, 0, 0, 60)
    for s in (-1, 1): p.add(tube(top[s], .0125, [8, 5, 3][l], gold)); 
    if l < 2:
        for s in (-1, 1):
            for t, c, r in ((.70, dkr, .0075), (.40, dk, .0085)): p.add(tube([(x, s * (b * (1 - (1 - t) ** 2.3) * (1 - .10 * max(0, t - .6) / .4) + .003), k + (hh - k) * t ** 1.18) for x in xs[:-1] for b, k, hh in [st(x)]], r, 5 if l == 0 else 3, c))
            for i, x in enumerate((-.52, -.30, -.08, .14, .36)): b, k, hh = st(x); t = .60; p.add(gunport((x, s * (b * (1 - (1 - t) ** 2.3) + .002), k + (hh - k) * t ** 1.18), s, l, 1.15))
        p.add(tube([(x, 0, st(x)[1] - .006) for x in np.linspace(-.84, .86, 16 if l == 0 else 7)], .016, 6 if l == 0 else 4, dk)); p.add(lathe([(0, .26), (.012, .22), (.034, .0), (.034, -.03)][::-1], 8, at('#4a4a50', IRON, 0, 0, 60), rot('y', math.pi / 2 - .18), (.86, 0, -.70)))             # keel and ram
        for y in (-.075, 0, .075):              # windows in the stern
            q = Part(); q.P = [np.array(v) for v in ((-.862, y + .026, -.72), (-.862, y - .026, -.72), (-.862, y - .026, -.65), (-.862, y + .026, -.65))]; q.U = [(0, 0), (1, 0), (1, 1), (0, 1)]; q.F = [(0, 1, 2, 3)]; q.A = [at('#ffb868', GLASS, .95, 0, 0)]; p.add(q)
        dz = lambda x: st(x)[2] - .070; p.add(box((-.72, 0, dz(-.72) + .045), (.22, .22, .115), at('#4a2e1c', PLANK, 0, 0, 30), .006, us=8)); p.add(box((-.72, 0, dz(-.72) + .108), (.25, .25, .014), at('#6a1613', PAINT), .003)); p.add(*[tube([(-.60 + .006, .045 * math.cos(t), dz(-.6) + .165 + .045 * math.sin(t)) for t in np.linspace(0, TAU, 13)[:-1]], .0045, 4, at('#8a5a2a', VARNISH), closed=True)] + [wire([(-.594, .056 * math.cos(t), dz(-.6) + .165 + .056 * math.sin(t)), (-.594, -.056 * math.cos(t), dz(-.6) + .165 - .056 * math.sin(t))], .0035, at('#8a5a2a', VARNISH), 4) for t in (0, TAU / 8, TAU / 4, TAU * 3 / 8)]) if l == 0 else None
        p.add(lathe([(.0, .062), (.030, .062), (.036, .030), (.030, -.004)][::-1], 10 if l == 0 else 6, at('#6a4526', PLANK, 0, 0, 40), t=(.42, .05, dz(.42) + .01)), lathe([(.0, .058), (.028, .058), (.034, .028), (.028, -.004)][::-1], 10 if l == 0 else 6, at('#6a4526', PLANK, 0, 0, 40), t=(.49, -.03, dz(.49) + .01)), box((-.18, 0, dz(-.18) + .02), (.13, .11, .045), at('#5b4a34', PLANK), .004, us=10))
        p.add(crew(l, [(-.40, .12, 1.5, 2, '#7a1a1a'), (-.18, .13, 1.7, 0, '#2a2a30'), (.05, .13, 1.4, 2, '#3a4a2a'), (.27, .11, 1.8, 0, '#5a2a1a'), (-.40, -.12, -1.5, 0, '#5a2a1a'), (-.18, -.13, -1.4, 2, '#2a2a30'), (.05, -.13, -1.7, 0, '#7a1a1a'), (.27, -.11, -1.6, 2, '#3a4a2a'), (-.56, 0, 0, 0, '#1a1a1e'), (.62, 0, 0, 2, '#7a1a1a')][:10 if l == 0 else 6], .20, dz))
        for c in ((.80, 0, -.44), (-.88, .09, -.44), (-.88, -.09, -.44)): p.add(lantern(c, .030, l)); p.add(wire([(c[0], c[1], c[2] - .032), (c[0] * .985, c[1], c[2] - .12)], .006, at('#2a2420', IRON), 4))
    # what she hangs by, a net of ropes over the cloth
    pr = []
    for x in np.linspace(-.72, .70, [9, 5, 3][l]):
        for s in (-1, 1): b, k, hh = st(x); xx = x * 1.12; r = R(xx); a = 2.25; pr.append(((x, s * b * .93, hh), (xx, s * r * math.sin(a), r * math.cos(a))));
        if l == 0 and x < .69: pr.append(((x, .93 * st(x)[0], st(x)[2]), ((x + .17) * 1.12, R((x + .17) * 1.12) * math.sin(2.25), R((x + .17) * 1.12) * math.cos(2.25)))); pr.append(((x, -.93 * st(x)[0], st(x)[2]), ((x + .17) * 1.12, -R((x + .17) * 1.12) * math.sin(2.25), R((x + .17) * 1.12) * math.cos(2.25))))
    p.add(ropes(l, pr, .0058))
    if l < 2:
        for x in np.linspace(-.80, .78, 9 if l == 0 else 5): r = R(x) * 1.024 + .003; p.add(wire([(x, r * math.sin(t), r * math.cos(t)) for t in np.linspace(-2.25, 2.25, 25 if l == 0 else 11)], .0050, at('#4f3d2a', ROPE), 4 if l == 0 else 3))
    # wings of a bat for fins: bones of wood, red cloth between them, torn at the edge
    rnd = random.Random(3)
    for k, (ang, s_) in enumerate(((0, 1.), (math.radians(118), .92), (math.radians(-118), .92))):
        M = rot('x', -ang); root = [np.array((-.82, 0, .27)), np.array((-1.16, 0, .11))]; tips = [np.array((-1.02, 0, .60)) * (1, 1, s_), np.array((-1.30, 0, .66)) * (1, 1, s_), np.array((-1.50, 0, .50)) * (1, 1, s_), np.array((-1.52, 0, .24))]; base = [root[0], root[0] * .7 + root[1] * .3, root[0] * .35 + root[1] * .65, root[1]]; q = Part(); cl = at('#7c1a1a', CANVAS, .55, 0, 50)
        m = 5 if l == 0 else 2
        for i in range(3):
            for j in range(m):
                a0, a1 = j / m, (j + 1) / m; sag = lambda a: .80 + .20 * abs(2 * a - 1) ** 1.6 - (rnd.random() * .05 if l == 0 and 0 < a < 1 else 0); u0, u1 = sag(a0), sag(a1); b0, b1 = base[i] * (1 - a0) + base[i + 1] * a0, base[i] * (1 - a1) + base[i + 1] * a1; t0, t1 = tips[i] * (1 - a0) + tips[i + 1] * a0, tips[i] * (1 - a1) + tips[i + 1] * a1; t0, t1 = b0 + (t0 - b0) * u0, b1 + (t1 - b1) * u1; d = Part(); d.P = [b0, b1, t1, t0]; d.U = [(i + a0, 0), (i + a1, 0), (i + a1, 1), (i + a0, 1)]; d.F = [(0, 1, 2, 3)]; d.A = [cl]; q.add(d, d.copy().flip().move(t=(0, .002, 0)))
            q.add(tube([base[i], tips[i]], [.012, .004], 5 if l == 0 else 3, at('#3a2416', VARNISH)))
        q.add(tube([base[3], tips[3]], [.012, .004], 5 if l == 0 else 3, at('#3a2416', VARNISH))); p.add(q.move(M))
    P = []
    for s in (-1, 1):                           # two screws on outriggers
        c = np.array((-.66, s * .315, -.80)); b, k, hh = st(-.6); p.add(tube([(-.60, s * b * .9, -.80), c + (.06, 0, 0)], .016, 6 if l == 0 else 4, dk), tube([(-.52, s * b * .9, -.72), c + (.06, 0, 0)], .010, 5 if l == 0 else 3, dk), lathe([(0, .13), (.028, .11), (.036, .03), (.030, -.05), (0, -.06)][::-1], [12, 7, 5][l], at('#5a4a3a', IRON, .3, 0, 60), rot('y', math.pi / 2), c)); q = c + (-.075, 0, 0); P.append([round(float(v), 4) for v in q]); p.add(prop(q, .190, 4, '#5a3a22', 0 if l == 2 else 1, wide=.24, d=s).bone(1 if s < 0 else 2))
    if l < 2: p.add(tube([(-1.02, 0, .58), (-1.10, 0, .80)], .008, 5, at('#3a2416', VARNISH))); q = grid([[(-1.09 - .34 * t, 0, .79 - (.17 - .05 * t * abs(math.sin(t * 9))) * z) for z in (0, .33, .66, 1)] for t in np.linspace(0, 1, 9 if l == 0 else 4)], at('#1c1a1e', CANVAS, .95, 3, 60)); p.add(q, q.copy().flip().move(t=(0, .001, 0)))
    return p, P

# ---------- the merchant: a wooden ship under a striped envelope, a funnel, a paddle of sails on each side ----------
def merchant(l):
    p = Part(); n, nx = [(32, 30), (18, 14), (12, 9)][l]; cream, blue, deep = '#e8dcc0', '#2f5f8a', '#234a6e'
    R = lambda x: curve([(1.42, 0), (1.38, .06), (1.24, .16), (.95, .30), (.55, .40), (.05, .445), (-.45, .42), (-.90, .32), (-1.22, .19), (-1.42, .08), (-1.48, 0)], x)
    p.add(skin(R, -1.48, 1.42, nx, n, lambda x, a: at('#b98a3c', BRASS, 0, 0, 70) if x > 1.30 else (blue if int((a / TAU * 16 + .0)) % 4 == 0 else cream) if abs(x) < 1.12 else deep, 16, 12, bulge=.03 if l == 0 else 0))
    st = lambda x: (curve([(-.80, .115), (-.65, .150), (-.3, .172), (.1, .172), (.45, .135), (.70, .070), (.88, .004)], x), -.96 + curve([(-.80, .12), (-.6, .03), (-.2, 0), (.3, .008), (.65, .075), (.88, .24)], x), -.660 + curve([(-.80, .085), (-.4, .02), (.1, 0), (.5, .03), (.88, .110)], x))
    pl = at('#8a5a34', PLANK, 0, 0, 60); h, top, xs = hull(st, [7, 4, 3][l], [22, 11, 6][l], -.80, .88, pl, pl); p.add(h, deckof(st, xs, .060, at('#b08a5c', PLANK, 0, 0, 40), at('#5a3a22', PLANK, 0, 0, 60)))
    b, k, hh = st(-.80); tr = Part(); tr.P = [np.array(v) for v in ((-.80, -b, hh), (-.80, b, hh), (-.80, b * .8, k + .14), (-.80, 0, k), (-.80, -b * .8, k + .14))]; tr.U = [(v[1] * 8, v[2] * 12) for v in tr.P]; tr.F = [tuple(range(5))]; tr.A = [pl]; p.add(tr)
    for s in (-1, 1): p.add(tube(top[s], .0110, [7, 4, 3][l], at('#efe6d0', PAINT)))
    dz = lambda x: st(x)[2] - .060
    if l < 2:
        p.add(tube([(x, 0, st(x)[1] - .005) for x in np.linspace(-.78, .87, 12 if l == 0 else 6)], .014, 5, at('#5a3a22', PLANK))); p.add(box((-.46, 0, dz(-.46) + .07), (.44, .20, .15), at('#f0e8d4', PAINT, .2), .008, us=6), box((-.46, 0, dz(-.46) + .150), (.48, .24, .016), at('#2f5f8a', PAINT), .004), box((-.22, 0, dz(-.22) + .19), (.12, .16, .07), at('#f0e8d4', PAINT, .2), .006), box((-.22, 0, dz(-.22) + .232), (.15, .19, .012), at('#2f5f8a', PAINT), .003))
        for s in (-1, 1):
            for x in np.arange(-.64, -.27, .062): q = Part(); q.P = [np.array(v) for v in ((x - .017, s * .1015, dz(-.46) + .055), (x + .017, s * .1015, dz(-.46) + .055), (x + .017, s * .1015, dz(-.46) + .108), (x - .017, s * .1015, dz(-.46) + .108))]; q.U = [(0, 0), (1, 0), (1, 1), (0, 1)]; q.F = [(0, 1, 2, 3)[::-s]]; q.A = [at('#ffd9a0', GLASS, .5 + .5 * ((x * 37) % 1), 0, 0)]; p.add(q)
            for x in (-.5, -.2, .1, .4): bb, kk, h2 = st(x); t = .55; p.add(ball((x, s * bb * (1 - (1 - t) ** 2.3), kk + (h2 - kk) * t ** 1.18), (.020, .006, .020), 8 if l == 0 else 5, at('#ffd9a0', LAMP, .45)))
        p.add(lathe([(.034, .0), (.034, .20), (.040, .205), (.040, .225), (.030, .225), (.030, .15), (0, .15)], 12 if l == 0 else 7, at('#a93a2a', PAINT, 0, 0, 40), rot('y', -.12), (-.52, 0, dz(-.5) + .155))); rnd = random.Random(2)
        for i in range(9 if l == 0 else 4): x = .06 + (i % 5) * .085; p.add(box((x, -.07 + .14 * (i // 5) + rnd.uniform(-.01, .01), dz(x) + .030), (.066, .070, .060 + .02 * rnd.random()), at(rnd.choice(['#9a7a4a', '#7a8a6a', '#b8a078', '#8a5a4a']), rnd.choice([PLANK, CANVAS]), 0), .006, rot('z', rnd.uniform(-.2, .2)), us=14))
        p.add(crew(l, [(-.12, .11, 1.4, 1, '#c86a4a'), (.02, .12, 1.7, 2, '#3a5a7a'), (-.08, -.11, -1.5, 3, '#d8a23c'), (.56, .0, 0, 0, '#2a3a5a'), (-.02, -.12, -1.7, 1, '#5a7a4a')][:5 if l == 0 else 3], .19, dz)); p.add(lantern((.86, 0, -.50), .026, l), lantern((-.84, 0, -.52), .026, l))
        q = grid([[(-.88 - .30 * t, 0, -.42 - .15 * z) for z in (0, .5, 1)] for t in np.linspace(0, 1, 7 if l == 0 else 3)], at('#2f5f8a', CANVAS, .9, 3, 60)); p.add(q, q.copy().flip().move(t=(0, .001, 0)), tube([(-.80, 0, -.60), (-.885, 0, -.40)], .007, 4, at('#5a3a22', VARNISH)))
    pr = []
    for x in np.linspace(-.70, .70, [8, 5, 3][l]):
        for s in (-1, 1): r = R(x * 1.1); pr.append(((x, s * st(x)[0] * .93, st(x)[2]), (x * 1.1, s * r * math.sin(2.2), r * math.cos(2.2))))
    p.add(ropes(l, pr, .0052, '#7a6244'))
    P = []
    for s in (-1, 1): c = np.array((-.30, s * .33, -.74)); p.add(tube([(-.30, s * .14, -.74), c], .014, 5 if l == 0 else 3, at('#5a3a22', VARNISH)), lathe([(0, .10), (.026, .08), (.032, .0), (.024, -.06), (0, -.06)][::-1], [10, 6, 5][l], at('#b98a3c', BRASS, 0, 0, 60), rot('y', math.pi / 2), c)); q = c + (-.07, 0, 0); P.append([round(float(v), 4) for v in q]); p.add(prop(q, .165, 4, '#efe0c0', 0 if l == 2 else 1, wide=.26, d=s).bone(1 if s < 0 else 2))
    for k in range(3): M = rot('x', TAU / 3 * k); p.add(fin([(-.86, .26), (-1.12, .50), (-1.42, .60), (-1.62, .50), (-1.50, .28), (-1.36, .10)], .014, blue, M, (0, 0, 0), '#efe6d0' if l < 2 else None))
    return p, P

# ---------- the racer: small, slim, one man, one big screw ----------
def racer(l):
    p = Part(); n, nx = [(28, 28), (16, 14), (10, 8)][l]; R = lambda x: curve([(1.50, 0), (1.46, .045), (1.28, .125), (.90, .215), (.35, .270), (-.25, .262), (-.80, .195), (-1.20, .110), (-1.42, .04), (-1.48, 0)], x)
    p.add(skin(R, -1.48, 1.50, nx, n, lambda x, a: at('#c9ccd2', STEEL, 0, 0, 70) if x > 1.36 else '#e8b23c' if .42 < x < .74 or .24 < x < .33 else '#1f4f7a', 12, 12, bulge=.03 if l == 0 else 0))
    f, z = at('#c2652a', PAINT, 0, 0, 50), -.46; tr = [(.75, 0, z - .02), (.35, 0, z - .06), (-.35, 0, z - .06), (-.95, 0, z + .02)]
    for s in (-1, 1): p.add(tube([(x, y + s * .055, q + .045) for x, y, q in tr], .010, 5 if l == 0 else 3, f))
    p.add(tube([(x, y, q - .035) for x, y, q in tr], .010, 5 if l == 0 else 3, f))
    if l < 2:
        for x in np.linspace(-.85, .65, 9 if l == 0 else 5):
            for s in (-1, 1): p.add(wire([(x, s * .055, z - .01), (x + .09, 0, z - .09)], .005, f, 4), wire([(x, s * .055, z - .01), (x * 1.05, s * R(x) * .55, -R(x) * .83)], .004, at('#c9ccd2', STEEL)))
        p.add(crew(l, [(.14, 0, 0, 0, '#c2652a'), (-.08, 0, 0, 3, '#e8b23c')], .24, lambda x: z + .06)); p.add(tube([(.42, 0, z - .06), (.36, 0, z + .06), (.10, 0, z + .05), (-.20, 0, z + .05), (-.42, 0, z - .02)], [.03, .075, .08, .075, .03], 10 if l == 0 else 6, at('#1f4f7a', PAINT, 0, 0, 70), caps=True)); p.add(lathe([(0, .16), (.05, .14), (.055, -.10), (.03, -.16), (0, -.16)][::-1], 12 if l == 0 else 7, at('#8f949c', STEEL, 0, 0, 60), rot('y', math.pi / 2), (-.62, 0, z + .02)), ball((.80, 0, z), .016, 6, at('#ffe2a8', LAMP, 1.)))
    P = [[-.99, 0, z + .02]]; p.add(prop(P[0], .24, 2, '#6d3f22', 0 if l == 2 else 1).bone(1))
    for k in range(4): p.add(fin([(-.95, .14), (-1.22, .36), (-1.44, .38), (-1.46, .05)], .012, '#e8b23c', rot('x', TAU / 4 * k + TAU / 8), (0, 0, 0), '#1f4f7a' if l < 2 else None))
    return p, P

# ---------- on our own deck. The cannon: y is the way it shoots, its trunnions are 0. bones: 0 foot, 1 fork, 2 barrel ----------
def cannon(l):
    p = Part(); br, ir, ir2 = at('#b98a3c', BRASS, 0, 0, 45), at('#3b3b41', IRON, 0, 2, 45), at('#33333a', IRON, 0, 1, 40); n = 44; Y = rot('x', -math.pi / 2)
    p.add(lathe([(.0, -.004), (.064, -.004), (.066, .000), (.066, .008), (.060, .013), (.034, .016), (.030, .022), (.030, .040), (.034, .043), (.034, .050), (0, .050)], n, br, t=(0, 0, -.150)))
    for k in range(8): t = TAU * (k + .5) / 8; p.add(lathe([(.0070, 0), (.0070, .005), (.0050, .007), (0, .007)], 6, at('#8d6a30', BRASS, 0, 0, 20), t=(.051 * math.cos(t), .051 * math.sin(t), -.1375)))
    # the fork: a plate, two cheeks that taper to the bearings, caps over the trunnions, a screw with its wheel
    q = Part(); q.add(lathe([(0, 0), (.040, 0), (.043, .003), (.043, .010), (0, .010)], 28, ir2, t=(0, 0, -.100)), box((0, 0, -.083), (.186, .064, .016), ir2, .004))
    for s in (-1, 1):
        o = [(s * .083, y, z) for y, z in ((-.034, -.080), (.034, -.080), (.026, -.030), (.019, -.004), (.012, .014), (-.012, .014), (-.019, -.004), (-.026, -.030))]; q.add(slab(o if s > 0 else o[::-1], .014, ir2)); q.add(tube([(s * .083, y * 1.0, z) for _, y, z in o], .0045, 6, ir2, closed=True)); q.add(lathe([(.0, .012), (.0125, .012), (.0155, .009), (.0155, -.003)][::-1], 16, at('#b98a3c', BRASS, 0, 1, 45), rot('y', s * math.pi / 2), (s * .091, 0, 0)))
        for y in (-.012, .012): q.add(lathe([(.0036, 0), (.0036, .004), (0, .0045)], 6, at('#8d6a30', BRASS, 0, 1, 20), rot('y', s * math.pi / 2), (s * .090, y, -.052)))
    p.add(q.bone(1))
    b = Part(); prof = [(0, -.228), (.006, -.228), (.0145, -.222), (.0175, -.211), (.0145, -.200), (.0082, -.194), (.0082, -.189), (.022, -.184), (.042, -.176), (.056, -.164), (.0615, -.151), (.0675, -.150), (.0690, -.146), (.0675, -.142), (.0610, -.140), (.0600, -.110), (.0588, -.104), (.0625, -.101), (.0635, -.097), (.0625, -.093), (.0580, -.090), (.0540, .010), (.0530, .016), (.0565, .020), (.0572, .024), (.0565, .028), (.0520, .032), (.0455, .185), (.0448, .192), (.0480, .195), (.0486, .199), (.0480, .203), (.0438, .207), (.0425, .240), (.0450, .252), (.0510, .262), (.0535, .270), (.0530, .279), (.0480, .283), (.0310, .283), (.0290, .278), (.0285, .10), (0, .10)]
    rings = {(-.151, -.141), (-.103, -.091), (.018, .030), (.193, .205)}; g = lathe(prof, n, ir, Y); m = len(prof); k = n
    for j in range(m - 1):
        z = (prof[j][1] + prof[j + 1][1]) / 2; br_ = any(a < z < c for a, c in rings) or z < -.190
        for i in range(n): g.A[j * n + i] = (at('#b98a3c', BRASS, 0, 2, 45) if br_ else at('#0b0a0a', IRON, .9, 2, 45) if j > m - 5 else ir)
    b.add(g, *[lathe([(.0135, .0), (.0135, .090), (.0115, .094), (0, .094)], 18, at('#4a4a52', IRON, 0, 2, 45), rot('y', s * math.pi / 2)) for s in (-1, 1)], lathe([(.0072, .0), (.0072, .009), (.0035, .010), (.0035, .003), (0, .003)], 12, at('#b98a3c', BRASS, 0, 2, 45), t=(0, -.128, .0600)), box((0, .262, .054), (.004, .006, .010), at('#b98a3c', BRASS, 0, 2), .001)); b.add(*[tube([(s * .012 + 0, y, .0555 - .0003 * i) for i, y in enumerate((-.075, -.068, -.040, -.012, -.005))], .0032, 6, at('#b98a3c', BRASS, 0, 2)) for s in (-1, 1)]); b.add(tube([(0, -.128, .068), (.004, -.134, .082), (-.002, -.142, .092)], .0016, 5, at('#cbb98a', ROPE, 0, 2)))
    p.add(b.bone(2)); return p
# the lever: z is the axle, y the way it points at half; bones: 0 what stands still, 1 the arm
def lever(l):
    p = Part(); br = at('#b98a3c', BRASS, 0, 1, 50); p.add(lathe([(.0, .034), (.016, .0335), (.028, .030), (.036, .022), (.040, .012), (.041, .004), (.0455, .003), (.0455, -.002)][::-1], 40, br)); p.add(lathe([(0, .0415), (.0060, .0410), (.0080, .0385), (.0080, .032)][::-1], 6, at('#8d6a30', BRASS, 0, 1, 20)))
    st = at('#b9b4aa', STEEL, 0, 1, 40); q = Part(); rows = [(-.022, .0095, .0040), (-.012, .0115, .0045), (.030, .0105, .0045), (.120, .0068, .0040), (.150, .0062, .0040)]
    g = grid([[(w * a, y, .030 + h * b) for a, b in ((-1, -.6), (-.75, -1), (.75, -1), (1, -.6), (1, .6), (.75, 1), (-.75, 1), (-1, .6))] for y, w, h in rows], st, True, cap0=True, cap1=True); q.add(g.flip() if False else g)
    q.add(lathe([(.0068, .142), (.0088, .144), (.0088, .150), (.0068, .152)], 20, br, rot('x', -math.pi / 2), (0, 0, .030)), lathe([(0, .222), (.0065, .2212), (.0125, .2170), (.0162, .2090), (.0168, .1990), (.0150, .1880), (.0112, .1760), (.0086, .1660), (.0082, .1600), (.0098, .1560), (.0100, .1525), (.0070, .1510), (0, .1510)][::-1], 28, at('#4a2416', VARNISH, 0, 1, 80), rot('x', -math.pi / 2), (0, 0, .030))); p.add(q.bone(1)); return p.bone(1)
# what holds the little ship on its rod: a sleeve that slides, a stem, a ring round her belly. Length along x, the rod runs through 0
def slider(l):
    p = Part(); br = at('#c89a4a', BRASS, 0, 0, 50); X = rot('y', math.pi / 2); p.add(lathe([(.0052, -.016), (.0075, -.016), (.0082, -.014), (.0082, -.010), (.0066, -.008), (.0066, .008), (.0082, .010), (.0082, .014), (.0075, .016), (.0052, .016)], 24, br, X), lathe([(.0040, .004), (.0026, .009), (.0022, .017), (.0034, .020)], 12, br)); return p
def put_all(put, Part_):
    box_ = {}
    def two(f):
        def g(l): p, P = f(l); box_[f.__name__] = P; return p
        return g
    glow = [((x, s * .19, -.62), .010) for s in (-1, 1) for x in np.linspace(-.6, 1.3, 7)]
    put('liner', two(liner), 2.6, far=.35, lamps=glow, screws=[[.435, -.604, -.348], [.435, .604, -.348], [-.905, -.58, -.32], [-.905, .58, -.32]])
    put('merchant', two(merchant), 1.8, far=.30, lamps=[((.86, 0, -.50), .012), ((-.84, 0, -.52), .012), ((-.35, .16, -.55), .010), ((-.35, -.16, -.55), .010), ((.2, 0, -.50), .012)])
    put('racer', two(racer), 1.7, far=.25)
    put('raider', two(raider), 1.75, far=.30, lamps=[((.80, 0, -.44), .012), ((-.88, .09, -.44), .008), ((-.88, -.09, -.44), .008), ((0, 0, -.48), .022), ((-.45, 0, -.46), .014)])
    put('cannon', cannon, .32, far=.09, lods=1); put('lever', lever, .26, far=.05, lods=1); put('slider', slider, .05, far=.02, lods=1); put('ball', lambda l: ball((0, 0, 0), 1., [28, 14][l], at('#3a3a3e', IRON, 0, 0, 90)), 1.05, lods=2)
    print('screws', box_)
