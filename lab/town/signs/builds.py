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
def signlamp(x, z, out, ax, az, watts, col, r, shade, foot=.17):   # a sign painter's lamp: an iron foot on a block that is screwed to the wall, a pipe that comes out and up and hangs its shade over, aimed at the letters. The light is strongest where it is aimed and fades without an edge
    iron = mat('iron', (.05, .048, .046), .55, .45); block = mat('block', (.12, .085, .06), .85, noise=.4, scale=9.); white = mat('enamel', (.80, .78, .70), .35); W = Vector((x, 0, z)); e = Vector((x + (ax - x) * .06, -out, z + .16))
    box(W + Vector((0, -.03, 0)), (foot * 1.5, .06, foot * 2.3), block, None, .008); lathe([(0, .0), (foot * .52, .0), (foot * .52, .022), (foot * .24, .045), (.030, .09), (0, .09)], iron, W + Vector((0, -.06, 0)), (0, -1, 0))
    P = [W + Vector((0, -.06, 0)), W + Vector((0, -.14, .0))]; n = 14
    for i in range(1, n + 1): t = i / n; P.append(Vector((x + (e.x - x) * t, -.14 - (out - .14) * t, z + .30 * math.sin(math.pi * min(1, t * .98)) ** .8 * (1 - .25 * t) + .16 * t)))
    tube(P, .021, iron); tube([W + Vector((0, -.02, .42)), P[8]], .009, iron); box(W + Vector((0, -.015, .42)), (.06, .03, .06), iron, None, .004)
    d = (Vector((ax, 0, az)) - e).normalized(); h = e - d * .02; lathe([(0, -.13), (.035, -.125), (.05, -.10), (.055, -.03), (.13, .02), (r * .95, .12), (r, .16), (r * 1.03, .165)], shade, h, d); lathe([(r * .985, .158), (r * .92, .118), (.12, .03), (.03, .006)], white, h, d); bulb(h + d * .09, .04, col, watts * .012, 45.)
    l = bpy.data.lights.new('s', 'SPOT'); l.color = col; l.energy = watts; l.spot_size = math.radians(T.get('cone', 116)); l.spot_blend = 1.; l.shadow_soft_size = .09; o = bpy.data.objects.new('s', l); o.matrix_world = Matrix.Translation(h + d * .20) @ (-d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); S.collection.objects.link(o); LAMPS.append(o)
def signlamps():
    shade = mat('rust', (.10, .062, .045), .6, .5, noise=.5, scale=14.) if T.get('tin') else mat('green', (.030, .055, .045), .32, 0.)
    if T.get('batten'):   # a board along the wall the lamps stand on
        a, b, z = T['batten']; wood = mat('wood', (.13, .095, .07), .85, noise=.45, bump=.3, scale=7.); box(Vector(((a + b) / 2, -.03, -z)), (b - a, .06, .17), wood, None, .008)
    for x, z, out, ax, az, w in T['lamps']: signlamp(x, -z, out, ax, -az, w, T['color'], T.get('r', .19), shade)
    wallplane()
def corners(P):   # the panel's four corners as the picture sees them -> its quad
    V = VW_; info['quad'] = [[round(V['cx'] + V['f'] * p.x / p.y, 2), round(V['cy'] + V['f'] * (V['H'] - p.z) / p.y, 2)] for p in P]
