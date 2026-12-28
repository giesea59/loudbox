"""What the lane is put together with: every face has its own corners, its picture's place in metres, a surface, a colour, and is lit either by a map of its own (big flat ones) or at its corners."""
import numpy as np, math
V = lambda *a: np.array(a, float)
MATS = ['brick', 'setts', 'slab', 'plaster', 'paint', 'wood', 'metal', 'tile', 'cloth', 'plain', 'steel', 'glow', 'pic', 'glass', 'shade']
SIZE = dict(brick=2.25, setts=2.4, slab=2.4, plaster=3., paint=1.2, wood=1.8, metal=1., tile=1.2, cloth=.5)
class Kit:
    def __init__(s, seed=1): s.P, s.N, s.T, s.C, s.M, s.L, s.G, s.F, s.n = [], [], [], [], [], [], [], [], 0; s.R = np.random.default_rng(seed); s.stack = []; s.O = V(0, 0, 0); s.B = np.eye(3); s.group = 'still'; s.lm = 1.; s.off = V(0, 0); s.side = 1
    # ---- where: right, out, up
    def at(s, o, right, out): s.O = V(*o); s.B = np.array([right, out, [0, 0, 1]], float); s.stack = []; return s
    def push(s, u=0, v=0, z=0, yaw=0, pitch=0, roll=0, k=1.):
        s.stack.append((s.O, s.B)); s.O = s.O + V(u, v, z) @ s.B; ca, sa = math.cos(yaw), math.sin(yaw); Z = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]]); ca, sa = math.cos(pitch), math.sin(pitch); X = np.array([[1, 0, 0], [0, ca, sa], [0, -sa, ca]]); ca, sa = math.cos(roll), math.sin(roll); Y = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]); s.B = (Y @ X @ Z * k) @ s.B; return s
    def pop(s): s.O, s.B = s.stack.pop(); return s
    def face(s, p, mat, col=(.5, .5, .5), a=1., n=None, ns=None, uv=None, big=None):
        """p: corners against the clock as seen from outside (in right, out, up)"""
        p = np.asarray(p, float); w = p @ s.B + s.O
        if n is None: e = np.cross(w[1] - w[0], w[2] - w[0]); n_ = e / (np.linalg.norm(e) + 1e-12)
        else: n_ = V(*n) @ s.B; n_ /= np.linalg.norm(n_)
        g = np.cross(w[1] - w[0], w[2] - w[0])
        if ns is not None: nn = np.asarray(ns, float) @ s.B; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
        else: nn = np.repeat(n_[None], len(p), 0)
        if np.dot(g, nn.mean(0)) < 0: w = w[::-1]; p = p[::-1]; nn = nn[::-1]; uv = None if uv is None else uv[::-1]
        if uv is None:
            l = p; q = np.cross(p[1] - p[0], p[2] - p[0]); ax = int(np.argmax(np.abs(q))); uv = l[:, [1, 2]] if ax == 0 else l[:, [0, 2]] if ax == 1 else l[:, [0, 1]]; uv = uv + s.off; S = SIZE.get(mat, 1.); uv = uv / S
        if len(p) == 4 and big is None: a1, b1 = np.linalg.norm(w[1] - w[0]), np.linalg.norm(w[3] - w[0]); big = min(a1, b1) > .13 and mat not in ('glow', 'glass', 'pic')
        s.F.append((w, nn, np.asarray(uv, float), (*col, a), MATS.index(mat), bool(big), s.group, s.lm))
    def quad(s, a, b, c, d, mat, col=(.5,) * 3, al=1., **k): s.face([a, b, c, d], mat, col, al, **k)
    def box(s, u0, u1, v0, v1, z0, z1, mat, col=(.5,) * 3, a=1., e=.006, skip='', cap=None):
        """skip: l r (right) f (front, out) b (back) t u"""
        if u1 < u0: u0, u1 = u1, u0
        if v1 < v0: v0, v1 = v1, v0
        if z1 < z0: z0, z1 = z1, z0
        e = min(e, (u1 - u0) * .3, (v1 - v0) * .3, (z1 - z0) * .3); x = [(u0, u0 + e), (u1, u1 - e)]; y = [(v0, v0 + e), (v1, v1 - e)]; z = [(z0, z0 + e), (z1, z1 - e)]; o = s.off
        def f(ax, sg):
            I = 1 if sg > 0 else 0
            if ax == 0: p = [(x[I][0], y[0][1], z[0][1]), (x[I][0], y[1][1], z[0][1]), (x[I][0], y[1][1], z[1][1]), (x[I][0], y[0][1], z[1][1])]; n = (sg, 0, 0)
            elif ax == 1: p = [(x[0][1], y[I][0], z[0][1]), (x[1][1], y[I][0], z[0][1]), (x[1][1], y[I][0], z[1][1]), (x[0][1], y[I][0], z[1][1])]; n = (0, sg, 0)
            else: p = [(x[0][1], y[0][1], z[I][0]), (x[1][1], y[0][1], z[I][0]), (x[1][1], y[1][1], z[I][0]), (x[0][1], y[1][1], z[I][0])]; n = (0, 0, sg)
            s.face(p, mat, col, a, n=n)
        for k, ax, sg in (('l', 0, -1), ('r', 0, 1), ('b', 1, -1), ('f', 1, 1), ('u', 2, -1), ('t', 2, 1)):
            if k not in skip: f(ax, sg)
        if e < .002: return
        r = math.sqrt(.5)   # the twelve edges, taken off
        for i in (0, 1):
            for j in (0, 1):
                si, sj = (-1, 1)[i], (-1, 1)[j]
                if not (('l', 'r')[i] in skip and ('b', 'f')[j] in skip): s.face([(x[i][0], y[j][1], z[0][1]), (x[i][1], y[j][0], z[0][1]), (x[i][1], y[j][0], z[1][1]), (x[i][0], y[j][1], z[1][1])], mat, col, a, n=(si * r, sj * r, 0), big=False)
                if not (('l', 'r')[i] in skip and ('u', 't')[j] in skip): s.face([(x[i][0], y[0][1], z[j][1]), (x[i][1], y[0][1], z[j][0]), (x[i][1], y[1][1], z[j][0]), (x[i][0], y[1][1], z[j][1])], mat, col, a, n=(si * r, 0, sj * r), big=False)
                if not (('b', 'f')[i] in skip and ('u', 't')[j] in skip): s.face([(x[0][1], y[i][0], z[j][1]), (x[0][1], y[i][1], z[j][0]), (x[1][1], y[i][1], z[j][0]), (x[1][1], y[i][0], z[j][1])], mat, col, a, n=(0, si * r, sj * r), big=False)
        if e >= .009:   # and the eight corners, where that shows
            for i in (0, 1):
                for j in (0, 1):
                    for k in (0, 1):
                        if sum((('l', 'r')[i] in skip, ('b', 'f')[j] in skip, ('u', 't')[k] in skip)) < 2: s.face([(x[i][0], y[j][1], z[k][1]), (x[i][1], y[j][0], z[k][1]), (x[i][1], y[j][1], z[k][0])], mat, col, a, n=((-1, 1)[i], (-1, 1)[j], (-1, 1)[k]), big=False)
    def tube(s, pts, r, mat, col=(.5,) * 3, a=1., n=8, ends=True):
        P = np.asarray(pts, float); m = len(P); rr = np.broadcast_to(r, m); T = np.gradient(P, axis=0) if m > 2 else np.repeat((P[1] - P[0])[None], 2, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12; ref = V(0, 0, 1) if abs(T[0][2]) < .9 else V(1, 0, 0); X = np.cross(T[0], ref); X /= np.linalg.norm(X); rings = []
        for i in range(m): X = X - T[i] * np.dot(X, T[i]); X /= np.linalg.norm(X) + 1e-12; Yv = np.cross(T[i], X); an = np.arange(n) / n * 2 * np.pi; d = np.cos(an)[:, None] * X + np.sin(an)[:, None] * Yv; rings.append((P[i] + d * rr[i], d))
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); S = SIZE.get(mat, 1.)
        for i in range(m - 1):
            for j in range(n): k = (j + 1) % n; A, B = rings[i], rings[i + 1]; c = 2 * np.pi * float(rr[i]) / n; s.face([A[0][j], A[0][k], B[0][k], B[0][j]], mat, col, a, ns=[A[1][j], A[1][k], B[1][k], B[1][j]], uv=np.array([[j * c, L[i]], [j * c + c, L[i]], [j * c + c, L[i + 1]], [j * c, L[i + 1]]]) / S, big=False)
        if ends:
            for i, q in ((0, -1), (m - 1, 1)): s.face(rings[i][0], mat, col, a, n=T[i] * q, big=False)
    def turn(s, u, v, z, prof, mat, col=(.5,) * 3, a=1., n=16, way='z', smooth=True):
        """turned on a lathe: prof [(radius, height), ...]; way: which way its axis points"""
        pr = np.asarray(prof, float); m = len(pr); an = np.arange(n + 1) / n * 2 * np.pi; ca, sa = np.cos(an), np.sin(an); S = SIZE.get(mat, 1.); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
        def P(r, h, k): c = (r * ca[k], r * sa[k], h); return V(u + c[0], v + c[1], z + c[2]) if way == 'z' else V(u + c[0], v + c[2], z + c[1]) if way == 'v' else V(u + c[2], v + c[0], z + c[1])
        for i in range(m - 1):
            d = pr[i + 1] - pr[i]; l = np.linalg.norm(d) + 1e-12
            if l < 1e-9: continue
            def nr(q): return V(q[1], -q[0]) / (np.linalg.norm(q) + 1e-12)
            n0 = n1 = nr(d)
            if smooth and i > 0: b = nr(pr[i] - pr[i - 1]); n0 = n0 + b if np.dot(b, nr(d)) > .6 else n0
            if smooth and i < m - 2: b = nr(pr[i + 2] - pr[i + 1]); n1 = n1 + b if np.dot(b, nr(d)) > .6 else n1
            def NN(q, k): c = (q[0] * ca[k], q[0] * sa[k], q[1]); return V(*c) if way == 'z' else V(c[0], c[2], c[1]) if way == 'v' else V(c[2], c[0], c[1])
            for k in range(n):
                pp = [P(*pr[i], k), P(*pr[i], k + 1), P(*pr[i + 1], k + 1), P(*pr[i + 1], k)]; nn = [NN(n0, k), NN(n0, k + 1), NN(n1, k + 1), NN(n1, k)]; c0 = pr[i][0] * 2 * np.pi / n; uv = np.array([[k * c0, L[i]], [k * c0 + c0, L[i]], [k * c0 + c0, L[i + 1]], [k * c0, L[i + 1]]]) / S
                if pr[i][0] < 1e-6: pp = pp[1:]; nn = nn[1:]; uv = uv[1:]
                elif pr[i + 1][0] < 1e-6: pp = pp[:3]; nn = nn[:3]; uv = uv[:3]
                s.face(pp, mat, col, a, ns=nn, uv=uv, big=False)
    def grid(s, f, nu, nv, mat, col=(.5,) * 3, a=1., uvk=None, both=False):
        """a sheet that bends: f(i / nu, j / nv) gives a place; colours may be a function too"""
        U = np.arange(nu + 1) / nu; W = np.arange(nv + 1) / nv; P = np.array([[f(x, y) for y in W] for x in U], float); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12; S = SIZE.get(mat, 1.); lu = np.linalg.norm(P[-1, 0] - P[0, 0]); lv = np.linalg.norm(P[0, -1] - P[0, 0]); pu = np.linalg.norm(np.diff(P[:, nv // 2], axis=0), axis=1).sum(); lu = lu if lu > .25 * pu else pu   # a ring has a length too
        for i in range(nu):
            for j in range(nv):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; uv = np.array([(U[x], W[y]) for x, y in q]) * (uvk or (lu / S, lv / S)); c = col(U[i], W[j]) if callable(col) else col; s.face([P[x] for x in q], mat, c, a, ns=[N[x] for x in q], uv=uv, big=False)
                if callable(col): f = s.F[-1]; cc = [(*col(U[x], W[y]), a) for x, y in q]; cc = cc if np.allclose(f[0][0], P[q[0]] @ s.B + s.O) else cc[::-1]; s.F[-1] = (*f[:3], cc, *f[4:])
                if both: s.face([P[x] - N[x] * .0018 for x in q[::-1]], mat, c, a, ns=[-N[x] for x in q[::-1]], uv=uv[::-1], big=False)
    def pic(s, p, cell, a=0., col=(1, 1, 1), mat='pic', **k):
        """a picture from the sheet: cell (x0, y0, x1, y1) in shares of it, y up; p: four corners from bottom left. a: how much it shines by itself"""
        x0, y0, x1, y1 = cell; s.face(p, mat, col, a, uv=np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), big=False, **k)
