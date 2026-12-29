"""What makes the houses of Crown Street houses: doors one could knock at, roofs, kerbs and rails that follow the ground, and the way the street goes on beyond the bridge."""
import numpy as np, math
from kit import V, SIZE
import lane; from lane import pi, wall, sash, glass, lamp, lantern, house, upstairs, cable, pipe, IRON, STONE, BRASS, STEEL, DARK, WHITE, OAK, WALN, WARM, BULB, PIC, FL, G1, G2, road_z
SLATE = (.16, .17, .19); POT = (.52, .22, .12)
# ---------------------------------------------------------------- where the tram runs
TY, BX, BR = -14.55, 33.0, 7.6   # its line, where it bends south, how wide
def side(c, p, q): a, b = p - c, q - c; return a[0] * b[1] - a[1] * b[0]   # which side of c-p the point q lies on, in the plane
def track(x, y):
    """how far a place is from the middle of the line"""
    if x <= BX: return abs(y - TY)
    cy = TY - BR
    if y < cy: return abs(x - (BX + BR))
    return abs(math.hypot(x - BX, y - cy) - BR)
def railpath(x0, o):   # one rail, o beside the middle
    P = [(x, TY + o) for x in np.linspace(x0, BX, 24)]; r = BR + o; P += [(BX + r * math.sin(t), TY - BR + r * math.cos(t)) for t in np.linspace(0, pi / 2, 26)[1:]]; return P + [(BX + r, y) for y in np.linspace(TY - BR, -37, 12)[1:]]
def rails(K, x0, z=-.017):
    for o in (-.72, .72):
        P = railpath(x0, o); s = 1 if o > 0 else -1; K.sweep(P, [(-.030, z - .02), (-.030, z - .003), (-.024, z), (.024, z), (.030, z - .003), (.030, z - .02)], 'steel', (.42, .41, .40), .22, closed=False); K.sweep(P, [(s * .030, z - .010), (s * .066, z - .010)] if s > 0 else [(s * .066, z - .010), (s * .030, z - .010)], 'metal', (.030, .029, .028), closed=False); K.sweep(P, [(s * .066, z - .02), (s * .066, z - .002), (s * .080, z - .002), (s * .080, z - .02)] if s > 0 else [(s * .080, z - .02), (s * .080, z - .002), (s * .066, z - .002), (s * .066, z - .02)], 'steel', (.30, .29, .28), .34, closed=False)
def fillet(P, r, n=8):   # a line whose corners are quarter circles
    P = [V(*p) for p in P]; Q = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        d0, d1 = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b); t = r / math.tan(math.acos(np.clip(np.dot(d0, d1), -1, 1)) / 2); m = b + (d0 + d1) / np.linalg.norm(d0 + d1) * math.hypot(r, t); a0 = b + d0 * t; a1 = b + d1 * t; u, w = a0 - m, a1 - m; an = math.acos(np.clip(np.dot(u, w) / r / r, -1, 1)); [Q.append((math.sin((1 - q) * an) * u + math.sin(q * an) * w) / math.sin(an) + m) for q in np.linspace(0, 1, n + 1)]
    return np.array(Q + [P[-1]])
