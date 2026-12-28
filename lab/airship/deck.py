# deck.py: our own deck as maps: colour, which way it faces and how smooth it is, how much sky and lamp reach it. The room lights it live (DECKF in rooms/airship.js), so sun, stars, fire and turns fall on it.
#   blender -b -P lab/airship/deck.py -- out=<folder> [w=3600] [quick]
# The camera is the room's: eye at 0, y away, z up, the picture is 2.4 wide at 1.3 away; rendered is the part from .55 to 1.17 (see Places in rooms/airship.js). Plates, rod, keys, lever and wheel lie where rooms/airship.json says
import bpy, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix
arg = dict(a.split('=', 1) if '=' in a else (a, '1') for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])); OUT = arg.get('out', '//'); WID = int(arg.get('w', 3600)); quick = 'quick' in arg; os.makedirs(OUT, exist_ok=True)
FO, V0, V1 = 1.3, .55, 1.17; sc = bpy.context.scene
for o in list(sc.objects): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 8; sc.render.resolution_x = WID; sc.render.resolution_y = round(WID * (V1 - V0) / 2.4); sc.render.resolution_percentage = 100; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'; sc.render.film_transparent = True; sc.cycles.max_bounces = 6; sc.cycles.filter_width = 1.2
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.sensor_width = 36; cam.data.lens = 36 * FO / 2.4; cam.data.shift_y = -((V0 + V1) / 2 - .5) / 2.4; cam.data.clip_start = .05; cam.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(cam); sc.camera = cam
# ---- the slope the plates lie on: x to the right, up along it, out of it
P0, UP, N = Vector((0, 1.0835, -.17678)), Vector((0, .3581, .9337)), Vector((0, -.9337, .3581)); SL = Matrix((( 1, 0, 0), (0, UP.y, N.y), (0, UP.z, N.z)))
def on(x, t, h=0.): return P0 + Vector((x, 0, 0)) + UP * t + N * h          # t: up along the slope from the letters' upper edge, h: out of it
def slope_t(y, z): return (Vector((0, y, z)) - P0).dot(UP)
def spot(u, v, h=0.):                                                         # where the ray through a place of the picture meets the slope
    d = Vector((u, FO, .5 - v)); k = (P0 + N * h).dot(N) / d.dot(N); return d * k
MATS = {}
def obj(name, verts, faces, mat, smooth=40, bevel=0., seg=3, M=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(MATS[mat])
    if M is not None: me.transform(M)
    me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(smooth))
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(30); b.harden_normals = True
    return o
def slab(name, x0, x1, t0, t1, h0, h1, mat, bevel=.002, seg=3):               # a board on the slope
    c = [on(x, t, h) for h in (h0, h1) for x, t in ((x0, t0), (x1, t0), (x1, t1), (x0, t1))]; return obj(name, c, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, 40, bevel, seg)
def lathe(name, prof, at, mat, n=96, M=SL, smooth=50):
    V = [at + M @ Vector((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)) for r, z in prof for k in range(n)]; F = [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(len(prof) - 1) for k in range(n)]; return obj(name, V, F, mat, smooth)
def sweep(name, prof, x0, x1, mat, nx=2, smooth=60):                          # a profile (y, z) drawn out along x
    xs = np.linspace(x0, x1, nx); m = len(prof); return obj(name, [Vector((x, y, z)) for x in xs for y, z in prof], [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(nx - 1) for j in range(m - 1)], mat, smooth)
