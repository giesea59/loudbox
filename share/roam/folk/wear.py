"""Clothes: a solid a little bigger than the body, made into an even sheet, cut open, and hung on the body by Blender's cloth while the body goes from standing into its pose."""
import bpy, bmesh, numpy as np, math, time
from body import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SC = lambda: bpy.context.scene
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, v, F):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, f)) for f in F]); me.update(); o = bpy.data.objects.new(name, me); SC().collection.objects.link(o); return o
def arr(me): v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); return v.reshape(-1, 3).astype(float), [tuple(p.vertices) for p in me.polygons]
def evald(o): d = bpy.context.evaluated_depsgraph_get(); d.update(); e = o.evaluated_get(d); me = e.to_mesh(); r = arr(me); e.to_mesh_clear(); return r
def drop(o): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def used(v, F, *more):
    I = np.unique([i for f in F for i in f]); m = np.full(len(v), -1); m[I] = np.arange(len(I)); return (v[I], [tuple(m[i] for i in f) for f in F], *[a[I] for a in more], I)
def normals(v, F):
    n = np.zeros_like(v)
    A = np.array([f[:3] for f in F]); c = np.cross(v[A[:, 1]] - v[A[:, 0]], v[A[:, 2]] - v[A[:, 0]]); Q = [(k, f) for k, f in enumerate(F) if len(f) > 3]
    if Q: B = np.array([f[:4] for _, f in Q]); c2 = np.cross(v[B[:, 2]] - v[B[:, 0]], v[B[:, 3]] - v[B[:, 0]]); c[[k for k, _ in Q]] += c2
    for j in range(max(len(f) for f in F)): I = [k for k, f in enumerate(F) if len(f) > j]; np.add.at(n, np.array([F[k][j] for k in I]), c[I])
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def close(v, F):   # holes filled
    bm = bmesh.new(); [bm.verts.new(p) for p in v]; bm.verts.ensure_lookup_table()
    for f in F:
        try: bm.faces.new([bm.verts[i] for i in f])
        except ValueError: pass
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('x'); bm.to_mesh(me); bm.free(); r = arr(me); bpy.data.meshes.remove(me); return r
def sheet(parts, size, smooth=2):
    """closed solids -> one even skin round all of them"""
    v = np.concatenate([p[0] for p in parts]); F = []; o = 0
    for p in parts: F += [tuple(i + o for i in f) for f in p[1]]; o += len(p[0])
    x = obj('s', v, F); m = x.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size; m.adaptivity = 0; q = x.modifiers.new('k', 'SMOOTH'); q.factor = .5; q.iterations = smooth; r = evald(x); drop(x); return r
def near(v, sv, sw, k=4):
    """weights for cloth: from the closest bits of the body"""
    from mathutils.kdtree import KDTree
    t = KDTree(len(sv)); [t.insert(p, i) for i, p in enumerate(sv)]; t.balance(); w = np.zeros((len(v), sw.shape[1]), np.float32)
    for j, p in enumerate(v):
        for c, i, d in t.find_n(p, k): w[j] += sw[i] / (d + .004)
    return w / w.sum(1, keepdims=True)
TI = np.unique([i for f, t in faces('helper-tights') for i in f]); TF = [f for f, t in faces('helper-tights')]
def suit(B, fit):
    """the body stocking, let out: fit(where, side-limb info) moves each point"""
    v, F, I = used(B.v, TF); n = normals(v, F); w = W[I]; v = fit(v, n, w); return close(v, F)
dom = lambda w, *names: sum(w[:, BI[b]] for b in BONES if any(b.startswith(n) for n in names))
def axis_r(v, P):   # distance from a bent line, how far along it, the foot of the perpendicular
    best = np.full(len(v), 9.); at = np.zeros(len(v)); foot = np.zeros_like(v); l0 = 0
    for a, b in zip(P, P[1:]): d = b - a; L = np.linalg.norm(d); t = np.clip((v - a) @ d / L / L, 0, 1); q = a + t[:, None] * d; r = np.linalg.norm(v - q, axis=1); k = r < best; best[k] = r[k]; at[k] = l0 + t[k] * L; foot[k] = q[k]; l0 += L
    return best, at / l0, foot
def limbs(v, w, B, names, P, fn, ease):
    """a tube of cloth round an arm or a leg: at least fn(how far along) from the bone, and ease from the skin"""
    k = dom(w, *names); r, t, q = axis_r(v, P); d = (v - q) / (r[:, None] + 1e-9); R = np.maximum(r + ease, np.array([fn(x) for x in t])); m = np.clip(k * 1.6 - .3, 0, 1)[:, None]; return v * (1 - m) + (q + d * R[:, None]) * m
