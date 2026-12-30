"""The light of the bar.   python bar_bake.py lay | light <samples> [passes] | states <samples> | where | probes | round <samples> | clean [which …]
   light: the bar's own lamps, seen along three slanted ways (out-bar/l0-2), so that bumps can turn to it
   states: what comes and goes, each in a colour of its own, in one picture each: l3 = police car 1, police car 2, sky; l4 = jukebox, red neon, blue neon. The room is grey for these
   probes: the light in the air of the room, from six sides, for whoever walks through it (out-bar/probes.npz)
   round: what is all round some places, for things that shine"""
import sys, os, time, math, json, pickle, hashlib, gc; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); t0 = time.time(); import bpy, numpy as np
import pack, scene; from kit import MATS; from scene import Nodes, mesh, lamps, start; import bar_scene; from bar_scene import bar, ROOM
OUT = H_ + '/out-' + ROOM; os.makedirs(OUT, exist_ok=True); W = pack.W; TH = int(os.environ.get('T', 4)); say = lambda *a: print(*a, round(time.time() - t0, 1), flush=True)
AX = [(math.sqrt(2 / 3), 0, 1 / math.sqrt(3)), (-1 / math.sqrt(6), 1 / math.sqrt(2), 1 / math.sqrt(3)), (-1 / math.sqrt(6), -1 / math.sqrt(2), 1 / math.sqrt(3))]
ROUND = [(.4, 4.2, 1.55), (-1.4, 7.4, 1.55), (.6, 10.7, 1.55), (1.35, 14.6, 1.75), (-2.6, 14.0, 1.55), (.8, 18.0, 1.5), (5.2, 6.0, 1.3), (0, -2.4, 1.6)]; ROUND = getattr(bar, 'ROUND', ROUND)
def build():
    f = OUT + '/built.pkl'; key = hashlib.md5(b''.join(open(f'{H_}/{p}.py', 'rb').read() for p in ('kit', 'lane', 'bar', *((ROOM,) if ROOM != 'bar' else ()))) + open(H_ + f'/tex/{ROOM}-pics.json', 'rb').read()).hexdigest()
    if os.path.exists(f):
        k, r = pickle.load(open(f, 'rb'))
        if k == key or os.environ.get('KEEP'): return r
    K, L, N = bar.build(); r = (K.F, L, N); pickle.dump((key, r), open(f, 'wb'), 4); return r
def dens(f, D):
    x, y, z = c = f[0].mean(0); m = MATS[f[4]]; k = .62 if m in ('steel',) else 1.
    if m in ('glow', 'glass', 'flask', 'screen'): return 0
    if y < .30: return D * .85 * k
    if m == 'felt': return D * 1.7
    if m == 'bartop': return D * 1.25
    if z > 3.4: return D * .55 * k
    if x < -3.35 and 3 < y < 11.2 and z < .9: return D * .5 * k   # behind the counter
    return D * k
