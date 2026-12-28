"""blender -b -P bake.py -- light <samples> [passes] [dots per metre]   the light on everything, seen along three slanted ways (so that bumps can turn to it): outs/l<k>.npy, the mean of all passes so far (outs/passes.json counts them; a pass that was cut off is simply made again)
   … -- where   outs/w-place.npy, w-look.npy, w-along.npy: which place each dot is, which way it looks, along which way its picture lies
   … -- round <samples>   outs/r<n>.npy: what's all round a few places, for things that shine.   Also as python bake.py … where bpy is installed"""
import sys, os, time, math, json, gc; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); sys.argv = sys.argv[sys.argv.index('--'):] if '--' in sys.argv else sys.argv
t0 = time.time(); import bpy, numpy as np; from scene import *; import pack, scene
say = lambda *a: print(*a, round(time.time() - t0, 1), flush=True)
AX = [(math.sqrt(2 / 3), 0, 1 / math.sqrt(3)), (-1 / math.sqrt(6), 1 / math.sqrt(2), 1 / math.sqrt(3)), (-1 / math.sqrt(6), -1 / math.sqrt(2), 1 / math.sqrt(3))]
ROUND = [(0, 2.5, 1.9), (0, 7.5, 1.9), (0, 12.5, 1.9), (0, 17.5, 1.9), (0, 23, 1.9), (0, 5, 6.2), (0, 13, 6.2), (0, 21, 6.2), (-6.6, 4.3, 1.6), (-6.2, 11.9, 1.6), (6.8, 4.2, 1.6), (6.4, 12.2, 1.6), (6.4, 20.4, 1.6), (0, -13.4, 1.9)]
if pack.ST: ROUND = [(-21, -14.4, 1.9), (-12, -14.4, 1.9), (-3, -14.4, 1.9), (6, -14.4, 1.9), (15, -14.4, 1.9), (-13, -14.4, 6.2), (0, -14.4, 6.2), (13, -14.4, 6.2)] + [((a + b) / 2, -23.0, 1.6) for a, b, *_ in pack.SH] + [(pack.AWAY, .0, 1.72)]   # the last one: inside the tram
OUT = f'{H_}/{"outs" if pack.ST else "out"}'; TH = int(os.environ.get('T', 12)); os.makedirs(OUT, exist_ok=True)
def threads(s): s.render.threads_mode = 'FIXED'; s.render.threads = TH
def lay(D=60.):
    K, Lm = pack.build(); F = [f for f in K.F if not pack.moving(f[6])]; bk, dr, H, P, fine = pack.charts(F, D); say('laid out', len(F), 'faces, height', H); return F, Lm, bk, H
def bodies(F, bk, H, mats):   # one mesh for each zone: every lamp only lights what it can reach: a room upstairs its room, a shop its shop and the lane
    Z = [pack.zone(f[0].mean(0)) for f in F]; O = {}
    for z in sorted(set(Z)): I = [i for i, q in enumerate(Z) if q == z]; o = mesh(z, [F[i] for i in I], mats); u = o.data.uv_layers.new(name='L'); u.data.foreach_set('uv', (np.concatenate([bk[i] for i in I]) / (pack.W, H)).ravel()); O[z] = o
    return O
