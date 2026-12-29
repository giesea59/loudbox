"""step 2, in Blender: blender -b -t 8 -P cut.py : the left half is kept, taken down to four levels, the finest one gets its place on the picture (uv) -> work/levels.npz"""
import bpy, bmesh, numpy as np, os
D = os.path.dirname(os.path.abspath(__file__)); Z = np.load(D + '/work/fine.npz'); P, Q = Z['P'], Z['Q']; bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('cow'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(0, Q.size, 4)); me.update(calc_edges=True); me.validate()
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0006)
for f in [f for f in bm.faces if not f.is_valid]: bm.faces.remove(f)
bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); print('half', len(me.vertices), len(me.polygons))
ob = bpy.data.objects.new('cow', me); bpy.context.collection.objects.link(ob); out = {}
def level(src, n, name, keep):
    o = src.copy(); o.data = src.data.copy(); o.name = name; bpy.context.collection.objects.link(o); vg = o.vertex_groups.new(name='head'); co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    # the head, the feet and the outline keep more
    w = np.clip((co[:, 1] - .95) / .12, 0, 1) * np.clip((co[:, 2] - .95) / .1, 0, 1); low = np.clip((.60 - co[:, 2]) / .1, 0, 1); nk = np.clip((co[:, 1] - .30) / .15, 0, 1) * np.clip((co[:, 2] - .80) / .2, 0, 1) * .30; low = np.maximum(low, nk / .35); eye = np.clip(1.6 - np.linalg.norm(co - np.array(EYE), axis=1) / .035, 0, 1); top = np.clip((co[:, 2] - 1.18) / .06, 0, 1) * np.clip((.20 - co[:, 0]) / .06, 0, 1) * np.clip((-.35 - co[:, 1]) / .15, 0, 1) * .22; w = np.maximum(np.maximum(np.maximum(w * .55, low * .35), eye), top)
    for v in np.nonzero(w > .02)[0]: vg.add([int(v)], float(w[v]), 'REPLACE')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(o.data.polygons); m.vertex_group = 'head' if keep else ''; m.invert_vertex_group = True; m.vertex_group_factor = keep; m.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = o; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); nm = bpy.data.meshes.new_from_object(e); o.modifiers.clear(); o.data = nm; print(name, len(nm.vertices), len(nm.polygons)); return o
import sys; sys.path.insert(0, D); import body; B = body.build('cow'); a = body.COW['head_a']; o_ = body.COW['head_o']; t, v = B.eye[1], B.eye[2]; EYE = (B.eye[0] + .02, o_[1] + t * np.cos(a) - v * np.sin(a), o_[2] + t * np.sin(a) + v * np.cos(a))
L = [level(ob, 19500, 'l0', 1.6)]; L.append(level(L[0], 5000, 'l1', 1.2)); L.append(level(L[1], 1150, 'l2', 0)); L.append(level(L[2], 300, 'l3', 0))
o = L[0]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=.004, area_weight=.3, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0035, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
for i, o in enumerate(L):
    m = o.data; p = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', p); q = np.empty(len(m.polygons) * 3, int); m.loops.foreach_get('vertex_index', q); out['P%d' % i] = p.reshape(-1, 3); out['T%d' % i] = q.reshape(-1, 3)
    if i == 0: u = np.empty(len(m.loops) * 2); m.uv_layers.active.data.foreach_get('uv', u); out['U0'] = u.reshape(-1, 3, 2)
# the coarser levels borrow their places on the picture from the finest: every triangle takes the island its middle lies on
from mathutils.bvhtree import BVHTree
from mathutils import Vector
P0, T0, U0 = out['P0'], out['T0'], out['U0']; key = {}; par = list(range(len(T0)))
def root(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for i in range(len(T0)):
    for c in range(3):
        k = (int(T0[i, c]), round(float(U0[i, c, 0]), 5), round(float(U0[i, c, 1]), 5)); par[root(i)] = root(key.setdefault(k, i))
isl = np.array([root(i) for i in range(len(T0))]); ids = np.unique(isl); print('islands', len(ids), sorted([int((isl == k).sum()) for k in ids])[-12:]); V = [Vector(p) for p in P0]; whole = BVHTree.FromPolygons(V, [tuple(int(a) for a in t) for t in T0]); own = {}
for k in ids: f = np.nonzero(isl == k)[0]; own[k] = (f, BVHTree.FromPolygons(V, [tuple(int(a) for a in T0[i]) for i in f]))
def place(k, p):
    f, b = own[k]; q, n, i, d = b.find_nearest(Vector(p)); i = f[i]; a, b_, c = P0[T0[i]]; e0, e1, e2 = b_ - a, c - a, np.array(q) - a; d00, d01, d11, d20, d21 = e0 @ e0, e0 @ e1, e1 @ e1, e2 @ e0, e2 @ e1; D_ = max(d00 * d11 - d01 * d01, 1e-14); v = (d11 * d20 - d01 * d21) / D_; w = (d00 * d21 - d01 * d20) / D_; return U0[i, 0] * (1 - v - w) + U0[i, 1] * v + U0[i, 2] * w
Pn, Tn = out['P1'], out['T1']; out['U1'] = np.array([[place(k, Pn[j]) for j in t] for t, k in ((t, isl[whole.find_nearest(Vector(Pn[t].mean(0)))[2]]) for t in Tn)])
np.savez(D + '/work/levels.npz', eye=np.array(EYE), **out); u = out['U0']; ar = np.abs(np.cross(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0])).sum() / 2; print('uv used', ar)
