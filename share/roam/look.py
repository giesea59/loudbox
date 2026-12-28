"""blender -b -P look.py -- <what> <out> <samples> <w> <h> name:x,y,z:x,y,z:fov[:exposure] ...    a quick picture of one piece of the street as it is built, with the backs of faces left away as the card does. what: tram, or parts of street.py joined by + (cinema north bridge furniture shops ground ...), or all"""
import sys, os, time, math; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.argv = sys.argv[sys.argv.index('--'):]
import bpy, numpy as np; from scene import *; import lane; from kit import Kit; from mathutils import Vector
t = time.time(); what, out, sm, w, h = sys.argv[1], os.path.join(H, '..', 'see').replace(chr(92), '/'), *map(int, sys.argv[3:6]); AT = float(os.environ.get('TRAMX', '0')); lane.LAMPS.clear(); K = Kit(14)
if what == 'tram': import tram; tram.tram(K)
else:
    import street
    if what == 'all': street.build(K)
    else: [street.PARTS[k](K) for k in what.split('+')]
s = start(sm, w, h); s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('T', 12)); mats = {n: material(n) for n in MATS}
for n, m in mats.items():
    if n == 'glass': continue
    N = Nodes.__new__(Nodes); N.t = m.node_tree; o = next(q for q in N.t.nodes if q.bl_idname == 'ShaderNodeOutputMaterial'); f = o.inputs[0].links[0].from_socket; g = N.new('ShaderNodeNewGeometry'); lp = N.new('ShaderNodeLightPath'); x = N.new('ShaderNodeMixShader'); tr = N.new('ShaderNodeBsdfTransparent'); N.link(N.m('MULTIPLY', g.outputs['Backfacing'], lp.outputs['Is Camera Ray']), x.inputs[0]); N.link(f, x.inputs[1]); N.link(tr.outputs[0], x.inputs[2]); N.link(x.outputs[0], o.inputs[0])
off = 0 if what == 'tram' else AT; F = [((f[0] + np.array([AT, -14.55, 0]) if f[6].startswith('tram') and what != 'tram' else f[0]), *f[1:]) for f in K.F]; mesh('all', F, mats); lamps([dict(l, p=[l['p'][0] - 200 + (0 if what == 'tram' else AT), l['p'][1] + (0 if what == 'tram' else -14.55), l['p'][2]]) if l['p'][0] > 100 else l for l in lane.LAMPS])
if what == 'all': fk, fl = folk(STREETERS); lamps([l for _, l in fl])
print('faces', len(K.F), 'lamps', len(lane.LAMPS), round(time.time() - t, 1), flush=True); v = s.view_settings; v.view_transform = 'AgX'; v.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92
for a in sys.argv[6:]:
    n, e, l, f, *x = a.split(':'); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; e = Vector(map(float, e.split(','))); l = Vector(map(float, l.split(','))); o.location = e; o.rotation_euler = (l - e).to_track_quat('-Z', 'Y').to_euler(); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(float(f)); cam.clip_start = .05; v.exposure = float(x[0]) if x else 0; s.render.filepath = f'{out}/{n}.jpg'; q = time.time(); bpy.ops.render.render(write_still=True); print(n, round(time.time() - q, 1), flush=True)
