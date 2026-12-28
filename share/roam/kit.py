"""What the lane is put together with: every face has its own corners, its picture's place in metres, a surface, a colour, and a place in a piece of the map of light.
   Faces that belong together (a wall however it is cut, the skin of something round, a sheet) share one piece, so that light runs over them without a seam."""
import numpy as np, math
V = lambda *a: np.array(a, float)
MATS = ['brick', 'setts', 'slab', 'plaster', 'paint', 'wood', 'metal', 'tile', 'cloth', 'plain', 'steel', 'glow', 'pic', 'glass', 'shade']
SIZE = dict(brick=2.25, setts=2.4, slab=2.4, plaster=3., paint=1.2, wood=1.8, metal=1., tile=1.2, cloth=.5)
PLANK = .12   # how wide a board is in the picture of wood
class Kit:
    def __init__(s, seed=1): s.P, s.N, s.T, s.C, s.M, s.L, s.G, s.F, s.n = [], [], [], [], [], [], [], [], 0; s.R = np.random.default_rng(seed); s.Q = np.random.default_rng(seed + 99); s.stack = []; s.O = V(0, 0, 0); s.B = np.eye(3); s.group = 'still'; s.lm = 1.; s.off = V(0, 0); s.side = 1; s.nc = 0; s.odd = []; s.planes = {}
    # ---- where: right, out, up
    def at(s, o, right, out): s.O = V(*o); s.B = np.array([right, out, [0, 0, 1]], float); s.stack = []; return s
    def push(s, u=0, v=0, z=0, yaw=0, pitch=0, roll=0, k=1.):
        s.stack.append((s.O, s.B)); s.O = s.O + V(u, v, z) @ s.B; ca, sa = math.cos(yaw), math.sin(yaw); Z = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]]); ca, sa = math.cos(pitch), math.sin(pitch); X = np.array([[1, 0, 0], [0, ca, sa], [0, -sa, ca]]); ca, sa = math.cos(roll), math.sin(roll); Y = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]); s.B = (Y @ X @ Z * k) @ s.B; return s
    def pop(s): s.O, s.B = s.stack.pop(); return s
    def chart(s): s.nc += 1; return s.nc   # a new piece of the map of light
    def plane(s, key): return s.planes.setdefault(key, None) or s.planes.__setitem__(key, s.chart()) or s.planes[key]
    def face(s, p, mat, col=(.5, .5, .5), a=1., n=None, ns=None, uv=None, big=None, ch=None):
        """p: corners against the clock as seen from outside (in right, out, up). ch: (piece, the corners' places in it in metres)"""
        p = np.asarray(p, float); w = p @ s.B + s.O
        if n is None: e = np.cross(w[1] - w[0], w[2] - w[0]); n_ = e / (np.linalg.norm(e) + 1e-12)
        else: n_ = V(*n) @ s.B; n_ /= np.linalg.norm(n_)
        g = np.cross(w[2] - w[0], w[3] - w[1]) if len(w) == 4 else np.cross(w[1] - w[0], w[2] - w[0]) if len(w) == 3 else np.cross(w - w[0], np.roll(w, -1, 0) - w[0]).sum(0)
        if ns is not None: nn = np.asarray(ns, float) @ s.B; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
        else: nn = np.repeat(n_[None], len(p), 0)
        if np.dot(g, nn.mean(0)) < 0: w = w[::-1]; p = p[::-1]; nn = nn[::-1]; uv = None if uv is None else uv[::-1]; ch = None if ch is None else (ch[0], np.asarray(ch[1])[::-1])
        if uv is None:
            l = p; q = np.cross(p[1] - p[0], p[2] - p[0]); ax = int(np.argmax(np.abs(q))); uv = l[:, [1, 2]] if ax == 0 else l[:, [0, 2]] if ax == 1 else l[:, [0, 1]]; uv = uv + s.off; S = SIZE.get(mat, 1.); uv = uv / S
        if len(p) == 4 and big is None: a1, b1 = np.linalg.norm(w[1] - w[0]), np.linalg.norm(w[3] - w[0]); big = min(a1, b1) > .13 and mat not in ('glow', 'glass', 'pic')
        s.F.append((w, nn, np.asarray(uv, float), (*col, a), MATS.index(mat), bool(big), s.group, s.lm, None if ch is None else (ch[0], np.asarray(ch[1], float))))
    def quad(s, a, b, c, d, mat, col=(.5,) * 3, al=1., **k): s.face([a, b, c, d], mat, col, al, **k)
    def board(s, lo, hi, long=None):
        """how a picture lies on a box: wood runs along it, one board wide where it's narrow, and no two boxes show the same place"""
        d = hi - lo; L = int(np.argmax(d)) if long is None else long; k, o, t = int(s.Q.integers(15)), s.Q.random() * 1.8, s.Q.random(2) * 3
        def f(p, ax, mat):   # ax: the axis the face looks along
            if mat == 'wood':
                if ax == L: a, b = [i for i in range(3) if i != L]; return np.stack([k * PLANK + PLANK / 2 + np.clip(p[:, a] - (lo[a] + hi[a]) / 2, -.05, .05), o + (p[:, b] - lo[b]) * .3], 1) / SIZE['wood']
                b = 3 - ax - L; w = d[b]; return np.stack([k * PLANK + (PLANK / 2 + p[:, b] - (lo[b] + hi[b]) / 2 if w < PLANK * .96 else p[:, b] - lo[b]), o + p[:, L]], 1) / SIZE['wood']
            q = p[:, [1, 2]] if ax == 0 else p[:, [0, 2]] if ax == 1 else p[:, [0, 1]]; return (q + (t if mat in ('metal', 'plaster', 'paint', 'cloth') else s.off)) / SIZE.get(mat, 1.)
        return f
    def box(s, u0, u1, v0, v1, z0, z1, mat, col=(.5,) * 3, a=1., e=.006, skip='', cap=None, long=None):
        """skip: l r (right) f (front, out) b (back) t u"""
        if u1 < u0: u0, u1 = u1, u0
        if v1 < v0: v0, v1 = v1, v0
        if z1 < z0: z0, z1 = z1, z0
        e = min(e, (u1 - u0) * .3, (v1 - v0) * .3, (z1 - z0) * .3); x = [(u0, u0 + e), (u1, u1 - e)]; y = [(v0, v0 + e), (v1, v1 - e)]; z = [(z0, z0 + e), (z1, z1 - e)]; W = s.board(V(u0, v0, z0), V(u1, v1, z1), long); tx = mat in SIZE
        def f(ax, sg):
            I = 1 if sg > 0 else 0
            if ax == 0: p = [(x[I][0], y[0][1], z[0][1]), (x[I][0], y[1][1], z[0][1]), (x[I][0], y[1][1], z[1][1]), (x[I][0], y[0][1], z[1][1])]; n = (sg, 0, 0)
            elif ax == 1: p = [(x[0][1], y[I][0], z[0][1]), (x[1][1], y[I][0], z[0][1]), (x[1][1], y[I][0], z[1][1]), (x[0][1], y[I][0], z[1][1])]; n = (0, sg, 0)
            else: p = [(x[0][1], y[0][1], z[I][0]), (x[1][1], y[0][1], z[I][0]), (x[1][1], y[1][1], z[I][0]), (x[0][1], y[1][1], z[I][0])]; n = (0, 0, sg)
            s.face(p, mat, col, a, n=n, uv=W(np.array(p, float), ax, mat) if tx else None)
        for k, ax, sg in (('l', 0, -1), ('r', 0, 1), ('b', 1, -1), ('f', 1, 1), ('u', 2, -1), ('t', 2, 1)):
            if k not in skip: f(ax, sg)
        if e < .0015: return
        r = math.sqrt(.5); C = lambda p, n, ax: s.face(p, mat, col, a, n=n, big=False, uv=W(np.array(p, float), ax, mat) if tx else None)   # the twelve edges, taken off
        for i in (0, 1):
            for j in (0, 1):
                si, sj = (-1, 1)[i], (-1, 1)[j]
                if not (('l', 'r')[i] in skip and ('b', 'f')[j] in skip): C([(x[i][0], y[j][1], z[0][1]), (x[i][1], y[j][0], z[0][1]), (x[i][1], y[j][0], z[1][1]), (x[i][0], y[j][1], z[1][1])], (si * r, sj * r, 0), 1)
                if not (('l', 'r')[i] in skip and ('u', 't')[j] in skip): C([(x[i][0], y[0][1], z[j][1]), (x[i][1], y[0][1], z[j][0]), (x[i][1], y[1][1], z[j][0]), (x[i][0], y[1][1], z[j][1])], (si * r, 0, sj * r), 2 if y[1][1] - y[0][1] > z[1][1] - z[0][1] or True else 0)
                if not (('b', 'f')[i] in skip and ('u', 't')[j] in skip): C([(x[0][1], y[i][0], z[j][1]), (x[0][1], y[i][1], z[j][0]), (x[1][1], y[i][1], z[j][0]), (x[1][1], y[i][0], z[j][1])], (0, si * r, sj * r), 1)
        if e >= .003:   # and the eight corners, where that shows
            for i in (0, 1):
                for j in (0, 1):
                    for k in (0, 1):
                        if sum((('l', 'r')[i] in skip, ('b', 'f')[j] in skip, ('u', 't')[k] in skip)) < 2: C([(x[i][0], y[j][1], z[k][1]), (x[i][1], y[j][0], z[k][1]), (x[i][1], y[j][1], z[k][0])], ((-1, 1)[i], (-1, 1)[j], (-1, 1)[k]), 1)
    def tube(s, pts, r, mat, col=(.5,) * 3, a=1., n=8, ends=True, round_=0):
        """round_: a bend is laid as an arc instead of a kink, this many steps for each"""
        P = np.asarray(pts, float); rr = np.broadcast_to(r, len(P)).astype(float)
        if round_ and len(P) > 2:   # through the corners in soft arcs
            Q, q = [P[0]], [rr[0]]
            for i in range(1, len(P) - 1):
                a_, b_ = P[i - 1] - P[i], P[i + 1] - P[i]; k = min(np.linalg.norm(a_), np.linalg.norm(b_)) * .45; a_, b_ = P[i] + a_ / np.linalg.norm(a_) * k, P[i] + b_ / np.linalg.norm(b_) * k
                for t in np.linspace(0, 1, round_ + 1): Q.append((1 - t) ** 2 * a_ + 2 * t * (1 - t) * P[i] + t * t * b_); q.append(rr[i])
            P = np.array(Q + [P[-1]]); rr = np.array(q + [rr[-1]])
        m = len(P); T = np.gradient(P, axis=0) if m > 2 else np.repeat((P[1] - P[0])[None], 2, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12; ref = V(0, 0, 1) if abs(T[0][2]) < .9 else V(1, 0, 0); X = np.cross(T[0], ref); X /= np.linalg.norm(X); rings = []
        if m > 2 and np.linalg.norm(P[0] - P[-1]) < 1e-6: T[0] = T[-1] = (P[1] - P[-2]) / np.linalg.norm(P[1] - P[-2])   # a ring that closes
        for i in range(m): X = X - T[i] * np.dot(X, T[i]); X /= np.linalg.norm(X) + 1e-12; Yv = np.cross(T[i], X); an = np.arange(n) / n * 2 * np.pi; d = np.cos(an)[:, None] * X + np.sin(an)[:, None] * Yv; rings.append((P[i] + d * rr[i], d))
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); S = SIZE.get(mat, 1.); c = 2 * np.pi * float(rr.max()) / n; id_ = s.chart(); o = s.Q.random(2) if mat in SIZE else V(0, 0); wd = mat == 'wood'
        for i in range(m - 1):
            for j in range(n): k = (j + 1) % n; A, B = rings[i], rings[i + 1]; q = np.array([[j * c, L[i]], [j * c + c, L[i]], [j * c + c, L[i + 1]], [j * c, L[i + 1]]]); s.face([A[0][j], A[0][k], B[0][k], B[0][j]], mat, col, a, ns=[A[1][j], A[1][k], B[1][k], B[1][j]], uv=(q * ([min(1., .11 / (n * c)), 1] if wd else 1) + (V(int(o[0] * 15) * PLANK + .005, o[1]) if wd else o)) / S, big=False, ch=(id_, q))
        if ends:
            for i, q in ((0, -1), (m - 1, 1)): s.face(rings[i][0], mat, col, a, n=T[i] * q, big=False)
    def turn(s, u, v, z, prof, mat, col=(.5,) * 3, a=1., n=16, way='z', smooth=True, fine=True):
        """turned on a lathe: prof [(radius, height), ...]; way: which way its axis points. What is large is turned finer; what lies flat (lids, cushions) has its light and picture from above, what stands has them rolled off"""
        pr = np.asarray(prof, float); m = len(pr); R_ = pr[:, 0].max() * float(np.linalg.norm(s.B[0]))
        if smooth and fine and mat != 'glass': n = max(n, int(min(64, 118 * math.sqrt(R_))))
        an = np.arange(n + 1) / n * 2 * np.pi; ca, sa = np.cos(an), np.sin(an); S = SIZE.get(mat, 1.); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]); o = s.Q.random(2) * 3 if mat in SIZE else V(0, 0); wd = mat == 'wood'; pk = V(int(s.Q.integers(15)) * PLANK + .06, 0)
        def P(r, h, k): c = (r * ca[k], r * sa[k], h); return V(u + c[0], v + c[1], z + c[2]) if way == 'z' else V(u + c[0], v + c[2], z + c[1]) if way == 'v' else V(u + c[2], v + c[0], z + c[1])
        D = np.diff(pr, axis=0); flat = np.abs(D[:, 1]) < .75 * np.abs(D[:, 0]); run, last = -1, None
        for i in range(m - 1):
            d = D[i]; l = np.linalg.norm(d) + 1e-12
            if l < 1e-9: continue
            kind = (bool(flat[i]), float(np.sign(d[0])) if flat[i] else 0.)
            if kind != last or run < 0: run = s.chart(); last = kind; j0 = i; e = i; 
            if not flat[i]: rm = max(pr[q][0] for q in range(j0, next((q for q in range(i, m - 1) if flat[q] and np.linalg.norm(D[q]) > 1e-9), m - 1) + 1))
            def nr(q): return V(q[1], -q[0]) / (np.linalg.norm(q) + 1e-12)
            n0 = n1 = nr(d)
            if smooth and i > 0: b = nr(pr[i] - pr[i - 1]); n0 = n0 + b if np.dot(b, nr(d)) > .6 else n0
            if smooth and i < m - 2: b = nr(pr[i + 2] - pr[i + 1]); n1 = n1 + b if np.dot(b, nr(d)) > .6 else n1
            def NN(q, k): c = (q[0] * ca[k], q[0] * sa[k], q[1]); return V(*c) if way == 'z' else V(c[0], c[2], c[1]) if way == 'v' else V(c[2], c[0], c[1])
            for k in range(n):
                pp = [P(*pr[i], k), P(*pr[i], k + 1), P(*pr[i + 1], k + 1), P(*pr[i + 1], k)]; nn = [NN(n0, k), NN(n0, k + 1), NN(n1, k + 1), NN(n1, k)]
                if flat[i]: uv = np.array([[r * ca[q], r * sa[q]] for r, q in ((pr[i][0], k), (pr[i][0], k + 1), (pr[i + 1][0], k + 1), (pr[i + 1][0], k))])
                else: c0 = rm * 2 * np.pi / n; uv = np.array([[k * c0, L[i]], [k * c0 + c0, L[i]], [k * c0 + c0, L[i + 1]], [k * c0, L[i + 1]]])
                t = (uv * [min(1., .11 / max(R_ * 2, 1e-6)), 1] + pk if wd and flat[i] else uv + o) / S; ch = uv
                if pr[i][0] < 1e-6: pp = pp[1:]; nn = nn[1:]; t = t[1:]; ch = ch[1:]
                elif pr[i + 1][0] < 1e-6: pp = pp[:3]; nn = nn[:3]; t = t[:3]; ch = ch[:3]
                s.face(pp, mat, col, a, ns=nn, uv=t, big=False, ch=(run, ch))
    def grid(s, f, nu, nv, mat, col=(.5,) * 3, a=1., uvk=None, both=False, thick=.0018, flip=False, along=None):
        """a sheet that bends: f(i / nu, j / nv) gives a place; colours may be a function too. flip: it looks the other way. along: 'u' or 'v', which way wood runs"""
        U = np.arange(nu + 1) / nu; W = np.arange(nv + 1) / nv; P = np.array([[f(x, y) for y in W] for x in U], float); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv) * (-1 if flip else 1); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12; S = SIZE.get(mat, 1.); lu = np.linalg.norm(P[-1, 0] - P[0, 0]); lv = np.linalg.norm(P[0, -1] - P[0, 0]); pu = np.linalg.norm(np.diff(P[:, nv // 2], axis=0), axis=1).sum(); pv = np.linalg.norm(np.diff(P[nu // 2], axis=0), axis=1).sum(); lu = lu if lu > .25 * pu else pu; lv = lv if lv > .25 * pv else pv   # a ring has a length too
        if np.linalg.norm(P[0] - P[-1], axis=1).max() < 1e-6 and nu > 3: q = np.cross(P[1] - P[-2], dv[0]) * (-1 if flip else 1); N[0] = N[-1] = q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-12)   # round and closed: no seam in the shine
        for e, k in ((0, 1), (-1, -2)):   # a sheet that runs together in one point has the direction of its neighbours there
            if np.linalg.norm(P[:, e] - P[:1, e], axis=1).max() < 1e-6: q = N[:, k].mean(0); N[:, e] = q / (np.linalg.norm(q) + 1e-12)
        cu = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).max(1))]); cv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).max(0))]); ids = (s.chart(), s.chart() if both else 0); o = s.Q.random(2) if mat in ('cloth', 'metal', 'paint', 'plaster', 'wood') and uvk is None else V(0, 0); sw = mat == 'wood' and along == 'u'
        A = ((P - P.mean((0, 1))) * N).sum() / (np.abs(P - P.mean((0, 1))).sum() + 1e-9)
        if A < -.35 and not both: s.odd.append((round(float(A), 2), mat, tuple(np.round((P.mean((0, 1)) @ s.B + s.O), 2)), nu, nv))   # looks inwards: meant so?
        for i in range(nu):
            for j in range(nv):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; uv = np.array([(U[x], W[y]) for x, y in q]) * (uvk or (lu / S, lv / S)) + o; uv = uv[:, ::-1] if sw else uv; c = col(U[i], W[j]) if callable(col) else col; ch = np.array([(cu[x], cv[y]) for x, y in q]); s.face([P[x] for x in q], mat, c, a, ns=[N[x] for x in q], uv=uv, big=False, ch=(ids[0], ch))
                if callable(col): f_ = s.F[-1]; cc = [(*col(U[x], W[y]), a) for x, y in q]; cc = cc if np.allclose(f_[0][0], P[q[0]] @ s.B + s.O) else cc[::-1]; s.F[-1] = (*f_[:3], cc, *f_[4:])
                if both:
                    s.face([P[x] - N[x] * thick for x in q[::-1]], mat, c, a, ns=[-N[x] for x in q[::-1]], uv=uv[::-1], big=False, ch=(ids[1], ch[::-1]))
                    if callable(col): f_ = s.F[-1]; cc = [(*col(U[x], W[y]), a) for x, y in q[::-1]]; cc = cc if np.allclose(f_[0][0], (P[q[3]] - N[q[3]] * thick) @ s.B + s.O) else cc[::-1]; s.F[-1] = (*f_[:3], cc, *f_[4:])
    def sweep(s, path, prof, mat, col=(.5,) * 3, a=1., closed=True, caps=True, side=1):
        """a profile [(out, up), ...] drawn along a line [(u, v), ...] on the ground; out is to its right (side=-1: to its left). Edges stay sharp, the line's bends are soft"""
        p = np.asarray(path, float); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([T[:, 1], -T[:, 0]], 1) * side; q = np.asarray(prof, float); n = len(q); ar = sum(q[i][0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * q[i][1] for i in range(n)); at = lambda i, o, z: (p[i][0] + N[i][0] * o, p[i][1] + N[i][1] * o, z)
        for k in range(n if closed else n - 1):
            (o0, z0), (o1, z1) = q[k], q[(k + 1) % n]; m = (z1 - z0, o0 - o1); g = 1 if ar > 0 else -1; l = math.hypot(*m)
            if l < 1e-6: continue
            m = (m[0] / l * g, m[1] / l * g); L = len(p) - 1; f = lambda x, y: at(int(round(x * L)), o0 + (o1 - o0) * y, z0 + (z1 - z0) * y); c = L // 2; w = V(N[c][0] * m[0], N[c][1] * m[0], m[1]); d = np.cross(V(*f((c + 1) / L if c < L else 1, 0)) - V(*f(c / L, 0)), V(*f(c / L, 1)) - V(*f(c / L, 0))); s.grid(f, L, 1, mat, col, a, flip=bool(np.dot(d, w) < 0), along='u')
        if caps and closed:
            for i, g in ((0, -1), (len(p) - 1, 1)): s.face([at(i, o, z) for o, z in q], mat, col, a, n=(T[i][0] * g, T[i][1] * g, 0), big=False)
    def pic(s, p, cell, a=0., col=(1, 1, 1), mat='pic', **k):
        """a picture from the sheet: cell (x0, y0, x1, y1) in shares of it, y up; p: four corners from bottom left. a: how much it shines by itself"""
        x0, y0, x1, y1 = cell; s.face(p, mat, col, a, uv=np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), big=False, **k)
