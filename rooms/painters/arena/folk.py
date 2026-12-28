# The people of the Arena: bodies from MakeHuman's base mesh (CC0), dressed, given a small skeleton and few enough triangles to stand there by the hundred.
# folk.py MAKEHUMAN_DATA OUT_DIR   x right, y the way they face, z up, metres
import sys, json, struct, numpy as np, bpy
D, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
SKIN, HAIR, SHIRT, PANTS, SHOE, EYE, TRIM = range(7)
rs = np.random.RandomState(4)
# ---- the mesh
V0, F, G, g = [], [], [], ''
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V0.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': F.append([int(q.split('/')[0]) - 1 for q in p[1:]]); G.append(g)
V0 = np.array(V0); G = np.array(G)
sk = json.load(open(D + 'rigs/default.mhskel')); wt = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
SIDE = lambda n: [n + 'L', n + 'R']
B = ['hips', 'spine', 'chest', 'neck', 'head'] + [n + s for s in 'LR' for n in ('clav', 'arm', 'fore', 'hand', 'fing', 'tip', 'thumb')] + [n + s for s in 'LR' for n in ('thigh', 'shin', 'foot')]
BI = {b: i for i, b in enumerate(B)}
def to(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''; n = b.split('.')[0]
    if n in ('root', 'spine05', 'pelvis'): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n in ('spine02', 'spine01', 'breast'): return 'chest'
    if n.startswith('neck'): return 'neck'
    if n in ('clavicle', 'shoulder01'): return 'clav' + s
    if n.startswith('upperarm'): return 'arm' + s
    if n.startswith('lowerarm'): return 'fore' + s
    if n == 'wrist' or n.startswith('metacarpal'): return 'hand' + s
    if n.startswith('finger1'): return 'thumb' + s
    if n.startswith('finger'): return ('fing' if '-1' in n else 'tip') + s
    if n.startswith('upperleg'): return 'thigh' + s
    if n.startswith('lowerleg'): return 'shin' + s
    if n == 'foot' or n.startswith('toe'): return 'foot' + s
    return 'head'
WT = np.zeros((len(V0), len(B)))
for b, L in wt.items():
    if b in sk['bones']:
        for i, w in L: WT[i, BI[to(b)]] += w
WT[WT.sum(1) < 1e-4, BI['head']] = 1; WT /= WT.sum(1)[:, None]
HEADS = dict(hips='root', spine='spine04', chest='spine02', neck='neck01', head='head')
for s in 'LR': HEADS.update({'clav' + s: 'clavicle.' + s, 'arm' + s: 'upperarm01.' + s, 'fore' + s: 'lowerarm01.' + s, 'hand' + s: 'wrist.' + s, 'fing' + s: 'finger3-1.' + s, 'tip' + s: 'finger3-2.' + s, 'thumb' + s: 'finger1-1.' + s, 'thigh' + s: 'upperleg01.' + s, 'shin' + s: 'lowerleg01.' + s, 'foot' + s: 'foot.' + s})
conv = lambda v: np.stack([-v[..., 0], v[..., 2], v[..., 1]], -1) / 10
def target(v, name, k):
    for l in open(D + 'targets/' + name + '.target'):
        p = l.split()
        if len(p) == 4 and p[0][0] != '#': v[int(p[0])] += k * np.array([float(x) for x in p[1:]])
def human(mix):
    v = V0.copy(); [target(v, n, k) for n, k in mix]; j = {k: v[np.array(i)].mean(0) for k, i in sk['joints'].items()}; v = conv(v); J = np.array([conv(j[sk['bones'][HEADS[b]]['head']]) for b in B]); T = {s: conv(j[sk['bones']['finger3-3.' + s]['tail']]) for s in 'LR'}
    body = np.unique(np.concatenate([F[i] for i in np.where(G == 'body')[0]])); z = v[body, 2].min(); v[:, 2] -= z; J[:, 2] -= z; [T[s].__setitem__(2, T[s][2] - z) for s in T]; return v, J, T
def sub(mask):   # the faces of a mask, as triangles, with their own small list of points
    fs = [F[i] for i in np.where(mask)[0]]; tr = np.array([t for f in fs for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]])] if fs and len(fs[0]) == 4 else [f[:3] for f in fs]); u, inv = np.unique(tr, return_inverse=True); return u, inv.reshape(-1, 3)