def floor(size=30): bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=size); g = obj(bm, 'ground', mat('g', (1, 1, 1), 1.)); g.location = ground(*T['at']); SURF.append(g)
def place(): P0 = ground(*T['at']); R = Matrix.Rotation(math.radians(T['turn']), 3, 'Z'); return P0, R, (lambda x, y, z: P0 + R @ Vector((x, y, z)))
def folding():   # two boards on a hinge, a small lamp clipped on top
    P0, R, at = place(); W, H, tilt = .66, 1.12, math.radians(13); wood = mat('wood', (.20, .12, .07), .55, noise=.35, scale=9.); iron = mat('iron', (.05, .05, .05), .4, .7); white = mat('white', (1, 1, 1), .9)
    for s in (-1, 1):
        Q = R @ Matrix.Rotation(s * tilt, 3, 'X'); top = H * math.cos(tilt) + .04; c = lambda x, y, z: P0 + R @ (Vector((0, s * .02, top)) + Matrix.Rotation(s * tilt, 3, 'X') @ Vector((x, y, z)))
        if s < 0:
            pn = box(c(0, -.012, -H / 2), (W - .10, .012, H - .16), white, Q); PANEL.append(pn); a, b = W / 2 - .05, H / 2 - .08; corners([c(-a, -.018, -H / 2 + b), c(a, -.018, -H / 2 + b), c(a, -.018, -H / 2 - b), c(-a, -.018, -H / 2 - b)])
        else: box(c(0, 0, -H / 2), (W - .1, .012, H - .16), wood, Q)
        for x in (-1, 1): box(c(x * (W / 2 - .025), 0, -H / 2 - .02), (.05, .035, H + .04), wood, Q, .006)
        box(c(0, 0, -.04), (W, .035, .08), wood, Q, .006); box(c(0, 0, -H + .04), (W, .035, .08), wood, Q, .006)
    t = H * math.cos(tilt) + .04; tube([at(0, 0, t), at(0, -.02, t + .16), at(0, -.12, t + .26), at(0, -.26, t + .25)], .010, iron); d = (R @ Vector((0, .22, -1))).normalized(); e = at(0, -.27, t + .24); lathe([(0, -.05), (.03, -.045), (.05, 0), (.085, .05)], iron, e, d); bulb(e + d * .03, .024, (1., .70, .40), T['watts'], 60.); floor()