def tube(name, pts, r, mat, n=20):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 4
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    c.bevel_depth = r; c.bevel_resolution = n // 4; c.resolution_u = 12; o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); c.materials.append(MATS[mat]); return o
# ---- what things are made of: every material ends in four sockets (colour, roughness, metal, normal); each pass shows one of them
class T:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.o = s.t.nodes.new('ShaderNodeOutputMaterial'); MATS[name] = s.m; s.co = s.n('TexCoord').outputs['Object']; s.geo = s.n('NewGeometry')
    def n(s, k, **p):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, b in p.items(): setattr(x, a, b)
        return x
    def link(s, v, sock):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        else: sock.default_value = v
    def math(s, op, a, b=0., c=0., clamp=False): x = s.n('Math', operation=op, use_clamp=clamp); s.link(a, x.inputs[0]); s.link(b, x.inputs[1]); s.link(c, x.inputs[2]); return x.outputs[0]
    def map(s, sx, sy, sz, off=(0, 0, 0), rot=(0, 0, 0), src=None): x = s.n('Mapping'); s.link(src or s.co, x.inputs[0]); x.inputs[1].default_value = off; x.inputs[2].default_value = rot; x.inputs[3].default_value = (sx, sy, sz); return x.outputs[0]
    def noise(s, v, scale=1., detail=4., rough=.5, dist=0.): x = s.n('TexNoise'); s.link(v, x.inputs['Vector']); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist; return x.outputs[0]
    def step(s, v, a, b, lo=0., hi=1.): x = s.n('MapRange', interpolation_type='SMOOTHSTEP'); s.link(v, x.inputs[0]); x.inputs[1].default_value = a; x.inputs[2].default_value = b; x.inputs[3].default_value = lo; x.inputs[4].default_value = hi; return x.outputs[0]
    def mix(s, f, a, b, mode='MIX'): x = s.n('Mix', data_type='RGBA', blend_type=mode); s.link(f, x.inputs[0]); s.link(a, x.inputs[6]); s.link(b, x.inputs[7]); return x.outputs[2]
    def ramp(s, v, *st):
        x = s.n('ValToRGB'); s.link(v, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(st): e.new(.5)
        for q, (p, c) in zip(e, st): q.position = p; q.color = (*[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], 1); q.color = (*[(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in q.color[:3]], 1)
        return x.outputs[0]
    def bump(s, h, dist, strength=1., n=None):
        x = s.n('Bump'); x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist; s.link(h, x.inputs['Height'])
        if n is not None: s.link(n, x.inputs['Normal'])
        return x.outputs[0]
    def ao(s, d): x = s.n('AmbientOcclusion', samples=8); x.inputs['Distance'].default_value = d; return x.outputs['AO']
    def done(s, col, ro, me, nor): s.col, s.ro, s.me, s.nor = col, ro, me, nor; s.m['t'] = 1; ALL.append(s)
ALL = []
def wood(name, dark, mid, light, along, ro=.20, wear=0., scale=1.):           # along: which way the grain runs, 'x' or 'up'
    t = T(name); rnd = t.n('ObjectInfo').outputs['Random']; off = t.n('VectorMath', operation='SCALE'); off.inputs[0].default_value = (7.3, 3.1, 5.7); t.link(rnd, off.inputs[3]); p = t.n('VectorMath', operation='ADD'); t.link(t.co, p.inputs[0]); t.link(off.outputs[0], p.inputs[1]); p = p.outputs[0]
    L = lambda a, c: (a * scale, c * scale, c * scale) if along == 'x' else (c * scale, a * scale * .4, a * scale)      # long along the grain, short across it
    big = t.noise(t.map(*L(.9, 5.), src=p), 1., 3., .5, .6); fig = t.noise(t.map(*L(1.6, 26.), src=p), 1., 6., .62, 1.1); fine = t.noise(t.map(*L(7., 210.), src=p), 1., 3., .6, .2); pore = t.noise(t.map(*L(16., 420.), src=p), 1., 2., .5)
    rings = t.n('TexWave', wave_type='BANDS', bands_direction='Z' if along == 'x' else 'X', wave_profile='SAW'); t.link(t.map(*L(.35, 1.), src=p), rings.inputs[0]); rings.inputs['Scale'].default_value = 7.; rings.inputs['Distortion'].default_value = 5.5; rings.inputs['Detail'].default_value = 3.; rings.inputs['Detail Scale'].default_value = 1.4
    g = t.math('ADD', t.math('MULTIPLY', fig, .58), t.math('ADD', t.math('MULTIPLY', rings.outputs['Factor' if 'Factor' in rings.outputs else 1], .09), t.math('ADD', t.math('MULTIPLY', big, .28), t.math('MULTIPLY', fine, .22)))); col = t.ramp(g, (.28, dark), (.50, mid), (.78, light)); po = t.step(pore, .60, .70); col = t.mix(t.math('MULTIPLY', po, .55), col, t.ramp(g, (0., '#120503'), (1., '#1c0904'))); col = t.mix(1., col, t.ramp(rnd, (0., '#d2c6be'), (1., '#ffffff')), 'MULTIPLY')
    sm = t.noise(t.co, 3.2, 5., .6); smear = t.step(sm, .42, .66); grime = t.step(t.ao(.030), .35, .92, .65, 0.); col = t.mix(grime, col, (.010, .006, .004, 1)); sc1 = t.noise(t.map(3., 160., 160., rot=(0, .32, .22)), 1., 1., .5); sc2 = t.noise(t.map(170., 4., 5., rot=(.2, .1, -.45)), 1., 1., .5); gate = t.step(t.noise(t.co, 5.5, 2.), .50, .66); scr = t.math('MULTIPLY', t.math('MAXIMUM', t.step(sc1, .735, .77), t.step(sc2, .745, .78)), gate)
    col = t.mix(t.math('MULTIPLY', scr, .30), col, (.32, .17, .09, 1)); r = t.math('ADD', t.math('ADD', ro, t.math('MULTIPLY', smear, .13)), t.math('ADD', t.math('MULTIPLY', scr, .25), t.math('MULTIPLY', t.step(t.ao(.030), .35, .92, 1., 0.), .4)))
    if wear:                                                                   # where hands lie the varnish is thin and the wood pale
        xw = t.n('SeparateXYZ'); t.link(t.co, xw.inputs[0]); w = t.math('MULTIPLY', t.step(t.noise(t.map(1.1, 9., 9.), 1.4, 4., .6), .46, .66), t.step(t.n('NewGeometry').outputs['Normal'] if False else xw.outputs[2], -.150, -.126)); col = t.mix(t.math('MULTIPLY', w, .42 * wear), col, (.36, .150, .060, 1)); r = t.math('ADD', r, t.math('MULTIPLY', w, .14))
    t.done(col, r, 0., t.bump(t.math('ADD', t.math('MULTIPLY', po, -.5), t.math('ADD', t.math('MULTIPLY', fig, .5), t.math('MULTIPLY', scr, -.7))), .0011, .55))
def brass(name, polish=.5, brushed='x', deep=False):
    t = T(name); a, b = t.noise(t.co, 9., 6., .65, .4), t.noise(t.co, 34., 5., .6); tar = t.step(t.math('ADD', t.math('MULTIPLY', a, .62), t.math('MULTIPLY', b, .38)), .43 + .12 * polish, .66 + .10 * polish); fine = t.noise(t.map(*((5., 520., 520.) if brushed == 'x' else (520., 520., 520.))), 1., 2., .6); cor = t.step(t.ao(.012), .40, .93, 1., 0.)
    col = t.mix(tar, (.80, .545, .215, 1), (.42, .245, .082, 1)); col = t.mix(t.math('MULTIPLY', t.step(b, .60, .72), .35), col, (.20, .155, .075, 1)); col = t.mix(t.math('MULTIPLY', cor, .85), col, (.050, .030, .014, 1)); spots = t.step(t.noise(t.co, 95., 3., .5), .70, .76); col = t.mix(t.math('MULTIPLY', spots, .55), col, (.11, .065, .030, 1)); pr = t.step(t.noise(t.co, 17., 2., .5, 1.5), .50, .63)
    sl = t.noise(t.map(6., 260., 260., rot=(0, .5, .1)), 1., 1.); sl = t.step(sl, .745, .775); ro = t.math('ADD', t.math('ADD', .235 - .08 * polish, t.math('MULTIPLY', tar, .20)), t.math('ADD', t.math('MULTIPLY', cor, .35), t.math('ADD', t.math('MULTIPLY', pr, .06), t.math('ADD', t.math('MULTIPLY', sl, .12), t.math('MULTIPLY', spots, .2))))); t.done(col, ro, 1., t.bump(t.math('ADD', t.math('MULTIPLY', fine, .55), t.math('ADD', t.math('MULTIPLY', sl, -.5), t.math('MULTIPLY', a, .8))), .0006, .32))
def plain(name, col, ro, me=0., bump_=.2):
    t = T(name); a = t.noise(t.co, 60., 4.); t.done(t.mix(t.step(a, .4, .7, 0., .35), (*col, 1), (*[c * .5 for c in col], 1)), t.math('ADD', ro, t.math('MULTIPLY', a, .15)), me, t.bump(a, .0006, bump_))
def rope_(name):
    t = T(name); w = t.n('TexWave', wave_type='BANDS', bands_direction='DIAGONAL'); t.link(t.co, w.inputs[0]); w.inputs['Scale'].default_value = 95.; w.inputs['Distortion'].default_value = .6; f = w.outputs['Factor' if 'Factor' in w.outputs else 1]; a = t.noise(t.co, 300., 3.); t.done(t.mix(f, (.12, .082, .045, 1), (.50, .385, .230, 1)), .9, 0., t.bump(t.math('ADD', f, t.math('MULTIPLY', a, .5)), .002, .9))
wood('rail', '#34120a', '#6e2c14', '#a5522a', 'x', .15, 1., .9); wood('board', '#30120a', '#5c2816', '#8a4826', 'up', .20, 0., .9); wood('strip', '#2c120a', '#4a2010', '#6c361a', 'x', .22, 0., 1.2); brass('plate', .45); brass('polished', 1., 'no'); brass('dull', .1, 'no'); plain('ink', (.012, .009, .008), .55); plain('face', (.62, .56, .44), .40); rope_('rope'); plain('iron', (.10, .10, .11), .35, .8)
# ---- the rail: one long, round-shouldered board, with a bead under its lip and the joint where two lengths meet
rp = [(1.292, -.190), (1.292, -.145)] + [(1.262 + .030 * math.cos(a), -.146 + .024 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 12)] + [(1.245 - .11 * t, -.122 + .0024 * math.sin(math.pi * t) - .0036 * t * t) for t in np.linspace(.05, 1, 16)] + [(1.128 - .026 * math.sin(a), -.1495 + .0239 * math.cos(a)) for a in np.linspace(.12, math.pi * .62, 16)] + [(1.112, -.1625), (1.1115, -.1655)] + [(1.1085 - .0052 * math.sin(a), -.1700 + .0052 * math.cos(a)) for a in np.linspace(.3, math.pi, 10)] + [(1.112, -.1765), (1.120, -.1775)]
for i, (a, b) in enumerate(((-2.2, -.9307), (-.9293, .9293), (.9307, 2.2))): sweep(f'rail{i}', rp, a, b, 'rail')
for x in (-.93, .93):                                                          # the joints: a scarf held by screws
    for dx in (-.014, .014):
        for y in (1.225, 1.16): lathe('screw', [(.0046, -.001), (.0044, .0012), (.0030, .0022), (0, .0024)], Vector((x + dx, y, -.1200)), 'polished', 24, Matrix.Identity(3))
for s, x0 in ((-1, -.545), (1, .545)):                                          # a cleat on each side with a few turns of rope
    c = Vector((x0, 1.178, -.1205)); lathe('foot', [(.0125, 0), (.012, .003), (.0055, .0075), (.0050, .017)], c + Vector((-.014, 0, 0)), 'polished', 32, Matrix.Identity(3)); lathe('foot', [(.0125, 0), (.012, .003), (.0055, .0075), (.0050, .017)], c + Vector((.014, 0, 0)), 'polished', 32, Matrix.Identity(3))
    tube('horn', [c + Vector((dx, 0, dz)) for dx, dz in ((-.048, .0265), (-.036, .0215), (-.018, .0185), (0, .0182), (.018, .0185), (.036, .0215), (.048, .0265))], .0048, 'polished')
    if s > 0: tube('line', [c + Vector(p) for p in ((-.050, .070, .001), (-.034, .030, .004), (-.012, .012, .008), (.012, -.010, .0125), (.022, -.010, .016), (.012, .004, .024), (-.010, .008, .0245), (-.024, -.004, .0205), (-.018, -.012, .0145), (.004, -.012, .0115), (.022, .004, .0135), (.020, .012, .021), (-.004, .001, .0275), (-.022, -.012, .021), (-.020, -.034, .008), (-.012, -.050, -.004), (-.010, -.0615, -.022), (-.0095, -.066, -.045), (-.0085, -.069, -.085))], .0034, 'rope')
# ---- the slope: boards that stand side by side, a dark strip for the letters between two lines of brass
B0, T1 = -.62, .022; xs = [-1.30, -1.05, -.80, -.565, -.36, -.12, .12, .36, .565, .80, 1.05, 1.30]
for i in range(len(xs) - 1): slab(f'board{i}', xs[i] + .0008, xs[i + 1] - .0008, B0, T1, -.030, -.0012, 'board', .0024, 3)
slab('back', -1.4, 1.4, B0, T1, -.060, -.031, 'ink', 0)
tl = slope_t(1.07347, -.20292); slab('strip', -.560, .560, tl - .0055, .0060, -.0012, .0022, 'strip', .0016)
for t in (.0085, tl - .0080): slab('line', -.562, .562, t - .0013, t + .0013, -.0012, .0040, 'polished', .0009, 2)
def screw(x, t, h, r, mat='polished', turn=0.):
    at_ = on(x, t, h); lathe('screw', [(r, -.0006), (r, .0004), (r * .82, .0012), (r * .45, .0017), (0, .0018)], at_, mat, 32); c, s_ = math.cos(turn), math.sin(turn); q = [(a * c - b * s_, a * s_ + b * c) for a, b in ((-r * .84, -r * .11), (r * .84, -r * .11), (r * .84, r * .11), (-r * .84, r * .11))]; obj('slot', [on(x + a, t + b, h + .00195) for a, b in q], [(0, 1, 2, 3)], 'ink', 0)
def plate(name, x0, x1, t0, t1, h, frame, mat='plate', fr='polished', screws=True):
    slab(name, x0, x1, t0, t1, -.001, h, mat, .0012, 2)
    for a, b, c, d in ((x0, x1, t1 - frame, t1), (x0, x1, t0, t0 + frame), (x0, x0 + frame, t0 + frame * .9, t1 - frame * .9), (x1 - frame, x1, t0 + frame * .9, t1 - frame * .9)): slab(name + 'f', a, b, c, d, h - .0005, h + .0026, fr, .0011, 3)
    rnd = random.Random(name)
    if screws: [screw(x, t, h + .0026, frame * .40, 'polished', rnd.uniform(0, 3)) for x in (x0 + frame * .5, x1 - frame * .5) for t in (t0 + frame * .5, t1 - frame * .5)]
pt, pb = slope_t(1.06127, -.22074), slope_t(1.03834, -.28049); plate('title', -.362, .362, pb - .0125, pt + .0165, .0030, .0105)
kt, kb = slope_t(1.01411, -.34081), slope_t(.99978, -.37815)
for a, b in ((0, .294), (.353, .647), (.706, 1)):                              # three keys in their wells
    x0, x1 = -.333 + .666 * a, -.333 + .666 * b; slab('well', x0 - .0062, x1 + .0062, kb - .0062, kt + .0062, -.001, .0012, 'dull', .001, 2); slab('gap', x0 - .0030, x1 + .0030, kb - .0030, kt + .0030, .0002, .0014, 'ink', 0); slab('key', x0 - .0008, x1 + .0008, kb - .0008, kt + .0008, .0, .0074, 'plate', .0024, 4)
rod = Vector((0, 1.00641, -.30787)) * .985                                     # the rod of the song: from ball to ball, on two feet
tube('rod', [rod + Vector((x, 0, 0)) for x in (-.356, -.2, 0, .2, .356)], .0050, 'polished', 32)
for x in (-.358, .358): lathe('ball', [(0, .0135)] + [(.0118 * math.sin(a), .0002 + .0128 * math.cos(a)) for a in np.linspace(.15, math.pi - .4, 18)], rod + Vector((x, 0, 0)), 'polished', 40, Matrix.Rotation(math.pi / 2, 3, 'Y')); f = rod + Vector((x * .985, 0, 0)); g = f - N * ((f - P0).dot(N)); tube('leg', [g, f], .0052, 'polished'); lathe('leg0', [(.0150, 0), (.0150, .0020), (.0120, .0034), (.0072, .0050), (.0060, .0090)], g, 'polished', 40)
# the dial of the volume, with its ticks; the lever itself is a model of the room's
C = spot(.67509, .86634); R = .098; lathe('dial', [(0, .0030), (R - .0085, .0030), (R - .0070, .0040)], C, 'plate', 128); lathe('dialrim', [(R - .0085, .0028), (R - .0078, .0058), (R - .0050, .0084), (R - .0010, .0088), (R + .0024, .0066), (R + .0034, .0024), (R + .0034, -.002)][::-1], C, 'polished', 128)
def mark(at_, a, r0, r1, w, h=.0034):
    d, e = SL @ Vector((math.sin(a), math.cos(a), 0)), SL @ Vector((math.cos(a), -math.sin(a), 0)); obj('tick', [at_ + d * r + e * s + N * h for r, s in ((r0, -w), (r1, -w), (r1, w), (r0, w))], [(3, 2, 1, 0)], 'ink', 0)
for i in range(21): big = i % 10 == 0; mid = i % 2 == 0; mark(C, math.radians(-62 + 6.2 * i), .070 if big else .0745 if mid else .0785, .0845, .0019 if big else .0011 if mid else .0007)
for r0, r1 in ((.0660, .0666), (.0868, .0874)): lathe('ring', [(r0, .0034), (r1, .0034)], C, 'ink', 128)
# behind the wheel: the boss its axle comes out of, a ring of screws
W = spot(-.70866, .83572); lathe('boss', [(.066, -.002), (.066, .0030), (.062, .0052), (.046, .0062), (.040, .012), (.034, .030), (.028, .034), (.026, .060), (0, .061)], W, 'polished', 96)
for k in range(8): a = 2 * math.pi * (k + .5) / 8; p = W + SL @ Vector((.054 * math.cos(a), .054 * math.sin(a), 0)); t_ = (p - P0).dot(UP); screw(p.x, t_, .0060, .0042, 'polished', k * 1.3)
# far out, for very wide windows: a height gauge and a weather glass
for (u, v, r, a0) in ((1.075, .795, .058, .7), (-1.105, .770, .050, -1.1), (1.09, .985, .046, 2.2)):
    G = spot(u, v); lathe('gauge', [(0, .010), (r - .006, .010)], G, 'face', 96); lathe('gaugerim', [(r - .0066, .0095), (r - .0050, .0150), (r - .001, .0175), (r + .004, .0160), (r + .0065, .0100), (r + .0065, -.002)][::-1], G, 'polished', 96)
    for i in range(25): mark(G, math.radians(-135 + 270 * i / 24), r * (.70 if i % 4 == 0 else .77), r * .84, .0009 if i % 4 == 0 else .0005, .0104)
    d, e = SL @ Vector((math.sin(a0), math.cos(a0), 0)), SL @ Vector((math.cos(a0), -math.sin(a0), 0)); obj('hand', [G + d * q + e * s + N * .0125 for q, s in ((-.013, -.0016), (r * .74, -.0003), (r * .74, .0003), (-.013, .0016))], [(3, 2, 1, 0)], 'ink', 0); lathe('nut', [(.0042, .010), (.0042, .0145), (0, .0155)], G, 'polished', 24)
# what only gives shade: the wheel (its rim and a third of its spokes, so that it holds for every turn) and the slope's foot
shade = []
def ghost(o): o.visible_camera = False; o.visible_glossy = False; shade.append(o)
WC = W + N * .078; ghost(tube('g1', [WC + SL @ Vector((.158 * math.cos(a), .158 * math.sin(a), 0)) for a in np.linspace(0, 2 * math.pi, 49)], .0085, 'ink')); ghost(lathe('g2', [(0, .02), (.030, .018), (.034, -.02)], WC, 'ink', 32))
# ---- the passes
def show(kind):
    for t in ALL:
        for l in list(t.o.inputs[0].links): t.t.links.remove(l)
        if kind == 'light': d = t.n('BsdfDiffuse'); d.inputs[0].default_value = (.55, .50, .46, 1); t.link(t.nor, d.inputs['Normal']); t.t.links.new(d.outputs[0], t.o.inputs[0]); continue
        e = t.n('Emission')
        if kind == 'colour': t.link(t.col, e.inputs[0])
        elif kind == 'facing': v = t.n('VectorMath', operation='MULTIPLY_ADD'); t.link(t.nor, v.inputs[0]); v.inputs[1].default_value = (.5, .5, .5); v.inputs[2].default_value = (.5, .5, .5); t.t.links.new(v.outputs[0], e.inputs[0])
        else: c = t.n('CombineColor'); t.link(t.ro, c.inputs[0]); t.link(t.me, c.inputs[1]); c.inputs[2].default_value = 0; t.t.links.new(c.outputs[0], e.inputs[0])
        t.t.links.new(e.outputs[0], t.o.inputs[0])
def render(name, spp, raw=True, den=False): sc.cycles.samples = max(4, spp // 8) if quick else spp; sc.cycles.use_denoising = den; sc.view_settings.view_transform = 'Raw' if raw else 'Standard'; sc.view_settings.look = 'None'; sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); print('done', name, flush=True)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[1].default_value = 0.
want = arg.get('only', 'colour,facing,smooth,sky,lamp').split(',')
if 'colour' in want: show('colour'); render('colour', 32, False)
if 'facing' in want: show('facing'); render('facing', 32)
if 'smooth' in want: show('smooth'); render('smooth', 32)
if 'sky' in want or 'lamp' in want:
    show('light'); nt = w.node_tree; g = nt.nodes.new('ShaderNodeNewGeometry'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Incoming'], s.inputs[0]); m = nt.nodes.new('ShaderNodeMapRange'); m.interpolation_type = 'SMOOTHSTEP'; nt.links.new(s.outputs[2], m.inputs[0]); m.inputs[1].default_value = .25; m.inputs[2].default_value = -.35; m.inputs[3].default_value = .10; m.inputs[4].default_value = 1.; nt.links.new(m.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.8
    if 'sky' in want: render('sky', 144, True, True)
    bg.inputs[1].default_value = 0.; l = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'POINT')); l.data.energy = 78; l.data.shadow_soft_size = .085; l.location = (-.10, .42, .34); sc.collection.objects.link(l)
    if 'lamp' in want: render('lamp', 112, True, True)