def kerb(K, P, side=1, top=.105, r=.55, l=.95):
    """stones laid end to end along a line, their faces towards the road (to its right when side is 1)"""
    P = fillet(P, r) if len(P) > 2 else np.array(P, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = max(1, round(L[-1] / l)); T = np.linspace(0, L[-1], n + 1); T[1:-1] += K.Q.uniform(-.08, .08, n - 1) * min(1, L[-1] / n)
    for a, b in zip(T, T[1:]):
        t = np.unique(np.concatenate([[a + .003, b - .003], L[(L > a + .02) & (L < b - .02)]])); q = np.stack([np.interp(t, L, P[:, i]) for i in (0, 1)], 1); z = top + K.Q.normal(0, .0022); q = q if len(q) > 2 else np.array([q[0], (q[0] + q[1]) / 2, q[1]]); K.sweep(q, [(-.17, -.14), (0, -.14), (0, z - .020), (-.006, z - .006), (-.020, z), (-.17, z)], 'plaster', tuple(np.array((.56, .56, .57)) * K.Q.uniform(.88, 1.10)), side=side)
def flat(K, x0, x1, y0, y1, nx, ny, h, wet, mat, plane, keep=None):
    """a piece of ground: h how high, wet how much water stands (.5: up to the middle of the stones)"""
    id_ = K.plane(plane); X, Y = np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1); g = 'road' if mat == 'setts' else 'pave'; was = K.group; K.group = g; M = 1 if mat == 'setts' else 2
    Hh = [[h(x, y) for y in Y] for x in X]; Ww = [[wet(x, y) for y in Y] for x in X]
    for i in range(nx):
        for j in range(ny):
            if keep and not keep((X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2): continue
            I = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; q = np.array([(X[a], Y[b]) for a, b in I]); K.F.append((np.array([(X[a], Y[b], Hh[a][b]) for a, b in I]) @ np.eye(3), np.repeat(V(0, 0, 1)[None], 4, 0), q / SIZE[mat], [(.5, .5, .5, float(np.clip(Ww[a][b], 0, 1))) for a, b in I], M, False, g, 1., (id_, q)))
    K.group = was
def pocket(K, corner, mid, h, wet, mat, plane, r=.50):
    """the ground between a corner and the round kerb that cuts it; mid: the middle of the kerb's quarter circle, r: how far from there the ground reaches"""
    c, m = V(*corner), V(*mid); a0 = math.atan2(0, c[0] - m[0]); a1 = math.atan2(c[1] - m[1], 0); d = (a1 - a0 + pi) % (2 * pi) - pi; P = [m + r * V(math.cos(a0 + d * t), math.sin(a0 + d * t)) for t in np.linspace(0, 1, 9)]; P = [V(c[0], m[1])] + P + [V(m[0], c[1])]; id_ = K.plane(plane); g = 'road' if mat == 'setts' else 'pave'
    for p, q in zip(P, P[1:]):
        T = [c, p, q]; T = T if side(c, p, q) > 0 else [c, q, p]
        if abs(side(c, p, q)) < 1e-6: continue
        u = np.array(T); K.F.append((np.array([(x, y, h(x, y) + (.0015 if g == 'pave' else 0)) for x, y in T]), np.repeat(V(0, 0, 1)[None], 3, 0), u / SIZE[mat], [(.5, .5, .5, float(np.clip(wet(x, y), 0, 1))) for x, y in T], 1 if g == 'road' else 2, False, g, 1., (id_, u)))
def wedge(K, mid, r, h, wet, mat, plane, n=12, m=5):   # and a quarter of a round place, inside such a kerb
    c = V(*mid); id_ = K.plane(plane)
    for i in range(n):
        for j in range(m):
            q = [c + r * a / m * V(math.cos(pi / 2 * b / n), math.sin(pi / 2 * b / n)) for a, b in ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))]; q = q if j else q[1:] if 0 else [q[0], q[1], q[2]]; u = np.array(q); K.F.append((np.array([(x, y, h(x, y)) for x, y in q]), np.repeat(V(0, 0, 1)[None], len(q), 0), u / SIZE[mat], [(.5, .5, .5, float(np.clip(wet(x, y), 0, 1))) for x, y in q], 2, False, 'pave', 1., (id_, u)))
