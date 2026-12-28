# look.py: pictures of the models as they come out of finish(): their own corners, normals, colours and occlusion. On the processor, eight threads
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix
def pictures(models, out, arg):
    os.makedirs(out, exist_ok=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 8; sc.cycles.samples = int(arg.get('samples', 24)); sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
    for o in list(sc.objects): bpy.data.objects.remove(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = 3.; s.rotation_euler = (math.radians(50), 0, math.radians(float(arg.get('sun', -40)))); sc.collection.objects.link(s)
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; nt.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .55
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x = int(arg.get('w', 1000)); sc.render.resolution_y = int(arg.get('h', 1000)); lod = int(arg.get('lod', 0)); x = 0; objs = []
    for name, L in models.items():
        q = L[min(lod, len(L) - 1)]; me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in q['P']], [], [tuple(int(i) for i in t) for t in q['I'].reshape(-1, 3)]); c = me.color_attributes.new('c', 'BYTE_COLOR', 'POINT')
        col = np.array([[*[(v ** 2.2) * (.15 + .85 * ao) for v in a[0]], 1] for a, ao in zip(q['A'], q['AO'])], np.float32); c.data.foreach_set('color', col.ravel()); me.normals_split_custom_set_from_vertices([tuple(n) for n in q['N']]); me.materials.append(m); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); P = q['P']; lo, hi = P.min(0), P.max(0); objs.append((name, o, lo, hi))
    for name, o, lo, hi in objs:
        for _, p, _, _ in objs: p.hide_render = p is not o
        c = (lo + hi) / 2; r = np.linalg.norm(hi - lo) / 2
        for i, (az, el) in enumerate([tuple(float(v) for v in t.split('/')) for t in arg.get('from', '-60/8').split(';')]):
            d = Vector((math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el)))); cam.location = Vector(c) + d * r * 4; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = r * 2 / float(arg.get('zoom', 1)); 
            if arg.get('at'): cam.location = Vector([float(v) for v in arg['at'].split('/')]) + d * r * 4
            sc.render.filepath = f'{out}/{name}-{i}.png'; bpy.ops.render.render(write_still=True)
