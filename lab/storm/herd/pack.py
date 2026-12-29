"""step 4: bones, threads of hair, ear tag and horns, the three kinds, one file: python pack.py <games folder> -> storm-herd.bin, storm-herd.webp (relief), storm-herd-skin.webp (shade, bare, horn), storm-herd-hair.webp"""
import sys, json, zlib, struct, numpy as np, body, mesh, shape, paint
from body import ss
from PIL import Image
B = body.build('cow'); L = np.load('work/levels.npz'); S = np.load('work/skin.npz'); BN = [b[0] for b in shape.BONES]; J = shape.joints(); K = ('cow', 'bull', 'calf'); BK = {k: body.build(k) for k in K}; a_ = body.COW['head_a']; o_ = body.COW['head_o']
leg = {n: body.leg_table(body.COW[n]) for n in ('fore', 'hind')}
REST = body.Body(); REST.parts = [p for p in B.parts if not (p[0] and p[0].startswith('tail'))]; TAIL2, TAIL3 = body.rod((0, -.872, 1.245), (0, -.915, 1.05), .028, .021), body.rod((0, -.915, 1.05), (0, -.905, .60), .0205, .0130)
HEEL = body.rod((.154, -.834, .520), (.162, -.765, .740), .0165, .016)
def weights(P):
    """what hangs on which bone: smooth all over, so that nothing breaks where two meet"""
    x, y, z = P.T; W = np.zeros((len(P), len(BN))); i = BN.index
    def part(n, m): W[:] = W * (1 - m)[:, None]; W[:, i(n)] += m
    W[:, 0] = 1; part('chest', ss(-.42, .08, y)); tn, _, vn = body.frame(body.COW['neck_o'], body.COW['neck_a'])(x, y, z); keep = ss(-.64, -.18, vn)
    part('neck', ss(-.22, .16, tn) * keep); part('neck2', ss(.12, .45, tn) * keep); t, u, v = paint.head(P); h = ss(-.10, .035, t + .18 * np.minimum(v + .10, 0)) * ss(-.42, -.29, v) * ss(.90, 1.0, y); part('head', h)
    part('jaw', h * ss(.006, -.008, v - body.MOUTH(0, t) - .06 * ss(.35, .24, t)) * ss(.10, .24, t))
    e0, a1, a2, a3 = B.earf; a = (np.stack([u, t, v], 1) - e0) @ a1; b = (np.stack([u, t, v], 1) - e0) @ a2; part('ear', ss(-.012, .030, a) * h * ss(.12, .09, np.abs(b)))
    df = leg['fore'](z, x, y); near = lambda d: np.maximum(ss(.075, .008, d), ss(.74, .95, z)); m = ss(1.24, .68, z) * ss(.10 + .10 * ss(.6, 1, z) + .09, .10 + .10 * ss(.6, 1, z) - .04, np.abs(y - .495)) * ss(.03, .11, x) * near(df); m = np.where(z < .56, (np.abs(y - .5) < .3) * ss(.03, .05, x), m); part('fore', m); part('knee', m * ss(.475, .392, z)); part('foot', m * ss(.168, .112, z))
    dh = np.minimum(leg['hind'](z, x, y), HEEL(np.abs(x), y, z)); w = .15 + .13 * ss(.65, 1.0, z); m = ss(1.27, .82, z) * ss(w + .10, w - .04, np.abs(y + .62 - .05 * ss(.7, .9, z) + .10 * ss(.82, .58, z))) * ss(.01, .10, x) * near(dh); m = np.where(z < .56, (y < -.5) * (dh < .06 + .14 * ss(.16, .10, z)) * 1.0, m); tail = ss(.045, .028, body.rod((0, -.79, 1.305), (0, -.885, 1.235), .001, .001)(x, y, z)) * (y < -.80); dt = np.minimum(TAIL2(x, y, z), TAIL3(x, y, z)); own = ss(-.004, .012, REST.f(x, y, z) - dt) * ss(.05, .03, dt) * (y < -.80); k = ss(1.235, 1.175, z); tail = tail * (1 - k) + own * k; m = m * (1 - tail)
    part('hip', m); part('stifle', m * ss(.90, .70, z - .30 * (y + .60))); part('hock', m * ss(.555, .465, z + .4 * (y + .77))); part('foot2', m * ss(.168, .112, z)); part('tail', tail * ss(1.315, 1.235, z)); part('tail2', tail * ss(1.12, 1.00, z)); part('tail3', tail * ss(.87, .73, z)); return W
