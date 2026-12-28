# kit.py: a small box of tools for models that are worked out by numbers. Every part carries its colour, its material and the bone it hangs on;
# at the end the corners get their normals (round where it is round, hard where it is hard), their occlusion and the light of the lamps beside them,
# and everything is written into one file for rooms/airship-things.js. Runs inside Blender (only its ray tree is used): see things.py
import math, json, struct, gzip
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector

PAINT, STEEL, BRASS, PLANK, VARNISH, WICKER, LEATHER, CANVAS, SKIN, HAIR, GLASS, LAMP, ROPE, HULLC, RUBBER, IRON = range(16)

READS_UV = {PLANK, WICKER, LEATHER, CANVAS, GLASS, ROPE, HULLC}

def rot(axis, a):
    c, s = math.cos(a), math.sin(a)
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]
def look_along(d):
    d = np.array(d, float); d /= np.linalg.norm(d); u = np.array([0, 0, 1.]) if abs(d[2]) < .95 else np.array([1., 0, 0]); x = np.cross(u, d); x /= np.linalg.norm(x); y = np.cross(d, x)
    return np.stack([x, y, d], 1)      # its third column looks along d
def hexc(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

class Part:
    def __init__(s): s.P = []; s.U = []; s.F = []; s.A = []          # points, their uv, faces (point numbers), what each face is: colour, material, extra, bone, how round
    def face(s, idx, a): s.F.append(tuple(idx)); s.A.append(a)
    def move(s, M=None, t=(0, 0, 0)):
        P = np.array(s.P, float).reshape(-1, 3)
        if M is not None: P = P @ np.array(M).T
        s.P = list(P + np.array(t, float)); return s
    def bone(s, b): s.A = [(a[0], a[1], a[2], b, *a[4:]) for a in s.A]; return s
    def paint(s, col): c = at(col)[0]; s.A = [(c, *a[1:]) for a in s.A]; return s
    def flip(s): s.F = [f[::-1] for f in s.F]; return s
    def add(s, *os):
        for o in os:
            n = len(s.P); s.P += list(o.P); s.U += list(o.U); s.F += [tuple(i + n for i in f) for f in o.F]; s.A += o.A
        return s
    def mirror(s, ax=1):
        P = np.array(s.P, float); P[:, ax] *= -1; s.P = list(P); return s.flip()
    def copy(s): o = Part(); o.P = [np.array(p, float) for p in s.P]; o.U = list(s.U); o.F = list(s.F); o.A = list(s.A); return o

def at(col, mat=PAINT, ext=0., bone=0, sm=40): return (hexc(col) if isinstance(col, str) else tuple(col), mat, ext, bone, sm)

def grid(rows, a, closeu=False, uv=None, cap0=False, cap1=False, us=1., vs=1.):
    """rows: lists of points, all as long; closeu: the rows are rings (their first point is taken once more for the uv)"""
    p = Part(); m = len(rows); R = [list(r) + ([r[0]] if closeu else []) for r in rows]; n = len(R[0])
    for j, r in enumerate(R):
        for i, q in enumerate(r): p.P.append(np.array(q, float)); p.U.append(uv(i / (n - 1), j / (m - 1)) if uv else (i / (n - 1) * us, j / (m - 1) * vs))
    for j in range(m - 1):
        for i in range(n - 1): p.face((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i), a)
    for on, j, fl in ((cap0, 0, True), (cap1, m - 1, False)):
        if on:
            k = len(p.P)
            for i in range(n - 1): p.P.append(R[j][i]); p.U.append((0, 0))
            f = tuple(range(k, k + n - 1)); p.face(f[::-1] if fl else f, a)
    return p

def lathe(prof, n, a, M=None, t=(0, 0, 0), us=1., vs=1., cap0=False, cap1=False):
    """prof: (radius, height); turned round z"""
    rows = [[(r * math.cos(k * 2 * math.pi / n), r * math.sin(k * 2 * math.pi / n), z) for k in range(n)] for r, z in prof]
    return grid(rows, a, True, us=us, vs=vs, cap0=cap0, cap1=cap1).move(M, t)

def ball(c, r, n, a, m=None, M=None):
    r = (r, r, r) if np.isscalar(r) else r; m = m or max(3, n // 2)
    rows = [[(r[0] * math.sin(math.pi * j / m) * math.cos(k * 2 * math.pi / n), r[1] * math.sin(math.pi * j / m) * math.sin(k * 2 * math.pi / n), -r[2] * math.cos(math.pi * j / m)) for k in range(n)] for j in range(m + 1)]
    return grid(rows, a, True).move(M, c)

def wire(path, r, a, n=3, closed=False): return tube(path, r, n, (*a[:5], r), closed, False)
def tube(path, r, n, a, closed=False, caps=True, us=1., vlen=None, flat=1.):
    """a tube along a way; r: one number or one for each point; flat: how thick across its second axis"""
    P = np.array(path, float); m = len(P); T = np.zeros_like(P)
    for i in range(m): b, c = (P[(i + 1) % m], P[i - 1]) if closed else (P[min(m - 1, i + 1)], P[max(0, i - 1)]); d = b - c; T[i] = d / (np.linalg.norm(d) or 1)
    u = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); X = u - T[0] * u.dot(T[0]); X /= np.linalg.norm(X); rows = []; L = 0; Ls = []; Xs = []
    for i in range(m):
        X = X - T[i] * X.dot(T[i]); X /= np.linalg.norm(X); Xs.append(X.copy())
    if closed:                     # the frame has turned a little on its way round: spread that over the whole ring
        e = Xs[-1] - T[0] * Xs[-1].dot(T[0]); e /= np.linalg.norm(e); w = math.atan2(np.dot(np.cross(e, Xs[0]), T[0]), e.dot(Xs[0]))
    for i in range(m):
        X = Xs[i]; Y = np.cross(T[i], X)
        if closed: g = w * i / m; X, Y = X * math.cos(g) + Y * math.sin(g), Y * math.cos(g) - X * math.sin(g)
        q = r if np.isscalar(r) else r[i]; rows.append([P[i] + (X * math.cos(k * 2 * math.pi / n) + Y * flat * math.sin(k * 2 * math.pi / n)) * q for k in range(n)]); L += np.linalg.norm(P[i] - P[i - 1]) if i else 0; Ls.append(L)
    if closed: rows.append(rows[0]); Ls.append(L + np.linalg.norm(P[0] - P[-1])); caps = False
    k = vlen or 1; mm = len(rows); return grid(rows, a, True, uv=lambda x, y: (x * us, Ls[round(y * (mm - 1))] / k), cap0=caps, cap1=caps)

def box(c, s, a, ch=.0, M=None, us=1.):
    """a box with broken edges. us: uv points for each unit"""
    h = np.array(s, float) / 2; ch = min(ch, *(h * .8)); p = Part(); V = {}
    def vert(sg, ax):          # the corner sg on the face that looks along ax
        k = (sg, ax)
        q = np.array([sg[i] * (h[i] - (0 if i == ax else ch)) for i in range(3)]); i1, i2 = [i for i in range(3) if i != ax]; p.P.append(q); p.U.append((q[i1] * us, q[i2] * us)); return len(p.P) - 1
    S = (-1, 1); C = [(x, y, z) for x in S for y in S for z in S]
    for ax in range(3):
        for sg in S:
            i1, i2 = [(ax + 1) % 3, (ax + 2) % 3]; f = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): q = [0, 0, 0]; q[ax] = sg; q[i1] = u; q[i2] = v; V[(tuple(q), ax)] = vert(tuple(q), ax); f.append(V[(tuple(q), ax)])
            p.face(f if sg > 0 else f[::-1], a)
    if ch > 0:
        cen = lambda f: np.mean([p.P[i] for i in f], 0)
        def put(f):
            n = np.cross(p.P[f[1]] - p.P[f[0]], p.P[f[2]] - p.P[f[0]]); p.face(f if n.dot(cen(f)) > 0 else f[::-1], a)
        for ax in range(3):
            i1, i2 = [i for i in range(3) if i != ax]
            for u in S:
                for v in S: lo, hi = [0] * 3, [0] * 3; lo[ax] = -1; hi[ax] = 1; lo[i1] = hi[i1] = u; lo[i2] = hi[i2] = v; lo, hi = tuple(lo), tuple(hi); put([V[(lo, i1)], V[(hi, i1)], V[(hi, i2)], V[(lo, i2)]])
        for q in C: put([V[(q, 0)], V[(q, 1)], V[(q, 2)]])
    return p.move(M, c)

