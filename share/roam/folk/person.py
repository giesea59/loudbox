"""Somebody, whole: body, clothes, hair, what they hold. Person(spec) -> parts: v (in the pose), n, F, o (where it was before the pose: patterns hang on that), kind, col, w (bones)"""
from wear import *
KIND = dict(skin=0, wool=1, denim=2, knit=3, cotton=4, leather=5, hair=6, eye=7, plain=8, steel=9, puff=10, glow=11, paper=12, glass=13, fur=14)
ARM = ('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'); LEG = ('upperleg', 'lowerleg', 'foot', 'toe'); R = np.random.default_rng(3)
def noise(p, k, seed=0):
    r = np.random.default_rng(seed); q = r.normal(0, 1, (18, 3)) * k * np.linspace(.6, 2.2, 18)[:, None]; return (np.sin(np.asarray(p) @ q.T + r.random(18) * 6.28) / np.linspace(1, 2.6, 18)).sum(-1) / 4.2
def smoothstep(a, b, x): t = np.clip((np.asarray(x) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def subdiv(v, F, *A, n=1):
    """rounder: every square into four; what else the points carry goes along"""
    for _ in range(n):
        E, nv, G = {}, list(v), []; X = [list(a) for a in A]; EF = {}
        for f in F:
            for a, b in zip(f, f[1:] + f[:1]): EF.setdefault((min(a, b), max(a, b)), []).append(f)
        C = {}; v = np.asarray(v)
        for k, f in enumerate(F): C[f] = len(nv); nv.append(v[list(f)].mean(0)); [x.append(np.mean([a[i] for i in f], 0)) for x, a in zip(X, A)]
        for e, L in EF.items(): E[e] = len(nv); m = (v[e[0]] + v[e[1]]) / 2; nv.append(m if len(L) < 2 else (v[e[0]] + v[e[1]] + nv[C[L[0]]] + nv[C[L[1]]]) / 4); [x.append((a[e[0]] + a[e[1]]) / 2) for x, a in zip(X, A)]
        nb = [[] for _ in v]; ed = [[] for _ in v]
        for f in F:
            for i in f: nb[i].append(C[f])
        for (a, b), L in EF.items():
            m = (v[a] + v[b]) / 2
            for i in (a, b): ed[i].append((m, len(L) < 2))
        for i in range(len(v)):
            if not ed[i]: continue
            q = [m for m, o in ed[i] if o]
            if q: nv[i] = v[i] * .75 + np.mean(q, 0) * .25
            else: n_ = len(ed[i]); nv[i] = (np.mean([nv[c] for c in nb[i]], 0) + 2 * np.mean([m for m, _ in ed[i]], 0) + (n_ - 3) * v[i]) / n_
        for f in F:
            m = len(f)
            for j in range(m): a, b, c = f[j - 1], f[j], f[(j + 1) % m]; G.append((E[(min(a, b), max(a, b))], b, E[(min(b, c), max(b, c))], C[f]))
        v, F, A = np.array(nv), G, [np.array(x) for x in X]
    return (v, F, *A)
def ease_(v, F, w, n=8, k=.5):
    """creases that ran into each other under the arms and in the elbows, let out a little"""
    a = np.clip(1.2 - 2.4 * np.abs(dom(w, 'upperarm', 'clavicle', 'shoulder') - .5), 0, 1); a = .30 + .70 * a; E = {(min(p, q), max(p, q)) for f in F for p, q in zip(f, f[1:] + f[:1])}; E = np.array(list(E)); c = np.bincount(E.ravel(), minlength=len(v)); 
    for _ in range(n):
        m = np.zeros_like(v); np.add.at(m, E[:, 0], v[E[:, 1]]); np.add.at(m, E[:, 1], v[E[:, 0]]); d = m / c[:, None] - v; v = v + d * (k * a * (c > 3))[:, None]
    return v
def tube(P, r, n=8, up=(0, 0, 1), cap=True, flat=None):
    P = np.asarray(P, float); m = len(P); rr = np.broadcast_to(r, m); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12; X = np.cross(T[0], up); X /= np.linalg.norm(X) + 1e-9; v = []
    for i in range(m): X = X - T[i] * (X @ T[i]); X /= np.linalg.norm(X) + 1e-9; Y = np.cross(T[i], X); a = np.arange(n) / n * 2 * pi; v.append(P[i] + rr[i] * (np.cos(a)[:, None] * X + np.sin(a)[:, None] * Y * (flat or 1)))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]
    if cap: F += [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))]
    return np.concatenate(v), F
def box(a, b): x0, y0, z0 = a; x1, y1, z1 = b; v = np.array([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], float); return v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
BODY = [(tuple(f), t) for f, t in faces('body')]; HEADI = [i for i, b in enumerate(BONES) if any(b.startswith(n) for n in ('head', 'neck02', 'neck03', 'jaw', 'levator', 'oculi', 'orbicularis', 'oris', 'risorius', 'special', 'temporalis', 'tongue', 'eye'))]; NECKI = [BI['neck01']]; HANDI = {q: [i for i, b in enumerate(BONES) if b.endswith(q) and b.startswith(('wrist', 'finger', 'metacarpal'))] for q in 'LR'}; FOREI = {q: [BI[f'lowerarm02.{q}']] for q in 'LR'}
Z_ = V(0, 0, 1)
def nohands(v, F, w):   # a hand in a pocket doesn't push the coat about
    d = w[:, [BI[b] for b in BONES if b.startswith(('wrist', 'finger', 'metacarpal'))]].sum(1) > .35; return v, [f for f in F if not d[list(f)].all()], w
