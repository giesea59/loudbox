"""python see.py out samples w h  name:x,y,z:x,y,z:fov[:exposure] ..."""
import sys, time, math, bpy, numpy as np, os
t = time.time(); from scene import *; import lane
from mathutils import Vector
out, sm, w, h = sys.argv[1], *map(int, sys.argv[2:5]); K, Lm = (__import__('street') if STREET else lane).build(); s = start(sm, w, h); mats = {n: material(n) for n in MATS}; print('faces', len(K.F), 'lamps', len(Lm), round(time.time() - t, 1))
by = {}; [by.setdefault('train' if f[6].startswith(('train', 'tram')) else 'all', []).append(f) for f in K.F]; mesh('all', by['all'], mats); lamps(Lm)
tr = [f for f in K.F if f[6].startswith(('train', 'tram'))]
if STREET: mesh('tram', [((f[0] + np.array([-9., -14.55, 0]), *f[1:])) for f in tr], mats)
elif tr and lane.TRACK:   # the train, put on its rails for a still
    T = lane.TRACK[0]; P = np.array(T['p']); B = np.array(T['b']); O = np.array(T['o'])
    for i in range(5): j = (8 + i * 4) % 120; p, q = P[-j], P[-j - 2 if j < 118 else 0]; k = 2.0; dr = (p - q) / np.linalg.norm(p - q); M = np.array([[dr[0], dr[1], 0], [-dr[1], dr[0], 0], [0, 0, 1]]); F = [(((f[0] @ M) + [*((P[-j] + P[-j - 1]) / 2), T['z']]) @ B + O, f[1] @ M @ B, *f[2:]) for f in tr if f[6] == ('train0' if i == 0 else 'train1')]; mesh(f't{i}', F, mats)
import scene
if os.path.exists(scene.FOLK): fk, fl = folk(scene.STREETERS) if STREET else folk(); lamps([l for _, l in fl])
print('scene', round(time.time() - t, 1)); v = s.view_settings; v.view_transform = 'AgX'; v.look = 'AgX - Medium High Contrast'
for a in sys.argv[5:]:
    n, e, l, f, *x = a.split(':'); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; e = Vector(map(float, e.split(','))); l = Vector(map(float, l.split(','))); o.location = e; o.rotation_euler = (l - e).to_track_quat('-Z', 'Y').to_euler(); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(float(f)); cam.clip_start = .05; v.exposure = float(x[0]) if x else 0; s.render.filepath = f'{out}/{n}.png'; q = time.time(); bpy.ops.render.render(write_still=True); print(n, round(time.time() - q, 1))