def normals(v, t): n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); o = np.zeros_like(v); [np.add.at(o, t[:, i], n) for i in range(3)]; return o / (np.linalg.norm(o, axis=1)[:, None] + 1e-12)
def smooth(v, t, n, k=.5, keep=None):
    e = np.unique(np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); c = np.bincount(e.ravel(), minlength=len(v)).astype(float)
    for _ in range(n):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]]); q = v + k * (s / c[:, None] - v); v = q if keep is None else np.where(keep[:, None], v, q)
    return v
def folds(v, a, seed): p = v * np.array([1, 1, .55]); r = np.random.RandomState(seed); o = 0
for_ = None
def fold(v, a, seed):
    r = np.random.RandomState(seed); o = np.zeros(len(v))
    for k in range(7): d = r.normal(size=3) * np.array([1, 1, .5]); d *= (16 + 12 * r.rand()) / np.linalg.norm(d); o += np.sin(v @ d + r.rand() * 6.3 + 1.6 * np.sin(v @ (d[[2, 0, 1]] * .6)))
    return o / 7 * a * 2
FC = np.array([V0[f].mean(0) for f in F]); FW = np.array([WT[f].mean(0) for f in F]); tights = G == 'helper-tights'; isb = G == 'body'
W_ = lambda *n: FW[:, [BI[x] for x in n]].sum(1)
def dress(v, J, kind):   # kind: shirt (tee, long, tank, crop), pants (jeans, shorts, skirt)
    top, low = kind; vc = np.array([v[f].mean(0) for f in F]); out = []; cover = np.zeros(len(F), bool); hip = J[BI['hips'], 2]
    ends = {s: (J[BI['arm' + s]], J[BI['fore' + s]], J[BI['hand' + s]]) for s in 'LR'}
    along = np.full(len(F), -1.)   # 0 at the shoulder, 1 at the elbow, 2 at the wrist
    for s in 'LR':
        a, e, h = ends[s]; m = W_('arm' + s, 'fore' + s, 'hand' + s, 'fing' + s, 'tip' + s, 'thumb' + s) > .5; up = np.clip(((vc - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1); lo = np.clip(((vc - e) @ (h - e)) / ((h - e) @ (h - e)), 0, 1.6); along[m] = (up + np.where(up >= .999, lo, 0))[m]
    torso = (W_('spine', 'chest', 'clavL', 'clavR', 'hips', 'armL', 'armR') > .5) & (along < 0) & (W_('neck', 'head') < .30); neckz = J[BI['neck'], 2]
    hem = {'tee': hip - .055, 'long': hip - .07, 'tank': hip - .04, 'crop': hip + .13}[top]; sl = {'tee': .52, 'long': 1.93, 'tank': -.5, 'crop': .25}[top]
    st = torso & (vc[:, 2] > hem); 
    if top == 'tank': st &= ~((vc[:, 2] > neckz - .055) & (np.abs(vc[:, 0]) > .125)) & (W_('clavL', 'clavR') < .75)
    shirt = tights & (st | ((along >= 0) & (along < sl) & (W_('handL', 'handR', 'fingL', 'fingR') < .5)))
    knee = J[BI['shinL'], 2]; ank = J[BI['footL'], 2]; leg = tights & (W_('hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'spine') > .5) & (vc[:, 2] < hip + (.10 if top == 'crop' else .015)); pants = leg & (vc[:, 2] > {'jeans': ank - .01, 'shorts': knee + .13, 'skirt': knee + .2}[low]); shoe = tights & (W_('footL', 'footR') > .3) & (vc[:, 2] < ank + .05)
    flare = {'tee': .016, 'long': .012, 'tank': .008, 'crop': 0}[top]
    def cloth(mask, mat, off, sm, fo, seed):
        u, t = sub(mask); q = v[u]; e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); ue, c = np.unique(e, axis=0, return_counts=True); rim = np.zeros(len(u), bool); rim[ue[c == 1].ravel()] = True; be = ue[c == 1]; bc = np.bincount(be.ravel(), minlength=len(u)).astype(float)
        for _k in range(80): sm_ = np.zeros_like(q); np.add.at(sm_, be[:, 0], q[be[:, 1]]); np.add.at(sm_, be[:, 1], q[be[:, 0]]); q = np.where((bc >= 2)[:, None], q + (.5 if _k % 2 == 0 else -.52) * (sm_ / np.maximum(bc, 1)[:, None] - q), q)
        q = smooth(q, t, sm, .5, None if sm < 3 else rim); n = normals(q, t); q_in = q - n * .006; q = q + n * (off + flare * np.clip((hem + .22 - q[:, 2]) / .22, 0, 1) * (mat == SHIRT) + fold(q, fo, seed))[:, None]; 
        # the edge is turned in, so that one never looks at paper
        out.append((q, t, WT[u], np.full(len(u), mat), rim)); r2 = {i: len(q) + k for k, i in enumerate(np.where(rim)[0])}; ed = ue[c == 1]; q2 = q_in[rim]; tt = []; dirs = set(map(tuple, np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])))
        for a, b in ed: a, b = (a, b) if (a, b) in dirs else (b, a); tt += [[b, a, r2[a]], [b, r2[a], r2[b]]]
        w = WT[u]; out[-1] = (np.vstack([q, q2]), np.vstack([t, np.array(tt)]), np.vstack([w, w[rim]]), np.full(len(q) + len(q2), mat))
    cloth(shirt, SHIRT, {'tee': .013, 'long': .017, 'tank': .008, 'crop': .008}[top], {'tee': 9, 'long': 9, 'tank': 4, 'crop': 4}[top], {'tee': .008, 'long': .011, 'tank': .004, 'crop': .004}[top], 3)
    if low == 'skirt': cloth((G == 'helper-skirt') & (vc[:, 2] > knee + .10) & (vc[:, 2] < hip + .09), PANTS, .012, 3, .010, 8)
    else: cloth(pants, PANTS, .011 if low == 'jeans' else .018, 4, .007, 5)
    cloth(shoe, SHOE, .014, 3, 0, 1)
    # skin: only what one can see
    zs = vc[:, 2]; hide = isb & ((st_ := (torso & (zs > hem + .02) & (zs < neckz - .03))) | ((along >= 0) & (along < sl - .12)) | ((zs < hip + .02) & (zs > {'jeans': 0, 'shorts': knee + .17, 'skirt': knee + .26}[low]) & (W_('thighL', 'thighR', 'shinL', 'shinR', 'hips') > .5)) | ((W_('footL', 'footR') > .5) & (zs < ank + .03)))
    if top == 'tank': hide = hide & ~((zs > neckz - .13) & (np.abs(vc[:, 0]) > .08) & (zs < neckz + .1))
    u, t = sub(isb & ~hide); out.append((v[u], t, WT[u], np.full(len(u), SKIN)))
    eye = (G == 'helper-l-eye') | (G == 'helper-r-eye'); u, t = sub(eye); w = np.zeros((len(u), len(B))); w[:, BI['head']] = 1; out.append((v[u], t, w, np.full(len(u), EYE))); return out
def few(parts, want):   # fewer triangles, part by part, with the weights carried along
    tot = sum(len(p[1]) for p in parts); res = []
    for k, (v, t, w, m) in enumerate(parts):
        mt = int(m[0]); share = {SKIN: 1.5, SHIRT: 1.15, PANTS: .55, SHOE: .22, EYE: .10}.get(mt, 1); r = min(1, want * share * (len(t) ** .75) / sum({SKIN: 1.5, SHIRT: 1.15, PANTS: .55, SHOE: .22, EYE: .10}.get(int(q[3][0]), 1) * len(q[1]) ** .75 for q in parts) / len(t))
        me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); gs = [o.vertex_groups.new(name=b) for b in B]
        for b in range(len(B)):
            for i in np.where(w[:, b] > .004)[0]: gs[b].add([int(i)], float(w[i, b]), 'REPLACE')
        if mt == SKIN:   # hands and faces keep more
            kp = o.vertex_groups.new(name='keep'); q = w[:, [BI[x] for x in B if x[:4] in ('hand', 'fing', 'tipL', 'tipR', 'thum') or x == 'head']].sum(1); [kp.add([int(i)], float(1 - .55 * q[i]), 'REPLACE') for i in range(len(v))]
        if mt in (SHIRT, PANTS):
            e_ = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); ue_, c_ = np.unique(e_, axis=0, return_counts=True); lim = np.zeros(len(v), bool); lim[ue_[c_ == 1].ravel()] = True; near_ = lim.copy(); near_[ue_[lim[ue_].any(1)].ravel()] = True; kp = o.vertex_groups.new(name='keep'); [kp.add([int(i)], .30 if near_[i] else 1., 'REPLACE') for i in range(len(v))]
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = r; md.use_collapse_triangulate = True
        if mt in (SKIN, SHIRT, PANTS): md.vertex_group = 'keep'; md.vertex_group_factor = .6
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); nv = np.array([q.co[:] for q in e.vertices]); nt = np.array([list(p.vertices) for p in e.polygons]); nw = np.zeros((len(nv), len(B)))
        for i, q in enumerate(e.vertices):
            for gr in q.groups:
                if gr.group < len(B): nw[i, gr.group] = gr.weight
        bad = nw.sum(1) < 1e-4
        if bad.any():
            for i in np.where(bad)[0]: nw[i] = w[np.argmin(((v - nv[i]) ** 2).sum(1))]
        res.append((nv, nt, nw / nw.sum(1)[:, None], np.full(len(nv), mt), normals(nv, nt))); bpy.data.objects.remove(o)
    return res