# ---------------------------------------------------------------- a front door
def door(K, u0, u1, z1, col, z0=.215, lights=0, fan=True, num=None, hinge=1, lint=True, hall=(.52, .34, .20)):
    """in an opening u0 .. u1 up to z1: a frame, a leaf with panels, what one opens and knocks with, a light over it from the hall, a stone to step on. lights: how many of its upper panels are glass"""
    v = -.15; F = tuple(np.array(col) * .82); B = lambda *q, c=col, e=.006, m='paint': K.box(*q, m, c, e=e); zt = z1 - .36 if fan else z1; [B(a, b, v - .06, v + .05, z0, z1, c=F, e=.008) for a, b in ((u0, u0 + .065), (u1 - .065, u1))]; B(u0, u1, v - .06, v + .05, z1 - .055, z1, c=F, e=.008); a, b = u0 + .068, u1 - .068
    if fan:
        B(u0, u1, v - .06, v + .06, zt, zt + .065, c=F, e=.010); m = (a + b) / 2; [B(m + x * (b - a) / 6 - .008, m + x * (b - a) / 6 + .008, v - .02, v + .02, zt + .06, z1 - .05, c=F, e=.003) for x in (-1, 1)]; glass(K, a, b, v, zt + .06, z1 - .05, .5)
        ra, rb, e = u0 - .15, u1 + .15, -2.4; q = K.quad; q((ra, e, z0), (rb, e, z0), (rb, e, z1 + .25), (ra, e, z1 + .25), 'plain', hall, .7, n=(0, 1, 0)); q((ra, -.25, z0), (ra, e, z0), (ra, e, z1 + .25), (ra, -.25, z1 + .25), 'plain', hall, .7, n=(1, 0, 0)); q((rb, -.25, z0), (rb, e, z0), (rb, e, z1 + .25), (rb, -.25, z1 + .25), 'plain', hall, .7, n=(-1, 0, 0)); q((ra, -.25, z1 + .25), (rb, -.25, z1 + .25), (rb, e, z1 + .25), (ra, e, z1 + .25), 'plain', (.62, .56, .46), .8, n=(0, 0, -1)); q((ra, -.25, z0), (rb, -.25, z0), (rb, e, z0), (ra, e, z0), 'wood', (.5, .4, .3), n=(0, 0, 1))
        __import__('rooms').stripes(K, ra, rb, 1.8, z1 + .25, tuple(np.array(hall) * .72), w=.05, gap=.07, bk=e, v=-.25)
        K.turn(m, -1.2, z1 - .02, [(0, -.10), (.055, -.085), (.095, -.035), (.10, .01), (.08, .06), (.04, .085)], 'glow', (1, .72, .44), .45, n=24); K.tube([(m, -1.2, z1 + .06), (m, -1.2, z1 + .25)], .005, 'steel', BRASS, .3, n=6); lamp(K, m, -1.2, z1 - .03, (1, .66, .36), 11, .09)
    # the leaf
    zb, y0, y1 = z0 + .012, v - .022, v + .020; s = .105; [B(p, q, y0, y1, zb, zt - .004) for p, q in ((a, a + s), (b - s, b))]; H = zt - zb; R = [zb, zb + .20, zb + H * .40, zb + H * .40 + .15, zb + H * .74, zb + H * .74 + .09, zt - .13, zt - .004]
    for p, q in zip(R[::2], R[1::2]): B(a + s - .001, b - s + .001, y0, y1, p, q)
    m = (a + b) / 2; B(m - .042, m + .042, y0, y1, zb + .1, zt - .1)
    for k, (p, q) in enumerate(zip(R[1::2], R[2::2])):
        for c, d in ((a + s, m - .042), (m + .042, b - s)):
            if k >= 3 - lights and lights: glass(K, c, d, v, p, q, .6); [B(x, x + .010, y0 + .008, y1 - .006, p, q, e=.003) for x in (c, d - .010)]
            else: B(c - .002, d + .002, v - .016, v - .004, p - .002, q + .002, e=0); B(c + .022, d - .022, v - .006, v + .010, p + .022, q - .022, e=.013)
    h = b - s * .5 if hinge > 0 else a + s * .5; g = a if hinge > 0 else b; [K.turn(g + (.004 if hinge > 0 else -.004), y1 + .006, z, [(.007, 0), (.007, .10)], 'steel', BRASS, .4, n=8, fine=False) for z in (zb + .22, zb + H * .5, zb + H * .82)]
    K.turn(h, y1, zb + .97, [(.034, 0), (.034, .006), (.012, .012), (.011, .032), (.024, .042), (.030, .058), (.024, .072), (0, .077)], 'steel', BRASS, .22, n=26, way='v'); K.box(h - .015, h + .015, y1, y1 + .005, zb + 1.10, zb + 1.18, 'steel', BRASS, .35, e=.002); K.box(m - .125, m + .125, y1, y1 + .008, zb + H * .40 + .045, zb + H * .40 + .110, 'steel', BRASS, .32, e=.003); K.box(m - .10, m + .10, y1 + .007, y1 + .012, zb + H * .40 + .064, zb + H * .40 + .092, 'steel', tuple(np.array(BRASS) * .8), .36, e=.002); K.box(a + .02, b - .02, y1, y1 + .005, zb + .015, zb + .17, 'steel', BRASS, .40, e=.002)
    K.tube([(m, y1 + .004, zb + H * .74 + .055), (m, y1 + .045, zb + H * .74 + .05), (m, y1 + .05, zb + H * .74 - .05), (m, y1 + .012, zb + H * .74 - .075)], .010, 'steel', BRASS, .26, n=9, round_=4) if not lights else None
    if num is not None: x = u1 + .20 if hinge > 0 else u0 - .20; K.box(x - .078, x + .078, .0, .010, 1.86, 1.985, 'plain', (.05, .07, .13), .3, e=.004); K.pic([(x - .070, .0112, 1.868), (x + .070, .0112, 1.868), (x + .070, .0112, 1.977), (x - .070, .0112, 1.977)], PIC[num], 0.)
    K.box(u0 - .16, u1 + .16, -.22, .36, -.14, z0, 'plaster', STONE, e=.018); K.box(u0, u1, v - .08, v + .10, z0 - .01, z0 + .016, 'plaster', tuple(np.array(STONE) * .8), e=.008)
    if lint: K.box(u0 - .14, u1 + .14, -.03, .035, z1, z1 + .235, 'plaster', STONE, e=.016)