def four(W):
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return o.astype(np.uint8), q.astype(np.uint8)
def hd(p): """from the head's measure (side, along, up) into the world"""; p = np.atleast_2d(p); return np.stack([p[:, 0], o_[1] + p[:, 1] * np.cos(a_) - p[:, 2] * np.sin(a_), o_[2] + p[:, 1] * np.sin(a_) + p[:, 2] * np.cos(a_)], 1)
def kinds(P): """the same points on bull and calf"""; r = {}; G = {}; 
def carry(k, P, steps=9, T=None):
    if k == 'cow': return P.copy()
    f = lambda x, y, z: np.minimum(BK[k].f(x, y, z), BK[k].eyeball(np.abs(x), y, z)); mid = np.abs(P[:, 0]) < 1e-4; Q = P.astype(float)
    for _ in range(steps):
        Q = mesh.onto(f, Q, 1, .03); Q[mid, 0] = 0
    if T is not None:   # where much had to move (the udder went away) the net is drawn even again
        a = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); a = np.concatenate([a, a[:, ::-1]]); n = np.bincount(a[:, 0], minlength=len(P)); w = np.clip((np.linalg.norm(Q - P, axis=1) - .006) / .02, 0, 1)
        for _ in range(6): s = np.stack([np.bincount(a[:, 0], w[a[:, 1]] * 1.0, len(P))], 1)[:, 0] / n; w = np.maximum(w, s * .9)
        for _ in range(60):
            m = np.stack([np.bincount(a[:, 0], Q[a[:, 1], i], len(P)) for i in range(3)], 1) / n[:, None]; Q = Q + (m - Q) * (w * .6)[:, None]; Q[mid, 0] = 0
            if _ % 4 == 3: Q = mesh.onto(f, Q, 1, .03); Q[mid, 0] = 0
    return Q
rng = np.random.default_rng(11)
def threads(P, Nn, T, U, lev):
    """hair that stands off the outline: the switch of the tail, the fringe of the ears, the tuft on the poll, throat, brisket and belly. A thread takes its colour from where it grows"""
    out = []; tri = P[T]; ar = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1); c = tri.mean(1); n = Nn[T].mean(1); t, u, v = paint.head(c); e0, a1, a2, a3 = B.earf; q = np.stack([u, t, v], 1) - e0; ea = q @ a1; eb = q @ a2; H = (t > -.05) & (c[:, 1] > .95)
    def sow(sel, num, ln, wd, way, sag, stray=.16):
        i = np.nonzero(sel)[0]; pr = ar[i] / ar[i].sum(); 
        for k in rng.choice(i, num, p=pr):
            r = np.sort(rng.random(2)); b = np.array([r[0], r[1] - r[0], 1 - r[1]]); p = b @ P[T[k]]; nn = b @ Nn[T[k]]; uv = b @ U[k]; l = ln * rng.uniform(.65, 1.25); p = np.array([p[0] * .6, -.906, rng.uniform(.655, .80)]) if ln > .2 else p; d = way(p, nn) + rng.normal(0, stray, 3); d /= np.linalg.norm(d); s = np.cross(d, nn + rng.normal(0, .5, 3)); s /= max(np.linalg.norm(s), 1e-6); out.append((p - nn * .003, nn, uv, d, s, l, wd * rng.uniform(.8, 1.2), sag))
    f = [1, .30, 0][lev] ; g = [1, 2.2, 1][lev]
    if f == 0: return []
    sow((c[:, 1] < -.86) & (c[:, 2] < (.80 if lev == 0 else 1.05)) & (c[:, 2] > .6) & (c[:, 0] < .05), int(170 * f), .34, .0085 * g, lambda p, nn: np.array([nn[0] * .10 + p[0] * 1.5, nn[1] * .08, -1.0]), .0, .055)
    if lev == 0:
        sow(H & (ea > .03) & (np.abs(eb) > .036), 110, .034, .0028, lambda p, nn: np.array([.55, 0, 0]) + hd([[0, 0, 0]])[0] * 0 + nn * .5 + np.array([0, 0, -.35]), .25)
        sow(H & (ea > .02) & (ea < .17) & (np.abs(eb) < .034) & ((q @ a3) > -.03), 46, .040, .0030, lambda p, nn: nn * .7 + np.array([.5, .1, -.1]), .1)
        sow(H & (t < .10) & (c[:, 0] < .075) & (v > -.07), 330, .050, .0036, lambda p, nn: nn * .42 + np.array([rng.normal(0, .45), .55, -.35]), .7)
        ez = (np.abs(t - B.eye[1] - .004) < .036) & (v - B.eye[2] + .3 * (t - B.eye[1]) > .012) & (v - B.eye[2] + .3 * (t - B.eye[1]) < .030) & (c[:, 0] > .108) & (c[:, 1] > .95)
        sow(ez, 36, .024, .0022, lambda p, nn: np.array([.9, .12, -.25]), .25)
        sow((n[:, 2] < -.35) & (c[:, 2] < .75) & (c[:, 2] > .53) & (c[:, 1] > -.33) & (c[:, 0] < .16), 150, .030, .0030, lambda p, nn: nn * .55 + np.array([0, -.5, -.35]), .3)
        sow(~H & (c[:, 1] < 1.0) & (c[:, 0] < .035) & (c[:, 1] > .8) & (c[:, 2] < 1.15) & (n[:, 1] > .2), 70, .034, .0030, lambda p, nn: nn * .4 + np.array([0, -.2, -.9]), .3)
        sow((np.abs(c[:, 1] - np.where(c[:, 1] > 0, .459, -.793)) < .05) & (np.abs(c[:, 2] - .15) < .04) & (n[:, 1] < -.2), 40, .030, .0030, lambda p, nn: nn * .3 + np.array([0, -.1, -1]), .1)
    return out
