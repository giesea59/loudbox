# builds.py: the things themselves. Meters; on a wall: x along it, z up (0 at the quad's upper edge, down is negative), y = -(how far out); on the ground: x right, y away, z up
def build(c):
    globals().update(c); globals()[T['build']]()
def billboard():
    P0 = ground(*T['at']); R = Matrix.Rotation(math.radians(T['turn']), 3, 'Z'); W, H, U = T['w'], T['h'], T['up']; at = lambda x, y, z: P0 + R @ Vector((x, y, z)); info['base'] = list(P0)
    steel = mat('steel', (.115, .12, .115), .55, .3, noise=.35, scale=2.); wood = mat('wood', (.16, .13, .10), .8, noise=.4, scale=3.); trim = mat('trim', (.30, .33, .29), .55, noise=.25, scale=1.2); zinc = mat('zinc', (.32, .33, .34), .45, .6, noise=.3, scale=4.); white = mat('white', (1, 1, 1), 1.)
    b = lambda x, y, z, sx, sy, sz, m, rz=0, bev=.012: box(at(x, y, z), (sx, sy, sz), m, R @ Matrix.Rotation(rz, 3, 'Y') if rz else R, bev)
    PANEL.append(box(at(0, -.10, U + H / 2), (W, .04, H), white, R)); b(0, .02, U + H / 2, W + .1, .16, H + .1, zinc)
    for s in (-1, 1): b(s * (W / 2 + .13), -.10, U + H / 2, .26, .22, H + .52, trim); b(0, -.10, U + H / 2 + s * (H / 2 + .13), W + .52, .22, .26, trim)
    straw = [mat('grass%d' % k, q, .9) for k, q in enumerate(((.075, .085, .035), (.055, .070, .030), (.11, .10, .05)))]
    import random; random.seed(11)
    def tuft(p, wide, n=46):   # grass that nobody mowed round a post
        for k in range(n):
            a = random.uniform(0, 6.28); r = wide * random.random() ** .7 * .6; q = p + Vector((r * math.cos(a), r * math.sin(a), -.03)); hh = random.uniform(.18, .62) * (1.25 - r / wide); l = random.uniform(-.25, .25) * hh * 1.6; l2 = random.uniform(-.25, .25) * hh * 1.4; w = random.uniform(.012, .03); s = Vector((math.cos(a + 1.5), math.sin(a + 1.5), 0)) * w
            bm = bmesh.new(); v = [bm.verts.new(q - s), bm.verts.new(q + s), bm.verts.new(q + Vector((l * .4, l2 * .4, hh * .6)) + s * .7), bm.verts.new(q + Vector((l * .4, l2 * .4, hh * .6)) - s * .7), bm.verts.new(q + Vector((l, l2, hh)))]; bm.faces.new(v[:4]); bm.faces.new((v[3], v[2], v[4])); obj(bm, 'g', straw[k % 3])
    n = 6
    for i in range(n):   # posts, their feet in the grass, braces behind
        x = -W / 2 + W * (i + .5) / n; b(x, .34, (U + H) / 2 - .1, .24, .30, U + H - .2, steel); tuft(at(x, .30, 0), 1.0); tuft(at(x, 3.1, 0), .7, 26); tube([at(x, .34, U + H * .62), at(x, 3.1, 0)], .07, steel)
        for z in (.18, .5, .82): b(x, .20, U + H * z, .12, .12, .12, zinc)
    for z in (.10, .37, .63, .90): b(0, .20, U + H * z, W, .10, .14, steel)
    for i in range(n - 1): x = -W / 2 + W * (i + .5) / n; tube([at(x, .34, .4), at(x + W / n, .34, U - .3)], .035, steel) if i % 2 == 0 else tube([at(x + W / n, .34, .4), at(x, .34, U - .3)], .035, steel)
    # the gangway in front, its rail, a ladder
    for k in range(4): b(0, -.42 - k * .19, U - .38, W + .3, .16, .045, wood, bev=.006)
    for i in range(n + 1): x = -W / 2 + W * i / n; b(x, -.62, U - .46, .08, 1.05, .10, steel); tube([at(x, -.12, U - 1.15), at(x, -1.10, U - .46)], .028, steel); tube([at(x, -1.12, U - .4), at(x, -1.12, U + .12)], .018, zinc)
    tube([at(-W / 2 - .1, -1.12, U + .12), at(W / 2 + .1, -1.12, U + .12)], .018, zinc)
    for s in (-.22, .22): tube([at(W / 2 - .7 + s, -.35, 0), at(W / 2 - .7 + s, -.35, U - .3)], .028, zinc)
    for k in range(11): tube([at(W / 2 - .92, -.35, .25 + k * .32), at(W / 2 - .48, -.35, .25 + k * .32)], .016, zinc)
    # the lamps: on arms far out in front, low, looking up
    shell = mat('shell', (.09, .10, .10), .45, .4)
    for i in range(T['lamps']):
        x = -W / 2 + W * (i + .5) / T['lamps']; h0 = at(x, -2.4, U - .95); tube([at(x, -.7, U - .5), at(x, -1.6, U - 1.16), at(x, -2.4, U - 1.16)], .04, steel); d = (at(x, 0, U + H * .95) - h0).normalized(); Q = (R @ Matrix.Rotation(-math.atan2(2.4, H * .95 + .95), 3, 'X')).to_4x4()
        bx = box(h0 - d * .07, (.78, .44, .15), shell, None, .02); bx.matrix_world = Matrix.Translation(h0 - d * .07) @ Q; le = box(h0 + d * .012, (.68, .34, .01), mat('lens', (0, 0, 0), .3, 0, T['color'], 26.)); le.matrix_world = Matrix.Translation(h0 + d * .012) @ Q; le.visible_shadow = False; le.visible_diffuse = False; LAMPS.append(le)
        for s in (-.42, .42): b(x + s, -2.4, U - 1.04, .03, .10, .30, steel)
        l = bpy.data.lights.new('s', 'SPOT'); l.color = T['color']; l.energy = T['watts']; l.spot_size = math.radians(125); l.spot_blend = 1.; l.shadow_soft_size = .22; so = bpy.data.objects.new('s', l); so.matrix_world = Matrix.Translation(h0 + d * .05) @ (-d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); S.collection.objects.link(so); LAMPS.append(so)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60); g = obj(bm, 'ground', mat('g', (1, 1, 1), 1.)); g.location = P0; SURF.append(g)