# ---------------------------------------------------------------- above the cornice
def chimney(K, u, v, z0, z1, w=.95, d=.52, n=3, col=(.46, .38, .34)):
    K.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, z0, z1, 'brick', col, e=.012); K.box(u - w / 2 - .05, u + w / 2 + .05, v - d / 2 - .05, v + d / 2 + .05, z1 - .30, z1 - .20, 'brick', col, e=.012); K.box(u - w / 2 - .09, u + w / 2 + .09, v - d / 2 - .09, v + d / 2 + .09, z1 - .02, z1 + .08, 'plaster', STONE, e=.02)
    for i in range(n): x = u - w / 2 + w * (i + .5) / n; h = K.Q.uniform(.36, .62); K.turn(x, v, z1 + .06, [(.115, 0), (.105, .06), (.092, h - .08), (.112, h - .05), (.112, h), (.085, h), (.08, h - .2)], 'plaster', tuple(np.array(POT) * K.Q.uniform(.7, 1.15)), n=16, fine=False)
def aerial(K, u, v, z, h=1.7):
    K.tube([(u, v, z), (u, v, z + h)], .016, 'metal', (.20, .20, .21), n=6); K.tube([(u - .55, v, z + h - .08), (u + .62, v, z + h - .02)], .011, 'metal', (.24, .24, .25), n=5); [K.tube([(u + x, v - l, z + h - .05 + x * .05), (u + x, v + l, z + h - .05 + x * .05)], .007, 'metal', (.24, .24, .25), n=5) for x, l in ((-.5, .40), (-.28, .34), (-.05, .30), (.18, .27), (.38, .24), (.56, .21))]