def picture(H): im = bpy.data.images.new('L', pack.W, H, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; return im
def target(m, im): N = Nodes.__new__(Nodes); N.t = m.node_tree; T = N.new('ShaderNodeTexImage', image=im); [setattr(q, 'select', False) for q in N.t.nodes]; T.select = True; N.t.nodes.active = T; return N
def pick(L): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]
def read(im, H): a = np.empty(pack.W * H * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(H, pack.W, 4)[..., :3]
if sys.argv[1] == 'light':
    spp, passes, D = int(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 1, float(sys.argv[4]) if len(sys.argv) > 4 else 60.; F, Lm, bk, H = lay(D); sc = start(spp, 512, 256); threads(sc); im = picture(H); mats = {n: material(n) for n in MATS}; turn = []
    for n, m in mats.items():
        N = target(m, im); b = [q for q in N.t.nodes if q.bl_idname in ('ShaderNodeBsdfPrincipled', 'ShaderNodeBsdfDiffuse')]
        if n in ('glow', 'glass', 'shade') or not b: continue
        lp = N.new('ShaderNodeLightPath'); g = N.new('ShaderNodeNewGeometry'); nm = N.new('ShaderNodeNormalMap', uv_map='T'); first = N.m('LESS_THAN', lp.outputs['Ray Depth'], .5); N.link(N.mix(first, g.outputs['Normal'], nm.outputs[0]), b[0].inputs['Normal']); turn.append(nm)
        if n == 'steel': N.link(N.m('SUBTRACT', 1, first), b[0].inputs['Metallic'])   # how much light falls on it is asked, not what it does with it
    nF = len(F); O = bodies(F, bk, H, mats); F = bk = None; gc.collect(); scene.BAKING = True;   # the faces as Python knows them take more memory than the picture
    FK, fl = folk(STREETERS if pack.ST else STAY); Lm = Lm + [l for _, l in fl]; lamps(Lm); C = {}
    for o, q in FK.values(): q['z'] = pack.zone(q['wv'].mean(0)); a = o.data.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a
    for i, l in enumerate(Lm):
        z = pack.zone(np.array(l['p'])); to = tuple([z] if z in ('rooms', 'tram') or z == 'crown' and l['w'] < 300 else [z, 'lane'] if z != 'lane' else [k for k in O if k not in ('rooms', 'tram')])
        if to not in C: C[to] = bpy.data.collections.new('to' + '-'.join(to)); [C[to].objects.link(O[k]) for k in to if k in O]; [C[to].objects.link(o) for o, q in FK.values() if q['z'] in to]
        bpy.data.objects[f'L{i}'].light_linking.receiver_collection = C[to]
    sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.samples = spp; sc.cycles.sample_clamp_indirect = 3; sc.render.bake.margin = 0; pj = OUT + '/passes.json'; key = [H, nF, D]; done = json.load(open(pj)) if os.path.exists(pj) else {}; done = done if done.get('key') == key else dict(key=key, n=[0, 0, 0]); say('ready', {k: len(o.data.polygons) for k, o in O.items()}, 'passes so far', done['n'])
    for p in range(passes):
        for k in range(3):
            if done['n'][k] > min(done['n']): continue
            seed = done['n'][k]; sc.cycles.seed = seed * 3 + k + 1; [setattr(nm.inputs[1], 'default_value', (*[x * .5 + .5 for x in AX[k]], 1)) for nm in turn]
            if seed == 0 and not os.environ.get('NOPEOPLE'):   # the people, on every point of them; once is enough, their neighbours are asked too
                for o, q in FK.values(): n = q['wn']; e = np.where(np.abs(n[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); t = np.cross(n, e); t /= np.linalg.norm(t, axis=1, keepdims=True); b_ = np.cross(n, t); o.data.attributes['NK'].data.foreach_set('vector', (t * AX[k][0] + b_ * AX[k][1] + n * AX[k][2]).astype(np.float32).ravel())
                pick([o for o, _ in FK.values()]); sc.cycles.samples = 48; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); r = {}
                for n, (o, w) in FK.items(): a = np.empty(len(w['wv']) * 4, np.float32); o.data.color_attributes['B'].data.foreach_get('color', a); r[n] = a.reshape(-1, 4)[:, :3]
                np.savez(f'{H_}/folk/out/{"s" if pack.ST else "f"}{k}.npz', **r); sc.cycles.samples = spp; say('people', k, {n: np.round(a.mean(0), 3).tolist() for n, a in r.items()})
            pick(list(O.values())); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='L', target='IMAGE_TEXTURES', save_mode='INTERNAL', use_clear=True, margin=0); a = read(im, H); a = np.minimum(np.nan_to_num(a, nan=0, posinf=60), 60); q = f'{OUT}/l{k}.npy'; a = a if not seed else np.load(q).astype(np.float32) * (seed / (seed + 1)) + a / (seed + 1); np.save(q + '.new.npy', a.astype(np.float16)); os.replace(q + '.new.npy', q); done['n'][k] += 1; json.dump(done, open(pj, 'w')); say('pass', p, 'way', k, a.mean((0, 1)))
elif sys.argv[1] == 'where':
    F, Lm, bk, H = lay(float(sys.argv[2]) if len(sys.argv) > 2 else 60.); sc = start(1, 512, 256); threads(sc); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; im = picture(H)
    for name in ('place', 'look', 'along'):
        m = bpy.data.materials.new(name); N = Nodes(m); o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); N.link(e.outputs[0], o.inputs[0]); g = N.new('ShaderNodeNewGeometry'); v = g.outputs['Position'] if name == 'place' else g.outputs['Normal'] if name == 'look' else N.new('ShaderNodeTangent', direction_type='UV_MAP', uv_map='T').outputs[0]; a = N.new('ShaderNodeVectorMath', operation='ADD'); N.link(v, a.inputs[0]); a.inputs[1].default_value = (100,) * 3 if name == 'place' else (2,) * 3; N.link(a.outputs[0], e.inputs[0]); N.set(e.inputs[1], 1.); target(m, im)
        if name == 'place': O = bodies(F, bk, H, {n: m for n in MATS}); F = bk = None; gc.collect()
        else: [o_.data.materials.__setitem__(i, m) for o_ in O.values() for i in range(len(o_.data.materials))]
        pick(list(O.values())); bpy.ops.object.bake(type='EMIT', uv_layer='L', target='IMAGE_TEXTURES', save_mode='INTERNAL', use_clear=True, margin=0); a = read(im, H).copy(); on = a[..., 0] > .01; a[on] -= 100 if name == 'place' else 2; a[~on] = 0; np.save(f'{OUT}/w-{name}.npy', a.astype(np.float32 if name == 'place' else np.float16)); say(name, 'covered', on.mean(), a[on].min(0), a[on].max(0))
else:
    K, Lm = pack.build(); RW = 1024 if pack.ST else 512; s = start(64, RW, RW // 2); threads(s); mats = {n: material(n) for n in MATS}; mesh('all', [f for f in K.F if not pack.moving(f[6])], mats); FK, fl = folk(STREETERS if pack.ST else STAY); lamps(Lm + [l for _, l in fl]); s.cycles.samples = int(sys.argv[2]); s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.view_settings.view_transform = 'Raw'
    for i, p in enumerate(ROUND): cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_start = .05; o = bpy.data.objects.new('c', cam); o.location = p; o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; s.render.filepath = f'{OUT}/r{i}.exr'.replace(chr(92), '/'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.empty(RW * RW * 2, np.float32); im.pixels.foreach_get(a); np.save(f'{OUT}/r{i}.npy', a.reshape(RW // 2, RW, 4)[..., :3]); say('round', i, float(a.mean()))
    json.dump([[p[0] - pack.AWAY, *p[1:]] if p[0] > 100 else list(p) for p in ROUND], open(H_ + ('/round-street.json' if pack.ST else '/round.json'), 'w'))
