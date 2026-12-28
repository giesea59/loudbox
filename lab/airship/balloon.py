# balloon.py: what hangs under a balloon (its burner, frame, basket and what is tied to it) and who stands in it.
# One unit is the radius of the envelope, the middle of the envelope is 0, z up; the mouth is at -1.28, the skirt ends at -1.46
import math, random
import numpy as np
from kit import *

RIM, FLOOR, HX, HY = -1.860, -2.048, .150, .122
def ring(hx, hy, r, z, nc, ns=1):          # a rectangle with round corners, seen from above, against the clock; begins in the middle of the right side
    out = []
    for (cx, cy, a0) in ((hx - r, hy - r, 0), (r - hx, hy - r, 90), (r - hx, r - hy, 180), (hx - r, r - hy, 270)):
        for k in range(nc + 1): a = math.radians(a0 + 90 * k / nc); out.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    full = []
    for i, p in enumerate(out):
        full.append(p); q = out[(i + 1) % len(out)]; d = math.dist(p, q)
        if d > r * 1.2 and ns > 1: full += [tuple(p[j] + (q[j] - p[j]) * k / ns for j in range(3)) for k in range(1, ns)]
    return full
def along(R):                               # the uv along such a ring: its length
    P = np.array(R + [R[0]]); return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])

def basket(lod):
    p = Part(); nc, ns = [(5, 5), (2, 2), (1, 1)][lod]; wick, tan, dark, wood = at('#a9713a', WICKER, sm=60), at('#6d3c1d', LEATHER, sm=70), at('#4a2714', LEATHER, sm=70), at('#8a6238', PLANK, sm=30)
    zs = np.linspace(FLOOR, RIM, [7, 3, 2][lod]); W = lambda f: (HX - .012 * (1 - f) + .007 * math.sin(math.pi * f), HY - .010 * (1 - f) + .006 * math.sin(math.pi * f))
    rows = [ring(*W((z - FLOOR) / (RIM - FLOOR)), .034, z, nc, ns) for z in zs]; L = along(rows[-1]); n = len(L) - 1
    p.add(grid(rows, wick, True, uv=lambda x, y: (L[round(x * n)] * 24, y * 4.7)))                                  # 24 uv points for a unit: one for each stake of the weave
    inn = [ring(a - .013, b - .013, .024, z, nc, ns) for z in zs[::-1] for a, b in [W((z - FLOOR) / (RIM - FLOOR))]]; p.add(grid(inn, wick, True, uv=lambda x, y: (L[round(x * n)] * 24, 4.7 - y * 4.7)))
    fl = Part(); a, b = W(0); q = ring(a - .013, b - .013, .024, FLOOR + .006, nc); fl.P = list(q); fl.U = [(x[0] * 20, x[1] * 20) for x in q]; fl.F = [tuple(range(len(q)))]; fl.A = [wood]; p.add(fl)
    fl = fl.copy(); fl.move(t=(0, 0, -.006)); p.add(fl.flip())
    p.add(tube(ring(HX - .004, HY - .004, .032, RIM + .004, nc, ns), .0150 if lod < 2 else .016, [10, 6, 4][lod], tan, closed=True, vlen=.012, flat=1.))
    if lod < 2:
        for z0, z1, e, c in ((FLOOR - .004, FLOOR + .030, .0040, dark), (RIM - .034, RIM - .004, .0030, tan)):         # leather round its foot and under the rim
            r = [ring(W((z - FLOOR) / (RIM - FLOOR))[0] + e * k, W((z - FLOOR) / (RIM - FLOOR))[1] + e * k, .036, z, nc, ns) for z, k in ((z0, .2), (z0 + .003, 1), (z1 - .003, 1), (z1, .2))]; p.add(grid(r, c, True, uv=lambda x, y: (L[round(x * n)] * 80, y)))
        for sx in (-1, 1):                    # leather down the corners
            for sy in (-1, 1):
                rr = []
                for z in np.linspace(FLOOR + .02, RIM - .02, 5 if lod == 0 else 2):
                    a, b = W((z - FLOOR) / (RIM - FLOOR)); a += .0032; b += .0032; r = .036; pts = [(sx * a, sy * (b - r - .012), z)] + [(sx * (a - r + r * math.cos(t)), sy * (b - r + r * math.sin(t)), z) for t in np.linspace(0, math.pi / 2, 5 if lod == 0 else 3)] + [(sx * (a - r - .012), sy * b, z)]; rr.append(pts if sx * sy > 0 else pts[::-1])
                p.add(grid(rr, tan, us=8, vs=16))
        for y in (-.075, 0, .075): p.add(box((0, y, FLOOR - .013), (.262, .017, .018), wood, .004, us=20))
        for s in (-1, 1):                     # the holes one climbs in by, bound in leather
            for x, z in ((-.05, FLOOR + .066), (.045, FLOOR + .118)):
                y = -s * (W((z - FLOOR) / (RIM - FLOOR))[1] + .0012); e = [(x + .019 * math.cos(t), y, z + .0115 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 11)[:-1]]; h = Part(); h.P = [np.array(v) for v in (e if s > 0 else e[::-1])]; h.U = [(0, 0)] * 10; h.F = [tuple(range(10))]; h.A = [at('#0d0805', LEATHER, sm=0)]; p.add(h); p.add(tube(e, .0034, 5 if lod == 0 else 3, dark, closed=True))
    if lod == 0:                              # rope handles, and stitches round the rim are the shader's
        for s in (-1, 1):
            for x in (-.085, .085): p.add(tube([(x - .022, s * (HY + .004), RIM - .020), (x - .017, s * (HY + .015), RIM - .036), (x, s * (HY + .019), RIM - .043), (x + .017, s * (HY + .015), RIM - .036), (x + .022, s * (HY + .004), RIM - .020)], .0032, 5, at('#c9b48a', ROPE), vlen=.006))
    return p