class Person:
    def __init__(s, name, body={}, pose=None, skin=(.60, .36, .25), eye=(.10, .16, .20), seed=1, fine=1):
        s.name, s.B, s.parts, s.r, s.fine = name, Body(**body), [], np.random.default_rng(seed), fine; s.P = Pose(s.B); pose and pose(s.P); s.tone = np.array(skin); s.iris = np.array(eye); B = s.B; s.J = B.J; s.lay = {}; s.tv, s.tw = B.v[TI], W[TI]; s.hide = []; s.hipz, s.waist, s.knee, s.neck = B.J['upperleg01.L'][2], B.J['spine04'][2], B.J['lowerleg01.L'][2], B.J['neck01'][2]; s.G = {}
        s.HC = (B.J['eye.L'] + B.J['eye.R']) / 2; h = s.body_faces('head'); hv = B.v[np.unique([i for f in h for i in f])]; s.top = hv[:, 2].max(); s.hc = V(0, (hv[hv[:, 2] > s.HC[2]][:, 1].max() + hv[hv[:, 2] > s.HC[2]][:, 1].min()) / 2, s.HC[2] + .02); s.hv = hv
    def body_faces(s, what):
        out = []
        for f, t in BODY:
            w = W[list(f)].mean(0); hd = w[HEADI].sum() > .5; hn = {q: w[HANDI[q]].sum() > .5 for q in 'LR'}
            if what == 'head' and (hd or w[NECKI].sum() > .4): out.append(f)
            elif what in ('hand.L', 'hand.R') and (hn[what[-1]] or w[FOREI[what[-1]]].sum() > .55 or s.bare and w[[BI[f'lowerarm01.{what[-1]}'], BI[f'lowerarm02.{what[-1]}'], BI[f'upperarm02.{what[-1]}']]].sum() > .5): out.append(f)
        return out
    def add(s, v, F, kind, col, w=None, o=None, posed=False, name='', n=None):
        """v in the rest pose unless posed; w: bones per point, a bone's name, or None (from the nearest skin)"""
        v = np.asarray(v, float); F = [tuple(map(int, f)) for f in F]; o = v if o is None else np.asarray(o, float)
        if w is None: w = near(o, s.tv, s.tw)
        elif isinstance(w, str): q = np.zeros((len(v), len(BONES)), np.float32); q[:, BI[w]] = 1; w = q
        p = v if posed else s.P.skin(v, w); c = np.asarray(col, float); c = np.repeat(c[None], len(v), 0) if c.ndim == 1 else c; s.parts.append(dict(v=p, F=F, o=o, kind=KIND[kind], col=np.clip(c, 0, 1), w=w, name=name, n=normals(p, F) if n is None else n)); return s
    # ---------------------------------------------------------------- skin
    def flesh(s, hands='LR', beard=0., old=0., brow=(.05, .035, .025), lips=1., blush=1.):
        B = s.B; F = s.body_faces('head'); v, F, w, I = used(B.v, F, W); src = I
        def mag(n):
            m = np.zeros(NV)
            for r in ('caucasian',):
                t = target(f'expression/units/{r}/{n}'); m[t[0]] = np.linalg.norm(t[1], axis=1)
            return (m / m.max())[src][:, None]
        lip = np.clip(mag('mouth-eversion') * 1.6 - .25, 0, 1); br = np.clip(np.maximum(mag('eyebrows-left-up'), mag('eyebrows-right-up')) * 1.9 - .85, 0, 1); 
        if s.fine: v, F, w, lip, br, tag = subdiv(v, F, w, lip, br, I.astype(float)[:, None], n=s.fine)
        e = s.HC; q = v - e; ax = np.abs(q[:, 0]); c = np.repeat(s.tone[None], len(v), 0); no = noise(v, 90, 4)[:, None]; c = c * (1 + .045 * no); red = lambda p, r: np.exp(-((np.column_stack([ax, v[:, 1:]]) - p) ** 2).sum(1) / r ** 2)[:, None]; nose = s.hv[np.argmax(s.hv[:, 1])]
        k = blush * (red(V(.045, nose[1] - .035, e[2] - .038), .026) * .55 + red(nose, .016) * .5 + red(V(.082, e[1] - .10, e[2] - .02), .032) * .6 + red(V(0, nose[1] - .02, e[2] - .115), .014) * .2); c = c * (1 + k * np.array([.10, -.34, -.30])); c = c * (1 - lip * lips * np.array([.10, .42, .34]))
        sk = np.exp(-(((ax - np.abs(s.J['eye.L'][0])) / .021) ** 2 + ((q[:, 2] + .004) / .013) ** 2)) * (q[:, 1] > -.02); c = c * (1 - .30 * sk[:, None] * np.array([.7, 1., .9])); ld = np.exp(-((np.linalg.norm(np.column_stack([ax - abs(s.J['eye.L'][0]), q[:, 2] * 1.0]) , axis=1) - .0155) / .0022) ** 2) * (q[:, 2] > -.001) * (q[:, 1] > .002); c = c * (1 - .0 * ld[:, None])
        if beard: z = q[:, 2]; m = smoothstep(-.040, -.058, z) * smoothstep(-.165, -.135, z) * smoothstep(-.095, -.05, q[:, 1]); m = np.maximum(m, smoothstep(.030, .048, ax) * smoothstep(.0, -.03, z) * smoothstep(-.10, -.085, q[:, 1]) * smoothstep(-.06, -.075, q[:, 1]) * .8)[:, None] * (1 - lip); m = m * (.85 + .3 * noise(v, 200, 7)[:, None]); c = c * (1 - beard * np.clip(m, 0, 1) * np.array([.62, .55, .48]))
        hl = s.scalp(v)[:, None]; c = c * (1 - .72 * hl * s.hairy) + np.array(s.hairc) * .55 * hl * s.hairy if hasattr(s, 'hairy') else c
        t = np.clip((ax - .014) / .040, 0, 1); bz = s.browz + .0055 * np.sin(np.clip(t * 1.12, 0, 1) * pi * .72) - .0045 * np.maximum(t - .6, 0) * 2.5; th = .0058 * (1 - .62 * t) * s.browk; bm = (smoothstep(1.35, .55, np.abs(q[:, 2] - bz) / th) * smoothstep(.0115, .0155, ax) * smoothstep(.0565, .049, ax) * (q[:, 1] > -.02))[:, None] * (.80 + .35 * noise(v * V(3, 1, 1), 420, 9)[:, None]); bm = np.clip(bm, 0, .88); c = c * (1 - bm) + np.array(brow) * bm; s.brow = bm
        n = normals(v, F); v = v + n * (.00022 * noise(v, 330, 12)[:, None] + old * .0011 * np.minimum(noise(v * V(1, 1, 3.2), 95, 13), 0)[:, None])
        s.add(v, F, 'skin', c, w, name='head')
        for q_ in hands:
            F = s.body_faces('hand.' + q_); v, F, w, I = used(B.v, F, W); v, F, w = subdiv(v, F, w, n=1) if s.fine else (v, F, w); kn = np.zeros(len(v))
            for f in range(1, 6): kn += np.exp(-((v - B.J[f'finger{f}-{1 if f > 1 else 2}.{q_}']) ** 2).sum(1) / .012 ** 2) + .7 * np.exp(-((v - B.JT[f'finger{f}-3.{q_}']) ** 2).sum(1) / .010 ** 2)
            s.add(v, F, 'skin', s.tone * (1 + .08 * noise(v, 70, 5)[:, None]) * (1 + np.clip(kn, 0, 1)[:, None] * np.array([.06, -.20, -.16])), w, name='hand' + q_)
        for q_, g in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')):
            v, F, w, I = used(B.v, [f for f, t in faces(g)], W); v, F, w = subdiv(v, F, w, n=1); c0 = v.mean(0); f = v - c0; r = np.linalg.norm(f, axis=1); d = np.arccos(np.clip(f[:, 1] / r, -1, 1)); a = r.max(); ir = smoothstep(.50, .44, d)[:, None]; pu = smoothstep(.22, .17, d)[:, None]; lim = np.exp(-((d - .47) / .05) ** 2)[:, None]; c = np.array([.62, .57, .53]) * (1 - .25 * smoothstep(.6, 1.2, d)[:, None] * np.array([0, 1, 1])); c = c * (1 - ir) + s.iris * (1 + .6 * noise(v, 700, 3)[:, None]) * ir; c = c * (1 - lim * .6); c = c * (1 - pu) + .004 * pu; s.add(v, F, 'eye', c, 'eye.' + q_, name='eye')
        return s
    def scalp(s, v, out=0.):
        """1 where hair grows (the line over the forehead, round the ears, down to the nape)"""
        q = v - s.HC; y = v[:, 1] - s.hc[1]; a = np.degrees(np.arctan2(np.abs(q[:, 0]), y)); h = np.interp(a, [0, 22, 38, 52, 64, 78, 92, 112, 135, 180], [.070, .068, .056, .040, .012, -.018, .008, -.012, -.050, -.062]) + s.line; return smoothstep(-.006, .008, q[:, 2] - h) * (np.abs(q[:, 0]) < .098 + 0 * a)
    hairy, hairc, line, browz, browk = 1., (.05, .035, .025), 0., .0215, 1.; hat = None; bare = False; scalpcut = None
    def grow(s, col, line=0., hairy=1.): s.hairc, s.line, s.hairy = np.array(col), line, hairy; return s
    def hair(s, thick=.014, long_=.05, n=700, part=.03, wave=.3, curl=0., back=1., wd=.0046, below=None, kind='hair'):
        """short: a soft cap with a few hundred locks over it, combed from the parting"""
        F = s.body_faces('head'); v, F, w, I = used(s.B.v, F, W); v, F, w = subdiv(v, F, w, n=1); g = s.scalp(v); k = g > .25; k = k & (v[:, 2] < s.hat(v) + .012) if s.hat else k; F = [f for f in F if all(k[i] for i in f)]; v, F, w, g, I = used(v, F, w, g); thick = thick * .55 if s.hat else thick; g = g * smoothstep(s.scalpcut + .012, s.scalpcut - .008, v[:, 2] - s.HC[2]) if s.scalpcut else g; k = g > .2; F = [f for f in F if all(k[i] for i in f)]; v, F, w, g, I = used(v, F, w, g); n_ = normals(v, F); T = thick * smoothstep(.2, 1., g) * (.75 + .25 * smoothstep(-.02, .06, v[:, 2] - s.HC[2])); v1 = v + n_ * (T * (1 + .22 * noise(v * V(1, .4, 1), 55, 21)) + .0012 - .0036 * (1 - smoothstep(.22, .50, g)))[:, None]; c = s.hairc * (1 + .5 * noise(v * V(1, .3, 1), 90, 22)[:, None]) * .8; s.add(v1, F, kind, c, w, name='hair')
        if not n: return s
       
        tri_ = np.array([f[:3] for f in F]); ar = np.linalg.norm(np.cross(v1[tri_[:, 1]] - v1[tri_[:, 0]], v1[tri_[:, 2]] - v1[tri_[:, 0]]), axis=1); pick = s.r.choice(len(F), n, p=ar / ar.sum()); LV, LF, LW, LC = [], [], [], []; T_ = BVHTree.FromPolygons([Vector(p) for p in v1], F)
        for f in pick:
            u = s.r.dirichlet((1, 1, 1)); f = F[f]; p = u @ v1[list(f[:3])]; m = u @ n_[list(f[:3])]; wt = u @ w[list(f[:3])]; q = p - s.hc; side = 1 if q[0] > part else -1; tp = smoothstep(.02, .095, q[2]); fr = smoothstep(-.02, .07, q[1]); wv = noise((p * 14)[None], 1., 3)[0] * .5
            aim = lambda x: (lambda q, tp, fr: V(side * (.95 * tp + .10), (-.75 * back * tp - .30 * back * (1 - tp) * fr - .10) + .25 * wv, -.30 - 1.1 * (1 - tp)))(x - s.hc, smoothstep(.02, .095, x[2] - s.hc[2]), smoothstep(-.02, .07, x[1] - s.hc[1])); l = long_ * s.r.uniform(.7, 1.25); S = 5; P = [p - m * .002]; ph = s.r.random() * 6.28; lf = s.r.uniform(.0006, .0040)
            for i in range(S):
                d = aim(P[-1]); d = d - m * (d @ m); d /= np.linalg.norm(d) + 1e-9; d = d + np.cross(d, m) * (curl * math.sin(i * 1.3 + ph) + .10 * wv); x = P[-1] + d * l / S; h = T_.find_nearest(Vector(x)); y, m = np.array(h[0]), np.array(h[1]); free = (x - y) @ m; P.append(y + m * (lf * (.4 + .6 * (i + 1) / S)) if free < .010 else x)
            if s.hat and max(y[2] - s.hat(y) for y in P) > .006: continue
            x = np.cross(d, m); x /= np.linalg.norm(x) + 1e-9; b = len(LV); cc = s.hairc * s.r.uniform(.6, 1.45)
            for i, y in enumerate(P): t = i / S; hw = wd * (1 - .72 * t); LV += [y - x * hw, y + m * hw * .35, y + x * hw]; LW += [wt] * 3; LC += [cc * (.7 + .5 * t)] * 3
            for i in range(S): a = b + i * 3; LF += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        s.add(LV, LF, 'hair', np.array(LC), np.array(LW), name='locks'); return s
    def fall(s, over, n=260, long_=.34, wd=.0075, col=None, spread=(95, 180)):
        """long hair from under a hat: locks that hang down over what is worn"""
        LV, LF, LC = [], [], []; hp = s.P.skin(np.array([s.HC, s.hc]), np.repeat(W[13380 - 1:13380] * 0 + (np.arange(len(BONES)) == BI['head']), 2, 0).astype(np.float32)); G = s.P.G[BI['head']]; T = [BVHTree.FromPolygons([Vector(p) for p in q['v']], q['F']) for q in over]
        for _ in range(n):
            a = math.radians(s.r.uniform(*spread)) * (1 if s.r.random() < .5 else -1); r = V(math.sin(a) * .083, math.cos(a) * .098, 0); p = s.hc + r + V(0, 0, s.r.uniform(-.045, .01)); P = [p]; l = long_ * s.r.uniform(.75, 1.08); S = 9; p = hp[1] + G @ (p - s.hc); P = [p]; d = G @ V(r[0] * 1.2, r[1] * 1.2, -.6); d /= np.linalg.norm(d); ph = s.r.random() * 6.28; lift = s.r.uniform(.006, .018)
            for i in range(S):
                d = d + V(0, 0, -.55) + s.r.normal(0, .05, 3); d /= np.linalg.norm(d); x = P[-1] + d * l / S; x = x + V(math.sin(i * .9 + ph), math.cos(i * .8 + ph), 0) * .0022
                for t in T:
                    h = t.find_nearest(Vector(x), .12)
                    if h[0] is not None and (Vector(x) - h[0]).dot(h[1]) < lift: x = np.array(h[0]) + np.array(h[1]) * lift
                d = x - P[-1]; d /= np.linalg.norm(d) + 1e-9; P.append(x)
            m = P[0] - hp[1]; m[2] = 0; m /= np.linalg.norm(m); b = len(LV); cc = (s.hairc if col is None else np.array(col)) * s.r.uniform(.55, 1.6)
            for i, y in enumerate(P): t = i / S; x = np.cross(V(0, 0, 1), m); hw = wd * (1 - .75 * t ** 2); LV += [y - x * hw, y + m * hw * .3, y + x * hw]; LC += [cc * (.75 + .35 * t)] * 3
            for i in range(S): a = b + i * 3; LF += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        LV = np.array(LV); w = np.zeros((len(LV), len(BONES)), np.float32); k = np.tile(np.repeat(smoothstep(.2, .7, np.arange(S + 1) / S), 3), n); w[:, BI['head']] = 1 - k; w[:, BI['spine01']] = k; s.add(LV, LF, 'hair', np.array(LC), w, posed=True, name='fall'); return s
    # ---------------------------------------------------------------- clothes that are hung
    def lp(s, q): return [s.J[f'upperleg01.{q}'], s.J[f'lowerleg01.{q}'], s.J[f'foot.{q}']]
    def ap(s, q): return [s.J[f'upperarm01.{q}'], s.J[f'lowerarm01.{q}'], s.J[f'wrist.{q}']]
    def trousers(s, col, kind='denim', wide=(.088, .084, .072, .076), length=.0, size=.0165, ease=.008):
        def fit(v, n, w):
            v = v + n * ease
            for q in 'LR': v = limbs(v, w, s.B, [f'upperleg0{i}.{q}' for i in (1, 2)] + [f'lowerleg0{i}.{q}' for i in (1, 2)] + [f'foot.{q}'], s.lp(q), lambda t: np.interp(t, [0, .3, .5, 1], wide), .009)
            return v
        an = s.J['foot.L'][2] - .035 + length; v, F = sheet([suit(s.B, fit)], size); w = near(v, s.tv, s.tw); k = dom(w, *ARM) < .5; v, F, I = used(v, [f for f in F if all(k[i] for i in f)]); v, F = slice_(v, F, (0, 0, an), (0, 0, -1)); v, F = slice_(v, F, (0, 0, s.waist + .03), (0, 0, 1)); s.G['trousers'] = dict(v=v, F=F, w=near(v, s.tv, s.tw), pin=np.clip((v[:, 2] - (s.waist - .01)) / .03, 0, 1), kind=kind, col=np.array(col), look=kind); return s
    def coat(s, col, kind='wool', look=None, hem=None, ease=.018, sleeve=(.084, .079, .070, .053), arm_ease=.014, flare=.08, collar=.03, cuff=.012, size=.0185, name='coat', tail=.028, waist=0., mat=None, self_=False, pin=.03, rolled=False, gap=.013):
        """everything with sleeves: hem says how far down it goes"""
        hem = s.knee + .10 if hem is None else hem
        def fit(v, n, w):
            v = v + n * ease
            for q in 'LR': v = limbs(v, w, s.B, [f'upperarm0{i}.{q}' for i in (1, 2)] + [f'lowerarm0{i}.{q}' for i in (1, 2)] + [f'wrist.{q}'], s.ap(q), lambda t: np.interp(t, [0, .3, .5, 1], sleeve), arm_ease)
            return v
        tk = s.tv[dom(s.tw, *ARM) < .3]; ch = s.J['spine01'][2]; P = [suit(s.B, fit)]; g0 = girth(tk, s.hipz + .02, .06, tail + .004); Q = []
        for z in np.linspace(hem - .06, ch - .05, 16):
            if z > s.hipz: q = girth(tk, z, .05, tail); c = q[:, :2].mean(0); q[:, :2] = c + (q[:, :2] - c) * (1 - waist * math.exp(-((z - s.waist) / .09) ** 2))
            else: q = np.column_stack([g0[:, :2] * (1 + flare * (s.hipz - z) / .4), np.full(len(g0), z)])
            Q.append(q)
        v, F = sheet(P + [loft(Q)], size, 3); nk = s.neck + collar; v, F = slice_(v, F, (0, 0, hem), (0, 0, -1), lambda p: abs(p[0]) < .30); a_ = s.J['neck02'] - s.J['neck01']; v, F = slice_(v, F, s.J['neck01'] + a_ / np.linalg.norm(a_) * collar, a_, lambda p: p[2] > s.neck - .03)
        for q in 'LR': a, b = s.ap(q)[1:]; d = (b - a) / np.linalg.norm(b - a); sd = np.sign(b[0]); v, F = slice_(v, F, (a + d * .035 if rolled else b + d * cuff), d, lambda p: p[0] * sd > .28)
        w = near(v, s.tv, s.tw); s.G[name] = dict(v=v, F=F, w=w, pin=np.clip(((v - s.J['neck01']) @ (a_ / np.linalg.norm(a_)) + .012) / .02, 0, 1), kind=kind, col=np.array(col), look=look or kind, hem=hem, self=self_, gap=gap); return s
    def hang(s, move=34, rest=30, colliders=(), pockets=False):
        import hashlib, os; G = s.G; h = hashlib.sha1(); [h.update(np.round(np.asarray(x, float), 6).tobytes()) for x in (s.P.R, s.P.shift, s.B.v[::37], move, rest)]; [(h.update(np.round(p['v'], 6).tobytes()), h.update(np.round(p['pin'], 4).tobytes()), h.update((p['kind'] + str(CLOTH[p['kind']]) + str(p.get('self')) + str(p.get('gap', ''))).encode())) for p in G.values()]; [h.update(np.round(c[0], 5).tobytes()) for c in colliders]; pockets and h.update(b'pockets'); f = f'out/hang-{h.hexdigest()[:16]}.npz'
        if os.path.exists(f): r = dict(np.load(f))
        else: r = hang(s.P, {k: {x: p[x] for x in ('v', 'F', 'w', 'pin', 'kind', 'gap') if x in p} | dict(self=p.get('self', False)) for k, p in G.items()}, body=nohands(*used(s.B.v, TF)[:2], W[TI]) if pockets else (*used(s.B.v, TF)[:2], W[TI]), move=move, rest=rest, colliders=colliders); np.savez(f, **r)
        for k, p in G.items(): r[k] = ease_(r[k], p['F'], p['w']); p['on'] = On(p['v'], p['F'], r[k]); p['r'] = r[k]
        if 'trousers' in G and 'coat' in G: s.under()
        return s
    def under(s, a='trousers', b='coat', k=.007):
        p, q = s.G[a], s.G[b]; T_ = BVHTree.FromPolygons([Vector(x) for x in q['r']], q['F']); N = normals(q['r'], q['F']); z = q['r'][:, 2].min(); v = p['r'].copy()
        for i, x in enumerate(v):
            if x[2] < z + .004: continue
            h = T_.find_nearest(Vector(x), .09)
            if h[0] is None: continue
            f = q['F'][h[2]]; n = N[list(f)].mean(0); d = (x - np.array(h[0])) @ n
            if d > -k: v[i] = x - n * (d + k)
        p['r'] = v; p['on'] = On(p['v'], p['F'], v); return s
    def cinch(s, name='coat', k=.8, r=.040, long_=.10):
        """the end of a sleeve drawn in round the wrist, as an elastic or a tailor would, so that nobody looks up into it"""
        p = s.G[name]; v = p['r'].copy()
        for q in 'LR':
            a, b = s.P.at('lowerarm01.' + q), s.P.at('wrist.' + q); L = np.linalg.norm(b - a); d = (b - a) / L; mine = (dom(p['w'], *ARM) > .5) & (np.sign(p['v'][:, 0]) == np.sign(s.J['wrist.' + q][0])); e = v - a; t = e @ d; x = e - t[:, None] * d; l = np.linalg.norm(x, axis=1); m = mine & (t > L - long_ - .03) & (l < .16)
            if not m.any(): continue
            to = np.minimum(l, r * (1 + .22 * (l / max(np.median(l[m]), 1e-3) - 1))); g = k * smoothstep(L - long_, L - .012, t) * m; v = v + x * ((to / np.maximum(l, 1e-6) - 1) * g)[:, None]
        p['r'] = v; p['on'] = On(p['v'], p['F'], v); return s
    def skirt(s, name='coat', follow=.62):
        """below the hip a coat goes with both legs at once, softly from one to the other: it has no legs of its own"""
        p = s.G[name]; w, o = p['w'].copy(), p['v']; I = [i for i, b in enumerate(BONES) if b.startswith(LEG)]; T = w[:, I].sum(1); low = smoothstep(s.hipz + .06, s.hipz - .10, o[:, 2]) * (dom(w, *ARM) < .3); sd = np.sign(s.J['upperleg01.L'][0]); f = smoothstep(-.17, .17, o[:, 0] * sd); n = np.zeros_like(w); g = follow * smoothstep(s.hipz + .06, s.hipz - .22, o[:, 2]); n[:, BI['upperleg01.L']] = g * f; n[:, BI['upperleg01.R']] = g * (1 - f); n[:, BI['root']] = 1 - g; p['w'] = (w * (1 - low[:, None]) + n * low[:, None]).astype(np.float32); return s
    def shirt(s, name='coat', col=(.6, .57, .5), kind='cotton', up=.034, down=.046, out=.013, gap=13, inn=.004, n=84, sink=.022, z=0.):
        """a shirt's collar, grown out of the edge of the neck itself: it cannot stand off it anywhere"""
        p = s.G[name]; F = p['F']; c_ = {}; [c_.__setitem__((min(a, b), max(a, b)), c_.get((min(a, b), max(a, b)), 0) + 1) for f in F for a, b in zip(f, f[1:] + f[:1])] if isinstance(F[0], tuple) else [c_.__setitem__((min(a, b), max(a, b)), c_.get((min(a, b), max(a, b)), 0) + 1) for f in map(tuple, F) for a, b in zip(f, f[1:] + f[:1])]; nb = {}
        for (a, b), k in c_.items():
            if k == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
        J = s.J['neck01']; I = np.array([i for i in nb if np.linalg.norm(p['v'][i] - J) < .22 and abs(p['v'][i][0]) < .16]); a0 = np.arctan2(p['v'][I][:, 0], p['v'][I][:, 1] - J[1]); A = np.radians(np.linspace(gap, 360 - gap, n)); A = np.where(A > pi, A - 2 * pi, A)
        def ring(X):   # the edge, smoothed, asked at every angle
            k = np.exp(-((A[:, None] - a0[None] + pi) % (2 * pi) - pi) ** 2 / (2 * .10 ** 2)); return k @ X / k.sum(1, keepdims=True)
        R0, R1, wt = ring(p['v'][I]), ring(p['r'][I]), ring(p['w'][I]); V0, V1, W0 = [], [], []; fr = np.cos(A); pt = 1 + .55 * np.clip((fr - .55) / .45, 0, 1); u0 = s.J['neck02'] - J; u0 /= np.linalg.norm(u0); u1 = s.P.at('neck02') - s.P.at('neck01'); u1 /= np.linalg.norm(u1); uz = V(0, 0, 1)
        prof = [(-inn - .006, -sink, 0), (-inn, .0, 0), (-inn - .006, up * .55, 0), (-inn - .009, up, 0), (-inn - .006, up + .004, 0), (-inn + .001, up + .002, 0), (out * .55, up - down * .45, 1), (out, up - down, 1), (out - .002, up - down - .002, 1), (out * .35, up - down * .5, 1)]
        for R, u, V_ in ((R0, u0, V0), (R1, u1, V1)):
            c = R.mean(0); d = R - c; d -= (d @ u)[:, None] * u; d /= np.linalg.norm(d, axis=1, keepdims=True)
            for o_, h, tip in prof: hh = np.where(tip, up - (up - h) * pt, h); V_.append(R + d * (o_ + (tip * .010 * np.clip((fr - .5) * 2, 0, 1))[:, None] if isinstance(o_, np.ndarray) else o_) + u * (hh + z)[:, None])
        m = len(prof); F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)]; o, v = np.concatenate(V0), np.concatenate(V1); pass
        T_ = BVHTree.FromPolygons([Vector(x) for x in p['r']], p['F'])   # the leaf comes to lie on the shirt, all the way round
        for r_, up_ in ((6, .0075), (7, .0045), (8, .0022), (9, .0050)):
            G_ = np.arange(r_ * n, r_ * n + n); D = np.zeros((n, 3))
            for i, j in enumerate(G_):
                h = T_.find_nearest(Vector(v[j]), .08)
                if h[0] is not None and r_ != 6 or h[0] is not None and (v[j] - np.array(h[0])) @ np.array(h[1]) < up_: nn_ = np.array(h[1]) * (1 if np.array(h[1]) @ (v[j] - s.P.at('spine01')) > 0 else -1); D[i] = np.array(h[0]) + nn_ * up_ - v[j]
            for _ in range(5): D[1:-1] = (D[:-2] + D[1:-1] * 2 + D[2:]) / 4
            v[G_] += D
        k = slice(n * 2, n * 4); nn = normals(v, F); c = v[k].mean(0); F = F if ((v[k] - c) * nn[k]).sum() < 0 else [f[::-1] for f in F]; s.add(v, F, kind, np.array(col), np.tile(wt, (m, 1)), o=o, posed=True, name='shirt'); return s
    def zip_(s, name, z0, z1, x=0., col=(.018, .018, .02), steel=(.46, .43, .36)):
        """a tape and two rows of teeth that bite into each other, a slider at the top"""
        p = s.G[name]; s.patch(name, lambda a, b: (x + .013 * (a - .5) * 2, z0 + (z1 - z0) * b), 4, 60, col, 'cotton', up=.0125); t = s.parts[-1]; P = t['v'].reshape(5, 61, 3)[2]; N = t['n'].reshape(5, 61, 3)[2]; Wt = t['w'].reshape(5, 61, -1)[2]; O = t['o'].reshape(5, 61, 3)[2]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = np.arange(.004, l[-1] - .004, .0042); at = lambda X: np.stack([np.interp(q, l, X[:, i]) for i in range(X.shape[1])], 1); P_, N_, W_, O_ = at(P), at(N), at(Wt), at(O); N_ = N_ * (1 if N_.mean(0) @ (P_.mean(0) - s.P.at('spine02')) > 0 else -1); T_ = np.gradient(P_, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); LV, LF, LW, LO = [], [], [], []
        def block(c, X, Y_, Z_, w, o): b = len(LV); bv, bf = box((-1, -1, 0), (1, 1, 1)); LV.extend(c + X * a[0] + Y_ * a[1] + Z_ * a[2] for a in bv); LF.extend(tuple(i + b for i in f) for f in bf[1:]); LW.extend([w] * 8); LO.extend([o] * 8)
        for i in range(len(q)): X_ = np.cross(T_[i], N_[i]); X_ /= np.linalg.norm(X_); sd = 1 if i % 2 else -1; block(P_[i] + X_ * sd * .0016 + N_[i] * .0004, X_ * .0026, T_[i] * .0014, N_[i] * .0020, W_[i], O_[i])
        i = len(q) - 3; X_ = np.cross(T_[i], N_[i]); X_ /= np.linalg.norm(X_); block(P_[i], X_ * .0055, T_[i] * .0075, N_[i] * .0052, W_[i], O_[i]); block(P_[i] - T_[i] * .016, X_ * .0036, T_[i] * .013, N_[i] * .0072, W_[i], O_[i]); v = np.array(LV); nn = normals(v, LF); s.add(v, LF, 'steel', np.array(steel), np.array(LW), o=np.array(LO), posed=True, name='zip'); return s
    def fuzz(s, h=.0065, n=9):
        """hair cropped close: the scalp again and again, a little further out each time; what is drawn of each is only where a hair or a curl goes through it"""
        F = s.body_faces('head'); v, F, w, I = used(s.B.v, F, W); v, F, w = subdiv(v, F, w, n=1); g = s.scalp(v); q = v - s.HC; a = np.degrees(np.arctan2(np.abs(q[:, 0]), v[:, 1] - s.hc[1])); g = np.clip(g, 0, 1); k = g > .02; F = [f for f in F if all(k[i] for i in f)]; v, F, w, g, I = used(v, F, w, g); nn = normals(v, F); d = v - s.hc; d /= np.linalg.norm(d, axis=1, keepdims=True); top = smoothstep(-.03, .07, v[:, 2] - s.HC[2]); hh = h * (.35 + .65 * top) * smoothstep(0, .8, g); LV, LF, m = [], [], len(v)
        for i in range(n): LV.append(v + nn * (hh * (i + .6) / n + .0004)[:, None]); LF += [tuple(j + i * m for j in f) for f in F]
        s.add(np.concatenate(LV), LF, 'fur', np.tile(d * .5 + .5, (n, 1)), np.tile(w, (n, 1)), name='fur', n=np.tile(s.P.skin(v + nn, w) - s.P.skin(v, w), (n, 1))); s.parts[-1]['fur'] = (np.repeat((np.arange(n) + .6) / n, m), np.tile(g, n)); return s
    def sew(s, name, shade=None, seam=(), ribs=None, thick=.004, deep=.022, quilt=0.):
        """the hung sheet with its edges turned in; seam: functions of the rest place giving how far in (m) a line of stitches pulls"""
        p = s.G[name]; v, F, w = p['r'], p['F'], p['w']; o = p['v']; n = normals(v, F); c = np.repeat(p['col'][None], len(v), 0); c = c * (1 + .10 * noise(o, 9, 31)[:, None])
        if quilt: v, F, w, o, c = subdiv(v, F, w, o, c, n=1); n = normals(v, F); arm_ = dom(w, *ARM); t = o[:, 2] / quilt; rr = np.ones(len(v)); L = np.where(arm_ > .5, 0, t); 
        if quilt:
            for q in 'LR': r_, t_, _ = axis_r(o, s.ap(q)); k = (arm_ > .5) & (np.sign(o[:, 0]) == np.sign(s.J[f'wrist.{q}'][0])); l = sum(np.linalg.norm(b - a) for a, b in zip(s.ap(q), s.ap(q)[1:])); L[k] = t_[k] * l / quilt
            pf = np.abs(np.sin(pi * L)) ** .55; v = v + n * ((pf - .6) * .017 * (1 + .25 * noise(o, 38, 33)))[:, None]; c = c * (.62 + .45 * pf[:, None])
        for f in seam: d = f(o); v = v - n * np.asarray(d)[:, None]; c = c * (1 - .35 * np.clip(np.asarray(d) / .003, 0, 1))[:, None]
        if shade is not None: c = c * shade(o)[:, None]
        m = len(v); v, F, src = rim(v, F, deep, thick); s.add(v, F, p['look'], c[src], w[src], o=o[src], posed=True, name=name); s.lay[name] = s.parts[-1]; return s
    # ---------------------------------------------------------------- laid on
    def patch(s, name, f, nu, nv, col, kind=None, up=.004, edge=.35, frm=None, w=None, wave=0.):
        """a piece of cloth sewn on: f(a, b) gives (x, z) seen from the front (frm: another direction)"""
        p = s.G[name]; V0, N0, O0, W0 = [], [], [], []; d = V(0, -1, 0) if frm is None else np.asarray(frm, float)
        for i in range(nu + 1):
            for j in range(nv + 1):
                x, z = f(i / nu, j / nv); o = V(x, 0, z) - d * .8 if frm is None else V(x * -d[1], x * d[0], z) - d * .8; h = p['on'].ray(o, d)
                if h is None: h = p['on'].near(o + d * .65)
                v, n, fc, wt = h; e = min(i, nu - i, j, nv - j); u_ = up * (1 + wave * math.sin(i / nu * 9.4 + 1.3 * math.sin(j / nv * 4))); V0.append(v + n * (u_ if e > 0 else u_ * edge)); O0.append(wt @ p['v'][fc]); W0.append(wt @ p['w'][fc])
        F = [(i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1) for i in range(nu) for j in range(nv)]; v = np.array(V0); n = normals(v, F); m = np.mean([a[1] for a in [p['on'].near(O0[0])]], 0)
        if (n.mean(0) @ m) < 0: F = [q[::-1] for q in F]
        s.add(v, F, kind or p['look'], np.array(col), np.array(W0), o=np.array(O0), posed=True, name=name + '+'); return s
    def button(s, name, x, z, r=.011, col=(.03, .025, .02), kind='plain', frm=None, up=.003):
        p = s.G[name]; d = V(0, -1, 0) if frm is None else np.asarray(frm, float); h = p['on'].ray(V(x, 0, z) - d * .8, d)
        if h is None: return s
        v, n, fc, wt = h; t = np.cross(n, V(0, 0, 1)); t /= np.linalg.norm(t); b = np.cross(n, t); a = np.arange(12) / 12 * 2 * pi; rg = [(r, 0), (r, .003), (r * .82, .0042), (r * .68, .003)]; Q = np.concatenate([v + n * (up + h_) + (np.cos(a)[:, None] * t + np.sin(a)[:, None] * b) * q for q, h_ in rg]); F = [(i * 12 + j, i * 12 + (j + 1) % 12, (i + 1) * 12 + (j + 1) % 12, (i + 1) * 12 + j) for i in range(3) for j in range(12)] + [tuple(range(36, 48))]
        nn = normals(Q, F); F = F if nn[36:].mean(0) @ n > 0 else [f[::-1] for f in F]; s.add(Q, F, kind, col, np.repeat((wt @ p['w'][fc])[None], len(Q), 0), o=Q * 0 + wt @ p['v'][fc], posed=True, name='button'); return s
    def ring(s, prof, z0, ease=0., n=56, gap=0., dz=.02, src=None, lean=0.):
        """something round the neck, the head, the waist: prof [(out, up), ...] over what a tape at z0 measures. gap: open at the front, in degrees either way"""
        g = girth(s.tv if src is None else src, z0, dz, ease, n); c = g[:, :2].mean(0); a = np.arctan2(g[:, 0] - c[0], g[:, 1] - c[1]); o = np.argsort(a); g = g[o]; a = a[o]; V0 = []
        if gap: A = np.radians(np.linspace(gap, 360 - gap, n)); A = np.where(A > pi, A - 2 * pi, A); g = np.column_stack([np.interp(A, a, g[:, 0], period=2 * pi), np.interp(A, a, g[:, 1], period=2 * pi), np.full(n, z0)]); a = A
        d = g[:, :2] - c; l = np.linalg.norm(d, axis=1, keepdims=True); d /= l
        for u, h in prof: V0.append(np.column_stack([g[:, :2] + d * u, np.full(n, z0 + h) + lean * (g[:, 1] - c[1])]))
        m = len(prof); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n if not gap else n - 1)]; return np.concatenate(V0), F
    def out(s, v, F, c=None):   # faces turned outwards from the middle line
        n = normals(v, F); c = v.mean(0) if c is None else c; return F if ((v - c) * n).sum() > 0 else [f[::-1] for f in F]
    # ---------------------------------------------------------------- round the neck, on the head, on the feet
    def fold(s, name='coat', col=None, up=.038, down=.055, out=.030, gap=9, kind=None, ease=.006, z=.012):
        """a collar that stands up at the back and folds over"""
        p = s.G[name]; z = s.neck + z; prof = [(.004, -.012), (.004, up * .5), (.006, up), (.012, up + .005), (.018, up - .002), (.018 + out * .5, up - down * .5), (.018 + out, up - down), (.014 + out, up - down - .003), (.012, up - down * .55)]; v, F = s.ring(prof, z, ease, gap=gap, lean=-.42); F = s.out(v, F, s.J['neck01']); s.add(v, F, kind or p['look'], (p['col'] if col is None else np.array(col)) * .92, name='collar'); return s
    def stand(s, name='coat', col=None, up=.055, r=.010, gap=0, kind=None, ribs=0, ease=.008):
        p = s.G[name]; prof = [(0, -.014), (r * .6, .0), (r, up * .3), (r, up * .75), (r * .6, up), (-r * .2, up + .003), (-r * .6, up * .9), (-r * .5, up * .3)]; v, F = s.ring(prof, s.neck + .008, ease, gap=gap, lean=-.42); F = s.out(v, F, s.J['neck01']); s.add(v, F, kind or p['look'], (p['col'] if col is None else np.array(col)), name='collar'); return s
    def cuffs(s, col, kind='knit', up=.075, over=.010):
        """what shows of the jumper or shirt under a sleeve: it closes the opening round the wrist"""
        for q in 'LR':
            a, b = s.ap(q)[1:]; d = (b - a) / np.linalg.norm(b - a); x = np.cross(d, V(0, 1, 0)); x /= np.linalg.norm(x); y = np.cross(d, x); A = np.arange(28) / 28 * 2 * pi; D = np.cos(A)[:, None] * x + np.sin(A)[:, None] * y; I = np.unique([i for f, t in BODY for i in f]); p = s.B.v[I]; Q = []
            for t, k in ((-up, .009), (-.045, .0075), (-.02, .0055), (over - .004, .0045), (over, .0030), (over - .003, -.0015)): c = b + d * t; m = np.abs((p - c) @ d) < .012; m &= np.linalg.norm(p - c, axis=1) < .07; r = ((p[m] - c) @ D.T).max(0); r = (np.roll(r, 1) + r * 2 + np.roll(r, -1)) / 4 + k + .0012 * (np.arange(28) % 2) * (kind == 'knit'); Q.append(c + D * r[:, None])
            v, F = loft(Q, caps=False) if 'caps' in loft.__code__.co_varnames else (np.concatenate(Q), [(i * 28 + j, i * 28 + (j + 1) % 28, (i + 1) * 28 + (j + 1) % 28, (i + 1) * 28 + j) for i in range(len(Q) - 1) for j in range(28)]); F = s.out(v, F, b - d * .03); s.add(v, F, kind, np.array(col), 'lowerarm02.' + q, name='cuffs')
        return s
    def scarf(s, col, name='coat', high=.040, thick=.013, z=.020, ends=(.30, .22), stripe=None, kind='knit', turns=2, loose=.012):
        """a long piece of knitting wound round twice, its folds going round with it, the ends hanging down in front"""
        n, m = 96, 18; g = girth(s.tv, s.neck + .02, .02, loose + thick, n); c = g[:, :2].mean(0); a = np.arange(n) / n * 2 * pi; d = g[:, :2] - c; l = np.linalg.norm(d, axis=1, keepdims=True); d = d / l; fr = d[:, 1:]   # 1 in front
        for k in range(turns):
            hi = high * (1 - .10 * k); wob = .006 * np.sin(a * 2 + k * 2 + 1) + .003 * np.sin(a * 5 + k); r0 = l[:, 0] * (1 + .03 * fr[:, 0]) + .010 * (turns - 1 - k) + .004 * np.sin(a * 3 + k); zc = s.neck + z + .034 * k - .36 * (g[:, 1] - c[1]) + wob - .012 * np.maximum(fr[:, 0], 0) ** 2 * (1 - k); b = np.arange(m) / m * 2 * pi; V0 = []
            for i in range(n): cs, sn = np.cos(b), np.sin(b); fold = 1 + .20 * np.sin(b * 4 + a[i] * 1.0 + k * 1.7 + .8 * math.sin(a[i] * 2)) + .08 * np.sin(b * 7 - a[i] * 2); x = r0[i] + thick * cs * fold; h = hi * .5 * np.sign(sn) * np.abs(sn) ** .85 * (1 + .06 * math.sin(a[i] * 4 + k)); V0.append(np.column_stack([c[0] + d[i, 0] * (x - .22 * h), c[1] + d[i, 1] * (x - .22 * h), zc[i] + h]))
            v = np.concatenate(V0); F = [(i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j) for i in range(n) for j in range(m)]; q = np.repeat(np.column_stack([c + d * r0[:, None], zc]), m, 0); N = normals(v, F); F = F if ((v - q) * N).sum() > 0 else [f[::-1] for f in F]; cc = np.repeat(np.array(col)[None], len(v), 0) * (1 + .15 * noise(v, 40, 3)[:, None]); cc = np.where((np.repeat(np.sin(a * 9 + k) > .6, m))[:, None], np.array(stripe), cc) if stripe is not None else cc; s.add(v, F, kind, cc, name='scarf')
        for i, l_ in enumerate(ends):
            sd = 1 if i else -1; x0 = .030 * sd - .008; z0 = s.neck - .030; f = lambda p, q, x0=x0, z0=z0, l=l_, i=i, sd=sd: (x0 + (p - .5) * (.075 + .035 * min(1, q * 3)) * (1 + .06 * math.sin(q * 6 + i)) + .022 * sd * q, z0 - l * q); cc = np.array(col) if stripe is None else np.array([stripe if (j > 13 and j % 2) else col for _ in range(11) for j in range(19)], float); s.patch(name, f, 10, 18, cc, kind, up=.012 + .006 * i, edge=.45, wave=.35)
        return s
    def headrings(s, zs, ease, n=48, tilt=0.):
        hv = s.hv; Q = []
        for z in zs: q = girth(hv, z, .012, ease, n); Q.append(q)
        return Q
    def beanie(s, col, slack=.035, cuff=.055, line=.050, kind='knit', ease=.006, back=.030):
        """knitted: snug over the ears, a dome that sags a little towards the back, the edge turned up"""
        e = s.HC[2] + line; n = 64; g = girth(s.hv, e + .022, .016, ease, n, .085); c = g[:, :2].mean(0); d = g[:, :2] - c; H = s.top + .010 + slack - e; Q = []; sl = .20; s.hat = lambda p: e - .004 + sl * (p[..., 1] - c[1])
        def at(h, k, y=0.): return np.column_stack([c + d * k + V(0, y)[:2], e + h + sl * d[:, 1] * np.clip(1 - h / (H * .9), 0, 1)])
        for t in np.linspace(0, 1, 15): h = H * math.sin(t * pi / 2) ** 1.0; k = max(.03, math.cos(t * pi / 2) ** .52); Q.append(at(h, k * (1 + .02 * math.sin(t * pi)), -back * t ** 1.6))
        v = np.concatenate(Q); m = len(Q); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)] + [tuple(range((m - 1) * n, m * n))]; F = s.out(v, F, V(0, c[1], e + .04)); h = v[:, 2] - e; f = np.clip((h - .04) / .06, 0, 1); a = np.arctan2(v[:, 0], v[:, 1] - c[1]); v = v + normals(v, F) * (f * (.0045 * noise(v * V(1, 1, 2.2), 30, 41) + .0025 * noise(v, 75, 42)) + .0010 * np.sin(a * 60))[:, None]; v = v + (normals(v, F) * (.0007 * np.tile(np.arange(n) % 2 * 2 - 1, m))[:, None]); s.add(v, F, kind, np.array(col) * (1 + .12 * noise(v, 30, 2)[:, None]), 'head', name='beanie')
        if cuff:
            Q = []
            for u, h in ((.000, .002), (.0035, -.004), (.0085, -.004), (.0115, .004), (.0120, cuff * .35), (.0115, cuff * .7), (.0095, cuff - .004), (.006, cuff), (.0015, cuff - .004)): r = 1 + u / .085; Q.append(at(h, r * (1 + .012 * h / cuff)))
            v = np.concatenate(Q); m = len(Q); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; F = s.out(v, F, V(0, c[1], e + .03)); v = v + normals(v, F) * (.0009 * np.tile(np.arange(n) % 2 * 2 - 1, m) + .0016 * noise(v, 28, 5))[:, None]; s.add(v, F, kind, np.array(col) * .93, 'head', name='cuff')
        return s
    def flatcap(s, col, kind='wool', line=.050):
        e = s.HC[2] + line; g = girth(s.hv, e, .012, .006, 48); c = g[:, :2].mean(0); d = g[:, :2] - c; Q = []
        s.hat = lambda p, e=e, c=c: e + .10 * (p[..., 1] - c[1]) - .25 * np.maximum(p[..., 1] - c[1], 0) * .2
        for z, k, f in ((0, 1., 0), (.018, 1.03, .004), (.036, 1.10, .016), (.050, 1.12, .022), (.066, 1.02, .020), (.080, .78, .014), (.089, .42, .006), (.092, .04, 0)): Q.append(np.column_stack([c + d * k + V(0, f)[:2], e + z + .10 * d[:, 1] * (1 if z < .04 else .4) - .25 * np.maximum(d[:, 1], 0) * min(1, z / .05)]))
        F = [(i * 48 + j, i * 48 + (j + 1) % 48, (i + 1) * 48 + (j + 1) % 48, (i + 1) * 48 + j) for i in range(7) for j in range(48)] + [tuple(range(7 * 48, 8 * 48))]; v = np.concatenate(Q); v = v + normals(v, F) * (.003 * noise(v, 40, 6))[:, None]; F = s.out(v, F, V(0, c[1], e + .03)); v, F = subdiv(v, F, n=1); s.add(v, F, kind, np.array(col) * (1 + .12 * noise(v, 60, 8)[:, None]), 'head', name='cap')
        n = 22; A = np.linspace(-62, 62, n); V0 = []   # the peak
        for u, h in ((-.004, .004), (.018, .004), (.038, -.004), (.050, -.012), (.052, -.016), (.048, -.017), (.036, -.010), (.016, -.003), (-.004, -.003)):
            for a in A: r = math.radians(a); gx = np.interp(r, *(lambda th, o: (th[o], g[o, 0]))(*(lambda th: (th, np.argsort(th)))(np.arctan2(d[:, 0], d[:, 1])))); gy = np.interp(r, *(lambda th, o: (th[o], g[o, 1]))(*(lambda th: (th, np.argsort(th)))(np.arctan2(d[:, 0], d[:, 1])))); w_ = math.cos(math.radians(a * 90 / 62)) ** .6; V0.append((gx + math.sin(r) * u * w_ * .5, gy + u * w_ * 1.1, e + .006 + h * w_ + .10 * (gy - c[1]) - .02 * (a / 62) ** 2))
        v = np.array(V0); F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(8) for j in range(n - 1)]; F = s.out(v, F); s.add(v, F, kind, np.array(col) * .9, 'head', name='peak'); return s
    def glasses(s, col=(.02, .018, .016), r=.021, kind='plain'):
        for q in 'LR':
            e = s.J['eye.' + q] + V(0, .034, -.004); a = np.arange(22) / 21 * 2 * pi; P = np.stack([e[0] + r * np.cos(a), e[1] - .010 * np.abs(np.cos(a)) * 0 + 0 * a, e[2] + r * .88 * np.sin(a)], 1); v, F = tube(P, .0014, 6, (0, 1, 0), False); s.add(v, F, kind, col, 'head', name='glasses'); sd = np.sign(e[0]); v, F = tube([e + V(sd * r, 0, .004), e + V(sd * (r + .012), -.012, .006), V(sd * .079, s.hc[1] + .02, e[2] + .004), V(sd * .080, s.hc[1] - .012, e[2] - .008), V(sd * .078, s.hc[1] - .026, e[2] - .024)], .0014, 6); s.add(v, F, kind, col, 'head', name='glasses')
        a, b = [s.J['eye.' + q] + V(0, .034, -.004) for q in 'LR']; sd = np.sign(a[0]); v, F = tube([a - V(sd * r, 0, 0), (a + b) / 2 + V(0, .003, .004), b + V(sd * r, 0, 0)], .0014, 6); s.add(v, F, kind, col, 'head', name='glasses'); return s
    def shoes(s, col, sole=(.03, .028, .026), kind='leather', boot=.10, heel=.022, toe=.014, wide=.007, trim=None):
        for q in 'LR':
            I = np.unique([i for f, t in BODY for i in f if W[i][[BI[b] for b in BONES if b.endswith(q) and b.startswith(('foot', 'toe'))]].sum() > .5]); p = s.B.v[I]; ax = s.J[f'toe2-1.{q}'] - s.J[f'foot.{q}']; ax[2] = 0; ax /= np.linalg.norm(ax); sx = np.cross(ax, V(0, 0, 1)); o = s.J[f'foot.{q}'] * V(1, 1, 0); L = np.column_stack([(p - o) @ sx, (p - o) @ ax, p[:, 2]]); y0, y1 = L[:, 1].min(), L[:, 1].max(); Q = []; n = 28
            for t in np.linspace(0, 1, 17):   # slices from heel to toe
                y = y0 - .006 + (y1 - y0 + .006 + toe) * t; k = np.abs(L[:, 1] - min(max(y, y0 + .012), y1 - .016)) < .016; w0, w1, zt = L[k, 0].min(), L[k, 0].max(), min(L[k, 2].max(), .085 + .02 * (t < .4)); e = 1 - max(0, (t - .80) / .20) ** 2.2 * .62 - max(0, (.10 - t) / .10) ** 2 * .45; cx = (w0 + w1) / 2; hw = max((w1 - w0) / 2 + wide, .030) * e; zt = (max(zt, .036) + .007) * (1 - max(0, (t - .82) / .18) ** 2 * .42); a = np.arange(n) / n * 2 * pi; cs, sn = np.cos(a), np.sin(a); Q.append(np.column_stack([cx + hw * np.sign(cs) * np.abs(cs) ** .72, np.full(n, y), heel * .55 + np.where(sn > 0, (zt - .0) * np.abs(sn) ** .80, 0)]))
            up = loft(Q); ank = s.J[f'foot.{q}']; la = np.array([(ank - o) @ sx, (ank - o) @ ax, 0]); leg = s.J[f'lowerleg01.{q}'] - ank; leg = np.array([leg @ sx, leg @ ax, leg[2]]); leg /= leg[2]; B_ = []; a = np.arange(n) / n * 2 * pi
            for z in np.linspace(.035, max(boot, .06), 6): B_.append(np.column_stack([la[0] + leg[0] * (z - ank[2]) + .041 * np.cos(a), la[1] + leg[1] * (z - ank[2]) - .004 + (.050 + .012 * (z < .06)) * np.sin(a), np.full(n, z)]))
            v, F = sheet([up, loft(B_)], .0072, 5); v[:, 2] = np.maximum(v[:, 2], heel * .55 + .001); N = normals(v, F); cr = smoothstep(.62, .70, (v[:, 1] - y0) / (y1 - y0)) * smoothstep(.80, .72, (v[:, 1] - y0) / (y1 - y0)) * (v[:, 2] > .035); v = v - N * (cr * .0022 * (np.sin((v[:, 1] + .3 * np.abs(v[:, 0] - la[0])) * 620) > .2))[:, None]
            T = lambda v: o + v[:, :1] * sx + v[:, 1:2] * ax + v[:, 2:] * V(0, 0, 1); c = np.array(col) * (1 + .22 * noise(v, 60, 5)[:, None]) * (1 + .5 * smoothstep(.03, .0, v[:, 2])[:, None] * .4); s.add(T(v), s.out(T(v), F), kind, c, 'foot.' + q, name='shoe')
            Z = [np.column_stack([q_[:, 0] * 1, q_[:, 1], q_[:, 2]]) for q_ in Q]; ol = np.array([(q_[:, 0].min() - .003, q_[0, 1], q_[:, 0].max() + .003) for q_ in Q]); rim_ = np.concatenate([np.column_stack([ol[:, 0], ol[:, 1]]), np.column_stack([ol[::-1, 2], ol[::-1, 1]])]); hz = lambda y: 0.; m = len(rim_); V0 = []
            for z, g in ((.0, .995), (.003, 1.0), (heel * .55 + .004, 1.0), (heel * .55 + .006, .985)): c0 = rim_.mean(0); V0.append(np.column_stack([c0 + (rim_ - c0) * g, np.full(m, z) + (.007 * np.clip((rim_[:, 1] - y1 + .035) / .05, 0, 1) if z < heel * .5 else 0)]))
            v = np.concatenate(V0); F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(3) for j in range(m)] + [tuple(range(m)), tuple(range(3 * m, 4 * m))]; s.add(T(v), s.out(T(v), F), 'plain', sole, 'foot.' + q, name='sole')
        return s
    def hood(s, name='coat'):
        """down on the shoulders behind the neck"""
        p = s.G[name]; n, m = 40, 14; V0 = []; g = girth(s.tv, s.neck + .02, .02, .03, 64); c = g[:, :2].mean(0)
        for i in range(n):
            a = math.radians(np.interp(i, (0, n - 1), (35, 325))); fr = -math.cos(a); k = .35 + .65 * max(0, fr) ** 1.0; b = np.arange(m) / m * 2 * pi; r0 = .078 + .030 * max(0, fr); q = V(c[0] + math.sin(a) * r0 * 1.05, c[1] + math.cos(a) * r0, s.neck + .015 + .020 * k - .42 * math.cos(a) * r0 * .9); x = V(math.sin(a), math.cos(a), 0); V0.append(q + (np.cos(b)[:, None] * x * (.026 + .045 * k) + np.sin(b)[:, None] * Z_ * (.026 + .020 * k) - (np.cos(b) > 0)[:, None] * Z_ * (np.cos(b)[:, None] * .055 * k)) * (1 + .08 * np.sin(b * 3 + a * 4))[:, None])
        v = np.concatenate(V0); F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)] + [tuple(range(m)), tuple(range((n - 1) * m, n * m))]; q = np.repeat(np.array([x.mean(0) for x in V0]), m, 0); F = F if ((v - q) * normals(v, F)).sum() > 0 else [f[::-1] for f in F]; v, F = subdiv(v, F, n=1); s.add(v, F, p['look'], p['col'] * (1 + .1 * noise(v, 30, 4)[:, None]), name='hood'); return s
    def phones(s, col):
        """big round headphones"""
        e = s.HC; hc = s.hc; P = [hc + V(math.cos(a) * .094, -.004, max(-.02, math.sin(a) * (s.top + .024 - hc[2]))) for a in np.linspace(-.10, pi + .10, 25)]; v, F = tube(P, .010, 10, (0, 1, 0), flat=.55); s.add(v, F, 'leather', np.array(col) * .8, 'head', name='band')
        for sd in (-1, 1):
            c = V(sd * .083, hc[1] - .006, e[2] - .008); a = np.arange(26) / 26 * 2 * pi; pr = [(.026, -.004), (.040, -.002), (.043, .006), (.040, .014), (.038, .016), (.037, .026), (.030, .031), (.001, .032)]; v = np.concatenate([c + V(sd * h, 0, 0) + np.column_stack([0 * a, np.cos(a) * r, np.sin(a) * r * 1.08]) for r, h in pr]); F = [(i * 26 + j, i * 26 + (j + 1) % 26, (i + 1) * 26 + (j + 1) % 26, (i + 1) * 26 + j) for i in range(7) for j in range(26)]; F = s.out(v, F, c); k = np.repeat(np.array([[.05, .045, .04]] * 4 + [list(col)] * 4), 26, 0); s.add(v, F, 'leather', k, 'head', name='phones')
        return s
    def held(s, v, F, kind, col, bone, name='held'):
        """a thing given in the pose, going with one bone"""
        i = BI[bone]; o = (np.asarray(v, float) - s.P.H[i]) @ s.P.G[i] + s.B.head[i]; q = np.zeros((len(o), len(BONES)), np.float32); q[:, i] = 1; return s.add(o, F, kind, col, q, name=name)
    def stats(s): t = {}; [t.__setitem__(p['name'], t.get(p['name'], 0) + len(p['v'])) for p in s.parts]; return sum(t.values()), t