Mh, Fh = 'macrodetails/caucasian-male-young', 'macrodetails/caucasian-female-young'; um, uf = 'macrodetails/universal-male-young-', 'macrodetails/universal-female-young-'
FOLK = [('m1', [(Mh, .5), ('macrodetails/african-male-young', .25), ('macrodetails/asian-male-young', .25), (um + 'averagemuscle-averageweight', 1)], ('tee', 'jeans')),
        ('m2', [(Mh, 1), (um + 'averagemuscle-maxweight', .55), (um + 'maxmuscle-averageweight', .25), (um + 'averagemuscle-averageweight', .2)], ('long', 'jeans')),
        ('f1', [(Fh, .5), ('macrodetails/african-female-young', .25), ('macrodetails/asian-female-young', .25), (uf + 'averagemuscle-averageweight', 1)], ('tank', 'jeans')),
        ('f2', [(Fh, 1), (uf + 'averagemuscle-minweight', .6), (uf + 'averagemuscle-averageweight', .4)], ('tee', 'shorts'))]
blob = bytearray(); META = dict(bones=B, folk=[], hair=[])
def store(parts, extra=None):
    vs = np.vstack([p[0] for p in parts]); ns = np.vstack([p[4] for p in parts]); ws = np.vstack([p[2] for p in parts]); ms = np.concatenate([p[3] for p in parts]); ts = []; o = 0
    for p in parts: ts.append(p[1] + o); o += len(p[0])
    t = np.vstack(ts); ix = np.argsort(-ws, 1)[:, :4]; w4 = np.take_along_axis(ws, ix, 1); w4 /= w4.sum(1)[:, None]; w8 = np.round(w4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); e = np.zeros((len(vs), 2)) if extra is None else extra
    a = np.zeros(len(vs), dtype=[('p', '<i2', 3), ('m', 'u1'), ('x', 'u1'), ('n', 'i1', 3), ('y', 'u1'), ('b', 'u1', 4), ('w', 'u1', 4)]); a['p'] = np.round(vs * 12000).clip(-32767, 32767); a['n'] = np.round(ns * 127); a['m'] = ms; a['x'] = np.round(e[:, 0] * 255); a['y'] = np.round(e[:, 1] * 127); a['b'] = ix; a['w'] = w8
    while len(blob) % 4: blob.append(0)
    vo = len(blob); blob.extend(a.tobytes()); 
    while len(blob) % 4: blob.append(0)
    io = len(blob); blob.extend(t.astype('<u2').tobytes()); return dict(v=vo, nv=len(vs), i=io, ni=t.size)
