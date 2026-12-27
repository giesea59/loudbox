"""python clean.py: out/l<k>.npy -> out/d<k>.npy, the grain taken out by Blender's denoiser. The pieces of the map tell it where they end by a colour of their own"""
import bpy, numpy as np, sys, os, time; t = time.time(); from scene import *; import lane, pack
H_ = os.path.dirname(os.path.abspath(__file__)); K, L = lane.build(); F = [f for f in K.F if not f[6].startswith('train')]; bk, dr, H, pos, wh, rect = pack.charts(F); W = pack.W; R = np.random.default_rng(1); alb = np.zeros((H, W, 4), np.float32); nor = np.zeros((H, W, 4), np.float32); alb[..., 3] = 1
SMALL = 90
def little():
    """the dots of the small pieces: where each lies in the lane, which way it looks"""
    G = {}
    for i, (x, y) in pos.items():
        if isinstance(i, tuple): continue
        w, h = wh[i]
        if w * h <= SMALL: G.setdefault((int(w), int(h), min(len(F[i][0]), 5)), []).append(i)
    X, Y, P, N, T, C = [], [], [], [], [], []
    for (w, h, m), I in G.items():
        a, b = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); a, b = a.ravel(), b.ravel(); n = len(I)
        if m == 4: wt = np.stack([(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b], 1)
        elif m == 3: q = np.clip(np.stack([1 - (a - .5 * b) - b, a - .5 * b, b], 1), 0, 1); wt = q / q.sum(1, keepdims=True)
        else: wt = None
        p = np.stack([F[i][0] if wt is not None else np.repeat(F[i][0].mean(0)[None], 1, 0) for i in I]); nn = np.stack([F[i][1] if wt is not None else F[i][1][:1] for i in I]); W_ = wt if wt is not None else np.ones((len(a), 1))
        t = []
        for i in I: q, u = F[i][0], F[i][2]; e1, e2, d1, d2 = q[1] - q[0], q[2] - q[0], u[1] - u[0], u[2] - u[0]; v = (e1 * d2[1] - e2 * d1[1]) * (1 if d1[0] * d2[1] - d1[1] * d2[0] >= 0 else -1); t.append(v / (np.linalg.norm(v) + 1e-12))
        P.append(np.einsum('kc,ncj->nkj', W_, p).reshape(-1, 3)); N.append(np.einsum('kc,ncj->nkj', W_, nn).reshape(-1, 3)); T.append(np.repeat(np.array(t)[:, None], len(a), 1).reshape(-1, 3)); o = np.array([pos[i] for i in I]); ax, ay = np.meshgrid(np.arange(w), np.arange(h)); X.append((o[:, 0:1] + ax.ravel()).ravel()); Y.append((o[:, 1:2] + ay.ravel()).ravel())
    P, N, T = map(np.concatenate, (P, N, T)); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; return np.concatenate(X), np.concatenate(Y), P, N, T
LX, LY, LP_, LN, LT_ = little(); KEYS = []
for g in range(4):   # four lattices, each shifted: what falls in one cell and looks the same way shares its light
    r = np.random.default_rng(g); s_ = [.05, .07, .10, .07][g]; q = np.concatenate([np.floor(LP_ / s_ + r.random(3)), np.floor(LN * 1.5 + r.random(3)), np.floor(LT_ * 1.0 + r.random(3))], 1).astype(np.int64); h = np.zeros(len(q), np.uint64)
    for c in range(9): h = h * np.uint64(1000003) ^ (q[:, c] + 5000).astype(np.uint64)
    KEYS.append(np.unique(h, return_inverse=True)[1].ravel())
print('small dots', len(LX), round(time.time() - t, 1), flush=True)
def share(a):
    v = a[LY, LX]; med = 0
    for K_ in KEYS: n = np.bincount(K_); s_ = np.stack([np.bincount(K_, v[:, c]) for c in range(3)], 1) / n[:, None]; med = med + s_[K_] / len(KEYS)
    return med
for k, (x, y) in pos.items():
    big = isinstance(k, tuple); w, h = rect[k][2:] if big else wh[k]; alb[y:y + h, x:x + w, :3] = R.uniform(.15, 1, 3) if w * h > 60 else (.5, .5, .5); nor[y:y + h, x:x + w, :3] = (0, 0, 1) if big else F[k][1][0]
s = start(1, 64, 64); s.render.resolution_x = W; s.render.resolution_y = H; im = {}
def I(n, a): i = bpy.data.images.new(n, W, H, alpha=True, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); return i
A, B = I('alb', alb), I('nor', nor); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; g = bpy.data.node_groups.new('g', 'CompositorNodeTree'); s.compositing_node_group = g; g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); out = g.nodes.new('NodeGroupOutput'); d = g.nodes.new('CompositorNodeDenoise'); n = [g.nodes.new('CompositorNodeImage') for _ in range(3)]; n[1].image = A; n[2].image = B; sk = {q.name: q for q in d.inputs}; print(list(sk)); g.links.new(n[0].outputs[0], sk['Image']); g.links.new(n[1].outputs[0], sk['Albedo']); g.links.new(n[2].outputs[0], sk['Normal']); g.links.new(d.outputs[0], out.inputs[0]); s.render.use_compositing = True; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.view_settings.view_transform = 'Raw'
for k in [int(q) for q in sys.argv[1:]] or range(3):
    a = np.load(f'{H_}/out/{"q" if os.path.exists(f"{H_}/out/q{k}.npy") else "l"}{k}.npy').astype(np.float32); a = np.nan_to_num(a, nan=0, posinf=60); n[0].image = I(f'l{k}', np.dstack([np.minimum(a, 60), np.ones((H, W), np.float32)])); s.render.filepath = f'{H_}/out/d{k}.exr'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(s.render.filepath); b = np.empty(W * H * 4, np.float32); i.pixels.foreach_get(b); b = b.reshape(H, W, 4)[..., :3].copy(); b[LY, LX] = share(np.minimum(a, 60)); np.save(f'{H_}/out/d{k}.npy', b.astype(np.float16)); print(k, a.mean(), b.mean(), round(time.time() - t, 1), flush=True)