def roof(K, a, b, kind, mat, col, top=10.75):
    """what a house wears: 'flat' a parapet, 'slate' a steep roof with windows in it, 'gable' a front that goes up in a curve"""
    Q = K.Q; w = b - a
    if kind == 'slate':
        z0, z1, lean = top + .34, top + 2.85, .75; K.quad((a, -.04, z0), (b, -.04, z0), (b, -.04 - lean, z1), (a, -.04 - lean, z1), 'slab', SLATE, n=(0, 1, .3), uv=np.array([(a, 0), (b, 0), (b, 2.6), (a, 2.6)]) / 1.05); K.box(a, b, -.04 - lean - .12, -.04 - lean + .05, z1 - .04, z1 + .07, 'metal', (.30, .32, .34), e=.02); K.quad((a, -.8, z1 + .06), (b, -.8, z1 + .06), (b, -3.2, z1 + .5), (a, -3.2, z1 + .5), 'slab', SLATE, n=(0, 0, 1)); [K.face([(x, -.04, z0), (x, -.04 - lean, z1), (x, -3.2, z1 + .4), (x, -3.2, z0)], mat, col, n=(s, 0, 0), big=False) for x, s in ((a, -1), (b, 1))]
        for j, z in enumerate(np.arange(z0 + .16, z1, .235)): y = -.04 - lean * (z - z0) / (z1 - z0); K.box(a, b, y - .01, y + .012, z - .006, z + .006, 'slab', tuple(np.array(SLATE) * .8), e=.003)   # course over course
        n = max(1, round(w / 2.5))
        for i in range(n):   # dormers, one of them lit
            u = a + w * (i + .5) / n; c, d = z0 + .52, z0 + 1.74; lit = Q.random() < .5; [K.box(*q, -.80, .02, c - .10, d + .05, 'paint', (.50, .48, .42), e=.01) for q in ((u - .52, u - .42), (u + .42, u + .52))]; K.box(u - .60, u + .60, -.85, .10, d + .04, d + .14, 'metal', (.30, .32, .34), e=.02); K.box(u - .52, u + .52, -.05, .06, c - .14, c - .02, 'plaster', STONE, e=.014); sash(K, u - .42, u + .42, c, d, (.50, .48, .42), v=-.04, bars=1, stone=False); K.quad((u - .42, -.5, c), (u + .42, -.5, c), (u + .42, -.5, d), (u - .42, -.5, d), *(('plain', (.50, .33, .18), .8) if lit else ('plain', (.05, .055, .07), .8)), n=(0, 1, 0)); lamp(K, u + .1, -.35, d - .25, (1, .64, .34), 3.2, .05) if lit else None; [lane.curtain(K, p, q, -.18, c, d, (.50, .44, .34), folds=3, amp=.025, seed=u + p) for p, q in ((u - .42, u - .22), (u + .22, u + .42))]
        [chimney(K, x, -1.0, z1 - 1.4, z1 + 1.1, col=col if mat == 'brick' else (.46, .38, .34)) for x in (a + .62,) + ((b - .7,) if w > 7 else ())]; aerial(K, a + w * .55, -1.1, z1)
    elif kind == 'gable':
        m = (a + b) / 2; g = lambda t: top + .33 + [1.05, 1.05, 1.9, 1.9, 2.7, 3.1, 3.2][min(6, int(t * 6.999))]; n = 40; hw = min(w / 2, 3.1); Z = lambda x: (lambda t: top + .33 + (.85 + .75 * min(1, max(0, (t - .25) / .15)) ** .5 + 1.15 * max(0, (t - .42) / .58) ** .7))(1 - abs(x - m) / hw) if abs(x - m) < hw else top + .95
        X = np.linspace(m - hw, m + hw, n + 1); K.box(a, b, -.25, .03, top + .33, top + .95, mat, col, e=.01); id_ = K.plane((*np.round(K.B[1], 3), round(float((K.O + .034 * K.B[1]) @ K.B[1]), 3)))
        for p, q in zip(X, X[1:]): K.face([(p, .034, top + .33), (q, .034, top + .33), (q, .034, Z(q)), (p, .034, Z(p))], mat, col, n=(0, 1, 0), big=False, ch=(id_, [(x, z) for x, z in ((p, top + .33), (q, top + .33), (q, Z(q)), (p, Z(p)))])); K.face([(p, -.25, top + .33), (q, -.25, top + .33), (q, -.25, Z(q)), (p, -.25, Z(p))], mat, col, n=(0, -1, 0), big=False)
        P = [(x, Z(x)) for x in X]; f = lambda s, o: lambda x, y: (lambda i: (P[i][0], s + (o - s) * y, P[i][1] + .075))(int(round(x * n))); K.grid(f(-.31, .12), n, 1, 'plaster', STONE, flip=False); [K.grid(lambda x, y: (lambda i: (P[i][0], v, P[i][1] - .06 + .135 * y))(int(round(x * n))), n, 1, 'plaster', STONE, flip=fl) for v, fl in ((.12, True), (-.31, False))]; K.grid(lambda x, y: (lambda i: (P[i][0], .034 + .086 * y, P[i][1] - .06))(int(round(x * n))), n, 1, 'plaster', STONE, flip=True)
        K.turn(m, .034, top + 2.0, [(.42, .0), (.42, .06), (.31, .075), (.30, .01)][::-1] if 0 else [(.42, 0), (.42, .06), (.31, .075), (.30, .01)], 'plaster', STONE, n=40, way='v'); K.face([(m + .30 * math.cos(t), .020, top + 2.0 + .30 * math.sin(t)) for t in np.linspace(0, 2 * pi, 33)[:-1]], 'glow', (1, .60, .28), .012, n=(0, 1, 0), big=False); [K.box(m - .30 if s else m - .012, m + .30 if s else m + .012, .022, .045, top + 2.0 - (.012 if s else .30), top + 2.0 + (.012 if s else .30), 'paint', (.10, .12, .12), e=.004) for s in (0, 1)]
        K.box(a, b, -4, -.25, top + .2, top + .5, 'slab', SLATE, e=0); chimney(K, a + .55, -.75, top + .3, top + 3.2, col=col if mat == 'brick' else (.46, .38, .34)); aerial(K, b - .9, -1.0, top + .5, 2.6)
    else:
        K.box(a, b, -.25, .03, top + .33, top + .95, mat, col, e=.01); K.box(a - .02, b + .02, -.30, .08, top + .95, top + 1.05, 'plaster', STONE, e=.015); K.box(a, b, -4., -.25, top + .2, top + .5, 'slab', SLATE, e=0); r = Q.random()
        chimney(K, a + .70, -.62, top + .4, top + 2.5 + r * .7, n=2 + int(r * 2.9), w=.72 + r * .4, col=col if mat == 'brick' else (.46, .38, .34))
        if w > 6.4: chimney(K, b - 1.1, -.85, top + .4, top + 2.2 + (1 - r) * .8, n=2, w=.7, col=col if mat == 'brick' else (.46, .38, .34))
        if r > .45: u = a + w * .56; K.turn(u, -1.6, top + 1.55, [(.72, 0), (.72, 1.35), (.76, 1.36), (.70, 1.45), (0, 1.95)], 'wood', (.40, .30, .22), n=30); [K.turn(u, -1.6, top + 1.55 + q, [(.728, 0), (.736, .01), (.736, .05), (.728, .06)], 'metal', IRON, n=30) for q in (.1, .62, 1.18)]; [K.tube([(u + .5 * x, -1.6 + .5 * y, top + .4), (u + .42 * x, -1.6 + .42 * y, top + 1.56)], .045, 'wood', (.32, .24, .18), n=6) for x in (-1, 1) for y in (-1, 1)]
        else: aerial(K, a + w * .5, -.8, top + .5, 2.0 + r)