keepH = {}
def grown(L, v, J):   # where the hair grows the skin under it is dark too: x of a point of skin
    hv = v[np.unique(np.concatenate([F[i] for i in np.where(isb & (FW[:, BI['head']] > .8))[0]]))]; a, b = hv.min(0), hv.max(0); out = []
    for p in L:
        e = np.zeros((len(p[0]), 2))
        if p[3][0] == SKIN: y = (p[0][:, 1] - a[1]) / (b[1] - a[1]); z = (p[0][:, 2] - a[2]) / (b[2] - a[2]); e[:, 0] = np.clip((z - np.interp(y, [0, .30, .48, .60, .80, 1.], [.20, .20, .47, .60, .80, .80])) * 14 + .5, 0, 1) * ~((np.abs(p[0][:, 0]) > .074) & (z < .62) & (y > .25)) * (p[2][:, BI['head']] > .5)
        if p[3][0] == SKIN:
            for s in 'LR':
                a, el, ha, fi = (J[BI[n + s]] for n in ('arm', 'fore', 'hand', 'fing'))
                for c, d, w, k in ((el, ha - a, .022, 1.), (ha, ha - el, .011, 1.), (fi, fi - ha, .012, .7)): d = d / np.linalg.norm(d); q = p[0] - c; t = q @ d; e[:, 1] = np.maximum(e[:, 1], k * np.exp(-(t / w) ** 2) * (np.linalg.norm(q, axis=1) < .085))
        out.append(e)
    return np.vstack(out)