def show(ps, name, C, w, h, lens=60, spp=24, floor=True, lights=None, tex=True):
    """people as the tracer sees them: to judge them by"""
    import look; fresh(); M = {}; bpy.context.scene.render.engine = 'CYCLES'
    def mat(k):
        if k in M: return M[k]
        m = bpy.data.materials.new(str(k)); m.use_nodes = True; N = m.node_tree; b = N.nodes.get('Principled BSDF'); a = N.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'C'; N.links.new(a.outputs[0], b.inputs['Base Color']); kn = [x for x, i in KIND.items() if i == k][0]; b.inputs['Roughness'].default_value = dict(skin=.48, wool=.95, denim=.85, knit=.95, cotton=.85, leather=.38, hair=.42, eye=.06, plain=.4, steel=.25, puff=.45, paper=.7).get(kn, .6); b.inputs['Metallic'].default_value = 1. if kn == 'steel' else 0.
        if kn == 'skin': b.inputs['Subsurface Weight'].default_value = .18; b.inputs['Subsurface Radius'].default_value = (.012, .004, .002)
        if kn in ('wool', 'knit', 'cotton', 'denim'): b.inputs['Sheen Weight'].default_value = .25
        if kn in ('wool', 'knit', 'denim', 'cotton', 'leather'):
            t = N.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = dict(wool=420, knit=260, denim=700, cotton=900, leather=240)[kn]; u = N.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .35; u.inputs['Distance'].default_value = .0012; N.links.new(t.outputs[0], u.inputs['Height']); N.links.new(u.outputs[0], b.inputs['Normal'])
        M[k] = m; return m
    for s in ps:
        off = getattr(s, 'where', (0, 0, 0, 0)); c_, n_ = math.cos(off[3]), math.sin(off[3]); T = np.array([[c_, n_, 0], [-n_, c_, 0], [0, 0, 1]])
        for p in s.parts:
            o = obj(p['name'], p['v'] @ T + V(*off[:3]), p['F']); me = o.data; a = me.color_attributes.new('C', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.column_stack([p['col'], np.ones(len(p['col']))]).astype(np.float32).ravel()); me.materials.append(mat(p['kind']))
    if floor: o = obj('floor', [(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [(0, 1, 2, 3)]); m = bpy.data.materials.new('f'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.10, .10, .10, 1); o.data.materials.append(m)
    sc = bpy.context.scene
    for p, e, z, c in (lights or (((-1.6, 2.4, 3.1), 120, .25, (1, .70, .42)), ((2.6, -1.4, 2.6), 90, .4, (1, .74, .5)), ((1.5, 3.5, .8), 16, 1.2, (.55, .7, 1)))): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = z; l.color = c; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.2)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    sc.view_settings.view_transform = 'AgX'; look.shoot(name, C, w, h, lens, spp)