# ---------------------------------------------------------------- what goes with the ends of the line
def buffer(K, x):   # where the rails stop: old beams, a red lamp
    y = TY; [K.box(x - .16, x + .06, y + s * .72 - .09, y + s * .72 + .09, -.12, .92, 'wood', (.34, .26, .19), e=.02) for s in (-1, 1)]; [K.tube([(x - .72, y + s * .72, .02), (x - .10, y + s * .72, .74)], .045, 'metal', IRON, n=8) for s in (-1, 1)]; K.box(x - .02, x + .20, y - 1.12, y + 1.12, .52, .84, 'wood', (.50, .07, .05), e=.03, long=1); [K.box(x + .201, x + .205, y + q - .14, y + q + .14, .53, .83, 'plain', (.74, .70, .62), .5, e=0) for q in (-.80, 0, .80)]; [K.turn(x + .20, y + s * .72, .68, [(.17, 0), (.17, .05), (.15, .07), (0, .08)], 'metal', (.10, .10, .10), n=30, way='u') for s in (-1, 1)]
    K.tube([(x - .05, y, .84), (x - .05, y, 1.05)], .02, 'metal', IRON, n=8); K.box(x - .13, x + .03, y - .08, y + .08, 1.05, 1.27, 'metal', IRON, e=.012); K.turn(x + .03, y, 1.16, [(.062, 0), (.062, .018), (.05, .022)], 'steel', BRASS, .3, n=22, way='u'); K.turn(x + .03, y, 1.16, [(.052, .012), (.036, .026), (0, .032)], 'glow', (1, .035, .012), .10, n=22, way='u', fine=False); K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); lane.LAMPS.append(dict(p=[x + .16, y, 1.16], c=[1, .07, .03], w=3., r=.05, d=None, cone=None))