for name, mix, kind in FOLK:
    v, J, T = human(mix); keepH[name] = (v, J); parts = dress(v, J, kind); lod = [store(q, grown(q, v, J)) for q in (few(parts, n) for n in (5200, 2000))]; META['folk'].append(dict(name=name, lod=lod, joints=np.round(J, 4).tolist(), tips=[np.round(T[s], 4).tolist() for s in 'LR'], tall=round(float(v[np.unique(np.concatenate([F[i] for i in np.where(isb)[0]])), 2].max()), 4))); print(name, [(l['nv'], l['ni'] // 3) for l in lod], META['folk'][-1]['tall'])
# ---- hair: skins over the scalp, one over the other, thinner and thinner; x: how far out (0 at the root), y: where along its fall
v, J = keepH['m1']; hj = J[BI['head']]; hd = isb & (FW[:, BI['head']] > .8); vc = np.array([v[f].mean(0) for f in F]); hb = v[np.unique(np.concatenate([F[i] for i in np.where(hd)[0]]))]; lo, hi = hb.min(0), hb.max(0); mid = (lo + hi) / 2; H_ = hi[2] - lo[2]; print('head', lo.round(3), hi.round(3), hj.round(3))
CO = 260
def scalp(line, neck):   # line: how high the hair begins over the face, neck: how low behind
    q = (vc - np.array([0, lo[1], lo[2]])) / np.array([1, hi[1] - lo[1], H_]); y = q[:, 1]; z = q[:, 2]; edge = np.interp(y, [0, .30, .48, .60, .80, 1.], [neck, neck, .47, .60, line, line]); ear = (np.abs(vc[:, 0]) > .070) & (z > .30) & (z < .62) & (y > .28) & (y < .62); return hd & (z > edge) & ~ear
def shells(mask, n, thick, extra=None, sm=2, shape=None):
    u, t = sub(mask); q = v[u]
    if len(t) > 130:
        me = bpy.data.meshes.new('h'); me.from_pydata(q.tolist(), [], t.tolist()); ob = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(ob); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = CO / len(t); e_ = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = np.array([x.co[:] for x in e_.vertices]); t = np.array([list(x.vertices) for x in e_.polygons]); bpy.data.objects.remove(ob); u = np.arange(len(q))
    nn = normals(smooth(q, t, 2), t); e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); ue, c = np.unique(e, axis=0, return_counts=True); rim = np.zeros(len(u)); rim[ue[c == 1].ravel()] = 1; soft = smooth(np.repeat((1 - rim)[:, None], 3, 1), t, 3, .5)[:, 0].clip(0, 1); ps = []; ex = []
    for k in range(n):
        f = k / max(1, n - 1); d = thick * (.18 + .82 * f) * (.25 + .75 * soft); p = q + nn * d[:, None]; p = p if shape is None else shape(p, f); p = smooth(p, t, sm, .5) if sm else p; w = np.zeros((len(u), len(B))); w[:, BI['head']] = 1; ps.append((p - hj, t, w, np.full(len(u), HAIR), normals(p, t))); ex.append(np.stack([np.full(len(u), f), np.clip((hi[2] - q[:, 2]) / H_, 0, 1)], 1))
    return ps, ex
def ball(c, r, mat=HAIR, sq=(1, 1, 1), n=4, seg=12):
    th = np.linspace(0, np.pi, seg // 2 + 1); ph = np.linspace(0, 2 * np.pi, seg + 1)[:-1]; P = np.array([[np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)] for a in th for b in ph]); t = [[i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg] for i in range(seg // 2) for j in range(seg)] + [[i * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg] for i in range(seg // 2) for j in range(seg)]; t = np.array(t); ps, ex = [], []
    for k in range(n): f = k / max(1, n - 1); w = np.zeros((len(P), len(B))); w[:, BI['head']] = 1; ps.append((P * np.array(sq) * r * (.80 + .20 * f) + c - hj, t, w, np.full(len(P), mat), P)); ex.append(np.stack([np.full(len(P), f), np.full(len(P), .4)], 1))
    return ps, ex
def fall(length, n=5, wide=1., seg=15, wave=.0, back=0., front=.55):   # long hair: a curtain round the back of the head that falls over the shoulders
    ps, ex = [], []; rows = 9; an = np.linspace(-np.pi * front, np.pi * front, seg); c = np.array([0, mid[1] - .004, 0]); Ztop = lo[2] + H_ * .80
    for k in range(n):
        f = k / max(1, n - 1); P = []; Y = []
        for i in range(rows):
            u = i / (rows - 1); z = Ztop - u * length; r = np.interp(u, [0, .10, .25, .5, 1], [.080, .094, .099, .106 * wide, .092 * wide]) + .012 * f * (1 + u); 
            for a in an: s = abs(a) / (np.pi * front); w = 1 + wave * np.sin(u * 17 + a * 4) * u; lift = .035 * s ** 3 * u; x = np.sin(a) * r * .93 * w; y = -np.cos(a) * r * 1.10 * w - back * u; P.append([x, y + c[1], z + lift * .4 - .02 * (np.sin(a * 9) * .5 + .5) * (u > .95)]); Y.append(u)
        P = np.array(P); t = []
        for i in range(rows - 1):
            for j in range(seg - 1): a = i * seg + j; t += [[a, a + seg, a + 1], [a + 1, a + seg, a + seg + 1]]
        t = np.array(t); nn = normals(P, t)
        if (nn * (P - c - np.array([0, 0, 1.]) * P[:, 2:3])).sum() < 0: t = t[:, ::-1]; nn = -nn
        w = np.zeros((len(P), len(B))); down = np.clip((np.array(Y) * length - .16) / .16, 0, 1) * .75; w[:, BI['head']] = 1 - down; w[:, BI['chest']] = down; ps.append((P - hj, t, w, np.full(len(P), HAIR), nn)); ex.append(np.stack([np.full(len(P), f), np.array(Y)], 1))
    return ps, ex
S1, S2 = scalp(.80, .20), scalp(.74, .12); cat = lambda *a: (sum([x[0] for x in a], []), sum([x[1] for x in a], []))
top = lambda p, f: p + np.array([0, .012, .022]) * f * np.clip((p[:, 2:3] - lo[2]) / H_ - .55, 0, 1) * 2
def HAIRS_(): return dict(crop=shells(S1, 5, .014), short=shells(S1, 7, .034, shape=top), curls=shells(S2, 8, .060), afro=shells(S2, 9, .105, sm=5), long=cat(shells(S2, 5, .022), fall(.40)), longer=cat(shells(S2, 5, .024), fall(.52, wide=1.18, wave=.05)), bob=cat(shells(S2, 5, .024), fall(.235, wide=1.12)), bun=cat(shells(S1, 4, .012), ball(np.array([0, lo[1] + .035, hi[2] + .012]), .046)), tail=cat(shells(S1, 4, .012), ball(np.array([0, lo[1] - .012, lo[2] + H_ * .72]), .034, sq=(1, 1, 1)), (lambda q: ([(p[0] * np.array([.42, .50, 1]) + np.array([0, -.060, .035]), p[1], p[2], p[3], p[4]) for p in q[0]], q[1]))(fall(.34, wide=.9, front=1.))))
capm = lambda line, neck: scalp(line, neck)
def hat(kind):
    global CO; keep_, CO = CO, 420; ps, ex = shells(capm(.70 if kind == 'cap' else .66, .34 if kind == 'cap' else .22), 1, .030 if kind == 'cap' else .034, sm=1); CO = keep_; ps = [(p[0], p[1], p[2], np.full(len(p[0]), TRIM), p[4]) for p in ps]; ex = [np.zeros_like(e) for e in ex]
    if kind == 'cap':   # its brim, over the eyes
        P = []; n = 13; 
        for i in range(4):
            for j in range(n): a = (j / (n - 1) - .5) * 1.75; r = .088 + .072 * i / 3; P.append([np.sin(a) * r * (.95 if i else 1), np.cos(a) * r * 1.12 + mid[1], lo[2] + H_ * .715 - .016 * i / 3 - .020 * np.sin(a) ** 2])
        P = np.array(P); t = []; 
        for i in range(3):
            for j in range(n - 1): a = i * n + j; t += [[a, a + 1, a + n], [a + 1, a + n + 1, a + n]]
        t = np.array(t); t = np.vstack([t, t[:, ::-1]]); w = np.zeros((len(P), len(B))); w[:, BI['head']] = 1; ps.append((P - hj, t, w, np.full(len(P), TRIM), np.tile([0, 0, 1.], (len(P), 1)))); ex.append(np.zeros((len(P), 2)))
    return ps, ex
sets = []
for CO in (260, 110):
    HAIRS = HAIRS_(); HAIRS['cap'] = cat(hat('cap'), shells(S1 & ~capm(.70, .34), 4, .012)); HAIRS['beanie'] = cat(hat('beanie'), fall(.30, n=4)); HAIRS['beard'] = shells(hd & (vc[:, 1] > lo[1] + .42 * (hi[1] - lo[1])) & (vc[:, 2] < lo[2] + .30 * H_) & (vc[:, 2] > lo[2] + .02 * H_), 4, .016)
    if CO < 200: HAIRS = {k: ([p for i, p in enumerate(ps) if len(ps) < 6 or i % 2 == 0], [e for i, e in enumerate(ex) if len(ex) < 6 or i % 2 == 0]) for k, (ps, ex) in HAIRS.items()}
    sets.append({k: store(ps, np.vstack(ex)) for k, (ps, ex) in HAIRS.items()})
META['hair'] = [dict(name=k, lod=[q[k] for q in sets]) for k in sets[0]]; print({k: [q[k]['ni'] // 3 for q in sets] for k in sets[0]})
# ---- what the band holds: x along the neck (away from the body), y out of its face, z up; a guitar, a bass, a microphone on its stand
MET, BODY_, DARK, NECK = EYE, SHIRT, SHOE, PANTS
def boxm(x0, x1, y0, y1, z0, z1, mat): P = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float); q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; P2 = np.array([P[i] for f in q for i in f]); t = np.array([[k * 4, k * 4 + 1, k * 4 + 2] for k in range(6)] + [[k * 4, k * 4 + 2, k * 4 + 3] for k in range(6)]); return P2, t, mat
def slab(out, d, mat, bev=.008):
    o = np.array(out, float)
    if len(o) > 12:
        for _ in range(2): nx = np.roll(o, -1, 0); o = np.stack([o * .75 + nx * .25, o * .25 + nx * .75], 1).reshape(-1, 2)
    n = len(o); c = o.mean(0); inn = c + (o - c) * (1 - bev / np.abs(o - c).max() * 1.6); L = [(inn, d / 2), (o, d / 2 - bev), (o, -d / 2 + bev), (inn, -d / 2)]; P = np.vstack([np.stack([q[:, 0], np.full(n, y), q[:, 1]], 1) for q, y in L] + [[[c[0], d / 2, c[1]], [c[0], -d / 2, c[1]]]]); t = []
    for k in range(3): t += [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + i] for i in range(n)] + [[k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for i in range(n)]
    t += [[4 * n, (i + 1) % n, i] for i in range(n)] + [[4 * n + 1, 3 * n + i, 3 * n + (i + 1) % n] for i in range(n)]; t = np.array(t); N_ = normals(P, t); t = t if (N_[:n, 1]).mean() > 0 else t[:, ::-1]; return P, t, mat
def rod(a, b, r0, r1, mat, n=10): a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); s_ = np.cross(d, [.3, .9, .2]); s_ /= np.linalg.norm(s_); u_ = np.cross(d, s_); P = np.vstack([[p + (s_ * np.cos(q) + u_ * np.sin(q)) * r for q in np.linspace(0, 2 * np.pi, n + 1)[:-1]] for p, r in ((a, r0), (b, r1))] + [[a], [b]]); t = np.array([[i, (i + 1) % n, n + i] for i in range(n)] + [[(i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [[2 * n, (i + 1) % n, i] for i in range(n)] + [[2 * n + 1, n + i, n + (i + 1) % n] for i in range(n)]); return P, t, mat
def thing(L): ps = []; [ps.append((P, t, np.eye(len(B))[np.zeros(len(P), int)], np.full(len(P), m), normals(P, t))) for P, t, m in L]; return ps
strat = [(-.215, -.02), (-.20, .085), (-.14, .135), (-.06, .118), (.0, .092), (.07, .112), (.13, .165), (.175, .175), (.168, .125), (.125, .060), (.135, .020), (.125, -.030), (.150, -.085), (.158, -.130), (.12, -.145), (.06, -.112), (.0, -.100), (-.07, -.130), (-.15, -.155), (-.20, -.110)]
def axe(neck, k, ns=6): return thing([slab([(-.02 * k + (x + .02) * 1.045 * k, z * 1.055 * k) for x, z in strat], .034, DARK, .004)] + [boxm(-.088 * k, neck + .02, .0415, .0428, -.019 + i * .038 / (ns - 1) - .0008 * (6 / ns), -.019 + i * .038 / (ns - 1) + .0008 * (6 / ns), MET) for i in range(ns)] + [boxm(.10 * k + (neck - .10 * k) * (1 - 2 ** (-i / 9)) * 1.6, .10 * k + (neck - .10 * k) * (1 - 2 ** (-i / 9)) * 1.6 + .003, .0398, .0408, -.026, .026, MET) for i in range(1, 12)] + [slab([(x * k, z * k) for x, z in strat], .042, BODY_), slab([(-.10 * k, -.085 * k), (-.02 * k, -.06 * k), (.10 * k, -.045 * k), (.13 * k, .035 * k), (.02 * k, .062 * k), (-.06 * k, .02 * k)], .047, TRIM, .002), boxm(.09 * k, neck, .018, .040, -.026, .026, NECK), slab([(neck, -.028), (neck + .05, -.045), (neck + .20, -.030), (neck + .20, .012), (neck + .04, .048), (neck, .028)], .018, NECK, .002), boxm(-.02, .0, .020, .030, -.04, .04, DARK), boxm(.05, .07, .020, .030, -.04, .04, DARK), boxm(-.10, -.075, .020, .034, -.042, .042, MET)] + [rod((neck + .05 + i * .025, 0, .02 - (i % 2) * .0), (neck + .05 + i * .025, 0, .055 - i * .006), .006, .006, MET, 5) for i in range(4)])
ban = lambda: thing([rod((0, 0, 0), (0, 0, .02), .15, .14, DARK, 16), rod((0, 0, .02), (0, 0, 1.38), .011, .009, MET, 8), rod((0, 0, 1.38), (0, -.05, 1.44), .012, .014, DARK, 8)]); mic = lambda: thing([rod((0, 0, -.12), (0, 0, .03), .011, .017, DARK, 9), rod((0, 0, .03), (0, 0, .062), .024, .026, MET, 10), rod((0, 0, .062), (0, 0, .085), .026, .012, MET, 10)]); stick = lambda: thing([rod((0, 0, -.12), (0, 0, .29), .0075, .005, NECK, 6)])
META['things'] = [dict(name=k, lod=[store(q)]) for k, q in dict(guitar=axe(.47, 1.), bass=axe(.62, 1.05, 4), stand=ban(), mic=mic(), stick=stick(), phone=thing([boxm(-.039, .039, -.005, .005, -.08, .08, DARK), boxm(-.036, .036, -.0066, -.0052, -.077, .077, TRIM)]), walk=thing([boxm(-1, 1, 0, 1, -1, 0, DARK), boxm(-1, 1, -.02, .0, -.16, -.02, TRIM)])).items()]
open(OUT + 'arena-people.bin', 'wb').write(blob); json.dump(META, open(OUT + 'arena-people.json', 'w'), separators=(',', ':')); print('bytes', len(blob))
