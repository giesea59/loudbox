"""blender -b -P clean.py [-- 0 1 2]: outs/l<k>.npy -> outs/d<k>.npy, the light without its grain. Needs bake.py's `where`.
   Blender's denoiser smooths the large pieces; what it makes of their brightness and colour is then put right by the traced light itself, seen from a little further off, so that no piece keeps a tint of its own.
   The small pieces (chamfers, slats, things) share their light with what lies next to them and looks the same way. Dots that lie hidden inside something else take on the light beside them, so nothing shows a black seam."""
import sys, os, time; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); sys.argv = sys.argv[sys.argv.index('--'):] if '--' in sys.argv else [sys.argv[0]]
import bpy, numpy as np; t0 = time.time(); from scene import *; import pack
OUT = f'{H_}/{"outs" if pack.ST else "out"}'; say = lambda *a: print(*a, round(time.time() - t0, 1), flush=True); K, L = pack.build(); F = [f for f in K.F if not pack.moving(f[6])]; bk, dr, H, P, fine = pack.charts(F); W = pack.W; R = np.random.default_rng(1)
place, look, along = [np.load(f'{OUT}/w-{n}.npy').astype(np.float32) for n in ('place', 'look', 'along')]; A = [np.nan_to_num(np.load(f'{OUT}/l{k}.npy').astype(np.float32), nan=0, posinf=60) for k in range(3)]; Y = np.array([.3, .59, .11], np.float32)
cov = (place != 0).any(-1); lit = sum(a @ Y for a in A) > 2e-4; ok = cov & lit; big = [p for p in P if p[2] * p[3] > 90 and p[3] > 4]; small = np.zeros((H, W), bool); alb = np.zeros((H, W, 4), np.float32); alb[..., 3] = 1
for p in P:
    x, y, w, h = p[:4]
    if w * h > 90 and h > 4: alb[y:y + h, x:x + w, :3] = R.uniform(.35, .75)
    else: small[y:y + h, x:x + w] = True; alb[y:y + h, x:x + w, :3] = .5
say('pieces', len(P), 'large', len(big), 'dots hit', round(float(cov.mean()), 3), 'of these hidden', round(float((cov & ~lit).sum() / cov.sum()), 3))
# ---- the small ones
sy, sx = np.nonzero(small & ok); pl, lk, al = place[sy, sx], look[sy, sx], along[sy, sx]; ty, tx = np.nonzero(small); hidden = ~ok[ty, tx]
def cells(p, n, t, s, r, m): q = np.floor(np.concatenate([p / s + r[:3], n * m + r[3:6], t * 1. + r[6:9]], 1)).astype(np.int64); h = np.zeros(len(q), np.uint64); [h.__setitem__(slice(None), h * np.uint64(1000003) ^ (q[:, c] + 90000).astype(np.uint64)) for c in range(9)]; return h
def share(a):
    v = a[sy, sx]; med = np.zeros_like(v); got = np.zeros(len(v), np.float32)
    for g, s in enumerate((.05, .07, .10, .07)):
        r = np.random.default_rng(g).random(9); _, inv = np.unique(cells(pl, lk, al, s, r, 1.5), return_inverse=True); n = np.bincount(inv).astype(np.float32); m = np.stack([np.bincount(inv, v[:, c]) for c in range(3)], 1).astype(np.float32) / n[:, None]; med += m[inv]; got += 1
    return med / got[:, None]
# ---- holes: the nearest light in the same piece, softly
def pull(a, m):
    """a with the places where m is nought filled from round them"""
    lv = [(a * m[..., None], m)]
    while max(lv[-1][1].shape) > 1:
        c, n = lv[-1]; h, w = n.shape; c = np.pad(c, ((0, h % 2), (0, w % 2), (0, 0))); n = np.pad(n, ((0, h % 2), (0, w % 2))); c = c[::2, ::2] + c[1::2, ::2] + c[::2, 1::2] + c[1::2, 1::2]; n = n[::2, ::2] + n[1::2, ::2] + n[::2, 1::2] + n[1::2, 1::2]; k = np.minimum(n, 1) / np.maximum(n, 1e-9); lv.append((c * k[..., None], n * k))
    c, n = lv[-1]; f = c / np.maximum(n, 1e-9)[..., None]
    for c, n in lv[-2::-1]: f = np.repeat(np.repeat(f, 2, 0), 2, 1)[:n.shape[0], :n.shape[1]]; f = c + f * (1 - n)[..., None]
    return f
def blur(a, m, r):   # the mean over a square round every dot, of dots that count
    def box(q, r):
        for ax in (0, 1): c = np.cumsum(q, ax); c = np.concatenate([np.zeros_like(c.take([0], ax)), c], ax); n = q.shape[ax]; i = np.arange(n); q = c.take(np.minimum(i + r + 1, n), ax) - c.take(np.maximum(i - r, 0), ax)
        return q
    return box(a * m[..., None], r) / np.maximum(box(m, r), 1e-6)[..., None]
