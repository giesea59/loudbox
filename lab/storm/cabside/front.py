"""What lies before the driver of a rig: windshield frame, dash, instruments, footwell; built and lit like its sides (side.py), seen from where the eyes rest.
   blender -b -P front.py -- <rig> <out> [scale] [samples] [threads]      (or with the bpy package: python front.py -- ...)
   scale 1: 900 dots a unit for what stands behind ('base'), 1200 for what stands out ('parts'). LIGHT=3 (cricket 1.7), FONTS=folder with road.ttf, pen.ttf (the game's own letters out of rooms/*.woff2), ONLY=base|parts, CROP=u0,u1,v0,v1.
   out-base.npy, out-parts.npy as in side.py; out.json + out.bin: the shape, the places the game writes on, and what moves (wheel, levers, needles' places). packfront.py makes files of it."""
import bpy, sys, os, json, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, panel, bmesh; from kit import *; from panel import *
A = sys.argv[sys.argv.index('--') + 1:]; RIG, OUT = A[:2]; SCALE = float(A[2]) if len(A) > 2 else 1.; SPP = int(A[3]) if len(A) > 3 else 64; TH = int(A[4]) if len(A) > 4 else os.cpu_count()
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
PITCH = math.radians(10.2); WIN = {'base': (-1.42, 1.42, -.50, 1.36, 900.), 'parts': (-1.42, 1.42, -.35, 1.36, 1200.)}
def ray(u, v): y, z = 1., (.5 - v) / 1.1; c, s = math.cos(PITCH), math.sin(PITCH); return np.array([u / 1.1, y * c + z * s, -y * s + z * c])
def onwall(u, v):
    r = ray(-abs(u), v); t = 1.
    for _ in range(9): t = float(wall(r[2] * t)) / -r[0]
    return (r * t)[1:]
PILLAR = [onwall(.72, .545), onwall(.964, .147), onwall(1.18, -.17)]; SILL = -.27; TOP = .392
import rigs, fronts
B = getattr(fronts, RIG)(); hidden = []
# ---- both sides of the same rig, coarse, only for their shade
n0 = len(kit.OBJ); kit.LOW[0] = True; keep = kit.COL[0]
for s in (-1, 1): kit.S[0] = s; rigs.build(RIG, dict(S=s, DRIVER=s < 0, SILL=SILL, TOP=TOP, PILLAR=PILLAR, PART=lambda k: COL.__setitem__(0, k)))
kit.LOW[0] = False; g = plain('w-dark', (.045, .038, .030)); box('back', (0, -.62, -.70), (1.06, .02, .45), g, 0); [box('backs', (x, -.62, .05), (.18, .02, .35), g, 0) for x in (-.87, .87)]; box('seatback', (0, -.44, -.62), (.92, .09, .36), plain('w-vinyl', (.17, .125, .09)), .05, rot('x', .16)); box('roof', (0, .10, .66), (1.0, .85, .02), plain('w-cloth', (.16, .13, .10)), 0)
hidden = kit.OBJ[n0:]; kit.COL[0] = keep
# ---- light: side.py's own evening
w = bpy.data.worlds.new('w'); SC.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0]); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; mr.inputs[2].default_value = 1; t.links.new(sp.outputs[2], mr.inputs[0]); cr = t.nodes.new('ShaderNodeValToRGB'); t.links.new(mr.outputs[0], cr.inputs[0]); t.links.new(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements
e[0].position = 0; e[0].color = (.16, .115, .055, 1); e[1].position = 1; e[1].color = (.12, .125, .13, 1)
for p, c in ((.488, (.26, .19, .09, 1)), (.503, (.60, .46, .30, 1)), (.60, (.46, .39, .31, 1)), (.76, (.20, .20, .20, 1))): q = cr.color_ramp.elements.new(p); q.color = c
bg.inputs[1].default_value = float(os.environ.get('LIGHT', 1.0))
for at, col, watt, r in B.pop('lamps', []): l = bpy.data.lights.new('l', 'POINT'); l.color = col; l.energy = watt; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = at; SC.collection.objects.link(o); o.visible_camera = False
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); SC.collection.objects.link(cam); SC.camera = cam; cam.rotation_mode = 'XYZ'; cam.rotation_euler = (math.pi / 2 - PITCH, 0, 0); c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 24; c.clip_start = .02
R = SC.render; R.engine = 'CYCLES'; R.resolution_percentage = 100; R.film_transparent = True; R.threads_mode = 'FIXED'; R.threads = TH; y = SC.cycles; y.device = 'CPU'; y.samples = SPP; y.use_adaptive_sampling = True; y.adaptive_threshold = .02; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 6; y.diffuse_bounces = 4; y.glossy_bounces = 3; y.sample_clamp_indirect = 4; y.caustics_reflective = y.caustics_refractive = False; SC.view_layers[0].use_pass_diffuse_color = True; SC.view_layers[0].use_pass_normal = True; SC.view_layers[0].use_pass_glossy_color = True
R.image_settings.media_type = 'MULTI_LAYER_IMAGE'; R.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; R.image_settings.color_depth = '16'; R.use_persistent_data = True
if os.environ.get('CROP'): q = [float(v) for v in os.environ['CROP'].split(',')]; WIN = {k: (*q, WIN[k][4]) for k in WIN}
def look(k):
    u0, u1, v0, v1, d = WIN[k]; R.resolution_x, R.resolution_y = round((u1 - u0) * d * SCALE), round((v1 - v0) * d * SCALE); c.lens = 1.1 / (u1 - u0) * 24; c.shift_x = (u0 + u1) / 2 / (u1 - u0); c.shift_y = (.5 - (v0 + v1) / 2) / (u1 - u0)
