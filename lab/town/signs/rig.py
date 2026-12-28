# rig.py: things that were not in the picture (billboards, lamps on walls, poles with cloth), rendered in the picture's own perspective, their light kept apart from their paint.
#   blender -b -P rig.py -- <id> [samples]      writes built/<id>.npz (pack.py makes the pictures out of it)
# Every thing is written down in things.py: which view, which box of the picture, how the camera stands, what is built, which lamps.
#   a: the thing itself in the light of the evening (rgb + how much it covers); l: the same with nothing but its own lamps; m: where its white panel is (there the name goes);
#   g: what its lamps throw on the ground or the wall it stands on; r: how much of the evening's light is left there (its shadow)
import bpy, bmesh, math, sys, os, json
import numpy as np
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
A = sys.argv[sys.argv.index('--') + 1:]; ID = A[0]; SPP = int(A[1]) if len(A) > 1 else 128; PASSES = A[2] if len(A) > 2 else 'almgrd'
from things import THINGS, VIEWS
T = THINGS[ID]; VW = VIEWS[T['view']]; K = T.get('K', 2)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
LAMPS, SURF, PANEL = [], [], []
def mat(name, base=(.1, .1, .1), rough=.6, metal=0., emit=None, power=0., noise=0., bump=0., scale=6.):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = power; m['lamp'] = power
    if noise or bump:
        tc = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 8; l.new(tc.outputs['Object'], t.inputs['Vector'])
        if noise: r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = 1 - noise; r.inputs['To Max'].default_value = 1 + noise * .6; l.new(t.outputs['Fac'], r.inputs['Value']); mx = n.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; mx.inputs[0].default_value = base; l.new(r.outputs['Result'], mx.inputs['Scale']); l.new(mx.outputs['Vector'], b.inputs['Base Color'])
        if bump: bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .02; l.new(t.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs['Normal'], b.inputs['Normal'])
    return m
def obj(bm, name, m, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o
def box(c, s, m, R=None, bevel=0.):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    o = obj(bm, 'b', m); o.matrix_world = (Matrix.Translation(c) @ (R.to_4x4() if R else Matrix())); return o
def tube(P, r, m, n=10):   # a pipe along points
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.use_fill_caps = True; sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1)
    for q, p in zip(sp.points, P): q.co = (*p, 1)
    o = bpy.data.objects.new('t', cu); S.collection.objects.link(o); cu.materials.append(m); return o
def lathe(prof, m, at, axis, n=28, inner=None):   # prof = [(radius, along)], turned round axis
    bm = bmesh.new(); rows = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in prof]
    for a, b in zip(rows, rows[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    o = obj(bm, 'l', m, True); o.matrix_world = Matrix.Translation(at) @ Vector(axis).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4(); return o
def bulb(at, r, col, watts, shine=30.):   # a lamp: what lights (a point with a size) and what one sees of it
    l = bpy.data.lights.new('p', 'POINT'); l.color = col; l.energy = watts; l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); o.location = at; S.collection.objects.link(o); o.visible_camera = False; LAMPS.append(o)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r); g = obj(bm, 'glow', mat('glow', (0, 0, 0), .5, 0, col, shine), True); g.location = at; LAMPS.append(g); g.visible_shadow = False; g.visible_diffuse = False; return o
