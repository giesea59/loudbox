"""python bake.py light <0|1|2> <samples> [dots per metre]  -> out/l<k>.npy: the light on everything, seen along one of three slanted ways (so that bumps can turn to it)
   python bake.py round <samples>  -> out/r<n>.npy: what's all round a few places, for things that shine"""
import sys, time, math, bpy, numpy as np, os
t0 = time.time(); from scene import *; import lane, pack, scene
H_ = os.path.dirname(os.path.abspath(__file__)); say = lambda *a: print(*a, round(time.time() - t0, 1), flush=True)
AX = [(math.sqrt(2 / 3), 0, 1 / math.sqrt(3)), (-1 / math.sqrt(6), 1 / math.sqrt(2), 1 / math.sqrt(3)), (-1 / math.sqrt(6), -1 / math.sqrt(2), 1 / math.sqrt(3))]
ROUND = [(0, 2.5, 1.9), (0, 7.5, 1.9), (0, 12.5, 1.9), (0, 17.5, 1.9), (0, 23, 1.9), (0, 5, 6.2), (0, 13, 6.2), (0, 21, 6.2), (-6.6, 4.3, 1.6), (-6.2, 11.9, 1.6), (6.8, 4.2, 1.6), (6.4, 12.2, 1.6), (6.4, 20.4, 1.6), (0, -13.4, 1.9)]
if pack.ST: ROUND = [(-21, -14.4, 1.9), (-12, -14.4, 1.9), (-3, -14.4, 1.9), (6, -14.4, 1.9), (15, -14.4, 1.9), (-13, -14.4, 6.2), (0, -14.4, 6.2), (13, -14.4, 6.2)] + [((a + b) / 2, -23.0, 1.6) for a, b, *_ in pack.SH]
OUT = 'outs' if pack.ST else 'out'
def world(K, Lm, rnm=None, target=None):
    s = start(64, 512, 256); mats = {n: material(n) for n in MATS}; F = [f for f in K.F if not pack.moving(f[6])]
    if rnm is not None:
        for n, m in mats.items():
            t = m.node_tree; N = Nodes.__new__(Nodes); N.t = t; T = N.new('ShaderNodeTexImage', image=target); T.select = True; t.nodes.active = T; b = [q for q in t.nodes if q.bl_idname in ('ShaderNodeBsdfPrincipled', 'ShaderNodeBsdfDiffuse')]
            if n in ('glow', 'glass', 'shade') or not b: continue
            lp = N.new('ShaderNodeLightPath'); g = N.new('ShaderNodeNewGeometry'); nm = N.new('ShaderNodeNormalMap', uv_map='T'); nm.inputs[1].default_value = (*[x * .5 + .5 for x in AX[rnm]], 1); f = N.m('LESS_THAN', lp.outputs['Ray Depth'], .5); mx = N.new('ShaderNodeMix', data_type='VECTOR'); N.link(f, mx.inputs[0]); N.link(g.outputs['Normal'], mx.inputs[4]); N.link(nm.outputs[0], mx.inputs[5]); N.link(mx.outputs[1], b[0].inputs['Normal'])
    return s, F, mats