def shoot(k, f):
    import OpenImageIO as oi
    look(k)
    for o in kit.OBJ: o.visible_camera = o not in hidden and o['part'] == k
    R.filepath = f + '.exr'; bpy.ops.render.render(write_still=True); p = f + '.exr'; i = oi.ImageInput.open(p); out = {}; n = 0
    while i.seek_subimage(n, 0): s = i.spec(); a = i.read_image(n, 0, 0, s.nchannels, 'float').reshape(s.height, s.width, -1); out.update({m: a[..., j] for j, m in enumerate(s.channelnames)}); n += 1
    i.close(); os.remove(p); g = lambda e, l: np.stack([next(v for m, v in out.items() if m.endswith(e + '.' + x)) for x in l], -1); np.save(f + '.npy', np.concatenate([g('Combined', 'RGBA'), g('Diffuse Color', 'RGB') if any('Diffuse Color' in m for m in out) else g('DiffCol', 'RGB'), g('Normal', 'XYZ'), g('Glossy Color', 'RGB')[..., :1] if any('Glossy Color' in m for m in out) else g('GlossCol', 'RGB')[..., :1]], -1).astype(np.float16))
if SPP:
    for k in ('base', 'parts'):
        if os.environ.get('ONLY', k) == k: shoot(k, f'{OUT}-{k}')
if os.environ.get('CROP') or os.environ.get('NOSHAPE'): sys.exit(0)
# ---- the shape for the game. Every piece looks outward: closed ones by themselves, open ones towards the eyes
for o in kit.OBJ: bpy.data.objects.remove(o)
kit.OBJ.clear(); kit.S[0] = 1; kit.COL[0] = 'base'; kit.LOW[0] = True; B = getattr(fronts, RIG)(); B.pop('lamps', None)
def shape(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); bm.normal_update(); open_ = any(len(e.link_faces) == 1 for e in bm.edges)
    if open_ and sum(-f.calc_area() * f.normal.dot(f.calc_center_median()) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.normal_update()
    p = np.array([v.co[:] for v in bm.verts]); n = np.array([v.normal[:] for v in bm.verts]); i = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return p, n, i
V, I, parts, at = [], [], {}, 0
for k in ('base', 'parts'):
    a0 = len(I)
    for o in kit.OBJ:
        if o['part'] != k: continue
        p, n, i = shape(o); V.append(np.concatenate([p + n * (.0028 if k == 'parts' else .0022), n], 1)); I += (i.reshape(-1) + at).tolist(); at += len(p)
    parts[k] = [a0, len(I) - a0]
# ---- what moves: finer, in its own measure, with what it is made of: light is laid on it by the game
for o in kit.OBJ: bpy.data.objects.remove(o)
kit.OBJ.clear(); kit.LOW[0] = False; kit.COL[0] = 'base'; fronts.MOVE_ONLY[0] = True; B2 = getattr(fronts, RIG)(); mv = {}; MV, MI, mat_ = [], [], 0
for name, m in fronts.MOVES.items():
    a0 = len(MI); F = m['F']
    for o in kit.OBJ:
        if o['part'] != 'm:' + name: continue
        p, n, i = shape(o); k = o.data.materials[0].name; col, metal, ro, op = fronts.STUFF[k]; op = o.get('open', op); q = (p - F.o) @ F.R; n = n @ F.R; b0 = sum(len(x) for x in MV); r = np.zeros((len(p), 20), 'u1'); r[:, :8].view('<i2')[:, :3] = np.clip(np.round(q / .5 * 32767), -32767, 32767); r[:, 8:12].view('i1')[:, :3] = np.round(n * 127); r[:, 12:15] = np.round(np.sqrt(np.clip(col, 0, 1)) * 255); r[:, 15] = round(metal * 255); r[:, 16] = round(ro * 255); r[:, 17] = round(op * 255); MV.append(r); MI += (i.reshape(-1) + b0).tolist()
    mv[name] = {'at': [a0, len(MI) - a0], 'o': [round(float(v), 5) for v in F.o], 'R': [round(float(v), 6) for v in F.R.reshape(-1)], **m['more']}
V = np.concatenate(V).astype('<f4'); q = np.zeros((len(V), 8), '<i2'); q[:, :3] = np.clip(np.round(V[:, :3] / 2 * 32767), -32767, 32767); q[:, 4:7] = np.round(V[:, 3:] * 32767); MV = np.concatenate(MV) if MV else np.zeros((0, 20), 'u1')
open(OUT + '.bin', 'wb').write(q.tobytes() + np.array(I, '<u4').tobytes() + MV.tobytes() + np.array(MI, '<u4').tobytes()); json.dump({'n': len(V), 'i': len(I), 'mn': len(MV), 'mi': len(MI), 'parts': parts, 'win': {k: WIN[k][:4] for k in WIN}, 'moves': mv, 'J': B}, open(OUT + '.json', 'w')); print('SHAPE', len(V), len(I) // 3, 'MOVES', len(MV), len(MI) // 3, {k: m['at'][1] // 3 for k, m in mv.items()})