pack.dens = getattr(bar, 'dens', dens)
def lay(D=80.): F, L, N = build(); I = [i for i, f in enumerate(F) if f[6] != 'world']; bk, dr, H, P, fine = pack.charts([F[i] for i in I], D); return F, I, L, N, bk, dr, H, P, fine
def picture(H): im = bpy.data.images.new('L', W, H, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; return im
def target(m, im): N = Nodes.__new__(Nodes); N.t = m.node_tree; T = N.new('ShaderNodeTexImage', image=im); [setattr(q, 'select', False) for q in N.t.nodes]; T.select = True; N.t.nodes.active = T; return N
def pick(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def read(im, H): a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); return np.minimum(np.nan_to_num(a.reshape(H, W, 4)[..., :3], nan=0, posinf=60), 60).copy()
def things(F, I, bk, H, mats):
    o = mesh('bar', [F[i] for i in I], mats); u = o.data.uv_layers.new(name='L'); u.data.foreach_set('uv', (np.concatenate(bk) / (W, H)).ravel()); return o, mesh('world', [f for f in F if f[6] == 'world'], mats)
def quiet(sc, spp): c = sc.cycles; c.use_denoising = False; c.use_adaptive_sampling = False; c.samples = spp; c.sample_clamp_indirect = 3; sc.render.bake.margin = 0; sc.render.threads_mode = 'FIXED'; sc.render.threads = TH
def grey(mats):   # the room without its colours; what glows by itself is out
    for n, m in mats.items():
        N = Nodes.__new__(Nodes); N.t = m.node_tree
        for b in [q for q in N.t.nodes if q.bl_idname == 'ShaderNodeBsdfPrincipled']:
            s = b.inputs['Base Color']
            if s.is_linked: w = N.new('ShaderNodeRGBToBW'); N.link(s.links[0].from_socket, w.inputs[0]); N.link(w.outputs[0], s)
            b.inputs['Emission Strength'].default_value = 0
        for e in [q for q in N.t.nodes if q.bl_idname == 'ShaderNodeEmission']:
            for l in list(e.inputs[1].links): N.t.links.remove(l)
            e.inputs[1].default_value = 0
STATES = [dict(cop1=(1, 0, 0), cop2=(0, 1, 0), sky=(0, 0, 1)), dict(juke=(1, 0, 0), red=(0, 1, 0), blue=(0, 0, 1))]
def state(sc, i, L):   # only these lamps, each in its own colour
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    lamps([{**l, 'c': c} for k, c in STATES[i].items() for l in L.get(k, [])]); w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.bl_idname == 'ShaderNodeBackground'); [w.node_tree.links.remove(l) for l in list(b.inputs[0].links)]; b.inputs[0].default_value = (0, 0, 1, 1); b.inputs[1].default_value = 6. if i == 0 else 0.
def bent(mats, im):
    turn = []
    for n, m in mats.items():
        N = target(m, im); b = [q for q in N.t.nodes if q.bl_idname == 'ShaderNodeBsdfPrincipled']
        if not b or n in ('glow', 'glass', 'flask', 'screen'): continue
        lp = N.new('ShaderNodeLightPath'); g = N.new('ShaderNodeNewGeometry'); nm = N.new('ShaderNodeNormalMap', uv_map='T'); first = N.m('LESS_THAN', lp.outputs['Ray Depth'], .5); N.link(N.mix(first, g.outputs['Normal'], nm.outputs[0]), b[0].inputs['Normal']); turn.append(nm)
        if n == 'steel': N.link(N.m('SUBTRACT', 1, first), b[0].inputs['Metallic'])
    return turn
def bake(o, **k): pick(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, **k)
def keep(a, name): f = f'{OUT}/{name}.npy'; pj = OUT + '/passes.json'; done = json.load(open(pj)) if os.path.exists(pj) else {}; key = list(a.shape); d = done.get(name, dict(key=key, n=0)); n = d['n'] if d['key'] == key else 0; a = a if not n else np.load(f).astype(np.float32) * (n / (n + 1)) + a / (n + 1); np.save(f, a.astype(np.float16)); done = json.load(open(pj)) if os.path.exists(pj) else {}; done[name] = dict(key=key, n=n + 1); json.dump(done, open(pj, 'w')); return a
cmd = sys.argv[1] if len(sys.argv) > 1 else 'lay'
if cmd == 'lay': F, I, L, N, bk, dr, H, P, fine = lay(); A = np.array([(p[2], p[3]) for p in P]); say('faces', len(F), 'pieces', len(P), 'map', W, H, 'filled', round(A.prod(1).sum() / W / H, 3), 'fine rows from', fine)
elif cmd in ('light', 'states'):
    spp = int(sys.argv[2]); which = [int(q) for q in os.environ.get('WAY', '0 1 2' if cmd == 'light' else '0 1').split()]; F, I, L, N, bk, dr, H, P, fine = lay(); sc = start(spp, 512, 256); quiet(sc, spp); im = picture(H); mats = {n: bar_scene.material(n) for n in sorted({MATS[f[4]] for f in F})}; scene.BAKING = True
    if cmd == 'states': grey(mats)
    turn = bent(mats, im); o, _ = things(F, I, bk, H, mats); nF = len(F); F = None; gc.collect(); lamps(bar_scene.flat(L, {'': 1.})) if cmd == 'light' else None; say('ready', H)
    for p in range(int(sys.argv[3]) if len(sys.argv) > 3 else 1):
        for k in which:
            sc.cycles.seed = int(time.time()) % 100000 + k; v = AX[k] if cmd == 'light' else (0, 0, 1); [setattr(nm.inputs[1], 'default_value', (*[x * .5 + .5 for x in v], 1)) for nm in turn]
            if cmd == 'states': state(sc, k, L)
            bake(o, uv_layer='L', target='IMAGE_TEXTURES', save_mode='INTERNAL', use_clear=True, margin=0); a = keep(read(im, H), f'l{k + (3 if cmd == "states" else 0)}'); say(cmd, k, 'pass', p, a.mean((0, 1)))
