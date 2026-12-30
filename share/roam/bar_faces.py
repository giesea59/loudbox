"""python bar_faces.py [name …]   portraits of the people of the bar, for the posters and the frames on its walls -> tex/faces/<name>.png (black and white). ROCKETBOX names the avatars' folder"""
import bpy, sys, os, glob, math, numpy as np
from mathutils import Vector
H = os.path.dirname(os.path.abspath(__file__)); RB = os.environ.get('ROCKETBOX', H + '/people/Microsoft-Rocketbox') + '/Assets/Avatars'; os.makedirs(H + '/tex/faces', exist_ok=True)
CAST = dict(hank='Male_Adult_14', mae='Female_Adult_13', sal='Male_Adult_13', duke='Male_Adult_07', kid='Male_Adult_17', eddie='Male_Adult_16', needles='Male_Adult_18', rosa='Female_Adult_15', marge='Female_Adult_09')
KEY = dict(duke=(-1, 25), kid=(1, -22), eddie=(-1, 18), needles=(1, -16), rosa=(-1, 20), marge=(1, -20))   # from which side the light comes, how far they turn
def shot(n):
    a = CAST[n]; d = glob.glob(f'{RB}/*/{a}')[0]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='io_scene_fbx'); bpy.ops.import_scene.fbx(filepath=f'{d}/Export/{a}.fbx'); T = glob.glob(d + '/Textures/*.tga'); f = lambda k: next((t for t in sorted(T) if k in t), None)
    for m in bpy.data.materials:
        m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0], o.inputs[0]); k = 'head' if 'head' in m.name else 'opacity' if 'opac' in m.name else 'body'; im = f(k + '_color')
        if im: i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(im); t.links.new(i.outputs[0], b.inputs['Base Color']); (t.links.new(i.outputs[1], b.inputs['Alpha']) if k == 'opacity' else None)
        q = f(k + '_normal')
        if q and k != 'opacity': i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(q); i.image.colorspace_settings.name = 'Non-Color'; nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(i.outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
        b.inputs['Roughness'].default_value = .5 if k == 'head' else .8
    A = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); B = A.pose.bones; side, turn = KEY.get(n, (-1, 8))
    for s, q in (('L', 1), ('R', -1)):   # the arms down (up, for those who fight)
        b = B.get(f'Bip01 {s} UpperArm'); b.rotation_mode = 'XYZ'; M = A.matrix_world @ b.matrix; ax = (M.to_3x3().inverted() @ Vector((0, 1, 0))).normalized(); from mathutils import Matrix; b.matrix_basis = Matrix.Rotation(math.radians(62 * q), 4, ax)
    bpy.context.view_layer.update(); hd = A.matrix_world @ B['Bip01 Head'].head; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 40; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = 420, 500; s.view_settings.view_transform = 'Standard'; W = bpy.data.worlds.new('w'); s.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.035, .035, .04, 1); W.node_tree.nodes['Background'].inputs[1].default_value = 1.
    c = bpy.data.cameras.new('c'); c.lens = 70; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; t = math.radians(turn); at = hd + Vector((0, 0, -.02)); fr = Vector((math.sin(t), -math.cos(t), .04)); o.location = at + fr * 1.42; o.rotation_euler = (at - o.location).to_track_quat('-Z', 'Y').to_euler()
    for p, e, z in (((side * .9, -1.0, .8), 34, .25), ((-side * 1.1, .7, .5), 26, .2), ((-side * .8, -1.4, -.1), 3.5, .5)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = z; q = bpy.data.objects.new('l', l); q.location = hd + Vector(p); q.rotation_euler = (hd - q.location).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(q)
    s.render.film_transparent = False; s.render.image_settings.color_mode = 'BW'; s.render.filepath = f'{H}/tex/faces/{n}.png'; bpy.ops.render.render(write_still=True)
for n in sys.argv[1:] or CAST: shot(n)