if sys.argv[1] == 'light':
    k, spp = int(sys.argv[2]), int(sys.argv[3]); D = float(sys.argv[4]) if len(sys.argv) > 4 else 60.; K, Lm = pack.build(); im = None; bpy.ops.wm.read_factory_settings(use_empty=True)
    F0 = [f for f in K.F if not pack.moving(f[6])]; bk, dr, H, *_ = pack.charts(F0, D); say('charts', H); sc = start(spp, 512, 256); im = bpy.data.images.new('L', pack.W, H, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; w0 = start  # one scene, one picture to fill
    mats = {n: material(n) for n in MATS}
    for n, m in mats.items():
        N = Nodes.__new__(Nodes); N.t = m.node_tree; T = N.new('ShaderNodeTexImage', image=im); [setattr(q, 'select', False) for q in N.t.nodes]; T.select = True; N.t.nodes.active = T; b = [q for q in N.t.nodes if q.bl_idname in ('ShaderNodeBsdfPrincipled', 'ShaderNodeBsdfDiffuse')]
        if n in ('glow', 'glass', 'shade') or not b: continue
        lp = N.new('ShaderNodeLightPath'); g = N.new('ShaderNodeNewGeometry'); nm = N.new('ShaderNodeNormalMap', uv_map='T'); nm.inputs[1].default_value = (*[x * .5 + .5 for x in AX[k]], 1); mx = N.mix(N.m('LESS_THAN', lp.outputs['Ray Depth'], .5), g.outputs['Normal'], nm.outputs[0]); N.link(mx, b[0].inputs['Normal'])
    Z = [pack.zone(f[0].mean(0)) for f in F0]; O = {}   # every lamp only lights what it can reach: a room upstairs its room, a shop its shop and the lane
    for z in sorted(set(Z)): I = [i for i, q in enumerate(Z) if q == z]; o = mesh(z, [F0[i] for i in I], mats); u = o.data.uv_layers.new(name='L'); u.data.foreach_set('uv', (np.concatenate([bk[i] for i in I]) / (pack.W, H)).ravel()); O[z] = o; o.select_set(True); bpy.context.view_layer.objects.active = o
    scene.BAKING = True; FK, fl = folk(STREETERS if pack.ST else STAY); Lm = Lm + [l for _, l in fl]; lamps(Lm); C = {}
    def who(z): return [o for o, q in FK.values() if pack.zone(q['wv'].mean(0)) == z]
    for o, q in FK.values(): q['z'] = pack.zone(q['wv'].mean(0)); n = q['wn']; e = np.where(np.abs(n[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); t = np.cross(n, e); t /= np.linalg.norm(t, axis=1, keepdims=True); b_ = np.cross(n, t); o.data.attributes['NK'].data.foreach_set('vector', (t * AX[k][0] + b_ * AX[k][1] + n * AX[k][2]).astype(np.float32).ravel()); a = o.data.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a
    for i, l in enumerate(Lm):
        z = pack.zone(np.array(l['p'])); to = tuple([z] if z in ('rooms', 'tram') or z == 'crown' and l['w'] < 300 else [z, 'lane'] if z != 'lane' else [k for k in O if k not in ('rooms', 'tram')])
        if to not in C: C[to] = bpy.data.collections.new('to' + '-'.join(to)); [C[to].objects.link(O[k]) for k in to]; [C[to].objects.link(o) for z_ in to for o in who(z_)]
        bpy.data.objects[f'L{i}'].light_linking.receiver_collection = C[to]
    print({k: len(v.data.polygons) for k, v in O.items()}); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.samples = spp; seed = int(sys.argv[5]) if len(sys.argv) > 5 else 0; sc.cycles.seed = seed; sc.cycles.sample_clamp_indirect = 3; sc.render.bake.margin = 0   # the pieces fill their places on the map; a margin would run over the neighbours, which are other objects
    say('ready')
    FK_ = {} if seed else FK   # once is enough for them: their neighbours are asked too
    # the people first: light on every point of them, along the same slanted ways
    sel = list(bpy.context.selected_objects); bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o, _ in FK_.values()]; bpy.context.view_layer.objects.active = next(iter(FK.values()))[0]; sc.cycles.samples = spp * 4
    if FK_: print(bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'))
    r = {}; q = f'{H_}/folk/out/{"s" if pack.ST else "f"}{k}.npz'; old = dict(np.load(q)) if seed and os.path.exists(q) else {}
    for n, (o, w) in FK_.items(): a = np.empty(len(w['wv']) * 4, np.float32); o.data.color_attributes['B'].data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]; r[n] = old[n] * (seed / (seed + 1)) + a / (seed + 1) if n in old else a; print(n, w['z'], a.mean(0), a.max())
    if FK_: np.savez(q, **r)
    say('people'); bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sel]; bpy.context.view_layer.objects.active = sel[0]; sc.cycles.samples = spp
    if os.environ.get('PEOPLE'): sys.exit()
    print(bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='L', target='IMAGE_TEXTURES', save_mode='INTERNAL', use_clear=True, margin=0)); a = np.empty(pack.W * H * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(H, pack.W, 4)[..., :3]; q = f'{H_}/{OUT}/l{k}.npy'; a = a if not seed or not os.path.exists(q) else np.load(q).astype(np.float32) * (seed / (seed + 1)) + a / (seed + 1); np.save(q, a.astype(np.float16)); say('baked', a.mean((0, 1)), a.max())
else:
    K, Lm = pack.build(); s, F, mats = world(K, Lm); mesh('all', F, mats); FK, fl = folk(STREETERS if pack.ST else STAY); lamps(Lm + [l for _, l in fl]); s.cycles.samples = int(sys.argv[2]); s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.view_settings.view_transform = 'Raw'
    for i, p in enumerate(ROUND): cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_start = .05; o = bpy.data.objects.new('c', cam); o.location = p; o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; s.render.filepath = f'{H_}/{OUT}/r{i}.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.empty(512 * 256 * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{H_}/{OUT}/r{i}.npy', a.reshape(256, 512, 4)[..., :3]); say('round', i, float(a.mean()))
