"""The sides of the cab, one set of parts for each rig, built and lit like the dash they join.
   blender -b -P side.py -- <rig> <l|r> <out> [scale] [samples] [threads]
   out-base.npy, out-parts.npy: light, solid, own color, way it looks (h, w, 11); out.json + out.bin: the shape (coarse), window, places. pack.py makes files of it."""
import bpy, sys, os, json, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit; from kit import *
A = sys.argv[sys.argv.index('--') + 1:]; RIG, SIDE, OUT = A[:3]; SCALE = float(A[3]) if len(A) > 3 else 1.; SPP = int(A[4]) if len(A) > 4 else 64; TH = int(A[5]) if len(A) > 5 else 8
kit.S[0] = -1 if SIDE == 'l' else 1; DRIVER = SIDE == 'l'
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
# ---- where the picture is taken from: the eye, turned 72 degrees to the side, 10.2 down, as the dash's own
F_, W_, H_, CX, YAW, PITCH = 1067., 1376, 1920, .06, math.radians(72), math.radians(10.2)
def ray(u, v):
    """a way through the painted dash's picture, in the truck's measure"""
    y, z = 1., (.5 - v) / 1.1; c, s = math.cos(PITCH), math.sin(PITCH); return np.array([u / 1.1, y * c + z * s, -y * s + z * c])
def onwall(u, v):
    r = ray(-abs(u), v); t = 1.
    for _ in range(9): t = float(wall(r[2] * t)) / -r[0]
    return (r * t)[1:]
PILLAR = [onwall(.72, .545), onwall(.964, .147), onwall(1.18, -.17)]
SILL = -.27; TOP = .392; PART = lambda k: COL.__setitem__(0, k)
import rigs
B = rigs.build(RIG, dict(S=kit.S[0], DRIVER=DRIVER, SILL=SILL, TOP=TOP, PILLAR=PILLAR, PART=PART))
# ---- the rest of the cab: only its shade and its light count
hidden = []
def around():
    g, b, d = plain('w-green', (.045, .115, .10)), plain('w-vinyl', (.17, .125, .09)), plain('w-dark', (.045, .038, .030)); s = kit.S[0]; n0 = len(kit.OBJ)
    box('dash', (0, 1.25, -.46), (.985, .32, .20), g, .02); box('pad', (0, 1.24, -.285), (.985, .28, .022), b, .02); box('dashlow', (0, 1.12, -.72), (.985, .26, .075), g, .02); box('floor', (0, .5, -1.10), (1.06, 1.1, .02), d, 0); box('fire', (0, 1.62, -.75), (1.06, .02, .42), d, 0); box('roof', (0, .30, .66), (1.0, .85, .02), plain('w-cloth', (.16, .13, .10)), 0)
    box('back', (0, -.62, -.70), (1.06, .02, .45), d, 0); box('backr', (0, -.62, .46), (1.0, .02, .10), d, 0); [box('backs', (x, -.62, .05), (.18, .02, .35), d, 0) for x in (-.87, .87)]; o = -s
    box('odoor', (o * 1.07, .5, -.68), (.02, 1.15, .41), g, 0); box('opost', (o * 1.03, -.28, .05), (.03, .33, .36), d, 0); box('orail', (o * 1.0, .3, .45), (.03, .9, .06), d, 0); box('seatback', (0, -.44, -.62), (.92, .09, .36), b, .05, rot('x', .16)); box('opil', (o * 1.02, 1.28, .03), (.03, .04, .40), d, 0, rot('x', .52))
    return kit.OBJ[n0:]