def gooseneck(x, z, out, rise=.42, tilt=.55, r=.19, watts=30, col=(1, .6, .27), shade=None):   # an enamel lamp on a bent pipe, looking back at the wall
    iron = mat('iron', (.045, .045, .05), .5, .5); green = shade or mat('green', (.030, .055, .045), .32, 0.); white = mat('enamel', (.80, .78, .70), .35)
    box(Vector((x, -.015, z)), (.13, .03, .13), iron, None, .008); P = [Vector((x, -.02, z))]
    for i in range(13): a = math.pi * i / 12; P.append(Vector((x, -.02 - out / 2 + out / 2 * math.cos(a), z + .10 + rise * math.sin(a) * .8)))
    e = Vector((x, -.02 - out, z + .02)); P.append(e); tube(P, .017, iron); d = Vector((0, tilt, -1)).normalized(); h = e
    lathe([(0, -.115), (.03, -.11), (.045, -.09), (.05, -.02), (.12, .02), (r * .94, .11), (r, .145)], green, h, d); lathe([(r * .985, .143), (r * .92, .108), (.11, .024), (.03, .004)], white, h, d); bulb(h + d * .085, .038, col, watts, 45.)
def lantern(at, r=.13, watts=20, col=(1, .55, .2)):   # an oil lantern: tin foot and hat, a glass, a flame, a wire to hang it by. at = the ring it hangs on
    tin = mat('tin', (.10, .095, .085), .45, .7, noise=.4, scale=20.); x, y, z = at; V3 = lambda dx, dy, dz: Vector((x + dx, y + dy, z + dz)); up = (0, 0, 1)
    lathe([(.005, -.10), (.045, -.10), (.06, -.13), (.055, -.16), (.10, -.19), (.10, -.205), (.075, -.21)], tin, V3(0, 0, 0), up); lathe([(.075, -.44), (.08, -.46), (r, -.47), (r, -.56), (.11, -.58), (0, -.58)], tin, V3(0, 0, 0), up)
    for a in (.4, 2.5, 4.6): tube([V3(.105 * math.cos(a), .105 * math.sin(a), -.2), V3(.125 * math.cos(a), .125 * math.sin(a), -.47)], .007, tin)
    tube([V3(-.09, 0, -.17), V3(-.07, 0, -.05), V3(0, 0, 0), V3(.07, 0, -.05), V3(.09, 0, -.17)], .005, tin); bulb(V3(0, 0, -.345), .045, col, watts, 40.)
    gl = lathe([(.07, -.215), (.092, -.27), (.10, -.33), (.09, -.39), (.075, -.44)], mat('glass', (0, 0, 0), .2, 0, col, 1.6), V3(0, 0, 0), up); gl.visible_shadow = False; gl.visible_diffuse = False; LAMPS.append(gl)