def nobori():   # a tall narrow cloth on a bamboo pole, a small lamp at its foot
    P0, R, at = place(); W, H = T['w'], T['h']; bamboo = mat('bamboo', (.34, .27, .13), .45, noise=.3, scale=12.); top = 4.15; tube([at(0, 0, 0), at(0, 0, top)], .032, bamboo); tube([at(-.05, 0, top - .12), at(W + .06, -.02, top - .10)], .016, bamboo); nx, nz = 24, 90; bm = bmesh.new(); uv = bm.loops.layers.uv.new('UV'); ph = T['dice']
    def pt(a, b): x, z = a * W, b * H; k = a ** 1.2 * (.35 + .65 * b); y = -.02 + .15 * k * math.sin(5.2 * b + 2.2 * a + ph) + .035 * a * math.sin(17 * b + 5 * a + ph * 2) + .02 * math.sin(9 * a + 3 * b); return at(.05 + x * (1 - .05 * k * (1 + math.sin(4 * b + ph))), y, top - .16 - z + .03 * a * b)
    V = [[bm.verts.new(pt(i / nx, j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(nx):
            q = bm.faces.new((V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]))
            for lo, (a, b) in zip(q.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lo[uv].uv = (a / nx, b / nz)
    m = bpy.data.materials.new('cloth'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); oo = n.new('ShaderNodeOutputMaterial'); mix = n.new('ShaderNodeMixShader'); mix.inputs[0].default_value = .3; d = n.new('ShaderNodeBsdfDiffuse'); t = n.new('ShaderNodeBsdfTranslucent'); d.inputs[0].default_value = t.inputs[0].default_value = (1, 1, 1, 1); l.new(d.outputs[0], mix.inputs[1]); l.new(t.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], oo.inputs[0]); PANEL.append(obj(bm, 'cloth', m, True)); corners([at(.05, 0, top - .16), at(.05 + W, 0, top - .16), at(.05 + W, 0, top - .16 - H), at(.05, 0, top - .16 - H)])
    for k in range(8): z = top - .3 - k * H / 7.4; tube([at(-.04, -.02, z), at(.06, -.02, z)], .010, bamboo)
    iron = mat('iron', (.05, .05, .05), .4, .7); e = at(.45, -1.05, .16); d = (at(.45, 0, 2.0) - e).normalized(); lathe([(0, -.12), (.07, -.11), (.085, .02), (.10, .05)], iron, e, d); sp = bpy.data.lights.new('s', 'SPOT'); sp.color = (1., .66, .34); sp.energy = T['watts'] * 10; sp.spot_size = 1.5; sp.spot_blend = 1.; sp.shadow_soft_size = .05; o = bpy.data.objects.new('s', sp); o.matrix_world = Matrix.Translation(e + d * .06) @ (-d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); S.collection.objects.link(o); LAMPS.append(o); floor()
_straw = []
def tufts(p, wide, n=40, tall=.4):   # grass round the foot of a post
    import random; random.seed(int(p.x * 100)); 
    if not _straw: _straw.extend(mat('grass%d' % k, q, .9) for k, q in enumerate(((.060, .075, .030), (.045, .060, .026), (.080, .080, .040))))
    for k in range(n):
        a = random.uniform(0, 6.28); r = wide * (.35 + .65 * random.random()); q = p + Vector((r * math.cos(a), r * math.sin(a) - .05, -.03)); hh = random.uniform(.35, 1.) * tall; l, l2 = random.uniform(-.4, .4) * hh, random.uniform(-.4, .4) * hh; s = Vector((math.cos(a + 1.5), math.sin(a + 1.5), 0)) * random.uniform(.010, .022); m1 = Vector((l * .4, l2 * .4, hh * .6))
        bm = bmesh.new(); v = [bm.verts.new(q - s), bm.verts.new(q + s), bm.verts.new(q + m1 + s * .7), bm.verts.new(q + m1 - s * .7), bm.verts.new(q + Vector((l, l2, hh)))]; bm.faces.new(v[:4]); bm.faces.new((v[3], v[2], v[4])); obj(bm, 'g', _straw[k % 3])
def log(a, b, r, m): return tube([a, a.lerp(b, .33) + Vector((.01, 0, .012)), a.lerp(b, .7) - Vector((.008, 0, .008)), b], r, m)
def woodgate():   # two trunks, a third across, a board on chains, two lanterns
    P0, R, at = place(); bark = mat('bark', (.13, .095, .07), .85, noise=.5, bump=.8, scale=9.); iron = mat('iron', (.05, .05, .05), .5, .7); white = mat('white', (1, 1, 1), 1.); W = 2.65
    for s in (-1, 1): log(at(s * W, 0, .05), at(s * W * .985, 0, 3.55), .15, bark); tufts(at(s * W, 0, 0), .30, 70, .46); log(at(s * W, 0, 2.35), at(s * (W - .85), 0, 3.22), .07, bark)
    log(at(-W - .55, 0, 3.32), at(W + .6, 0, 3.36), .13, bark); bw, bh, z = 3.7, .82, 2.55
    pn = box(at(0, -.03, z), (bw, .05, bh), white, R); PANEL.append(pn); corners([at(-bw / 2, -.055, z + bh / 2), at(bw / 2, -.055, z + bh / 2), at(bw / 2, -.055, z - bh / 2), at(-bw / 2, -.055, z - bh / 2)])
    for s in (-1, 1): tube([at(s * 1.5, -.02, z + bh / 2), at(s * 1.5, 0, 3.28)], .014, iron); q = at(s * 2.2, -.16, 3.12); tube([at(s * 2.2, 0, 3.24), q], .010, iron); lantern(tuple(q), .13, T['watts'], (1., .60, .26))
    l0 = bpy.data.lights.new('f', 'SPOT'); l0.color = (1., .66, .34); l0.energy = T['watts'] * 9; l0.spot_size = 1.5; l0.spot_blend = 1.; l0.shadow_soft_size = .08; o = bpy.data.objects.new('f', l0); e = at(0, -1.5, 3.7); d = (at(0, 0, z) - e).normalized(); o.matrix_world = Matrix.Translation(e) @ (-d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); S.collection.objects.link(o); LAMPS.append(o); floor()
def noticeboard():   # a board for bills under a roof of shingles
    P0, R, at = place(); wood = mat('wood', (.15, .10, .065), .8, noise=.45, bump=.4, scale=7.); shingle = mat('shingle', (.085, .08, .075), .85, noise=.5, bump=.8, scale=12.); white = mat('white', (1, 1, 1), 1.); bw, bh, z = 2.2, 1.25, 1.45; b = lambda x, y, zz, sx, sy, sz, m, r=0: box(at(x, y, zz), (sx, sy, sz), m, R @ Matrix.Rotation(r, 3, 'X') if r else R, .008)
    for s in (-1, 1): b(s * (bw / 2 + .09), 0, 1.27, .13, .13, 2.5, wood); tufts(at(s * (bw / 2 + .09), 0, 0), .22, 50, .36)
    PANEL.append(box(at(0, -.02, z), (bw, .04, bh), white, R)); corners([at(-bw / 2, -.04, z + bh / 2), at(bw / 2, -.04, z + bh / 2), at(bw / 2, -.04, z - bh / 2), at(-bw / 2, -.04, z - bh / 2)])
    for s in (-1, 1): b(0, -.03, z + s * (bh / 2 + .04), bw + .1, .09, .08, wood); b(0, s * .24, 2.52, bw + .75, .60, .05, shingle, -s * .5)
    l0 = bpy.data.lights.new('t', 'AREA'); l0.shape = 'RECTANGLE'; l0.size = 1.8; l0.size_y = .06; l0.color = (1., .68, .36); l0.energy = T['watts'] * 2.4; o = bpy.data.objects.new('t', l0); e = at(0, -.34, 2.33); d = (at(0, 0, z - .2) - e).normalized(); o.matrix_world = Matrix.Translation(e) @ (R @ Matrix.Rotation(math.radians(-24), 3, 'X')).to_4x4(); S.collection.objects.link(o); o.visible_camera = False; LAMPS.append(o); floor()
def swimlantern():   # paper on four sticks on a little raft; the flame inside shines through
    P0, R, at = place(); W, H = .60, .74; stick = mat('stick', (.10, .055, .03), .7); raft = mat('raft', (.09, .06, .04), .8, noise=.4, scale=20.); m = bpy.data.materials.new('paper'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); oo = n.new('ShaderNodeOutputMaterial'); mix = n.new('ShaderNodeMixShader'); mix.inputs[0].default_value = .6; d = n.new('ShaderNodeBsdfDiffuse'); t = n.new('ShaderNodeBsdfTranslucent'); d.inputs[0].default_value = t.inputs[0].default_value = (.92, .80, .58, 1); l.new(d.outputs[0], mix.inputs[1]); l.new(t.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], oo.inputs[0])
    box(at(0, 0, .03), (W * 1.25, W * 1.25, .07), raft, R, .015)
    for s in (-1, 1):
        for r in (-1, 1): box(at(s * W / 2, r * W / 2, .07 + H / 2), (.028, .028, H + .03), stick, R)
        for z in (.09, .07 + H): box(at(0, s * W / 2, z), (W, .022, .022), stick, R); box(at(s * W / 2, 0, z), (.022, W, .022), stick, R)
        o = box(at(s * W / 2, 0, .07 + H / 2), (.004, W, H), m, R)
    box(at(0, W / 2, .07 + H / 2), (W, .004, H), m, R); f = box(at(0, -W / 2, .07 + H / 2), (W, .004, H), m, R); PANEL.append(f); a = W / 2; corners([at(-a, -a, .07 + H), at(a, -a, .07 + H), at(a, -a, .07), at(-a, -a, .07)]); bulb(at(0, 0, .30), .05, (1., .52, .20), T['watts'], 50.)