def slab(pts, th, a, us=1.):
    """a thin plate with a given outline (points in space, all in one plane), as thick as th"""
    P = np.array(pts, float); n = np.cross(P[1] - P[0], P[2] - P[0]); n /= np.linalg.norm(n); p = Part(); k = len(P); d = P[1] - P[0]; d /= np.linalg.norm(d); e = np.cross(n, d)
    for s in (.5, -.5):
        for q in P: p.P.append(q + n * th * s); p.U.append((np.dot(q - P[0], d) * us, np.dot(q - P[0], e) * us))
    p.face(range(k), a); p.face(range(2 * k - 1, k - 1, -1), a)
    for i in range(k): j = (i + 1) % k; b = len(p.P); p.P += [p.P[i], p.P[j], p.P[k + j], p.P[k + i]]; p.U += [(0, 0)] * 4; p.face((b + 3, b + 2, b + 1, b), a)
    return p

# ---------- from parts to what the card draws ----------
def finish(part, rays=48, far=.6, lamps=(), ground=None, occ=None, own=1.):
    """corners with their own normal; returns arrays. far: how far a wall still darkens; occ: a part that also gives shade; lamps: (place, strength)"""
    P = np.array(part.P, float); key = {}; wel = np.empty(len(P), int); W = []
    for i, q in enumerate(P):
        k = tuple(np.round(q * 20000).astype(int)); j = key.get(k)
        if j is None: j = key[k] = len(W); W.append(q)
        wel[i] = j
    W = np.array(W); tris = []; ta = []
    for f, a in zip(part.F, part.A):
        for i in range(1, len(f) - 1):
            t = (f[0], f[i], f[i + 1]); q = [P[x] for x in t]; n = np.cross(q[1] - q[0], q[2] - q[0])
            if np.linalg.norm(n) > 1e-12: tris.append(t); ta.append((a, n))
    adj = [[] for _ in W]
    for ti, t in enumerate(tris):
        n = ta[ti][1]; l = np.linalg.norm(n)
        for i in range(3):
            a, b = P[t[(i + 1) % 3]] - P[t[i]], P[t[(i + 2) % 3]] - P[t[i]]; an = math.acos(max(-1, min(1, a.dot(b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-15)))); adj[wel[t[i]]].append((n / l, an * l ** .5, ti))
    out = {}; VP = []; VN = []; VU = []; VA = []; I = []
    for ti, t in enumerate(tris):
        a, n = ta[ti]; n = n / np.linalg.norm(n); c = math.cos(math.radians(a[4]))
        for i in t:
            s = np.zeros(3)
            for m, w, tj in adj[wel[i]]:
                if m.dot(n) >= c and (tj == ti or ta[tj][0][4] > 0): s += m * w
            l = np.linalg.norm(s); s = s / l if l > 1e-12 else n; u = part.U[i] if a[1] in READS_UV else (0., 0.); k = (wel[i], tuple(np.round(s * 24).astype(int)), tuple(np.round(np.array(u) * 200).astype(int)), a[:4], a[5:]); j = out.get(k)
            if j is None: j = out[k] = len(VP); VP.append(P[i]); VN.append(s); VU.append(u); VA.append(a)
            I.append(j)
    VP, VN = np.array(VP), np.array(VN); src = part if occ is None else Part().add(part, occ); tree = BVHTree.FromPolygons([Vector(q) for q in src.P], [tuple(f) for f in src.F], epsilon=0.)
    # occlusion: rays over the half ball, more of them the steeper (as light counts); what is far away darkens less
    ga = math.pi * (3 - math.sqrt(5)); D = [(math.sqrt((k + .5) / rays) * math.cos(k * ga), math.sqrt((k + .5) / rays) * math.sin(k * ga), math.sqrt(1 - (k + .5) / rays)) for k in range(rays)]; AO = np.ones(len(VP)); LA = np.zeros(len(VP)); done = {}
    for i in range(len(VP)):
        k = (tuple(np.round(VP[i] * 4000).astype(int)), tuple(np.round(VN[i] * 8).astype(int)))
        if k in done: AO[i], LA[i] = done[k]; continue
        M = look_along(VN[i]); o = Vector(VP[i] + VN[i] * far * .004); s = 0.
        for d in D:
            h = tree.ray_cast(o, Vector(M @ np.array(d)), far)
            s += 1. if h[0] is None else (h[3] / far) ** .7 * .65
        AO[i] = s / rays; e = 0.
        for q, w in lamps:
            d = np.array(q) - VP[i]; l = np.linalg.norm(d); d /= l; nl = VN[i].dot(d)
            if nl > 0 and tree.ray_cast(o, Vector(d), max(1e-4, l - .012))[0] is None: e += w * nl / (l * l + .002)
        LA[i] = e; done[k] = (AO[i], LA[i])
    AO = 1 - (1 - AO) * own
    return dict(P=VP, N=VN, U=np.array(VU, float), A=VA, I=np.array(I, int), AO=AO, L=LA)