def column(K, x, y, cells):   # a round pillar for posters
    r = .56; K.turn(x, y, .08, [(r + .10, 0), (r + .10, .12), (r + .03, .20), (r, .26), (r, 2.72), (r + .04, 2.74), (r + .16, 2.86), (r + .16, 2.94), (r - .02, 3.02), (r * .62, 3.22), (r * .2, 3.36), (.05, 3.40), (.05, 3.46), (.08, 3.52), (0, 3.62)], 'plaster', (.30, .36, .32), n=52); n = 9; a0 = .3
    for i, (c, w, h, z) in enumerate(cells):
        x0, y0, x1, y1 = PIC[c]; da = w / r; rr = r + .0025 + .0010 * (i % 3); id_ = K.chart()
        for j in range(n): t0, t1 = a0 - da * j / n, a0 - da * (j + 1) / n; p, q = [(x + rr * math.cos(t), y + rr * math.sin(t)) for t in (t0, t1)]; K.pic([(*q, z), (*p, z), (*p, z + h), (*q, z + h)][::1] if 0 else [(*q, z), (*p, z), (*p, z + h), (*q, z + h)], (x1 - (x1 - x0) * (n - 1 - j + 1) / n if 0 else x0 + (x1 - x0) * (n - 1 - j) / n, y0, x0 + (x1 - x0) * (n - j) / n, y1), n=(math.cos((t0 + t1) / 2), math.sin((t0 + t1) / 2), 0), ch=(id_, [((j + 1) * w / n, 0), (j * w / n, 0), (j * w / n, h), ((j + 1) * w / n, h)]))
        a0 -= da + .05
