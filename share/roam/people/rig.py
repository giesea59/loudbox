"""The Rocketbox avatars (Microsoft, MIT licence) -> plain arrays; a recorded movement put on them. rig.load(fbx), rig.motion(fbx)"""
import bpy, numpy as np, os
from mathutils import Matrix
def imp(f):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='io_scene_fbx'); bpy.ops.import_scene.fbx(filepath=f, use_custom_normals=True)
def load(f):
    imp(f); A = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); M = next(o for o in bpy.data.objects if o.type == 'MESH' and 'hipoly' in o.name) if any('hipoly' in o.name for o in bpy.data.objects) else max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = M.data; Mw = np.array(M.matrix_world); Aw = np.array(A.matrix_world)
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); v = v @ Mw[:3, :3].T + Mw[:3, 3]; me.calc_loop_triangles(); T = np.array([t.loops[:] for t in me.loop_triangles]); lv = np.array([l.vertex_index for l in me.loops]); uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); nn = np.array([n.vector[:] for n in me.corner_normals]) @ np.linalg.inv(Mw[:3, :3]); nn = np.nan_to_num(nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12)); mt = np.array([t.material_index for t in me.loop_triangles])
    B = [b.name for b in A.data.bones]; par = [B.index(b.parent.name) if b.parent else -1 for b in A.data.bones]; R = np.array([np.array((A.matrix_world @ b.matrix_local).to_3x3().normalized()) for b in A.data.bones]); H = np.array([(A.matrix_world @ b.head_local)[:] for b in A.data.bones]); gi = {g.index: B.index(g.name) for g in M.vertex_groups if g.name in B}; W = np.zeros((len(v), len(B)), np.float32)
    for i, q in enumerate(me.vertices):
        for g in q.groups:
            if g.group in gi: W[i, gi[g.group]] = g.weight
    W /= W.sum(1, keepdims=True) + 1e-9; K = {}
    if me.shape_keys:
        base = np.empty(len(v) * 3); me.shape_keys.key_blocks[0].data.foreach_get('co', base)
        for k in me.shape_keys.key_blocks[1:]: a = np.empty(len(v) * 3); k.data.foreach_get('co', a); d = ((a - base).reshape(-1, 3)) @ Mw[:3, :3].T; K[k.name] = d.astype(np.float32) if np.abs(d).max() > 1e-6 else None
    return dict(v=v, T=T, lv=lv, uv=uv, nn=nn, mt=mt, mats=[m.name for m in me.materials], B=B, par=par, R=R, H=H, W=W, K={k: d for k, d in K.items() if d is not None})
def motion(f, step=1):
    imp(f); A = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); a, b = map(int, A.animation_data.action.frame_range); B = [p.name for p in A.pose.bones]; G, P = [], []; sc = bpy.context.scene
    for t in range(a, b + 1, step): sc.frame_set(t); Mw = A.matrix_world; G.append([np.array((Mw @ p.matrix).to_3x3().normalized()) for p in A.pose.bones]); P.append([(Mw @ p.head)[:] for p in A.pose.bones])
    H = np.array([(A.matrix_world @ b_.head_local)[:] for b_ in A.data.bones]); R = np.array([np.array((A.matrix_world @ b_.matrix_local).to_3x3().normalized()) for b_ in A.data.bones]); return dict(B=B, G=np.array(G), P=np.array(P), H=H, R=R, fps=sc.render.fps)
def pose(a, m, t, E={}):
    """where every bone of somebody is at a step of a movement: skin rotation and head (all in the avatar's own proportions)"""
    n = len(a['B']); moved = set(); S0 = np.zeros((n, 3, 3)); S = np.zeros((n, 3, 3)); X = np.zeros((n, 3)); ix = [m['B'].index(b) if b in m['B'] else -1 for b in a['B']]; k = a['H'][0][2] / m['H'][m['B'].index(a['B'][0])][2]
    for i in range(n):
        p = a['par'][i]; j = ix[i]; S0[i] = m['G'][t][j] @ a['R'][i].T if j >= 0 else S0[p]; S[i] = S0[i] if p < 0 or not (i in E or p in moved) else S[p] @ S0[p].T @ S0[i] @ E.get(i, np.eye(3)); moved.add(i) if p >= 0 and (i in E or p in moved) else 0; X[i] = m['P'][t][j] * k if p < 0 else X[p] + S[p] @ (a['H'][i] - a['H'][p])
    return S, X
def skin(a, S, X, v=None): v = a['v'] if v is None else v; o = np.zeros_like(v); [o.__iadd__(a['W'][:, i:i + 1] * ((v - a['H'][i]) @ S[i].T + X[i])) for i in range(len(S)) if a['W'][:, i].any()]; return o
