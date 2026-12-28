import bpy, os; from mathutils import Vector; from PIL import Image
def shoot(name, C, w, h, lens=60, spp=20, smooth=True):
    sc = bpy.context.scene
    for o in sc.objects:
        if o.type == 'MESH' and smooth: o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.resolution_x = w; sc.render.resolution_y = h
    if not sc.world: wd = bpy.data.worlds.new('w'); sc.world = wd; bg = wd.node_tree.nodes.get('Background') if wd.node_tree else None; wd.color = (.12, .12, .14)
    def at(o, p, q): o.location = p; o.rotation_euler = (Vector(q) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    if not any(o.type == 'LIGHT' for o in sc.objects):
        for p, e, s in (((-2.2, 2.6, 3.0), 170, .5), ((3, -1, 2.2), 60, 1.)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; at(bpy.data.objects.new('l', l), p, (0, 0, 1.1))
    I = []
    for i, (p, q) in enumerate(C): c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); at(o, p, q); sc.camera = o; f = f'out/{name}{i}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); I.append(Image.open(f).convert('RGB'))
    S = Image.new('RGB', (w * len(I), h)); [S.paste(m, (i * w, 0)) for i, m in enumerate(I)]; S.save(f'out/{name}.jpg', quality=90)