FX, FY, FZ = .112, .092, -1.572
def burner(lod):
    p = Part(); st, st2, br, blk = at('#c9ccd2', STEEL, sm=50), at('#8f949c', STEEL, sm=50), at('#c89a4a', BRASS, sm=50), at('#17181b', RUBBER, sm=50); n = [8, 5, 3][lod]
    c = [(FX, FY), (-FX, FY), (-FX, -FY), (FX, -FY)]
    p.add(tube([(x, y, FZ) for x, y in c], .0062, n, st, closed=True, vlen=.05))
    for (x, y) in c:                          # the four posts in their leather sleeves, and the lugs the cables hang in
        b = (math.copysign(HX - .020, x), math.copysign(HY - .020, y), RIM - .01); p.add(tube([b, ((x + b[0]) / 2 * 1.015, (y + b[1]) / 2 * 1.015, (FZ + b[2]) / 2), (x, y, FZ)], [.0098, .0090, .0078], n, at('#7c4a26', LEATHER, .6, sm=60), vlen=.012))
        if lod < 2: p.add(box((x, y, FZ + .008), (.017, .017, .020), st2, .004)); 
        if lod == 0: p.add(tube([(x + .010 * math.cos(t), y, FZ + .028 + .012 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)[:-1]], .0022, 4, st, closed=True))
    if lod < 2:
        for s in (-1, 1): p.add(tube([(-FX, s * .020, FZ), (FX, s * .020, FZ)], .0042, n, st2))
    for s in (-1, 1):
        x = s * .043; p.add(box((x, 0, FZ + .010), (.050, .046, .018), st2, .004 if lod < 2 else 0)) if lod < 2 else None
        prof = [(.0, .012), (.024, .012), (.0265, .018), (.0265, .034), (.0325, .038), (.0335, .044)]; p.add(lathe(prof if lod < 2 else [(.030, .0), (.032, .060)], [18, 9, 5][lod], st, t=(x, 0, FZ + .006)))
        if lod < 2:
            k = [4.0, 3.0][lod]; m = [56, 18][lod]; p.add(tube([(x + .0325 * math.cos(t * k * 2 * math.pi), .0325 * math.sin(t * k * 2 * math.pi), FZ + .046 + .036 * t) for t in np.linspace(0, 1, m)], .0044, [6, 4][lod], at('#d8c8b4', STEEL, .35, sm=70)))
            p.add(lathe([(.030, .084), (.0335, .086), (.0335, .090), (.0295, .090), (.028, .050), (.0, .050)], [18, 9][lod], at('#4a4440', STEEL, .5, sm=40), t=(x, 0, FZ)))
        if lod == 0:                          # the jets inside, the valve with its red handle, the pilot light's little pipe
            for t in np.linspace(0, 2 * math.pi, 9)[:-1]: p.add(lathe([(.0028, 0), (.0024, .010), (0, .010)], 5, br, t=(x + .017 * math.cos(t), .017 * math.sin(t), FZ + .050)))
            p.add(tube([(x, .004, FZ - .002), (x, .004, FZ - .026)], .0036, 6, br), box((x, -.010, FZ - .024), (.010, .038, .006), at('#b3241c', PAINT, sm=30), .002), tube([(x + s * .022, .020, FZ + .012), (x + s * .036, .022, FZ + .030), (x + s * .036, .016, FZ + .058)], .0018, 4, br))
    if lod < 2:                               # hoses down two posts
        for s, col in ((-1, blk), (1, blk)):
            q = [(s * .060, s * -.012, FZ + .004), (s * .085, s * -.050, FZ - .030), (s * .108, s * -.086, FZ - .080), (s * .120, s * -.094, FZ - .17), (s * .120, s * -.088, RIM - .004), (s * .104, s * -.076, RIM - .010)]; q = smooth(q, [16, 7][lod]); p.add(tube(q, .0040, [6, 4][lod], col))
    return p
