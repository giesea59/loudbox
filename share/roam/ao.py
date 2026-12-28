"""python ao.py  -> out/ao.npz: how much of the sky each point of the passers-by sees (their lamps are worked out as they walk)"""
import os, bpy, numpy as np; import scene; from scene import *
start(256, 64, 64); s = bpy.context.scene; W = s.world.node_tree.nodes['Background']; W.inputs[0].default_value = (1, 1, 1, 1); W.inputs[1].default_value = 1.; scene.BAKING = False; FK, _ = folk(('driver',) if os.environ.get('STREET') else ('abel', 'june')); r = {}; s.cycles.use_denoising = False
for i, (n, (o, q)) in enumerate(FK.items()): o.location = (i * 30, 0, 0)
bpy.context.view_layer.update()
for i, (n, (o, q)) in enumerate(FK.items()):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; a = o.data.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}, target='VERTEX_COLORS'); b = np.empty(len(q['wv']) * 4, np.float32); a.data.foreach_get('color', b); r[n] = np.repeat(np.clip(b.reshape(-1, 4)[:, :3].mean(1, keepdims=True), 0, 1), 3, 1); print(n, r[n].mean())
np.savez(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'folk', 'out', 'ao.npz'), **r)