# ---- the camera, exactly the picture's
w, h, f, cx, cy = VW['w'], VW['h'], VW['f'], VW['cx'], VW['cy']; mx = max(w, h); cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'AUTO'; cam.sensor_width = 36; cam.lens = f * 36 / mx; cam.shift_x = (w / 2 - cx) / mx; cam.shift_y = (cy - h / 2) / mx; cam.clip_end = 5000; C = bpy.data.objects.new('c', cam); S.collection.objects.link(C); S.camera = C
def pnp(quad, W, f, cx, cy):   # how a rectangle W wide has to stand to be seen as this quad; its height comes out too
    q = np.array(quad, float); q = (q - [cx, cy]) / f
    def rot(r): t = np.linalg.norm(r) + 1e-12; k = r / t; X = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(t) * X + (1 - math.cos(t)) * X @ X
    def res(p): R = rot(p[:3]); H = p[6]; P = np.array([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]]) @ R.T + p[3:6]; return (P[:, :2] / P[:, 2:] - q).ravel()
    best = None
    for yaw in (-1.1, -.6, -.2, .2, .6, 1.1):
        Z = W * math.cos(yaw) / max(.02, np.hypot(*(q[1] - q[0]))); H0 = np.hypot(*(q[3] - q[0])) * Z; p = np.array([.1, yaw, 0, q[0, 0] * Z, q[0, 1] * Z, Z, H0]); lam = 1e-3; e = res(p)
        for _ in range(200):
            J = np.stack([(res(p + np.eye(7)[i] * 1e-6) - e) / 1e-6 for i in range(7)], 1); d = np.linalg.solve(J.T @ J + lam * np.diag(np.diag(J.T @ J) + 1e-9), -J.T @ e); e2 = res(p + d)
            if (e2 ** 2).sum() < (e ** 2).sum(): p, e, lam = p + d, e2, lam * .4
            else: lam *= 4
            if lam > 1e9: break
        if p[5] > 0 and (best is None or (e ** 2).sum() < best[0]): best = ((e ** 2).sum(), p, rot(p[:3]))
    return best
info = {}
if 'wall' in T:   # the world is the wall: x along it, z up, y into it; 0,0,0 = the quad's upper left corner
    err, p, R = pnp(T['wall']['quad'], T['wall']['width'], f, cx, cy); info['H'] = float(p[6]); info['err_px'] = float(math.sqrt(err / 4) * f)
    # plane (X right, Y down, Z = X x Y into the wall) -> blender (X, Y into, Z up): plane = (x, -z, y)
    P2B = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float); Rw = R @ P2B; t = p[3:6]; CV = np.diag([1, -1, -1]); Rc = (CV @ Rw).T; loc = -Rw.T @ t; M = Matrix(Rc.tolist()).to_4x4(); M.translation = Vector(loc); C.matrix_world = M; info['cam'] = loc.tolist(); HW = float(p[6])
else:   # the world is the ground: the camera looks along y, H meters over it
    C.location = (0, 0, VW['H']); C.rotation_euler = (math.pi / 2, 0, 0)
def ground(u, v): Y = f * VW['H'] / (v - cy); return Vector(((u - cx) * Y / f, Y, 0))
ctx = dict(bpy=bpy, bmesh=bmesh, math=math, np=np, Vector=Vector, Matrix=Matrix, S=S, T=T, mat=mat, obj=obj, box=box, tube=tube, lathe=lathe, bulb=bulb, ground=ground, PANEL=PANEL, SURF=SURF, LAMPS=LAMPS, info=info, HW=info.get('H'), VW_=VW)
import builds; builds.build(ctx)
# ---- the evening: blue from above, a little orange from where the sun went down
def world(k):
    wo = bpy.data.worlds.new('w'); S.world = wo; wo.use_nodes = True; n, l = wo.node_tree.nodes, wo.node_tree.links; bg = n['Background']; bg.inputs[1].default_value = k
    E = VW['sky']; tc = n.new('ShaderNodeTexCoord'); sx = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sx.inputs[0]); rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .45; rp.color_ramp.elements[0].color = (*E['down'], 1); rp.color_ramp.elements[1].position = 1; rp.color_ramp.elements[1].color = (*E['up'], 1); e = rp.color_ramp.elements.new(.52); e.color = (*E['side'], 1)
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1; l.new(sx.outputs['Z'], mr.inputs['Value']); l.new(mr.outputs['Result'], rp.inputs['Fac'])
    d = n.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = Vector(E['sunset'][0]).normalized(); l.new(tc.outputs['Generated'], d.inputs[0]); g = n.new('ShaderNodeMapRange'); g.interpolation_type = 'SMOOTHSTEP'; g.inputs['From Min'].default_value = .55; g.inputs['From Max'].default_value = 1.; l.new(d.outputs['Value'], g.inputs['Value'])
    a = n.new('ShaderNodeMix'); a.data_type = 'RGBA'; a.blend_type = 'ADD'; l.new(g.outputs['Result'], a.inputs['Factor']); l.new(rp.outputs['Color'], a.inputs[6]); a.inputs[7].default_value = (*E['sunset'][1], 1); l.new(a.outputs[2], bg.inputs[0])
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.max_bounces = 6; S.cycles.sample_clamp_indirect = 4; S.render.threads_mode = 'FIXED'; S.render.threads = 8; S.render.film_transparent = True; S.cycles.filter_width = 2.3; S.view_settings.view_transform = 'Raw'
S.render.resolution_x, S.render.resolution_y = w * K, h * K; bx, by, bw, bh = T['box']; S.render.use_border = True; S.render.use_crop_to_border = True; S.render.border_min_x, S.render.border_max_x = bx / w, (bx + bw) / w; S.render.border_min_y, S.render.border_max_y = 1 - (by + bh) / h, 1 - by / h
S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.color_depth = '32'
os.makedirs(os.path.join(HERE, 'built'), exist_ok=True); tmp = os.path.join(HERE, 'built', '_' + ID)
def shoot(name, spp, noisefree=False):
    S.cycles.samples = spp; S.cycles.use_denoising = noisefree; S.render.filepath = tmp + name + '.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(tmp + name + '.exr'); im.colorspace_settings.name = 'Non-Color'; a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1].copy(); bpy.data.images.remove(im); os.remove(tmp + name + '.exr'); print('SHOT', name, a.shape, a[..., :3].max(), flush=True); return a