def smooth(P, n):                             # a round way through some points
    P = [np.array(q, float) for q in P]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []; m = len(P) - 3
    for i in range(n): t = i / (n - 1) * m; k = min(m - 1, int(t)); f = t - k; a, b, c, d = P[k:k + 4]; out.append(.5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out

def gear(lod):
    """bone 0: bottles; 1: sandbags; 2: a lantern; 3: a coil of rope; 4: little flags; 5: a picnic basket and a blanket over the rim. Which of them a balloon has is in its row"""
    p = Part(); rnd = random.Random(4); n = [12, 7, 4][lod]
    if lod < 2:
        for i, (x, y) in enumerate(((.098, .070), (-.098, -.070), (-.098, .070))):
            c = ['#a8231d', '#214f8e', '#c9ccd2'][i]; p.add(lathe([(.027, -.16), (.0285, -.02), (.026, -.006), (.018, .004), (.009, .007), (.009, .018), (.0, .018)], n, at(c, PAINT if i < 2 else STEEL, sm=50), t=(x, y, RIM + .012)))
            if lod == 0: p.add(lathe([(.0165, .003), (.0175, .022), (.0155, .024), (.0150, .004)], n, at('#c9ccd2', STEEL, sm=40), t=(x, y, RIM + .012)))
    if lod < 2:
        for s in (-1, 1):
            for i, x in enumerate((-.092, -.030, .034, .094) if s < 0 else (-.070, .010, .080)):
                h = rnd.uniform(.9, 1.12); z = RIM - .030 - rnd.uniform(0, .012); y = s * (HY + .021); q = Part(); g = lathe([(.0, -.060 * h), (.013, -.058 * h), (.0205, -.047 * h), (.0215, -.032 * h), (.0165, -.014 * h), (.0062, -.004), (.0055, .001), (.0100, .009), (.0, .008)], n, at(['#b49a68', '#a88c5a', '#bda577'][i % 3], CANVAS, .0, sm=70), us=6, vs=6); g.move(rot('z', rnd.uniform(0, 3)) @ np.diag([1, .86, 1])); q.add(g, tube([(0, 0, 0), (0, -s * .010, .022), (0, -s * .016, .040)], .0020, 4, at('#c9b48a', ROPE), vlen=.006)); p.add(q.move(t=(x, y, z)).bone(1))
    if lod < 2:                               # the lantern on its arm
        q = Part(); x, y, z = HX + .030, -.060, RIM - .034; q.add(tube([(HX - .004, y, RIM - .004), (HX + .020, y, RIM + .010), (x, y, RIM + .004), (x, y, z + .024)], .0022, 4, at('#2a2420', IRON)), lathe([(.010, -.020), (.0115, -.018), (.0115, -.014)], n, at('#b98a3c', BRASS), t=(x, y, z)), lathe([(.0085, -.014), (.0098, .0), (.0078, .011)], n, at('#ffd08a', LAMP, .7), t=(x, y, z)), lathe([(.0110, .011), (.0100, .014), (.0045, .021), (.0025, .025), (.0, .025)], n, at('#b98a3c', BRASS), t=(x, y, z))); p.add(q.bone(2))
        q = Part(); y = -(HY + .012)          # rope, coiled and hung up
        for k in range(3 if lod == 0 else 1): q.add(tube([(-.060 + (.024 + .002 * k) * math.cos(t), y - .0045 * k, RIM - .050 + (.031 + .002 * k) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 19 if lod == 0 else 9)[:-1]], .0040 if lod == 0 else .007, 5, at('#cdb98d', ROPE), closed=True, vlen=.008))
        p.add(q.bone(3))
        q = Part(); cols = ['#c8402f', '#e8b23c', '#2f7f8f', '#f1e4c6', '#7a4a90', '#3f8a4a']   # little flags from post to post
        for s in (-1, 1):
            a, b = np.array((-.128, s * -.104, -1.728)), np.array((.128, s * -.104, -1.728)); m = 8; w = [a + (b - a) * t + np.array((0, 0, -.034 * 4 * t * (1 - t))) for t in np.linspace(0, 1, m + 1)]; q.add(tube(w, .0014, 3, at('#c9b48a', ROPE)))
            for i in range(m):
                u, v = w[i] * .9 + w[i + 1] * .1, w[i] * .1 + w[i + 1] * .9; t = Part(); d = (u + v) / 2 + np.array((0, 0, -.026)); t.P = [u, v, d, u + (0, .0008, 0), v + (0, .0008, 0), d + (0, .0008, 0)]; t.U = [(0, 0), (1, 0), (.5, 1)] * 2; A = at(cols[(i + (s > 0) * 2) % 6], CANVAS, 1., sm=0); t.F = [(0, 2, 1), (3, 4, 5)]; t.A = [A, A]; q.add(t)
        p.add(q.bone(4))
        q = Part(); rows = [[(x + .003 * math.sin(k * 2.2 + x * 60), -(HY + e + .0025 * math.sin(x * 95 + k)), z) for x in np.linspace(.028, .092, 9 if lod == 0 else 3)] for k, (e, z) in enumerate(((-.018, RIM + .004), (-.012, RIM + .0185), (.004, RIM + .0205), (.0165, RIM + .012), (.0185, RIM - .012), (.0165, RIM - .040), (.0175, RIM - .072)))]; q.add(grid(rows, at('#b8322c', CANVAS, .5, sm=70), us=5, vs=8)); p.add(q.bone(5))
    return p

# ---------- people: feet at 0, one unit tall, looking along +x. bones: 0 stands, 1 body, 2 head, 3 right upper arm, 4 right forearm, 5 scarf in the wind ----------
SH, EL = (0., -.116, .772), (0., -.128, .612)
def limb(a, b, r0, r1, n, col, m=4): a, b = np.array(a, float), np.array(b, float); return tube([a + (b - a) * t for t in np.linspace(0, 1, m)], [r0 + (r1 - r0) * t for t in np.linspace(0, 1, m)], n, col)
def person(kind, lod):
    p = Part(); n = [14, 8, 5][lod]; f = lod == 0; skin = at(['#c98d68', '#e0ac88', '#8a5638', '#e8b894'][kind], SKIN, sm=80)
    coat, trim = [at('#5a3a22', LEATHER, 0, 1), at('#ffffff', CANVAS, .30, 1, 80), at('#ffffff', CANVAS, .30, 1, 80), at('#ffffff', CANVAS, .30, 1, 80)][kind], [at('#d8c7a4', HAIR, 0, 1, 80), at('#ffffff', CANVAS, .15, 1, 80), at('#e9e2d2', CANVAS, 0, 1, 80), at('#ffffff', CANVAS, .15, 1, 80)][kind]
    coat = coat[:4] + (80,); wx = [1.06, .90, 1.05, .98][kind]
    S = [(.38, .098, .078, 0), (.47, .100, .080, 0), (.54, .092, .072, .002), (.63, .101, .080, .006), (.71, .114, .084, .006), (.765, .116, .076, .002), (.800, .098, .064, -.004), (.826, .060, .050, -.006)]
    if kind == 1: S = [(.38, .118, .100, 0), (.47, .104, .086, 0), (.545, .080, .064, .002), (.63, .093, .078, .010), (.70, .102, .088, .014), (.762, .106, .070, .002), (.798, .088, .058, -.004), (.824, .050, .044, -.006)]
    S = S if lod < 2 else S[::2] + [S[-1]]; ringy = lambda z, a, b, x0: [(x0 + b * math.copysign(abs(math.cos(t)) ** .85, math.cos(t)), a * wx * math.copysign(abs(math.sin(t)) ** .85, math.sin(t)), z) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]]
    p.add(grid([ringy(*s) for s in S], coat, True, us=5, vs=5, cap1=True))
    if lod < 2: p.add(tube([(.052 * math.cos(t) - .002, .056 * wx * math.sin(t), .836 + .010 * math.cos(t + math.pi)) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]], .020 if kind == 0 else .013, 6 if f else 4, trim, closed=True))
    if f and kind in (0, 2):                  # buttons down the front, a pocket
        for z in (.52, .58, .64, .70): p.add(ball((.086 - (.70 - z) * .05, 0, z), .006, 6, at('#d8a24a', BRASS, 0, 1)))
    if f and kind == 2: p.add(grid([[(.087, -.018, .80), (.087, .018, .80)], [(.098, -.024, .72), (.098, .024, .72)], [(.092, -.010, .60), (.092, .010, .60)]], at('#e9e2d2', CANVAS, 0, 1)))
    # the head
    hz = .926; H = Part(); m = [9, 6, 4][lod]; rows = []
    for j in range(m + 1):
        t = math.pi * j / m; z = -math.cos(t); s = math.sin(t); jaw = max(0, -z); rows.append([((.058 - .004 * jaw) * s * math.cos(q) * (1 + .06 * max(0, math.cos(q)) * jaw) + .006 * jaw, .049 * (1 - .16 * jaw * jaw) * s * math.sin(q), .073 * z) for q in np.linspace(0, 2 * math.pi, n + 1)[:-1]])
    H.add(grid(rows, skin, True)); H.add(limb((-.006, 0, -.118), (-.002, 0, -.050), .030, .028, n, skin, 2))
    if f:
        H.add(ball((.061, 0, -.006), (.012, .0085, .013), 6, skin)); H.add(*[ball((-.004, s * .050, -.004), (.012, .006, .017), 6, skin) for s in (-1, 1)])
        H.add(*[ball((.0505, s * .0195, .010), (.006, .0085, .0065), 6, at('#1c120c', HAIR)) for s in (-1, 1)]); H.add(*[box((.0540, s * .020, .0245), (.006, .021, .0055), at(['#3a2415', '#5a3a1c', '#17110d', '#8a5a2a'][kind], HAIR), .001) for s in (-1, 1)]); H.add(box((.052, 0, -.037), (.006, .022, .005), at('#8a4238', SKIN), .001))
    def cap(col, k, back, low, mm=None):      # hair or a cap: a shell round the skull, cut off along a slanting line
        r = []; mm = mm or [6, 4, 3][lod]
        for j in range(mm + 1): r.append([(.058 * k * math.sin(a) * math.cos(q) - back, .050 * k * math.sin(a) * math.sin(q), .073 * k * math.cos(a) + .004) for q in np.linspace(0, 2 * math.pi, n + 1)[:-1] for a in [(low + (1 - math.cos(q)) * .5 * (2.25 - low)) * (1 - j / mm)]])
        return grid(r, col, True)
    hair = at(['#4a2e1a', '#7a3f1c', '#1d1612', '#c08a44'][kind], HAIR, sm=80)
    if kind == 0:                             # the pilot: a leather cap with its flaps, goggles pushed up
        H.add(cap(at('#6a3f20', LEATHER, sm=80), 1.10, .002, 1.12)); H.add(*[ball((-.006, s * .050, -.024), (.020, .010, .036), 8 if f else 5, at('#6a3f20', LEATHER, sm=80)) for s in (-1, 1)] if lod < 2 else [])
        if lod < 2: H.add(*[lathe([(.0, .006), (.013, .006), (.017, .003), (.017, -.006)], 10 if f else 6, at('#3b4a55', GLASS, 0), look_along((.80, 0, .60)), (.046, s * .0195, .046)) for s in (-1, 1)]); H.add(tube([(.0615 * math.cos(t) - .004, .0535 * math.sin(t), .034) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]], .0052, 4, at('#201612', RUBBER), closed=True))
        if f: H.add(tube([(.058, -.024, -.028), (.066, -.010, -.021), (.067, 0, -.022), (.066, .010, -.021), (.058, .024, -.028)], [.002, .0062, .005, .0062, .002], 6, hair))
    if kind == 1:                             # a wide hat with its ribbon, the hair tied behind
        H.add(cap(hair, 1.09, .004, 1.10)); H.add(ball((-.058, 0, -.030), (.026, .030, .034), 8 if lod < 2 else 4, hair)); st = at('#e2c98c', WICKER, .5, sm=60); H.add(lathe([(.112, .040), (.113, .043), (.088, .042), (.060, .046), (.055, .052), (.050, .084), (.038, .093), (.0, .094)], [20, 10, 6][lod], st)); H.add(lathe([(.112, .039), (.086, .038), (.052, .042)][::-1], [20, 10, 6][lod], st)); H.add(lathe([(.0595, .0465), (.0560, .060)], [20, 10, 6][lod], at('#ffffff', CANVAS, .15)))
    if kind == 2:                             # a flat cap, a beard
        H.add(cap(hair, 1.06, .003, 1.02)); H.add(ball((-.004, 0, .052), (.071, .062, .030), n, at('#5b5a56', HAIR, sm=80))); H.add(ball((.058, 0, .040), (.034, .040, .008), n, at('#4c4b48', HAIR, sm=80))); H.add(ball((.024, 0, -.052), (.040, .042, .034), n, hair)) if lod < 2 else None
    if kind == 3:                             # a child with a woollen hat
        H.add(cap(hair, 1.05, .002, 1.02)); H.add(cap(at('#ffffff', CANVAS, .15, sm=80), 1.14, .002, 1.00)); H.add(ball((-.002, 0, .096), .021, 8 if lod < 2 else 4, at('#f3ead8', HAIR, sm=80)))
        if lod < 2: H.add(tube([(.064 * math.cos(t) - .006, .0565 * math.sin(t), .020 - .012 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]], .0095, 5, at('#f3ead8', HAIR, sm=80), closed=True))
    p.add(H.move(t=(.002, 0, hz)).bone(2))
    # the left arm rests on the rim, the right one has its own bones
    A = Part(); hand = lambda c: ball(c, (.022, .015, .013), 7 if f else 4, skin); s0 = np.array((0., .114 * wx, .770)); e0, h0 = (.034, .150 * wx, .640), (.135, .118 * wx, .668); r = [.034, .029, .026, .021]
    A.add(limb(s0, e0, r[0], r[1], n, coat, 3), limb(e0, h0, r[2], r[3], n, coat, 3)); A.add(ball(e0, r[1] * .99, n, coat), ball(s0, r[0] * 1.02, n, coat)) if lod < 2 else None; A.add(hand((h0[0] + .018, h0[1], h0[2]))); p.add(A.bone(1))
    B = Part(); s, e = np.array(SH), np.array(EL); s[1] *= wx; e[1] *= wx; B.add(limb(s, e, r[0], r[1], n, coat, 3)); B.add(ball(s, r[0] * 1.02, n, coat)) if lod < 2 else None; p.add(B.bone(3))
    C = Part(); h = e + (0, 0, -.140); C.add(ball(e, r[1] * .99, n, coat)) if lod < 2 else None; C.add(limb(e, h, r[2], r[3], n, coat, 3)); C.add(ball(h + (0, 0, -.024), (.013, .018, .026), 7 if f else 4, skin)); C.add(limb(h + (.008, 0, -.018), h + (.022, 0, -.032), .006, .005, 5, skin, 2)) if f else None; p.add(C.bone(4))
    if kind in (1, 3) and lod < 2:            # the scarf's end
        q = grid([[(-.045 - .20 * t + w[0], .03 + w[1], .825 - .03 * t + w[2]) for w in ((0, 0, .016), (.002, .004, 0), (0, 0, -.016))] for t in np.linspace(0, 1, 7 if f else 3)], at('#ffffff', CANVAS, .15, 1, 80)); b = q.copy().flip(); b.move(t=(0, .002, 0)); p.add(q.bone(5), b.bone(5)); q2 = q.copy().move(t=(.004, -.035, -.012)); b2 = b.copy().move(t=(.004, -.035, -.012)); p.add(q2, b2)
    return p