def bracket(x, z, out):   # a hook of flat iron with a curl
    iron = mat('iron', (.04, .038, .036), .55, .6); box(Vector((x, -.012, z - .08)), (.05, .024, .42), iron, None, .006); tube([Vector((x, -.02, z)), Vector((x, -out - .03, z)), Vector((x, -out - .05, z + .035))], .014, iron); P = [Vector((x, -.02, z - .26))]
    for i in range(9): a = math.pi / 2 * i / 8; P.append(Vector((x, -.02 - out * .62 * math.sin(a), z - .26 + .25 * (1 - math.cos(a)))))
    tube(P, .010, iron)
def lanterns():
    for x, z, o in T['lamps']: bracket(x, -z, o); lantern((x, -o, -z - .02), watts=T['watts'], col=T['color'])
    wallplane()
def cloth():   # a banner tied to the rail of a bridge, hanging free, a little too long for its rail; lanterns over it. The world is the wall: x along the rail, z up
    import random; random.seed(T.get('dice', 3)); W, H = T['w'], T['h']; nx, nz = 150, int(150 * H / W); slack = T.get('slack', 1.035); bm = bmesh.new(); uv = bm.loops.layers.uv.new('UV'); rows = [[bm.verts.new((W * i / nx, random.uniform(-.004, .004) - .02, -H * j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(nx):
            q = bm.faces.new((rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]))
            for lo, (a, b) in zip(q.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lo[uv].uv = (a / nx, b / nz)
    m = bpy.data.materials.new('cloth'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); o1 = n.new('ShaderNodeOutputMaterial'); mix = n.new('ShaderNodeMixShader'); mix.inputs[0].default_value = .22; d = n.new('ShaderNodeBsdfDiffuse'); t = n.new('ShaderNodeBsdfTranslucent'); d.inputs[0].default_value = t.inputs[0].default_value = (1, 1, 1, 1); l.new(d.outputs[0], mix.inputs[1]); l.new(t.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], o1.inputs[0])
    o = obj(bm, 'banner', m, True); PANEL.append(o); ties = T.get('ties', 9); vg = o.vertex_groups.new(name='pin'); pins = []
    for k in range(ties): i = round(nx * k / (ties - 1)); vg.add([i], 1., 'REPLACE'); pins.append(i)
    cl = o.modifiers.new('c', 'CLOTH'); s = cl.settings; s.quality = 8; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 25; s.shear_stiffness = 12; s.bending_stiffness = .35; s.vertex_group_mass = 'pin'; s.shrink_min = 1 - slack; s.shrink_max = 1 - slack; s.air_damping = 2
    w = bpy.data.objects.new('wind', None); S.collection.objects.link(w); bpy.context.view_layer.objects.active = w; w.select_set(True); bpy.ops.object.forcefield_toggle(); w.field.type = 'WIND'; w.field.strength = T.get('wind', 1.2); w.field.noise = 1.5; w.field.flow = .4; w.rotation_euler = (math.radians(100), 0, math.radians(18)); w.location = (W / 2, 4, -H)
    S.frame_start = 1; S.frame_end = 120; cl.point_cache.frame_end = 120
    for fr in range(1, T.get('frame', 70) + 1): S.frame_set(fr)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = bpy.data.meshes.new_from_object(ev); o.modifiers.clear(); o.data = me; S.frame_set(1); w.field.strength = 0
    rope = mat('rope', (.32, .26, .18), .9)
    for i in pins: x = W * i / nx; tube([Vector((x - .02, -.03, .02)), Vector((x, -.09, .12)), Vector((x + .02, -.02, .17)), Vector((x, .03, .05)), Vector((x - .02, -.03, .02))], .012, rope)
    paper = mat('paper', (0, 0, 0), .5, 0, T['color'], 2.2)
    for x, z, y in T['lamps']: l0 = bpy.data.lights.new('p', 'POINT'); l0.color = T['color']; l0.energy = T['watts']; l0.shadow_soft_size = .16; q = bpy.data.objects.new('p', l0); q.location = (x, y, z); S.collection.objects.link(q); LAMPS.append(q)
    if T.get('fill'): l0 = bpy.data.lights.new('f', 'AREA'); l0.color = T['fill'][3]; l0.energy = T['fill'][4]; l0.size = 5; q = bpy.data.objects.new('f', l0); q.location = T['fill'][:3]; q.rotation_euler = (Vector((W / 2, 0, -H / 2)) - q.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(q); q.visible_camera = False; LAMPS.append(q)
def wallplane(m=40):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=m); g = obj(bm, 'wall', mat('w', (1, 1, 1), 1.)); g.rotation_euler = (math.pi / 2, 0, 0); g.location = (0, .001, 0); SURF.append(g)
def wallamps():
    tin = mat('rust', (.10, .062, .045), .6, .5, noise=.5, scale=14.) if T.get('tin') else None
    for x, z, o in T['lamps']: gooseneck(x, -z, o, watts=T['watts'], col=T['color'], r=T.get('r', .19), shade=tin)
    wallplane()