def solid(ring, rows): """a tube of rows with so many corners"""; T = []; [T.extend([(r * ring + c, r * ring + (c + 1) % ring, (r + 1) * ring + c), (r * ring + (c + 1) % ring, (r + 1) * ring + (c + 1) % ring, (r + 1) * ring + c)]) for r in range(rows - 1) for c in range(ring)]; return np.array(T)
meta = {'bones': [[b[0], b[1]] for b in shape.BONES], 'levels': []}; blob = []; at = 0
def put(a, how):
    global at
    b = a.astype(how).tobytes(); b += b'\0' * (-len(b) % 4); blob.append(b); o = at; at += len(b); return o
U0 = L['U0']; eyeuv = None
for lv in range(4):
    P, T = L['P%d' % lv].astype(float), L['T%d' % lv]; P[np.abs(P[:, 0]) < 2e-4, 0] = 0; NN = paint.normals(P, T); PK = {k: carry(k, P, 9, T) for k in K}; WP = {k: shape.warp(k, PK[k]) for k in K}; NK = {k: paint.normals(WP[k], T) for k in K}
    if lv < 2: U = L['U%d' % lv]
    else: U = np.full((len(T), 3, 2), .965)
    if lv == 1:   # a triangle that runs over a gap between two islands would wear a stranger's skin: it does without the picture
        pos, _, has = paint.raster(L['T0'], L['U0'], L['P0'], paint.normals(L['P0'], L['T0']), 512); bad = np.zeros(len(T), bool); b_ = np.array([(1/3, 1/3, 1/3), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8), (.5, .5, 0), (.5, 0, .5), (0, .5, .5), (.6, .3, .1), (.1, .3, .6), (.3, .6, .1)])
        for q_ in b_: uu = np.einsum('i,nij->nj', q_, U); pp = np.einsum('i,nij->nj', q_, P[T]); i_ = np.clip((uu * 512).astype(int), 0, 511); bad |= ~has[i_[:, 1], i_[:, 0]] | (np.linalg.norm(pos[i_[:, 1], i_[:, 0]] - pp, axis=1) > .05)
        print('without picture', bad.sum(), 'of', len(T)); U = np.where(bad[:, None, None], .965, U)
    key = np.concatenate([T.reshape(-1, 1), np.round(U.reshape(-1, 2) * 65535)], 1).astype(np.int64); uq, ix = np.unique(key, axis=0, return_inverse=True); vi = uq[:, 0]; uv = uq[:, 1:]; idx = ix.reshape(-1, 3); W = weights(P)[vi]
    if lv == 0: ao = np.ones(len(vi)); bare = horn = np.zeros(len(vi))
    else:
        q = P + 0; _, _, a = paint.work(P); ao = (1 - np.clip(a * .95, 0, .95))[vi]; bare, horn, _, _ = paint.stuff(P); bare, horn = bare[vi] * 1.0, horn[vi] * 1.0
        if lv == 1: on = np.abs(uv[:, 0] / 65535 - .965) > 1e-3; ao[on] = 1; bare[on] = 0; horn[on] = 0
    part = np.zeros(len(vi)); posn = {k: WP[k][vi] for k in K}; nrm = {k: NK[k][vi] for k in K}; add = {k: [[], []] for k in K}; extra = []; n0 = len(vi); E_uv, E_w, E_m, E_t = [], [], [], []; cnt = n0
    # threads
    TH = threads(P, NN, T, U, lv) if lv < 2 else []; RT = np.array([h_[0] for h_ in TH]) if TH else None; RK = {k: carry(k, RT) - RT for k in K} if TH else None; RW = weights(RT) if TH else None
    for j_, (p, nn, u_, d, s, l, w, sag) in enumerate(TH):
        seg = 3 if l > .1 else 2; pts = []
        for i in range(seg + 1): t_ = i / seg; c = p + d * l * t_ + np.array([0, 0, -1]) * sag * l * t_ * t_ + s * l * .10 * np.sin(t_ * 2.4 + p[1] * 90); wd = w * (1 - t_ * .75) * .5; pts += [c] if i == seg else [c - s * wd, c + s * wd]
        pts = np.array(pts); tr = [(2 * i + a, 2 * i + b, 2 * i + c) for i in range(seg - 1) for a, b, c in ((0, 1, 2), (1, 3, 2))] + [(2 * seg - 2, 2 * seg - 1, 2 * seg)]; wt = RW[j_:j_ + 1]
        for k in K: rt = RK[k][j_]; add[k][0].append(shape.warp(k, pts + rt)); add[k][1].append(np.repeat(nn[None], len(pts), 0))
        E_uv.append(np.repeat(np.round(u_ * 65535)[None], len(pts), 0)); E_w.append(np.repeat(wt, len(pts), 0)); E_m.append(np.array([[1 - .35 * (i // 2 == 0), 0, 0, 1] for i in range(len(pts))])); E_t.append(np.array(tr) + cnt); cnt += len(pts)
    # the tag in the ear, the horns (only the ones that wear them show them)
    if lv < 3:
        e0, a1, a2, a3 = B.earf; c = e0 + a1 * .085 + a3 * -.022 - a2 * .0; dn = np.array([0, .55, -.84]); dn = dn - a1 * (dn @ a1); sd = np.cross(a1, dn); 
        # hangs from the middle of the ear, broad at the foot, a little bent
        dn = -a2 if (hd([-a2])[0] - hd([[0, 0, 0]])[0])[2] < 0 else a2; g = [(-.013, .0), (.013, .0), (-.016, .022), (.016, .022), (-.026, .034), (.026, .034), (-.026, .080), (.026, .080)]; tg = np.array([hd([e0 + a1 * (.088 + p_[0]) + dn * p_[1] + a3 * (-.008 + p_[1] * .10)])[0] for p_ in g]); tr = np.array([(0, 1, 2), (1, 3, 2), (2, 3, 4), (3, 5, 4), (4, 5, 6), (5, 7, 6)]); nn = hd([a3])[0] - hd([[0, 0, 0]])[0]
        w = weights(hd([e0 + a1 * .1])); 
        for k in K: add[k][0].append(shape.warp(k, tg)); add[k][1].append(np.repeat(nn[None], len(tg), 0))
        E_uv.append(np.array([[(p_[0] / .052 + .5) * 65535, p_[1] / .08 * 65535] for p_ in g])); E_w.append(np.repeat(w, len(tg), 0)); E_m.append(np.tile([1, 0, 0, 2], (len(tg), 1))); E_t.append(tr + cnt); cnt += len(tg)
        rg, rw = ((9, 8), (6, 5), (4, 4))[lv]; pt, nm, uvh = [], [], []
        for r in range(rw):
            f = r / (rw - 1); an = f * 1.25; cx = .070 + .185 * np.sin(an); ct = .014 + .012 * f + .055 * f**3; cv = -.044 - .012 * f + .085 * f**3; rad = .0245 * (1 - f)**.62 + .0022; ax = np.array([np.cos(an) * 1.25 * .185, .012 + .165 * f * f, -.012 + .255 * f * f]); ax /= np.linalg.norm(ax); s1 = np.cross(ax, [0, 1, 0]); s1 /= np.linalg.norm(s1); s2 = np.cross(ax, s1)
            for c in range(rg): an_ = c / rg * 6.28318; nn = s1 * np.cos(an_) + s2 * np.sin(an_); pt.append(np.array([cx, ct, cv]) + nn * rad); nm.append(nn); uvh.append((c / rg * 65535, f * 65535))
        pt = hd(np.array(pt)); nm = hd(np.array(nm)) - hd([[0, 0, 0]]); w = weights(hd([[0.0, .06, -.02]]))
        for k in K: add[k][0].append(shape.warp(k, pt)); add[k][1].append(nm)
        tr = solid(rg, rw); E_uv.append(np.array(uvh)); E_w.append(np.repeat(w, len(pt), 0)); E_m.append(np.tile([1, 0, 0, 3], (len(pt), 1))); E_t.append(tr + cnt); cnt += len(pt)
    if E_t: uv = np.concatenate([uv] + E_uv); W = np.concatenate([W] + E_w); M = np.concatenate([np.stack([ao, bare, horn, part], 1)] + E_m); idx = np.concatenate([idx] + E_t); posn = {k: np.concatenate([posn[k]] + add[k][0]) for k in K}; nrm = {k: np.concatenate([nrm[k]] + add[k][1]) for k in K}
    else: M = np.stack([ao, bare, horn, part], 1)
    bi, bw = four(W); M = np.stack([np.round(np.clip(M[:, 0], 0, 1) * 255), np.round(np.clip(M[:, 1], 0, 1) * 255), np.round(np.clip(M[:, 2], 0, 1) * 255), M[:, 3] * 60], 1)
    # corners that stand near each other in the list pack better and are drawn faster
    e = {'n': len(uv), 'k': int(idx.size), 'x': put(idx, '<u2'), 'uv': put(np.clip(uv, 0, 65535), '<u2'), 'b': put(bi, 'u1'), 'w': put(bw, 'u1'), 'm': put(M, 'u1'), 'p': {}, 'q': {}}
    for k in K: e['p'][k] = put(np.round((posn[k] - (0, .2, .75)) * 18000), '<i2'); e['q'][k] = put(np.round(paint.unit(nrm[k]) * 127), 'i1')
    meta['levels'].append(e); print('level', lv, 'corners', len(uv), 'triangles', len(idx), 'of it hair and horn', len(idx) - len(T), round(min(p[:, 2].min() for p in posn.values()), 3))
    if lv == 0:
        ey = np.array(L['eye']); i = np.argmin(np.linalg.norm(P[vi] - (hd([[B.eye[0] + .024, B.eye[1], B.eye[2]]])[0]), axis=1)); meta['eye'] = (uv[i] / 65535).tolist(); from_ = {k: posn[k] for k in K}; np.savez('work/kinds.npz', T=idx, **posn)
for k in K: meta.setdefault('joints', {})[k] = np.round(shape.warp(k, np.concatenate([J])) , 4).tolist()
h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = b'HRD2' + struct.pack('<I', len(h)) + h + b''.join(blob); z = zlib.compress(raw, 9); out = sys.argv[1]; open(out + '/storm-herd.bin', 'wb').write(z); print('bytes', len(raw), 'packed', len(z))
if len(sys.argv) > 2:
    has = S['has'][..., None]; D = S['relief']; M = S['mask']; m = M.sum(2) == 0; M = M.copy(); M[m] = (1, 0, 0); D = np.where(m[..., None], 0, D); im = lambda a: Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)); D = np.sign(D) * np.abs(D)**.7
    im(D * .5 + .5).save(out + '/storm-herd.webp', quality=82, method=6); im(M).save(out + '/storm-herd-skin.webp', quality=80, method=6); im(S['hair']).convert('RGB').save(out + '/storm-herd-hair.webp', quality=int(sys.argv[2]), method=6)