def dog(lod):
    """a dog with its paws on the rim; its feet at 0, as tall as somebody with .72"""
    p = Part(); n = [12, 7, 4][lod]; fur, dark, nose = at('#c9a26a', HAIR, 0, 1, 80), at('#5a3a20', HAIR, 0, 2, 80), at('#120c0a', LEATHER, 0, 2, 80)
    p.add(tube([(-.06, 0, .36), (-.02, 0, .52), (.03, 0, .62), (.050, 0, .70), (.062, 0, .765)], [.085, .080, .064, .050, .044], n, fur)); p.add(ball((.062, 0, .63), (.030, .040, .050), n, at('#f1e6d2', HAIR, 0, 1, 80)))
    for s in (-1, 1): p.add(tube([(.03, s * .050, .60), (.075, s * .054, .66), (.135, s * .052, .672)], [.024, .019, .018], n, fur), ball((.146, s * .052, .672), (.021, .017, .014), n, at('#f1e6d2', HAIR, 0, 1, 80)))
    H = Part(); H.add(ball((0, 0, 0), (.056, .050, .050), n, fur[:3] + (2, 80)), tube([(.030, 0, -.010), (.070, 0, -.016), (.098, 0, -.018)], [.034, .026, .020], n, at('#f1e6d2', HAIR, 0, 2, 80)), ball((.113, 0, -.008), (.010, .012, .009), 7, nose))
    for s in (-1, 1):
        H.add(tube([(-.010, s * .040, .034), (-.014, s * .062, .020), (-.010, s * .068, -.020), (-.004, s * .064, -.046)], [.012, .020, .022, .008], n, dark, flat=.45))
        if lod == 0: H.add(ball((.046, s * .024, .014), (.006, .008, .008), 6, nose))
    if lod == 0: H.add(grid([[(.092, -.010, -.034), (.092, .010, -.034)], [(.106, -.010, -.050), (.106, .010, -.050)], [(.108, -.006, -.064), (.108, .006, -.064)]], at('#d8707a', SKIN, 0, 2)))
    p.add(H.move(t=(.072, 0, .770)).bone(2)); p.add(tube([(.050 * math.cos(t) + .044, .048 * math.sin(t), .700 + .012 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]], .009, 4, at('#b8322c', LEATHER, 0, 1), closed=True))
    return p
