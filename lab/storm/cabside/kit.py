"""Tools for the sides of the cab (side.py). Truck's measure: x right, y ahead, z up, metres from the eye. A point on a door is said as
(d, y, z): d = how far it stands out of the door's plane towards the one who sits there. S: which side is built (-1 the driver's, 1 the other)."""
import bpy, bmesh, numpy as np, math
S = [-1]; COL = ['base']; LOW = [False]; OBJ = []
def wall(z): return 1.05 - .05 * np.maximum(0, (np.asarray(z, float) + .27) / .69)
def P(d, y, z): d, y, z = np.broadcast_arrays(np.asarray(d, float), y, z); return np.stack([S[0] * (wall(z) - d), y, z], -1)
def add(name, verts, faces, mat, smooth=True, flip=None):
    me = bpy.data.meshes.new(name); f = [tuple(int(i) for i in q) for q in faces]
    if S[0] > 0 if flip is None else flip: f = [q[::-1] for q in f]
    me.from_pydata([tuple(map(float, v)) for v in np.asarray(verts).reshape(-1, 3)], [], f); me.validate(); me.update()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o['part'] = COL[0]
    if mat: me.materials.append(mat)
    OBJ.append(o); return o
def grid(name, pts, mat, closed=(False, False), **k):
    """pts: [i][j] points: a skin"""
    p = np.asarray(pts, float); n, m = p.shape[:2]; f = []
    for i in range(n if closed[0] else n - 1):
        for j in range(m if closed[1] else m - 1): a, b = (i + 1) % n, (j + 1) % m; f.append((i * m + j, a * m + j, a * m + b, i * m + b))
    return add(name, p.reshape(-1, 3), f, mat, **k)
def un(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def curve(q, n=0, closed=False):
    """a soft line through points"""
    q = np.asarray(q, float)
    if len(q) < 3 and not closed: return q
    n = n or len(q) * 6; out = []; N = len(q); segs = N if closed else N - 1
    for t in np.linspace(0, segs, n, endpoint=not closed):
        k = min(int(t), segs - 1); f = t - k; g = (lambda i: q[i % N]) if closed else (lambda i: q[min(max(i, 0), N - 1)]); a, b, c, d = g(k - 1), g(k), g(k + 1), g(k + 2)
        out.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(out)
def soft(q, n, r=.016, closed=False):
    """straight ways with truly round corners (evenly walked, then smoothed over r metres): no kinks where points lie close together"""
    q = np.asarray(q, float); m = 900; p = even(np.r_[q, q[:1]] if closed else q, m); L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); k = max(1, int(3 * r / (L / m))); w = np.exp(-.5 * (np.arange(-k, k + 1) * (L / m) / r) ** 2); w /= w.sum()
    if closed: p = p[:-1]; e = np.r_[p[-k:], p, p[:k]]
    else: e = np.r_[2 * p[0] - p[k:0:-1], p, 2 * p[-1] - p[-2:-k - 2:-1]]
    p = np.stack([np.convolve(e[:, i], w, 'valid') for i in range(p.shape[1])], 1); return even(np.r_[p, p[:1]], n)[:-1] if closed else even(p, n - 1)