def beyond(K, X1, YS, YNF):
    """east of the bridge: the line bends south between two corners; houses go on, a lamp, windows, the far end of the side street"""
    B1, B2, B3 = (.42, .37, .34), (.50, .45, .38), (.37, .35, .36); R = K.R; xb = X1 + .72
    # north side
    K.at((X1 + .6, YNF, 0), (1, 0, 0), (0, -1, 0)); a, b = 0., 9.2; wall(K, a, b, -.15, FL[1] - .32, [(1.0, 2.0, .215, 2.62), (3.3, 4.5, 1.0, 2.7), (6.0, 7.2, 1.0, 2.7)], 'brick', B1); door(K, 1.0, 2.0, 2.62, (.10, .16, .26), num='h5', hinge=-1); [(sash(K, u, u + 1.2, 1.0, 2.7, (.55, .53, .47), bars=1), upstairs(K, u, u + 1.2, 1.0, 2.7, k, .1, 3.4)) for u, k in ((3.3, 'drawn:3'), (6.0, 'lampa'))]; lantern(K, 2.62, 3.0, v=.5, W=46); house(K, a, b, [(b * q, 1.15, 1.75) for q in (.14, .38, .62, .86)], 'brick', B1, ['dark:4', 'drawn:0', 'far:9', 'dark:11', 'drawn:5', 'dark:14', 'dark:20', 'far:3'], winc=(.50, .48, .42), roof='slate'); pipe(K, .12, .1, 10.6)
    a, b = 9.2, 18.4; wall(K, a, b, -.15, FL[1] - .32, [(a + 6.6, a + 7.6, .215, 2.62), (a + 1.2, a + 2.4, 1.0, 2.7), (a + 3.9, a + 5.1, 1.0, 2.7)], 'plaster', B2); door(K, a + 6.6, a + 7.6, 2.62, (.34, .09, .06), num='h6'); [(sash(K, u, u + 1.2, 1.0, 2.7, (.20, .22, .20), bars=1), upstairs(K, u, u + 1.2, 1.0, 2.7, k, .1, 3.4)) for u, k in ((a + 1.2, 'dark:9'), (a + 3.9, 'drawn:1'))]; house(K, a, b, [(a + 9.2 * q, 1.15, 1.75) for q in (.14, .38, .62, .86)], 'plaster', B2, ['far:4', 'dark:2', 'dark:7', 'drawn:2', 'dark:18', 'far:12', 'dark:9', 'dark:23'], winc=(.30, .32, .30), roof='gable')
    # the corner house on the south side: a cafe long shut, its other front looks down the side street
    xc = BX + BR - 3.55; K.at((xc, YS, 0), (-1, 0, 0), (0, 1, 0)); L = xc - X1 - .6; w = L; wall(K, 0, w, -.15, FL[1] - .32, [(1.2, 2.5, .95, 2.75), (3.6, 4.9, .95, 2.75), (6.2, 7.2, .215, 2.62)], 'brick', B3); [(sash(K, u, u + 1.3, .95, 2.75, (.44, .12, .10), bars=1), upstairs(K, u, u + 1.3, .95, 2.75, k, .1, 3.4)) for u, k in ((1.2, 'blind'), (3.6, 'far:2'))]; door(K, 6.2, 7.2, 2.62, (.05, .16, .12), num='h7'); lantern(K, 5.55, 3.0, v=.5, W=46); house(K, 0, w, [(w * q, 1.15, 1.75) for q in (.17, .5, .83)], 'brick', B3, ['dark:6', 'drawn:4', 'dark:13', 'far:1', 'dark:17', 'dark:1'], winc=(.46, .44, .40), roof='flat')
    K.at((xc, YS - 14.5, 0), (0, 1, 0), (1, 0, 0)); wall(K, 0, 14.5, -.15, FL[1] - .32, [(2.0, 3.2, 1.0, 2.7), (6.4, 7.6, 1.0, 2.7), (10.8, 12.0, 1.0, 2.7)], 'brick', B3); [(sash(K, u, u + 1.2, 1.0, 2.7, (.44, .42, .38), bars=1), upstairs(K, u, u + 1.2, 1.0, 2.7, k, .1, 3.4)) for u, k in ((2.0, 'dark:3'), (6.4, 'drawn:0'), (10.8, 'drawn:4'))]; house(K, 0, 14.5, [(u, 1.15, 1.75) for u in (2.6, 7.0, 11.4)], 'brick', B3, ['drawn:2', 'dark:5', 'dark:12', 'dark:22', 'far:7', 'dark:19'], winc=(.46, .44, .40), roof='flat')
    # across the end, and down the side street
    xe = X1 + 19.0; K.at((xe, YNF + .4, 0), (0, -1, 0), (-1, 0, 0)); W = 27.5; H = [(2.0, 3.2, 1.0, 2.7), (5.0, 6.0, .215, 2.62), (7.8, 9.0, 1.0, 2.7), (12.2, 13.4, 1.0, 2.7), (15.2, 16.2, .215, 2.62), (18.2, 19.4, 1.0, 2.7), (22.6, 23.8, 1.0, 2.7)]; wall(K, 0, 10.6, -.15, FL[1] - .32, H[:3], 'brick', (.44, .40, .38)); wall(K, 10.6, W, -.15, FL[1] - .32, H[3:], 'plaster', (.46, .44, .38)); door(K, 5.0, 6.0, 2.62, (.08, .09, .10), num='h1'); door(K, 15.2, 16.2, 2.62, (.16, .22, .10), num='h2', hinge=-1); [(sash(K, u, u + 1.2, 1.0, 2.7, (.44, .42, .38), bars=1), upstairs(K, u, u + 1.2, 1.0, 2.7, k, .1, 3.4)) for u, k in ((2.0, 'drawn:5'), (7.8, 'far:10'), (12.2, 'dark:8'), (18.2, 'drawn:1'), (22.6, 'dark:10'))]; lantern(K, 6.6, 3.0, v=.55, W=60); lantern(K, 14.6, 3.0, v=.55, W=52)
    house(K, 0, 10.6, [(u, 1.15, 1.75) for u in (1.6, 4.1, 6.6, 9.1)], 'brick', (.44, .40, .38), ['drawn:5', 'dark:6', 'far:17', 'dark:17', 'dark:24', 'dark:26', 'drawn:1', 'dark:29'], winc=(.40, .38, .34), roof='gable'); house(K, 10.6, W, [(u, 1.15, 1.75) for u in (12.8, 16.4, 20.0, 23.6)], 'plaster', (.46, .44, .38), ['dark:2', 'drawn:3', 'dark:5', 'far:6', 'far:13', 'dark:7', 'drawn:0', 'dark:1'], winc=(.40, .38, .34), roof='slate')
    K.at((xe, YS - 15.6, 0), (-1, 0, 0), (0, 1, 0)); L = xe - xc; wall(K, 0, L, -.15, FL[1] - .32, [(L / 2 - 1.5, L / 2 + 1.5, -.15, 3.1)], 'brick', (.38, .34, .33), deep=2.4); K.quad((L / 2 - 1.5, -2.4, -.15), (L / 2 + 1.5, -2.4, -.15), (L / 2 + 1.5, -2.4, 3.1), (L / 2 - 1.5, -2.4, 3.1), 'plain', (.02, .02, .025), .9, n=(0, 1, 0)); house(K, 0, L, [(L * q, 1.15, 1.75) for q in (.25, .75)], 'brick', (.38, .34, .33), ['drawn:4', 'dark:3', 'dark:8', 'far:15'], winc=(.40, .38, .34), roof='slate')
    K.at((0, 0, 0), (1, 0, 0), (0, 1, 0)); return xc, xe