def loft(rings):   # closed solid out of flat outlines with the same number of points
    n = len(rings[0]); v = np.concatenate(rings); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)]; return v, F + [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
def girth(v, z, dz, ease, n=40, soft=.035):
    """what a tape round the body at height z measures: an outline (hull), let out"""
    p = v[np.abs(v[:, 2] - z) < dz][:, :2]; c = np.array([0, np.median(p[:, 1])]); a = np.arange(n) / n * 2 * pi; d = np.stack([np.cos(a), np.sin(a)], 1); h = ((p - c) @ d.T).max(0) + ease   # support function: its envelope is the hull
    q = np.stack([h, np.roll(h, -1)], 1); da = 2 * pi / n; r = np.stack([(q[:, 0] * np.sin(a + da) - q[:, 1] * np.sin(a)) / np.sin(da), (q[:, 1] * np.cos(a) - q[:, 0] * np.cos(a + da)) / np.sin(da)], 1); return np.column_stack([r + c, np.full(n, z)])
def cut(v, F, keep): k = keep(v); G = [f for f in F if all(k[i] for i in f)]; v, G, I = used(v, G); return v, G
def biggest(v, F):   # only the largest piece that hangs together
    p = np.arange(len(v))
    def f(i):
        while p[i] != i: p[i] = p[p[i]]; i = p[i]
        return i
    for q in F:
        a = f(q[0])
        for i in q[1:]: p[f(i)] = a
    r = np.array([f(i) for i in range(len(v))]); b = np.bincount(r).argmax(); G = [q for q in F if r[q[0]] == b]; v, G, I = used(v, G); return v, G
def path(P, n=12):
    """the way from standing at ease into the pose, in n + 1 steps"""
    from mathutils import Matrix
    Q = [Matrix(R.tolist()).to_quaternion() for R in P.R]; I = Matrix.Identity(3).to_quaternion(); out = []
    for k in range(n + 1): t = k / n; t = t * t * (3 - 2 * t); q = Pose.__new__(Pose); q.B = P.B; q.R = np.array([np.array(I.slerp(x, t).to_matrix()) for x in Q]); q.t = P.t; q.shift = P.shift * t; q.solve(); out.append(q)
    return out
def keys(o, S, f0, f1):
    """shapes one after another, between two moments"""
    o.shape_key_add(name='b'); n = len(S) - 1
    for k, v in enumerate(S): s = o.shape_key_add(name=f'k{k}'); s.data.foreach_set('co', np.asarray(v, np.float32).ravel()); s.slider_max = 1
    K = o.data.shape_keys.key_blocks
    for k in range(n + 1):
        t = f0 + (f1 - f0) * k / n; d = (f1 - f0) / n
        for a, x in ((t - d, 0), (t, 1), (t + d, 0)):
            if k == n and a > t: continue
            if k == 0 and a < t: continue
            K[f'k{k}'].value = x; K[f'k{k}'].keyframe_insert('value', frame=a)
    ac = o.data.shape_keys.animation_data.action
    try: fc = ac.fcurves
    except AttributeError: fc = [c for l in ac.layers for st in l.strips for b in st.channelbags for c in b.fcurves]
    for c in fc:
        for p in c.keyframe_points: p.interpolation = 'LINEAR'
CLOTH = dict(wool=dict(mass=.45, tension=20, bend=4., air=1.5), denim=dict(mass=.40, tension=30, bend=3., air=1.), knit=dict(mass=.32, tension=9, bend=1.2, air=1.), cotton=dict(mass=.18, tension=15, bend=.35, air=1.), leather=dict(mass=.6, tension=40, bend=9., air=1.))
def hang(P, pieces, body=None, move=34, rest=34, wind=None, colliders=(), floor=False):
    """pieces: {name: dict(v, F, w, pin (0..1 per point), kind)} from the inside out; returns {name: points in the pose}"""
    B = P.B; S = path(P); cv, cF, cw = body; x = obj('body', cv, cF); keys(x, [q.skin(cv, cw) for q in S], 1, move); m = x.modifiers.new('c', 'COLLISION'); x.collision.thickness_outer = .004; x.collision.thickness_inner = .02; x.collision.cloth_friction = 8; out = {}
    for c in colliders: o = obj('col', *c); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .004; o.collision.cloth_friction = 12
    SC().frame_start = 1; SC().frame_end = move + rest
    for name, p in pieces.items():
        t = time.time(); o = obj(name, p['v'], p['F']); keys(o, [q.skin(p['v'], p['w']) for q in S], 1, move); g = o.vertex_groups.new(name='pin')
        for w_ in np.unique(np.round(p['pin'], 2)):
            if w_ > 0: g.add([int(i) for i in np.nonzero(np.round(p['pin'], 2) == w_)[0]], float(w_), 'REPLACE')
        k = CLOTH[p['kind']]; m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = k['mass']; s.air_damping = k['air']; s.tension_stiffness = s.compression_stiffness = k['tension']; s.shear_stiffness = k['tension'] * .4; s.bending_stiffness = k['bend']; s.tension_damping = s.compression_damping = 12; s.bending_damping = 1.; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1.; s.shrink_min = p.get('shrink', 0.); c = m.collision_settings; c.distance_min = .004; c.collision_quality = 3; c.use_self_collision = p.get('self', False); c.self_distance_min = .004; m.point_cache.frame_start = 1; m.point_cache.frame_end = move + rest
        x.collision.thickness_outer = p.get('gap', .004)
        for f in range(1, move + rest + 1): SC().frame_set(f)
        v, _ = evald(o); out[name] = v; print(name, len(v), 'points', round(time.time() - t, 1), 's', flush=True)
        # what is worn over it lies on it
        o.modifiers.remove(m); K = o.data.shape_keys; o.shape_key_clear(); o.data.vertices.foreach_set('co', v.astype(np.float32).ravel()); o.data.update()
        if p.get('solid', True) and len(pieces) > 1: pass
        o.hide_render = True
    return out
def rim(v, F, deep=.022, thick=.004):
    """every open edge turned in, so that cloth has a thickness"""
    E = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): E[(a, b)] = f
    O = [(a, b) for a, b in E if (b, a) not in E]; n = normals(v, F); nv, G = list(v), list(F); M = {}; nb = {}
    for a, b in O: f = E[(a, b)]; c = v[list(f)].mean(0); [nb.setdefault(i, []).append(c - (v[a] + v[b]) / 2) for i in (a, b)]
    def mk(i, k):
        if (i, k) not in M: d = np.mean(nb[i], 0); d /= np.linalg.norm(d) + 1e-9; M[(i, k)] = len(nv); nv.append(v[i] - n[i] * thick * (1 if k else .8) + d * (deep if k else 0))
        return M[(i, k)]
    src = {}
    for a, b in O: G.append((b, a, mk(a, 0), mk(b, 0))); G.append((mk(b, 0), mk(a, 0), mk(a, 1), mk(b, 1)))
    for (i, k), j in M.items(): src[j] = i
    return np.array(nv), G, np.array([src.get(j, j) for j in range(len(nv))])