def tube(name, path, r, mat, n=12, closed=False, up=None, caps=True, **k):
    """a rod along a path. r: a number, or (r, i) -> outline [(a, b)] in its own cross plane"""
    p = np.asarray(path, float); T = un(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else un(np.gradient(p, axis=0)); u = un(np.cross(T[0], up if up is not None else ([0, 0, 1] if abs(T[0][2]) < .9 else [0, 1, 0]))); rings = []
    if LOW[0]: n = max(6, n // 2)
    for i in range(len(p)):
        u = un(u - T[i] * np.dot(u, T[i])); v = np.cross(T[i], u); q = r(i / max(1, len(p) - 1)) if callable(r) else r
        if np.isscalar(q): a = np.linspace(0, 2 * np.pi, n, endpoint=False); o = np.stack([np.cos(a), np.sin(a)], 1) * q
        else: o = np.asarray(q)
        rings.append(p[i] + o[:, :1] * u + o[:, 1:] * v)
    if caps and not closed: rings = [np.repeat(rings[0].mean(0)[None], len(rings[0]), 0)] + rings + [np.repeat(rings[-1].mean(0)[None], len(rings[0]), 0)]
    return grid(name, rings, mat, closed=(closed, True), flip=False, **k)
def turned(name, prof, at, ax, mat, n=40, **k):
    """turned on a lathe: prof [(radius, along)], standing at a point, along ax"""
    ax = un(ax); u = un(np.cross(ax, [0, 0, 1] if abs(ax[2]) < .9 else [0, 1, 0])); v = np.cross(ax, u); n = max(10, n // 3) if LOW[0] else n; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return grid(name, [[np.asarray(at) + ax * h + (u * math.cos(t) + v * math.sin(t)) * r for t in a] for r, h in prof], mat, closed=(False, True), flip=False, **k)
def box(name, c, half, mat, r=.004, rot=None, seg=3, **k):
    """a block with round edges, in the truck's measure"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: v.co = [v.co[i] * half[i] for i in range(3)]
    if r > 0 and not (LOW[0] and r < .012): bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(half) * .98), segments=1 if LOW[0] else seg, profile=.5, affect='EDGES')
    R = np.eye(3) if rot is None else np.asarray(rot); V = np.array([v.co[:] for v in bm.verts]) @ R.T + np.asarray(c); bm.verts.index_update(); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
    return add(name, V, F, mat, flip=False, **k)
def rot(ax, a): c, s = math.cos(a), math.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rr(y, z, c, h, r):
    """how far a place lies outside a rectangle with round corners (inside: below 0)"""
    a, b = np.abs(y - c[0]) - h[0] + r, np.abs(z - c[1]) - h[1] + r; return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
def ring(c, h, r, n=120):
    """the edge of such a rectangle, as evenly spaced (y, z)"""
    q = []
    for k, (sy, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for a in np.linspace(0, np.pi / 2, 9): t = a + k * np.pi / 2; q.append((c[0] + sy * (h[0] - r) + r * math.cos(t), c[1] + sz * (h[1] - r) + r * math.sin(t)))
    return even(np.array(q + q[:1]), n)[:-1]
def even(q, n): q = np.asarray(q, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, s[-1], n + 1); return np.stack([np.interp(t, s, q[:, i]) for i in range(q.shape[1])], 1)
def stitches(name, line, mat, step=.0075, r=.0009):
    """a seam: short threads that go in and out"""
    if LOW[0]: return
    q = np.asarray(line, float); L = np.linalg.norm(np.diff(q, axis=0), axis=1).sum(); n = int(L / step); e = even(q, n); V, F = [], []
    for i in range(n):
        a, b = e[i], e[i + 1]; a, b = a + (b - a) * .14, b - (b - a) * .14; t = un(b - a); out = np.array([-S[0], 0, 0.]); w = np.cross(t, out); k = len(V)
        for f, h in ((0, 0), (.25, .8), (.75, .8), (1, 0)):
            c = a + (b - a) * f + out * h * r
            for g in range(6): V.append(c + (w * math.cos(g * 1.0472) + out * math.sin(g * 1.0472)) * r)
        for m in range(3):
            for g in range(6): F.append((k + m * 6 + g, k + m * 6 + (g + 1) % 6, k + m * 6 + 6 + (g + 1) % 6, k + m * 6 + 6 + g))
    return add(name, V, F, mat, flip=False)
def screw(at, ax, mat, dark, r=.0062, slot=None, cross=True):
    ax = un(ax); turned('screw', [(0, r * .55), (r * .5, r * .52), (r * .85, r * .34), (r, .0002), (r, -.002)], at, ax, mat, 18)
    if LOW[0]: return
    a = slot if slot is not None else hash((round(float(at[1]), 3), round(float(at[2]), 3))) % 100 * .0314; u = un(np.cross(ax, [0, 0, 1])); v = np.cross(ax, u)
    for t in ((a, a + 1.5708) if cross else (a,)):
        w = u * math.cos(t) + v * math.sin(t); R = np.stack([w, np.cross(ax, w), ax], 1); box('slot', np.asarray(at) + ax * r * .47, (r * .62, r * .13, r * .12), dark, 0, R)

# ---------- what things are made of ----------
def material(name, make):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; make(N(t)); return m
class N:
    """shorter words for nodes"""
    def __init__(s, t): s.t = t; s.b = t.nodes['Principled BSDF']; s.g = s.new('ShaderNodeNewGeometry')
    def new(s, k, **p):
        n = s.t.nodes.new(k)
        for a, v in p.items(): setattr(n, a, v)
        return n
    def lk(s, a, b): s.t.links.new(a, b)
    def put(s, i, v):
        if hasattr(v, 'is_output'): s.lk(v, i)
        else: i.default_value = v
    def m(s, op, a, b=0., c=0.):
        n = s.new('ShaderNodeMath', operation=op)
        for i, v in zip(n.inputs, (a, b, c)): s.put(i, v)
        return n.outputs[0]
    def ns(s, scale, detail=2., rough=.55, off=0., stretch=None):
        v = s.g.outputs['Position']; mp = s.new('ShaderNodeMapping'); s.lk(v, mp.inputs[0]); mp.inputs[1].default_value = (off, off * 1.7, off * .3); mp.inputs[3].default_value = stretch or (1, 1, 1)
        n = s.new('ShaderNodeTexNoise'); s.lk(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n.outputs[0]
    def ss(s, a, b, v): n = s.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.put(n.inputs[0], v); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
    def mix(s, f, a, b):
        n = s.new('ShaderNodeMix', data_type='RGBA'); s.put(n.inputs[0], f)
        for i, v in ((6, a), (7, b)): s.put(n.inputs[i], v if hasattr(v, 'is_output') else (*v, 1))
        return n.outputs[2]
    def edge(s, r=.004):
        """1 on sharp outer edges"""
        b = s.new('ShaderNodeBevel'); b.samples = 6; b.inputs[0].default_value = r; d = s.new('ShaderNodeVectorMath', operation='DOT_PRODUCT'); s.lk(b.outputs[0], d.inputs[0]); s.lk(s.g.outputs['Normal'], d.inputs[1]); return s.ss(.996, .90, d.outputs['Value'])
    def hole(s, d=.03): a = s.new('ShaderNodeAmbientOcclusion'); a.samples = 6; a.inputs['Distance'].default_value = d; return a.outputs['AO']
    def near(s, y, z, ry, rz):
        """1 round a place on the door"""
        x = s.new('ShaderNodeSeparateXYZ'); s.lk(s.g.outputs['Position'], x.inputs[0]); a = s.m('DIVIDE', s.m('SUBTRACT', x.outputs[1], y), ry); b = s.m('DIVIDE', s.m('SUBTRACT', x.outputs[2], z), rz); return s.ss(1.0, .0, s.m('SQRT', s.m('ADD', s.m('MULTIPLY', a, a), s.m('MULTIPLY', b, b))))
    def bump(s, h, dist, strength=1., n=None):
        b = s.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist; s.put(b.inputs['Height'], h)
        if n is not None: s.lk(n, b.inputs['Normal'])
        return b.outputs[0]
    def out(s, col, rough, metal=0., nor=None, **k):
        s.put(s.b.inputs['Base Color'], col if hasattr(col, 'is_output') else (*col, 1)); s.put(s.b.inputs['Roughness'], rough); s.put(s.b.inputs['Metallic'], metal)
        if nor is not None: s.lk(nor, s.b.inputs['Normal'])
        for a, v in k.items(): s.put(s.b.inputs[a.replace('_', ' ')], v)
def paint(name, col, worn=1., hands=()):
    def f(n):
        big, mid, fine = n.ns(5, 3), n.ns(38, 4, .6, 3), n.ns(420, 2, .5, 7); c = n.mix(n.ss(.3, .75, big), tuple(v * .82 for v in col), tuple(v * 1.16 for v in col)); c = n.mix(n.m('MULTIPLY', n.ss(.45, .7, fine), .22), c, tuple(v * .6 for v in col))
        """dust and grease in the corners"""; c = n.mix(n.m('MULTIPLY', n.ss(.92, .45, n.hole(.05)), .7), c, (.030, .024, .017)); c = n.mix(n.m('MULTIPLY', n.ss(.48, .62, n.ns(16, 5, .65, 5)), .20), c, (.14, .115, .08))
        w = n.m('MULTIPLY', n.edge(.006), 1.15 * worn); r = n.ss(.50, .60, n.m('ADD', n.m('MULTIPLY', mid, .62), n.m('MULTIPLY', n.ns(150, 3, .6, 11), .42)))
        """where hands and boots go""";  k = 0.
        for y, z, ry, rz, a in hands: k = n.m('MAXIMUM', k, n.m('MULTIPLY', n.near(y, z, ry, rz), a)) if not isinstance(k, float) else n.m('MULTIPLY', n.near(y, z, ry, rz), a)
        scr = n.ss(.61, .66, n.ns(60, 3, .6, 21, (1, .06, 1.6))); chip = n.m('MINIMUM', n.m('ADD', n.m('MULTIPLY', w, n.ss(.42, .56, mid)), n.m('MULTIPLY', k, n.m('MAXIMUM', r, n.m('MULTIPLY', scr, .8)))), 1.); chip = n.ss(.36, .52, chip)
        rust = n.ss(.50, .72, n.ns(75, 4, .6, 13)); c = n.mix(chip, c, n.mix(rust, (.19, .185, .17), (.060, .036, .022))); h = n.m('ADD', n.m('MULTIPLY', n.ns(330, 1, .5, 2), .25), n.m('MULTIPLY', chip, -1.4)); n.out(c, n.mix(chip, (.34,) * 3, (.52,) * 3), n.m('MULTIPLY', chip, n.m('SUBTRACT', 1., rust)), n.bump(h, .0006), Coat_Weight=.25, Coat_Roughness=.2)
    return material(name, f)
def vinyl(name, col, shine=.48):
    def f(n):
        v = n.new('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); n.lk(n.g.outputs['Position'], v.inputs['Vector']); v.inputs['Scale'].default_value = 420; cell = n.ss(.0, .16, v.outputs[0]); big = n.ns(7, 4)
        c = n.mix(n.ss(.3, .72, big), tuple(q * .78 for q in col), tuple(q * 1.18 for q in col)); c = n.mix(n.m('MULTIPLY', n.m('SUBTRACT', 1., cell), .5), c, tuple(q * .35 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.95, .35, n.hole(.03)), .75), c, tuple(q * .16 for q in col)); e = n.edge(.008); rub = n.m('MULTIPLY', n.m('MAXIMUM', e, n.ss(.60, .74, n.ns(11, 4, .6, 9))), .45); c = n.mix(rub, c, tuple(min(1, q * 1.9 + .02) for q in col)); crack = n.m('MULTIPLY', n.ss(.010, .0, n.m('ABSOLUTE', n.m('SUBTRACT', n.ns(13, 6, .62, 17), .5))), n.ss(.64, .70, n.ns(5, 2, .5, 19))); c = n.mix(crack, c, (.012, .009, .007))
        n.out(c, n.m('SUBTRACT', shine + .08, n.m('MULTIPLY', rub, .3)), 0., n.bump(n.m('SUBTRACT', cell, n.m('MULTIPLY', crack, 2.)), .0005, .8))
    return material(name, f)
def plain(name, col, rough=.6, metal=0., grain=300, amt=.25, dirt=.6, bumps=.0004):
    def f(n): g = n.ns(grain, 3); c = n.mix(n.m('MULTIPLY', n.ss(.35, .7, g), amt), col, tuple(q * .45 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.9, .35, n.hole(.02)), dirt), c, tuple(q * .15 for q in col)); n.out(c, rough, metal, n.bump(g, bumps))
    return material(name, f)
def chrome(name='chrome', col=(.62, .60, .56), pit=1.):
    def f(n): p = n.m('MULTIPLY', n.ss(.62, .70, n.ns(260, 4, .65, 3)), pit); film = n.ns(28, 3, .6, 8); c = n.mix(p, col, (.10, .06, .035)); c = n.mix(n.m('MULTIPLY', n.ss(.9, .4, n.hole(.012)), .8), c, (.05, .04, .03)); n.out(c, n.m('ADD', .13, n.m('ADD', n.m('MULTIPLY', film, .22), n.m('MULTIPLY', p, .3))), n.m('SUBTRACT', 1., n.m('MULTIPLY', p, .7)), n.bump(p, .0003, -.6))
    return material(name, f)
def woven(name, col):
    """the band of a belt: ribs across, a finer twill in them"""
    def f(n):
        x = n.new('ShaderNodeSeparateXYZ'); n.lk(n.g.outputs['Position'], x.inputs[0]); y, z = x.outputs[1], x.outputs[2]; r = n.m('SINE', n.m('ADD', n.m('MULTIPLY', z, 2400.), n.m('MULTIPLY', n.m('SINE', n.m('MULTIPLY', y, 1500.)), .9))); r = n.m('MULTIPLY_ADD', r, .5, .5)
        c = n.mix(r, tuple(q * .55 for q in col), tuple(q * 1.25 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.45, .7, n.ns(18, 4)), .35), c, tuple(q * 1.7 for q in col)); n.out(c, .72, 0., n.bump(r, .0004, .8))
    return material(name, f)