hidden = around()
for q in hidden: q.visible_camera = False
# ---- light: an evening under a storm, without the sun itself (that one moves; the game lays it on)
w = bpy.data.worlds.new('w'); SC.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0]); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; mr.inputs[2].default_value = 1; t.links.new(sp.outputs[2], mr.inputs[0]); cr = t.nodes.new('ShaderNodeValToRGB'); t.links.new(mr.outputs[0], cr.inputs[0]); t.links.new(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements
e[0].position = 0; e[0].color = (.16, .115, .055, 1); e[1].position = 1; e[1].color = (.12, .125, .13, 1)
for p, c in ((.488, (.26, .19, .09, 1)), (.503, (.60, .46, .30, 1)), (.60, (.46, .39, .31, 1)), (.76, (.20, .20, .20, 1))): q = cr.color_ramp.elements.new(p); q.color = c
bg.inputs[1].default_value = float(os.environ.get('LIGHT', 1.0))
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); SC.collection.objects.link(cam); SC.camera = cam; cam.rotation_mode = 'XYZ'; cam.rotation_euler = (math.pi / 2 - PITCH, 0, -YAW * kit.S[0]); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24; c.lens = F_ / H_ * 24; c.shift_x = -CX * kit.S[0] * F_ / H_; c.clip_start = .02
R = SC.render; R.engine = 'CYCLES'; R.resolution_x = int(W_ * SCALE); R.resolution_y = int(H_ * SCALE); R.resolution_percentage = 100; R.film_transparent = True; R.threads_mode = 'FIXED'; R.threads = TH; y = SC.cycles; y.device = 'CPU'; y.samples = SPP; y.use_adaptive_sampling = True; y.adaptive_threshold = .02; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 6; y.diffuse_bounces = 4; y.glossy_bounces = 3; y.sample_clamp_indirect = 4; y.caustics_reflective = y.caustics_refractive = False; SC.view_layers[0].use_pass_diffuse_color = True; SC.view_layers[0].use_pass_normal = True; SC.view_layers[0].use_pass_glossy_color = True
R.image_settings.media_type = 'MULTI_LAYER_IMAGE'; R.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; R.image_settings.color_depth = '16'; R.use_persistent_data = True
def shoot(part, f):
    import OpenImageIO as oi
    for o in kit.OBJ:
        if o not in hidden: o.visible_camera = (o['part'] == 'base') == (part == 'base')
    R.filepath = f + '.exr'; bpy.ops.render.render(write_still=True); p = f + '.exr'; i = oi.ImageInput.open(p); out = {}; k = 0
    while i.seek_subimage(k, 0): s = i.spec(); a = i.read_image(k, 0, 0, s.nchannels, 'float').reshape(s.height, s.width, -1); out.update({n: a[..., j] for j, n in enumerate(s.channelnames)}); k += 1
    i.close(); os.remove(p); g = lambda e, l: np.stack([next(v for n, v in out.items() if n.endswith(e + '.' + x)) for x in l], -1); np.save(f + '.npy', np.concatenate([g('Combined', 'RGBA'), g('Diffuse Color', 'RGB') if any('Diffuse Color' in n for n in out) else g('DiffCol', 'RGB'), g('Normal', 'XYZ'), g('Glossy Color', 'RGB')[..., :1] if any('Glossy Color' in n for n in out) else g('GlossCol', 'RGB')[..., :1]], -1).astype(np.float16))
if SPP: shoot('base', OUT + '-base'); shoot('parts', OUT + '-parts')
# ---- the shape for the game: the same parts, coarse, and a hair thicker so that the picture's own soft edges lie on it
for o in kit.OBJ: bpy.data.objects.remove(o)
kit.OBJ.clear(); kit.LOW[0] = True; rigs.build(RIG, dict(S=kit.S[0], DRIVER=DRIVER, SILL=SILL, TOP=TOP, PILLAR=PILLAR, PART=PART))
V, I, parts, at = [], [], {}, 0
for part in ('base', 'parts', 'end'):
    a0 = len(I)
    for o in kit.OBJ:
        if o['part'] != part: continue
        me = o.data; me.calc_loop_triangles(); n = np.array([v.normal[:] for v in me.vertices]); p = np.array([v.co[:] for v in me.vertices]) + n * (.0032 if part == 'parts' else .0022 if part == 'base' else .0016); V.append(np.concatenate([p, n], 1)); I += [int(i) + at for t in me.loop_triangles for i in t.vertices]; at += len(p)
    parts[part] = [a0, len(I) - a0]
V = np.concatenate(V).astype('<f4'); I = np.array(I, '<u4'); q = np.zeros((len(V), 8), '<i2'); q[:, :3] = np.clip(np.round(V[:, :3] / 2 * 32767), -32767, 32767); q[:, 4:7] = np.round(V[:, 3:] * 32767)
open(OUT + '.bin', 'wb').write(q.tobytes() + I.tobytes()); json.dump({'n': len(V), 'parts': parts, **B}, open(OUT + '.json', 'w')); print('SHAPE', len(V), len(I) // 3, parts)
