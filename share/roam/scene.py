"""Kit -> Blender: meshes with their surfaces and lamps. Used by see.py (stills) and bake.py."""
import bpy, numpy as np, math, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from kit import MATS, SIZE
STREET = bool(os.environ.get('STREET'))
def img(n, raw=False): i = bpy.data.images.load(f'{H}/tex/{"pics2" if n == "pics" and STREET else n}.png', check_existing=True); i.colorspace_settings.name = 'Non-Color' if raw else 'sRGB'; return i
class Nodes:
    def __init__(s, m): m.use_nodes = True; s.t = m.node_tree; s.t.nodes.clear()
    def new(s, k, **q):
        n = s.t.nodes.new(k)
        for a, b in q.items(): setattr(n, a, b)
        return n
    def link(s, a, b): s.t.links.new(a, b)
    def set(s, sock, v):
        if hasattr(v, 'is_output'): s.link(v, sock)
        elif v is not None: sock.default_value = v if not isinstance(v, tuple) or len(v) != 3 or len(sock.default_value) == 3 else (*v, 1)
    def m(s, op, a, b=None, c=None, clamp=False):
        n = s.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): s.set(n.inputs[i], v)
        return n.outputs[0]
    def mul(s, a, b): n = s.new('ShaderNodeVectorMath', operation='MULTIPLY'); s.set(n.inputs[0], a); s.set(n.inputs[1], b); return n.outputs[0]
    def mix(s, f, a, b): n = s.new('ShaderNodeMix', data_type='VECTOR'); s.set(n.inputs[0], f); s.set(n.inputs[4], a); s.set(n.inputs[5], b); return n.outputs[1]
    def smooth(s, a, b, x): n = s.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.set(n.inputs[0], x); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
