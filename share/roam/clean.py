"""python clean.py: out/l<k>.npy -> out/d<k>.npy, the grain taken out by Blender's denoiser. The pieces of the map tell it where they end by a colour of their own"""
import bpy, numpy as np, sys, os, time; t = time.time(); from scene import *; import lane, pack
H_ = os.path.dirname(os.path.abspath(__file__)); OUT = 'outs' if pack.ST else 'out'; K, L = pack.build(); F = [f for f in K.F if not pack.moving(f[6])]; bk, dr, H, pos, wh, rect = pack.charts(F); W = pack.W; R = np.random.default_rng(1); alb = np.zeros((H, W, 4), np.float32); nor = np.zeros((H, W, 4), np.float32); alb[..., 3] = 1
SMALL = 90
def little():
    """the dots of the small pieces: where each lies in the lane, which way it looks"""
    G = {}
    for i, (x, y) in pos.items():
        if isinstance(i, tuple): continue
        w, h = wh[i]
        if w * h <= SMALL: G.setdefault((int(w), int(h), min(len(F[i][0]), 5)), []).append(i)
    D = []; X, Y, P, N, T, C = [], [], [], [], [], []   # C: is this dot on the piece at all (the corners beside a triangle aren't)
    for (w, h, m), I in G.items():
        a, b = np.meshgrid((np.arange(w) + .2) / (w - .6), (np.arange(h) + .2) / (h - .6)); a, b = a.ravel(), b.ravel(); n = len(I)
        if m == 4: wt = np.stack([(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b], 1)
        elif m == 3: q0 = np.stack([1 - (a - .5 * b) - b, a - .5 * b, b], 1); q = np.clip(np.stack([1 - (a - .5 * b) - b, a - .5 * b, b], 1), 0, 1); wt = q / q.sum(1, keepdims=True)
        else: wt = None
        on = np.ones(len(a), bool) if m == 4 else q0.min(1) > -1e-6 if m == 3 else (2 * a - 1) ** 2 + (2 * b - 1) ** 2 < .98
        C.append(np.tile(on, n)); D.append(np.repeat([m == 5 and MATS[F[i][4]] == 'pic' for i in I], len(a)))
        p = np.stack([F[i][0] if wt is not None else np.repeat(F[i][0].mean(0)[None], 1, 0) for i in I]); nn = np.stack([F[i][1] if wt is not None else F[i][1][:1] for i in I]); W_ = wt if wt is not None else np.ones((len(a), 1))
        t = []
        for i in I: q, u = F[i][0], F[i][2]; e1, e2, d1, d2 = q[1] - q[0], q[2] - q[0], u[1] - u[0], u[2] - u[0]; v = (e1 * d2[1] - e2 * d1[1]) * (1 if d1[0] * d2[1] - d1[1] * d2[0] >= 0 else -1); t.append(v / (np.linalg.norm(v) + 1e-12))
        P.append(np.einsum('kc,ncj->nkj', W_, p).reshape(-1, 3)); N.append(np.einsum('kc,ncj->nkj', W_, nn).reshape(-1, 3)); T.append(np.repeat(np.array(t)[:, None], len(a), 1).reshape(-1, 3)); o = np.array([pos[i] for i in I]); ax, ay = np.meshgrid(np.arange(w), np.arange(h)); X.append((o[:, 0:1] + ax.ravel()).ravel()); Y.append((o[:, 1:2] + ay.ravel()).ravel())
    P, N, T = map(np.concatenate, (P, N, T)); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; return np.concatenate(X), np.concatenate(Y), P, N, T, np.concatenate(C).astype(float), np.concatenate(D)
LX, LY, LP_, LN, LT_, LC, DIAL = little(); KEYS = []
for g in range(4):   # four lattices, each shifted: what falls in one cell and looks the same way shares its light
    r = np.random.default_rng(g); s_ = [.05, .07, .10, .07][g]; q = np.concatenate([np.floor(LP_ / s_ + r.random(3)), np.floor(LN * 1.5 + r.random(3)), np.floor(LT_ * 1.0 + r.random(3))], 1).astype(np.int64); h = np.zeros(len(q), np.uint64)
    for c in range(9): h = h * np.uint64(1000003) ^ (q[:, c] + 5000).astype(np.uint64)
    KEYS.append(np.unique(h, return_inverse=True)[1].ravel())
FAR = []
for s_ in (.12, .30, .60):   # for what no dot hit (round pieces no bigger than a dot or two, like the faces of clocks): what looks the same way close by
    q = np.concatenate([np.floor(LP_ / s_ + .5), np.floor(LN * 1.2 + .5)], 1).astype(np.int64); h = np.zeros(len(q), np.uint64)
    for c in range(6): h = h * np.uint64(1000003) ^ (q[:, c] + 5000).astype(np.uint64)
    FAR.append(np.unique(h, return_inverse=True)[1].ravel())
print('small dots', len(LX), round(time.time() - t, 1), flush=True)
NEAR = {}
def share(a):
    v = a[LY, LX]; med = 0; got = 0
    for K_ in KEYS: n = np.bincount(K_, LC); s_ = np.stack([np.bincount(K_, v[:, c] * LC) for c in range(3)], 1) / np.maximum(n, 1e-9)[:, None]; ok = n[K_] > 0; med = med + s_[K_] * ok[:, None]; got = got + ok
    med = med / np.maximum(got, 1)[:, None]; left = got == 0
    for K_ in FAR: n = np.bincount(K_, LC); s_ = np.stack([np.bincount(K_, v[:, c] * LC) for c in range(3)], 1) / np.maximum(n, 1e-9)[:, None]; now = left & (n[K_] > 0); med[now] = s_[K_][now]; left &= ~now
    left |= DIAL; lit = v.sum(1) > .01
    for i in np.nonzero(left)[0]:
        c_ = tuple(np.round(LP_[i], 1))
        if c_ in NEAR: NEAR[i] = NEAR[c_]
        if i not in NEAR:
            for r_, n_, l_ in ((.7, .75, .01), (1.0, .3, .003), (1.5, -.5, .001)):
                ok = np.nonzero((LC > 0) & (v.sum(1) > l_) & (np.abs(LP_ - LP_[i]).max(1) < r_) & (LN @ LN[i] > n_))[0]
                if len(ok) > 8: break
            NEAR[i] = NEAR[c_] = ok[np.argsort(((LP_[ok] - LP_[i]) ** 2).sum(1))[:40]]
        if len(NEAR[i]): med[i] = v[NEAR[i]].mean(0); left[i] = False
    print('found nothing for', int(left.sum()), flush=True); return med
ROUND_ = [(*pos[i], *map(int, wh[i]), len(F[i][0])) for i in pos if not isinstance(i, tuple) and len(F[i][0]) != 4 and wh[i][0] * wh[i][1] > SMALL]
def fill(b, x, y, w, h, m):
    """beside a triangle or a round piece: the nearest dot that is on it"""
    u, v = np.meshgrid((np.arange(w) + .2) / (w - .6), (np.arange(h) + .2) / (h - .6)); on = (np.minimum(np.minimum(1 - (u - .5 * v) - v, u - .5 * v), v) > -1e-6) if m == 3 else (2 * u - 1) ** 2 + (2 * v - 1) ** 2 < .98; p = b[y:y + h, x:x + w]
    if on.any() and not on.all(): I = np.argwhere(on); O = np.argwhere(~on); near = np.argmin(((O[:, None] - I[None]) ** 2).sum(2), 1) if len(O) * len(I) < 4e6 else None; p[O[:, 0], O[:, 1]] = p[I[near, 0], I[near, 1]] if near is not None else p[on].mean(0)
print('round or three-cornered', len(ROUND_), flush=True)
for k, (x, y) in pos.items():
    big = isinstance(k, tuple); w, h = rect[k][2:] if big else wh[k]; alb[y:y + h, x:x + w, :3] = R.uniform(.15, 1, 3) if w * h > 60 else (.5, .5, .5); nor[y:y + h, x:x + w, :3] = (0, 0, 1) if big else F[k][1][0]
s = start(1, 64, 64); s.render.resolution_x = W; s.render.resolution_y = H; im = {}
def I(n, a): i = bpy.data.images.new(n, W, H, alpha=True, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); return i
A, B = I('alb', alb), I('nor', nor); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; g = bpy.data.node_groups.new('g', 'CompositorNodeTree'); s.compositing_node_group = g; g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); out = g.nodes.new('NodeGroupOutput'); d = g.nodes.new('CompositorNodeDenoise'); n = [g.nodes.new('CompositorNodeImage') for _ in range(3)]; n[1].image = A; n[2].image = B; sk = {q.name: q for q in d.inputs}; print(list(sk)); g.links.new(n[0].outputs[0], sk['Image']); g.links.new(n[1].outputs[0], sk['Albedo']); g.links.new(n[2].outputs[0], sk['Normal']); g.links.new(d.outputs[0], out.inputs[0]); s.render.use_compositing = True; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.view_settings.view_transform = 'Raw'
for k in [int(q) for q in sys.argv[1:]] or range(3):
    a = np.load(f'{H_}/{OUT}/{"q" if os.path.exists(f"{H_}/{OUT}/q{k}.npy") else "l"}{k}.npy').astype(np.float32); a = np.nan_to_num(a, nan=0, posinf=60); n[0].image = I(f'l{k}', np.dstack([np.minimum(a, 60), np.ones((H, W), np.float32)])); s.render.filepath = f'{H_}/{OUT}/d{k}.exr'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(s.render.filepath); b = np.empty(W * H * 4, np.float32); i.pixels.foreach_get(b); b = b.reshape(H, W, 4)[..., :3].copy(); b[LY, LX] = share(np.minimum(a, 60)); [fill(b, *q) for q in ROUND_]; np.save(f'{H_}/{OUT}/d{k}.npy', b.astype(np.float16)); print(k, a.mean(), b.mean(), round(time.time() - t, 1), flush=True)