class On:
    """places on a piece of cloth, named by where they were before it was hung: details are laid on through this"""
    def __init__(s, v0, F, v1): s.v0, s.F, s.v1 = v0, F, v1; s.T = BVHTree.FromPolygons([Vector(p) for p in v0], F); s.n = normals(v1, F)
    def ray(s, o, d):
        h = s.T.ray_cast(Vector(o), Vector(d))
        return None if h[0] is None else s._at(h[2], np.array(h[0]))
    def near(s, p): h = s.T.find_nearest(Vector(p)); return s._at(h[2], np.array(h[0]))
    def _at(s, i, p):
        f = list(s.F[i]); q = s.v0[f]; w = 1 / (np.linalg.norm(q - p, axis=1) + 1e-5) ** 2; 
        if len(f) == 4:   # inside a square: by solving for its two shares
            a, b, c, d = q; u = v_ = .5
            for _ in range(6): r = a * (1 - u) * (1 - v_) + b * u * (1 - v_) + c * u * v_ + d * (1 - u) * v_ - p; du = (b - a) * (1 - v_) + (c - d) * v_; dv = (d - a) * (1 - u) + (c - b) * u; J = np.array([[du @ du, du @ dv], [du @ dv, dv @ dv]]) + np.eye(2) * 1e-12; e = np.linalg.solve(J, [du @ r, dv @ r]); u -= e[0]; v_ -= e[1]
            w = np.array([(1 - u) * (1 - v_), u * (1 - v_), u * v_, (1 - u) * v_])
        w = w / w.sum(); return w @ s.v1[f], (lambda n: n / np.linalg.norm(n))(w @ s.n[f]), f, w
def slice_(v, F, at, no, where=lambda p: True):
    """cut clean along a plane: what lies on the side of `no` goes, of the pieces that `where` names"""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]
    for f in F: bm.faces.new([vs[i] for i in f])
    bm.normal_update(); g = [f for f in bm.faces if where(np.array(f.calc_center_median()))]; geo = list({x for f in g for x in (*f.verts, *f.edges)}) + g; bmesh.ops.bisect_plane(bm, geom=geo, dist=.0035, plane_co=Vector(at), plane_no=Vector(no)); no = Vector(no).normalized(); at = Vector(at)
    kill = [f for f in bm.faces if where(np.array(f.calc_center_median())) and (f.calc_center_median() - at).dot(no) > 0]; bmesh.ops.delete(bm, geom=kill, context='FACES'); bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context='VERTS'); bmesh.ops.dissolve_degenerate(bm, dist=.002, edges=bm.edges); me = bpy.data.meshes.new('x'); bm.to_mesh(me); bm.free(); r = arr(me); bpy.data.meshes.remove(me); return biggest(*r)