things = [o for o in S.objects if o.type in ('MESH', 'CURVE') and o not in SURF]
def lampson(v):
    for o in LAMPS: o.hide_render = not v
def surf(v):
    for o in SURF: o.hide_render = not v
out = {}
if 'a' in PASSES: world(1.); lampson(False); surf(True); [setattr(o, 'visible_camera', False) for o in SURF]; out['a'] = shoot('a', SPP, SPP > 100)
if 'l' in PASSES: world(0.); lampson(True); surf(True); [setattr(o, 'visible_camera', False) for o in SURF]; out['l'] = shoot('l', SPP, SPP > 100)
if SURF and ('g' in PASSES or 'r' in PASSES):
    [setattr(o, 'visible_camera', True) for o in SURF]; [setattr(o, 'visible_camera', False) for o in things]
    if 'g' in PASSES: world(0.); lampson(True); out['g'] = shoot('g', SPP, True)
    if 'r' in PASSES:
        world(1.); lampson(False); a = shoot('r', SPP, True); [setattr(o, 'hide_render', True) for o in things]; b = shoot('r', SPP, True); out['r'] = a; out['r0'] = b; [setattr(o, 'hide_render', False) for o in things]
    [setattr(o, 'visible_camera', True) for o in things]
if 'm' in PASSES and PANEL:   # only the panel shines, everything in front of it is black
    world(0.); lampson(False); surf(False); wm = mat('white', (0, 0, 0), 1, 0, (1, 1, 1), 1); bk = mat('black', (0, 0, 0), 1)
    for o in things: o.data.materials.clear(); o.data.materials.append(wm if o in PANEL else bk)
    out['m'] = shoot('m', 48)
if 'd' in PASSES and T.get('bent'):   # where on the cloth every pixel is: the drawing goes along with the folds
    for o in S.objects:
        if o.type in ('MESH', 'CURVE') and o not in PANEL: o.hide_render = True
    um = bpy.data.materials.new('uv'); um.use_nodes = True; n, l = um.node_tree.nodes, um.node_tree.links; n.clear(); oo = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); u = n.new('ShaderNodeUVMap'); l.new(u.outputs[0], e.inputs[0]); l.new(e.outputs[0], oo.inputs[0])
    for o in PANEL: o.data.materials.clear(); o.data.materials.append(um)
    world(0.); lampson(False); S.cycles.filter_width = .01; S.cycles.pixel_filter_type = 'BOX'; out['d'] = shoot('d', 1)
np.savez_compressed(os.path.join(HERE, 'built', ID + '.npz'), **out); json.dump(info, open(os.path.join(HERE, 'built', ID + '.info.json'), 'w')); print('DONE', ID, info, flush=True)