s = start(1, 64, 64); s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('T', 12)); s.render.resolution_x = W; s.render.resolution_y = H
def I(n, a): i = bpy.data.images.new(n, W, H, alpha=True, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); return i
im = [I('alb', alb), I('nor', np.dstack([look, np.zeros((H, W, 1), np.float32)]))]; cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; g = bpy.data.node_groups.new('g', 'CompositorNodeTree'); s.compositing_node_group = g; g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); out = g.nodes.new('NodeGroupOutput'); d = g.nodes.new('CompositorNodeDenoise'); n = [g.nodes.new('CompositorNodeImage') for _ in range(3)]; n[1].image, n[2].image = im; sk = {q.name: q for q in d.inputs}; [g.links.new(a, sk[b]) for a, b in ((n[0].outputs[0], 'Image'), (n[1].outputs[0], 'Albedo'), (n[2].outputs[0], 'Normal'))]; g.links.new(d.outputs[0], out.inputs[0]); s.render.use_compositing = True; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.view_settings.view_transform = 'Raw'
okf = ok.astype(np.float32); say('ready')
for k in [int(q) for q in sys.argv[1:]] or range(3):
    a = A[k].copy(); a[~ok] = 0; med = share(a)   # what the small ones share
    for p in big:
        x, y, w, h = p[:4]; b, m = a[y:y + h, x:x + w], okf[y:y + h, x:x + w]; lum = b @ Y; q = lum[m > 0]
        if not len(q): continue
        cap = np.quantile(q, .5) * 7 + .15; hot = lum > cap; b[hot] *= (cap / lum[hot])[:, None]   # single dots that were hit by something very bright
        if m.min() == 0: b[:] = pull(b, m)
    say('filled'); n[0].image = I(f'l{k}', np.dstack([a, np.ones((H, W), np.float32)])); f = f'{OUT}/d{k}.exr'.replace(chr(92), '/'); s.render.filepath = f; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f); b = np.empty(W * H * 4, np.float32); i.pixels.foreach_get(b); b = b.reshape(H, W, 4)[..., :3].copy(); say('denoised'); b[sy, sx] = med
    for p in big:
        x, y, w, h = p[:4]; c, r, m = b[y:y + h, x:x + w], a[y:y + h, x:x + w], okf[y:y + h, x:x + w]
        if m.max() == 0: continue
        if w * h > 600: q = (blur(r, m, 11) + .002) / (blur(c, m, 11) + .002); c *= np.clip(q, .3, 3)
        else: c *= np.clip((r[m > 0].mean(0) + .002) / (c[m > 0].mean(0) + .002), .3, 3)
    for p in P:   # a long thin edge is lit evenly from dot to dot: what glitters along it is grain
        x, y, w, h = p[:4]
        if h > 4 or w < 10: continue
        m = okf[y:y + h, x:x + w]
        if m.max() == 0: continue
        c = np.concatenate([np.zeros((h, 1, 3), np.float32), np.cumsum(b[y:y + h, x:x + w] * m[..., None], 1)], 1); n_ = np.concatenate([np.zeros((h, 1), np.float32), np.cumsum(m, 1)], 1); i, r = np.arange(w), 5 if w < 30 else 8; i0, i1 = np.maximum(i - r, 0), np.minimum(i + r + 1, w); k_ = n_[:, i1] - n_[:, i0]; t = (c[:, i1] - c[:, i0]) / np.maximum(k_, 1e-6)[..., None]; b[y:y + h, x:x + w] = np.where((k_ > 0)[..., None], t, b[y:y + h, x:x + w])
    # small ones, then whatever nothing was found for: the light of the nearest neighbours in space
    need = np.zeros((H, W), bool); need[ty[hidden], tx[hidden]] = True; none = [p for p in big if okf[p[1]:p[1] + p[3], p[0]:p[0] + p[2]].max() == 0]; [need.__setitem__((slice(p[1], p[1] + p[3]), slice(p[0], p[0] + p[2])), True) for p in none]
    # inside a piece first
    for p in P:
        x, y, w, h = p[:4]
        if w * h > 90 and h > 4: continue
        m = okf[y:y + h, x:x + w]; q = m.sum()
        if 0 < q < w * h: c = b[y:y + h, x:x + w]; t = pull(c, m); c[m == 0] = t[m == 0]; need[y:y + h, x:x + w] = False
    ny, nx = np.nonzero(need); lp = place[ny, nx]; hy, hx = np.nonzero(ok); step = max(1, len(hy) // 4000000); hy, hx = hy[::step], hx[::step]; v = b[hy, hx]; hp, hn = place[hy, hx], look[hy, hx]; ln = look[ny, nx]; res = np.zeros((len(ny), 3), np.float32); open_ = np.ones(len(ny), bool)
    for s_, mm in ((.12, 1.2), (.3, 1.2), (.6, 1.2), (.6, 0.), (1.5, 0.), (4., 0.)):
        r = np.full(9, .5); z = np.zeros((1, 3), np.float32); q = np.concatenate([cells(hp, hn * (mm > 0), np.zeros_like(hp), s_, r, mm or 1.), cells(lp, ln * (mm > 0), np.zeros_like(lp), s_, r, mm or 1.)]); u, inv = np.unique(q, return_inverse=True); c = np.bincount(inv[:len(hp)], minlength=len(u)).astype(np.float32); m = np.stack([np.bincount(inv[:len(hp)], v[:, j], minlength=len(u)) for j in range(3)], 1).astype(np.float32) / np.maximum(c, 1)[:, None]; w_ = inv[len(hp):]; t = open_ & (c[w_] > 0); res[t] = m[w_[t]]; open_ &= ~t
    b[ny, nx] = res; say('hidden pieces lit from beside', len(ny), 'left', int(open_.sum())); b = np.maximum(np.nan_to_num(b), 0); np.save(f'{OUT}/d{k}.npy', b.astype(np.float16)); say('way', k, 'traced', a[ok].mean(0), 'cleaned', b[ok].mean(0)); os.remove(f)