GLOW = 26.
def material(name, plain=False):
    m = bpy.data.materials.new(name); N = Nodes(m); out = N.new('ShaderNodeOutputMaterial'); col = N.new('ShaderNodeVertexColor', layer_name='C'); uv = N.new('ShaderNodeUVMap', uv_map='T'); A = col.outputs[1]
    b = N.new('ShaderNodeBsdfPrincipled')
    if name == 'glow': e = N.new('ShaderNodeEmission'); N.link(col.outputs[0], e.inputs[0]); N.set(e.inputs[1], N.m('MULTIPLY', A, GLOW)); lp = N.new('ShaderNodeLightPath'); x = N.new('ShaderNodeMixShader'); tr = N.new('ShaderNodeBsdfTransparent'); N.link(lp.outputs['Is Shadow Ray'], x.inputs[0]); N.link(e.outputs[0], x.inputs[1]); N.link(tr.outputs[0], x.inputs[2]); N.link(x.outputs[0], out.inputs[0]); m.cycles.emission_sampling = 'NONE'; return m   # a flame throws no shadow: the lamp stands in it
    if name == 'glass':   # thin: what's behind goes through, the street stands in it
        g = N.new('ShaderNodeBsdfGlossy'); N.set(g.inputs['Roughness'], .015); t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.93, .95, .94, 1); f = N.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.5; x = N.new('ShaderNodeMixShader'); lp = N.new('ShaderNodeLightPath'); k = N.m('MULTIPLY', N.m('MULTIPLY', f.outputs[0], 1.7), N.m('SUBTRACT', 1, N.m('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray']))); N.link(k, x.inputs[0]); N.link(t.outputs[0], x.inputs[1]); N.link(g.outputs[0], x.inputs[2]); d = N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (.5, .47, .42, 1); y = N.new('ShaderNodeMixShader'); gt = N.new('ShaderNodeTexImage', image=img('grime', True)); mp = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); N.link(mp.outputs['Position'], sp.inputs[0]); cb = N.new('ShaderNodeCombineXYZ'); N.link(N.m('MULTIPLY', N.m('ADD', sp.outputs[0], sp.outputs[1]), .45), cb.inputs[0]); N.link(N.m('MULTIPLY', sp.outputs[2], .45), cb.inputs[1]); N.link(cb.outputs[0], gt.inputs[0]); sc = N.new('ShaderNodeSeparateColor'); N.link(gt.outputs[0], sc.inputs[0]); N.link(N.m('MULTIPLY', N.m('MULTIPLY', N.m('ADD', sc.outputs[1], N.m('MULTIPLY', sc.outputs[2], .5)), A), .06), y.inputs[0]); N.link(x.outputs[0], y.inputs[1]); N.link(d.outputs[0], y.inputs[2]); N.link(y.outputs[0], out.inputs[0]); return m
    if name == 'pic': t = N.new('ShaderNodeTexImage', image=img('pics')); N.link(uv.outputs[0], t.inputs[0]); N.link(t.outputs[0], b.inputs['Base Color']); N.set(b.inputs['Roughness'], .5); N.link(t.outputs[0], b.inputs['Emission Color']); N.set(b.inputs['Emission Strength'], N.m('MULTIPLY', A, 2.5)); N.link(b.outputs[0], out.inputs[0]); m.cycles.emission_sampling = 'NONE'; return m
    if name == 'shade': d = N.new('ShaderNodeBsdfDiffuse'); t = N.new('ShaderNodeBsdfTranslucent'); x = N.new('ShaderNodeMixShader'); x.inputs[0].default_value = .5; [N.link(col.outputs[0], q.inputs[0]) for q in (d, t)]; N.link(d.outputs[0], x.inputs[1]); N.link(t.outputs[0], x.inputs[2]); N.link(x.outputs[0], out.inputs[0]); return m
    if name in ('plain', 'steel'): N.link(col.outputs[0], b.inputs['Base Color']); N.link(A, b.inputs['Roughness']); b.inputs['Metallic'].default_value = 1. if name == 'steel' else 0.; N.link(b.outputs[0], out.inputs[0]); return m
    c = N.new('ShaderNodeTexImage', image=img(name + '_c')); r = N.new('ShaderNodeTexImage', image=img(name + '_r', True)); n = N.new('ShaderNodeTexImage', image=img(name + '_n', True)); [N.link(uv.outputs[0], q.inputs[0]) for q in (c, r, n)]
    base = N.mul(c.outputs[0], N.mul(col.outputs[0], (2, 2, 2))); rough = r.outputs[0]; nm = N.new('ShaderNodeNormalMap', uv_map='T'); strength = {'brick': 1., 'setts': 1.}.get(name, 1.)
    geo = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); N.link(geo.outputs['Position'], sp.inputs[0]); g = N.new('ShaderNodeTexImage', image=img('grime', True)); cb = N.new('ShaderNodeCombineXYZ'); N.link(N.m('MULTIPLY', N.m('ADD', sp.outputs[0], sp.outputs[1]), 1 / 7.), cb.inputs[0]); N.link(N.m('MULTIPLY', N.m('ADD', sp.outputs[2], N.m('MULTIPLY', sp.outputs[0], .3)), 1 / 7.), cb.inputs[1]); N.link(cb.outputs[0], g.inputs[0]); sc = N.new('ShaderNodeSeparateColor'); N.link(g.outputs[0], sc.inputs[0])
    if name in ('setts', 'slab'):
        depth = N.m('MULTIPLY', N.m('SUBTRACT', A, .5), .045 if name == 'setts' else .030); hgt = N.m('MULTIPLY', n.outputs[1], .021 if name == 'setts' else .0095); w = N.smooth(-.0010, .0016, N.m('SUBTRACT', depth, N.m('SUBTRACT', hgt, .011 if name == 'setts' else .0045))); damp = N.smooth(-.55, .02, N.m('SUBTRACT', A, .62)); base = N.mix(damp, base, N.mul(base, (.46, .46, .48))); rough = N.m('ADD', N.m('MULTIPLY', rough, N.m('SUBTRACT', 1, N.m('MULTIPLY', damp, .70))), 0); base = N.mix(w, base, N.mul(base, (.5, .5, .5))); rough = N.m('ADD', N.m('MULTIPLY', rough, N.m('SUBTRACT', 1, w)), N.m('MULTIPLY', w, .02)); N.set(nm.inputs[0], N.m('MULTIPLY', N.m('SUBTRACT', 1, w), strength))
    else:
        low = N.smooth(1.5, 0., sp.outputs[2]); outd = N.smooth(6.15, 6.13, N.m('ABSOLUTE', N.m('ADD', sp.outputs[1], 14.5))) if STREET else N.smooth(4.37, 4.35, N.m('ABSOLUTE', sp.outputs[0])); k = N.m('SUBTRACT', 1, N.m('MULTIPLY', N.m('ADD', N.m('MULTIPLY', sc.outputs[0], .5), N.m('ADD', N.m('MULTIPLY', sc.outputs[1], .35), N.m('MULTIPLY', low, .35))), N.m('MULTIPLY', outd, .62)), clamp=True); cc = N.new('ShaderNodeCombineXYZ'); [N.link(k, cc.inputs[i]) for i in range(3)]; base = N.mul(base, cc.outputs[0]) if name in ('brick', 'plaster', 'paint', 'metal') else base; nm.inputs[0].default_value = strength
    N.link(n.outputs[0], nm.inputs[1]); N.link(base, b.inputs['Base Color']); N.link(rough, b.inputs['Roughness'])
    if not plain: N.link(nm.outputs[0], b.inputs['Normal'])
    N.link(b.outputs[0], out.inputs[0]); return m