class File:
    """rooms/airship-things.bin (gzip): a length, a table (JSON), corners (24 bytes each), triangles (three numbers of two bytes)"""
    def __init__(s): s.V = []; s.I = []; s.T = {}; s.nv = 0; s.ni = 0
    def put(s, name, lods, size, **more):
        L = []
        for m in lods:
            n = len(m['P']); assert n < 65536, (name, n); q = np.zeros(n, dtype=[('p', '<i2', 3), ('bone', 'u1'), ('ao', 'u1'), ('n', 'i1', 3), ('mat', 'u1'), ('c', 'u1', 3), ('ext', 'u1'), ('uv', '<i2', 2), ('la', 'u1'), ('x', 'u1', 3)])
            q['p'] = np.clip(np.round(m['P'] / size * 32767), -32767, 32767); q['bone'] = [a[3] for a in m['A']]; q['ao'] = np.round(np.clip(m['AO'], 0, 1) * 255); q['n'] = np.round(m['N'] * 127); q['mat'] = [a[1] for a in m['A']]; q['c'] = [[round(max(0, min(1, x)) * 255) for x in a[0]] for a in m['A']]
            q['ext'] = [round(max(0, min(1, a[2])) * 255) for a in m['A']]; q['uv'] = np.clip(np.round(m['U'] * 512), -32767, 32767); q['la'] = np.round(255 * np.clip(np.sqrt(m['L'] / 4), 0, 1)); q['x'][:, 0] = [min(255, round(a[5] / size * 20000)) if len(a) > 5 else 0 for a in m['A']]; L.append([s.nv, n, s.ni, len(m['I'])]); s.V.append(q.tobytes()); s.I.append(m['I'].astype('<u2').tobytes()); s.nv += n; s.ni += len(m['I'])
        s.T[name] = dict(size=round(size, 5), lods=L, **more); print(name, 'corners', [l[1] for l in L], 'triangles', [l[3] // 3 for l in L], flush=True)
    def write(s, path):
        t = json.dumps(s.T, separators=(',', ':')).encode(); t += b' ' * (-(len(t) + 4) % 8); b = struct.pack('<I', len(t)) + t + b''.join(s.V) + b''.join(s.I); g = gzip.compress(b, 9, mtime=0); open(path, 'wb').write(g); print(path.split('/')[-1], len(b) // 1024, 'KB, packed', len(g) // 1024, flush=True)