elif cmd == 'where':
    F, I, L, N_, bk, dr, H, P, fine = lay(); sc = start(1, 512, 256); quiet(sc, 1); im = picture(H)
    for name in ('place', 'look', 'along'):
        m = bpy.data.materials.new(name); N = Nodes(m); u = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); N.link(e.outputs[0], u.inputs[0]); g = N.new('ShaderNodeNewGeometry'); v = g.outputs['Position'] if name == 'place' else g.outputs['Normal'] if name == 'look' else N.new('ShaderNodeTangent', direction_type='UV_MAP', uv_map='T').outputs[0]; a = N.new('ShaderNodeVectorMath', operation='ADD'); N.link(v, a.inputs[0]); a.inputs[1].default_value = (100,) * 3 if name == 'place' else (2,) * 3; N.link(a.outputs[0], e.inputs[0]); target(m, im)
        if name == 'place': o, w = things(F, I, bk, H, {n: m for n in MATS})
        else: [o.data.materials.__setitem__(i, m) for i in range(len(o.data.materials))]
        pick(o); bpy.ops.object.bake(type='EMIT', uv_layer='L', target='IMAGE_TEXTURES', save_mode='INTERNAL', use_clear=True, margin=0); a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[..., :3].copy(); on = a[..., 0] > .01; a[on] -= 100 if name == 'place' else 2; a[~on] = 0; np.save(f'{OUT}/w-{name}.npy', a.astype(np.float32 if name == 'place' else np.float16)); say(name, 'covered', on.mean(), a[on].min(0), a[on].max(0))
elif cmd == 'probes':
    F, L, N_ = build(); sc = start(8, 64, 64); quiet(sc, int(sys.argv[2]) if len(sys.argv) > 2 else 512); mats = {n: bar_scene.material(n) for n in sorted({MATS[f[4]] for f in F})}; mesh('bar', F, mats); say('scene')
    X = np.arange(-4.4, 6.31, .8); Y = np.arange(-1.4, 19.8, .8); Z = np.array([.25, 1.0, 1.7, 2.6]); X, Y, Z = getattr(bar, 'PROBES', (X, Y, Z)); G = np.stack(np.meshgrid(X, Y, Z, indexing='ij'), -1).reshape(-1, 3); e = .012; S = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); V_ = []
    for n in S: a = np.roll(np.abs(n), 1); b = np.cross(n, a); V_.append([n * e + (a * i + b * j) * e * .9 for i, j in ((-1, -1), (1, -1), (0, 1))])
    V_ = np.array(V_); co = (G[:, None, None] + V_[None]).reshape(-1, 3); me = bpy.data.meshes.new('p'); me.from_pydata(co.tolist(), [], [(i, i + 1, i + 2) for i in range(0, len(co), 3)]); m = bpy.data.materials.new('p'); m.use_nodes = True; me.materials.append(m); o = bpy.data.objects.new('p', me); sc.collection.objects.link(o); o.visible_diffuse = o.visible_shadow = o.visible_glossy = False; a = me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a; res = {}
    def go(k): bake(o, target='VERTEX_COLORS'); q = np.empty(len(co) * 4, np.float32); me.color_attributes['B'].data.foreach_get('color', q); res[k] = q.reshape(len(X), len(Y), len(Z), 6, 3, 4)[..., :3].mean(4).astype(np.float32); say(k, res[k].mean((0, 1, 2, 3)))
    lamps(bar_scene.flat(L, {'': 1.})); go('b'); grey(mats); state(sc, 0, L); go('s'); state(sc, 1, L); go('t'); np.savez(OUT + '/probes.npz', X=X, Y=Y, Z=Z, **res)
elif cmd == 'round':
    F, L, N_ = build(); RW = 1024; s = start(64, RW, RW // 2); mats = {n: bar_scene.material(n) for n in sorted({MATS[f[4]] for f in F})}; mesh('bar', [f for f in F if f[6] not in ('seat', 'njuke')], mats); lamps(bar_scene.flat(L, {'': 1., 'juke': .5, 'red': 1. if ROOM == 'bar' else 0., 'blue': 1.})); [setattr(o, 'visible_glossy', False) for o in s.objects if o.type == 'LIGHT']; s.cycles.samples = int(sys.argv[2]); s.render.threads_mode = 'FIXED'; s.render.threads = TH; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.view_settings.view_transform = 'Raw'; s.render.use_persistent_data = True; say('scene')
    for i, p in enumerate(ROUND):
        if len(sys.argv) > 3 and str(i) not in sys.argv[3:]: continue
        cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_start = .05; o = bpy.data.objects.new('c', cam); o.location = p; o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; f = s.render.filepath = f'{OUT}/r{i}.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); a = np.empty(RW * RW // 2 * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{OUT}/r{i}.npy', a.reshape(RW // 2, RW, 4)[..., :3]); os.remove(f); say('round', i)