def mesh(name, F, mats):
    """F: faces of the kit; one object"""
    n = np.array([len(f[0]) for f in F]); co = np.concatenate([f[0] for f in F]); no = np.concatenate([f[1] for f in F]); uv = np.concatenate([f[2] for f in F]); c = np.concatenate([np.asarray(f[3], np.float32).reshape(-1, 4) if np.ndim(f[3]) == 2 else np.repeat(np.asarray(f[3], np.float32)[None], len(f[0]), 0) for f in F]); mi = np.array([f[4] for f in F]); me = bpy.data.meshes.new(name); T = len(co); me.vertices.add(T); me.vertices.foreach_set('co', co.ravel()); me.loops.add(T); me.loops.foreach_set('vertex_index', np.arange(T)); me.polygons.add(len(F)); st = np.concatenate([[0], np.cumsum(n)[:-1]]); me.polygons.foreach_set('loop_start', st)
    used = sorted(set(mi)); [me.materials.append(mats[MATS[k]]) for k in used]; me.polygons.foreach_set('material_index', np.searchsorted(used, mi)); u = me.uv_layers.new(name='T'); u.data.foreach_set('uv', uv.ravel()); a = me.color_attributes.new('C', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', c.ravel()); me.update(); me.normals_split_custom_set(no.astype(np.float32)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def lamps(L):
    for i, l in enumerate(L): d = bpy.data.lights.new(f'L{i}', 'POINT'); d.energy = l['w']; d.color = l['c']; d.shadow_soft_size = l['r']; o = bpy.data.objects.new(f'L{i}', d); o.location = l['p']; o.visible_camera = False; bpy.context.scene.collection.objects.link(o)
def start(samples=64, w=1280, h=720):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.max_bounces = 8; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.caustics_refractive = False; s.render.resolution_x = w; s.render.resolution_y = h; s.render.threads_mode = 'AUTO'; W = bpy.data.worlds.new('w'); s.world = W; W.use_nodes = True; bg = W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.046, .042, .056, 1); bg.inputs[1].default_value = 3.2; return s

# ---------------------------------------------------------------- who is about (made in folk/, one file each)
FOLK = os.environ.get('FOLK', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'folk', 'out')); STAY = ('keeper', 'tom', 'iris', 'otto', 'sol', 'nell', 'gus', 'desk', 'towels', 'plants'); STREETERS = ('baker', 'cook', 'eater', 'friend', 'reader', 'florist', 'waits'); ROUGH = {0: .48, 5: .38, 6: .42, 7: .06, 8: .4, 9: .25, 10: .45}
def folk(names=STAY):
    """the people who stay where they are, as the tracer sees them -> {name: (object, record)}, their lamps"""
    import pickle; M = {}; out = {}; L = []
    def mat(k):
        if k not in M:
            m = M[k] = bpy.data.materials.new(f'folk{k}'); N = Nodes(m); o = N.new('ShaderNodeOutputMaterial'); c = N.new('ShaderNodeVertexColor', layer_name='C')
            if k == 13: t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.9, .92, .92, 1); N.link(t.outputs[0], o.inputs[0])
            elif k == 11: e = N.new('ShaderNodeEmission'); N.link(c.outputs[0], e.inputs[0]); e.inputs[1].default_value = 2.2; N.link(e.outputs[0], o.inputs[0]); m.cycles.emission_sampling = 'NONE'
            else: b = N.new('ShaderNodeBsdfPrincipled'); N.link(c.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = ROUGH.get(k, .9); b.inputs['Metallic'].default_value = 1. if k == 9 else 0.; at = N.new('ShaderNodeAttribute', attribute_name='NK'); lp = N.new('ShaderNodeLightPath'); g = N.new('ShaderNodeNewGeometry'); n = N.mix(N.m('MULTIPLY', N.m('LESS_THAN', lp.outputs['Ray Depth'], .5), at.outputs['Fac']) if False else N.m('LESS_THAN', lp.outputs['Ray Depth'], .5 if BAKING else -1), g.outputs['Normal'], at.outputs['Vector']); N.link(n, b.inputs['Normal']); N.link(b.outputs[0], o.inputs[0])
        return M[k]
    for n in names:
        q = pickle.load(open(f'{FOLK}/p-{n}.pkl', 'rb')); me = bpy.data.meshes.new(n); F = q['F']; me.vertices.add(len(q['wv'])); me.vertices.foreach_set('co', q['wv'].astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F)) * 3); kf = q['kind'][F[:, 0]].astype(int); used = sorted(set(kf)); [me.materials.append(mat(k)) for k in used]; me.polygons.foreach_set('material_index', np.searchsorted(used, kf)); a = me.color_attributes.new('C', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.column_stack([np.clip(q['col'], 0, 1), np.ones(len(kf) * 0 + len(q['wv']))]).astype(np.float32).ravel()); a = me.attributes.new('NK', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', q['wn'].astype(np.float32).ravel()); me.update(); me.normals_split_custom_set_from_vertices(q['wn'].astype(np.float32)); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); out[n] = (o, q)
        if q['lamp']: L.append((n, q['lamp']))
    return out, L
BAKING = False
