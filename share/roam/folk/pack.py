"""python pack.py pre [names]    all of them: bones made fewer, what they do put down step by step -> out/p-*.pkl (the lane's bake reads it)
   python pack.py file <where>   with the light from the bake -> folk.bin for the app"""
import sys, pickle, json, struct, gzip, os, time
from person import *; from cast import CAST
RB = ['root', 'spine04', 'spine03', 'spine01', 'neck01', 'neck03', 'head', 'eye.L', 'eye.R', 'orbicularis03.L', 'orbicularis03.R'] + [f'{b}.{q}' for q in 'LR' for b in ('clavicle', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'finger2-1', 'upperleg01', 'lowerleg01', 'foot')] + ['toe3-1.L', 'toe3-1.R']; NB = len(RB)
def up(b):   # which of the few stands for this one
    while b not in RB: b = SK['bones'][b]['parent'] or 'root'
    return RB.index(b)
TO = np.array([RB.index('toe3-1.' + b[-1]) if b.startswith('toe') else up(b) if not (b.startswith('finger') and not b.startswith('finger1')) else RB.index('finger2-1.' + b[-1]) for b in BONES]); RI = [BI[b] for b in RB]
def quat(M): from mathutils import Matrix; q = Matrix(M.tolist()).to_quaternion(); return [q.x, q.y, q.z, q.w]
FPS = 12; ORDER = ['keeper', 'tom', 'iris', 'otto', 'sol', 'nell', 'gus', 'abel', 'june']; WALKS = ('abel', 'june')
def pre(names):
    for n in names:
        t0 = time.time(); d = pickle.load(open(f'out/{n}.pkl', 'rb')); c = CAST[n](); B = type('B', (), d['B'] if isinstance(d['B'], dict) else dict(zip(('head', 'tail', 'J', 'JT'), d['B'])))(); P = Pose(B); c(P); assert np.abs(P.H - d['H']).max() < 1e-3, (n, np.abs(P.H - d['H']).max()); H0, G0 = P.H.copy(), P.G.copy(); v, nn, o, kd, col, w, F, b = [], [], [], [], [], [], [], 0
        for p in d['parts']:
            m = len(p['v']); w_ = p['w'].copy()
            if p['name'] in ('shoe', 'sole'):   # a shoe bends where the toes do
                for q in 'LR': A = [BI[b] for b in BONES if b.endswith('.' + q) and b.startswith(('foot', 'toe'))]; S_ = w_[:, A].sum(1); an = B.J['foot.' + q]; t_ = smoothstep(an[1] + .095, an[1] + .150, np.asarray(p['o'])[:, 1]); w_[:, A] = 0; w_[:, BI['foot.' + q]] = S_ * (1 - t_); w_[:, BI['toe3-1.' + q]] = S_ * t_
            W_ = np.zeros((m, NB), np.float32); np.add.at(W_.T, TO, w_.T); v.append(p['v']); nn.append(p['n']); o.append(p['o']); kd.append(np.full(m, p['kind'])); col.append(p['col']); w.append(W_); F += [tuple(i + b for i in f) for f in p['F']]; b += m
        v, nn, o, kd, col, w = map(np.concatenate, (v, nn, o, kd, col, w)); ix = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, ix, 1); ww /= ww.sum(1, keepdims=True); tri_ = np.array([(f[0], f[j - 1], f[j]) for f in F for j in range(2, len(f))]); ar = np.linalg.norm(np.cross(v[tri_[:, 1]] - v[tri_[:, 0]], v[tri_[:, 2]] - v[tri_[:, 0]]), axis=1); tri_ = tri_[ar > 1e-10]
        N = max(8, round(c.L * (FPS if n not in WALKS else 26))); Q, X_ = [], []
        for k in range(N):
            c(P, k / N * c.L); q, x = [], []
            for i in RI: R_ = P.G[i] @ G0[i].T; q.append(quat(R_)); x.append(P.H[i] - R_ @ H0[i])
            Q.append(q); X_.append(x)
        Q = np.array(Q)
        for k in range(1, N): s_ = np.sign((Q[k] * Q[k - 1]).sum(1)); Q[k] *= np.where(s_ == 0, 1, s_)[:, None]
        at = getattr(c, 'at', (0, 0, 0, 0)); ca, sa = math.cos(at[3]), math.sin(at[3]); M = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]]); lamp = d.get('lamp'); lamp = lamp and dict(lamp, p=(np.array(lamp['p']) @ M + V(*at[:3])).tolist())
        r_ = (dict(n=n, v=v, nn=nn, o=o, kind=kd, col=col, bi=ix, bw=ww, F=tri_, L=c.L, Q=Q, X=np.array(X_), at=at, walk=n in WALKS and dict(speed=c.speed), lamp=lamp, wv=v @ M + V(*at[:3]), wn=nn @ M)); pickle.dump(r_, open(f'out/p-{n}.tmp', 'wb')); os.replace(f'out/p-{n}.tmp', f'out/p-{n}.pkl'); print(n, len(v), 'points', len(tri_), 'triangles', N, 'steps', round(time.time() - t0, 1), flush=True)
LTOP, LPOW, PAVE = 24., 2.6, .092
def smooth(v, F, E, n=2):   # the bake's grain, let out over the neighbours
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); c = np.bincount(e.ravel(), minlength=len(v)) + 1.2
    for _ in range(n): m = E * 1.2; np.add.at(m, e[:, 0], E[e[:, 1]]); np.add.at(m, e[:, 1], E[e[:, 0]]); E = m / c[:, None]
    return E
# how they feel, a little more to one side than to the other. smile (corners up), left more than right by; brows up, by; furrow; lids open
MOOD = dict(tom=(.75, .30, .55, .9, 0., .8), iris=(.9, -.25, .45, -.5, 0., .5), otto=(.10, .25, -.35, .35, 1., .1), sol=(.55, .35, .55, .8, 0., .6), gus=(.8, .4, .5, .5, 0., .3), nell=(.25, -.5, .35, .8, .35, .4), keeper=(.35, .3, .2, .5, .5, .4), abel=(.2, .3, .1, .4, .5, .5), june=(.45, -.3, .4, .5, 0., .6))
def face(q):
    """the face's own places: the middle between the eyes, which way is left, front, up"""
    v, kd, n = q['v'], q['kind'], q['nn']; ey = v[kd == KIND['eye']]; m = ey.mean(0); d = ey - m; x = np.linalg.svd(d - 0, full_matrices=False)[2][0]; nm = n[(kd == KIND['skin']) & (np.linalg.norm(v - m, axis=1) < .05)].mean(0); f = nm - x * (nm @ x); f /= np.linalg.norm(f); u = np.cross(x, f); 
    if u[2] < 0: x = -x; u = -u
    return m, x, f, u
def mood(q):
    sm, sa, br, ba, fu, op = MOOD[q['n']]; m, x, f, u = face(q); v, F, n = q['v'], q['F'], q['nn']; sk = q['kind'] == KIND['skin']; p = np.stack([(v - m) @ x, (v - m) @ f, (v - m) @ u], 1); front = smoothstep(-.03, .0, p[:, 1]) * sk * smoothstep(.12, .10, np.linalg.norm(p, axis=1)); D = np.zeros_like(p); ez = np.abs(p[q['kind'] == KIND['eye']][:, 0]).mean()
    g = lambda c, r: np.exp(-(((p[:, [0, 2]] - c) / r) ** 2).sum(1))
    for s in (-1, 1):
        a = 1.6 * sm * (1 + sa * s); D[:, 2] += a * .0062 * g((s * .027, -.068), (.013, .013)); D[:, 0] += s * a * .0036 * g((s * .027, -.068), (.013, .013)); D[:, 2] += a * .0022 * g((s * .036, -.034), (.018, .014)); D[:, 1] += a * .0022 * g((s * .038, -.036), (.016, .013)); D[:, 1] -= a * .0012 * g((s * .034, -.062), (.006, .014))   # corner, cheek, the fold beside the mouth
        b = 1.25 * br * (1 + ba * s); D[:, 2] += b * .0052 * g((s * (ez + .006), .024), (.020, .011)); D[:, 0] -= s * fu * .0026 * g((s * .014, .020), (.011, .010)); D[:, 2] -= fu * .0032 * g((s * .015, .020), (.012, .010)); D[:, 1] += fu * .0012 * g((s * .010, .021), (.006, .010))
        D[:, 2] += op * .0024 * g((s * ez, .0062), (.014, .0040)); D[:, 2] -= op * .0006 * g((s * ez, -.0055), (.013, .003))
    D *= front[:, None]; w = v + D[:, :1] * x + D[:, 1:2] * f + D[:, 2:] * u
    def nor(v): k = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); o = np.zeros_like(v); [np.add.at(o, F[:, j], k) for j in range(3)]; return o / (np.linalg.norm(o, axis=1, keepdims=True) + 1e-12)
    n2 = n + (nor(w) - nor(v)) * (np.abs(D).sum(1) > 1e-6)[:, None]; q['v'], q['nn'] = w, n2 / np.linalg.norm(n2, axis=1, keepdims=True); L_ = q['col'] @ np.array([.3, .6, .1]); ref = np.median(L_[(front > .5)]); dk = np.clip(1.25 - L_ / ref, 0, 1) * front   # where hair grows: brows, and what the razor left
    return smoothstep(.12, .5, dk) * (p[:, 2] > .009) * (p[:, 2] < .045), smoothstep(.05, .45, dk) * (p[:, 2] < -.045) * (np.abs(p[:, 0]) < .075) * (q['col'][:, 0] / (q['col'][:, 1] + 1e-6) < 2.0)
def detail(q):
    """what a face lives by: every fold a little darker, every edge a little lighter, a dark line where the lashes grow"""
    from mathutils.kdtree import KDTree
    v, F, n, kd, c = q['v'], q['F'], q['nn'], q['kind'], np.array(q['col'], float); e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); cn = np.bincount(e.ravel(), minlength=len(v))[:, None] + 1e-9
    def mean(a): m = np.zeros_like(a); np.add.at(m, e[:, 0], a[e[:, 1]]); np.add.at(m, e[:, 1], a[e[:, 0]]); return m / cn
    sk = kd == KIND['skin']; w = v.copy(); K = np.zeros(len(v))
    for i, k in enumerate((1, 1, 1, 1, 1, 1, 1, 1)):
        w = mean(w) * .5 + w * .5
        if i in (0, 2, 7): K += ((w - v) * n).sum(1) / (.00028, .0006, .0013)[(0, 2, 7).index(i)] * (.30, .40, .30)[(0, 2, 7).index(i)]   # + where it is hollow
    K = K * .6 + mean(K[:, None])[:, 0] * .4; f = np.exp(-np.clip(K, -.35, 1.5) * .62)[:, None]; c[sk] = c[sk] * (f[sk] ** np.array([.85, 1.12, 1.15]))
    ey = np.where(kd == KIND['eye'])[0]
    if len(ey):
        T = KDTree(len(ey)); [T.insert(v[i], k) for k, i in enumerate(ey)]; T.balance(); mid = v[ey].mean(0); J = np.where(sk & (np.linalg.norm(v - mid, axis=1) < .075))[0]
        for i in J:
            p, k, d = T.find(v[i])
            if d < .0042: up = n[i][2] < .12; g = max(0., 1 - max(0., d - .0008) / (.0026 if up else .0016)); c[i] *= 1 - g * (.80 if up else .42)
    # hair doesn't begin at a line: short ones on the skin before it
    m, x, f_, u = face(q); up_ = (v - m) @ u
    if q['n'] == 'sol': kd[(kd == KIND['wool']) & (up_ > -.03)] = KIND['hair']
    h = np.where((kd == KIND['hair']) & (up_ > -.02))[0][::3]; R = np.random.default_rng(3)
    if len(h):
        T = KDTree(len(h)); [T.insert(v[i], k) for k, i in enumerate(h)]; T.balance(); hc = np.median(c[h], 0)
        for i in np.where(sk & (up_ > .012) & (np.linalg.norm(v - m, axis=1) < .22))[0]:
            p, k, d = T.find(v[i])
            if d < .014: g = (1 - d / .014) ** 1.5 * R.uniform(.55, 1.05); c[i] = c[i] * (1 - min(g, .95)) + hc * min(g, .95)
    return np.clip(c, 0, 1)
def file(where):
    L = [dict(np.load(f'out/f{k}.npz')) for k in range(3)]; AO = dict(np.load('out/ao.npz')); AX = [(math.sqrt(2 / 3), 0), (-1 / math.sqrt(6), 1 / math.sqrt(2)), (-1 / math.sqrt(6), -1 / math.sqrt(2))]; blob = b''; P_ = []; Y_ = np.array([.3, .6, .1])
    for name in ORDER:
        q = pickle.load(open(f'out/p-{name}.pkl', 'rb')); v = q['v']; m = len(v); l0, h0 = v.min(0) - 1e-4, v.max(0) + 1e-4
        if name in WALKS: E, g = AO[name], np.zeros((m, 3))
        else:
            n = q['wn']; e = np.where(np.abs(n[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); t = np.cross(n, e); t /= np.linalg.norm(t, axis=1, keepdims=True); b_ = np.cross(n, t); R_ = [smooth(v, q['F'], np.maximum(l[name], 0)) for l in L]; E = sum(R_) / 3; g = sum((t * a[0] + b_ * a[1]) * (r @ Y_)[:, None] for r, a in zip(R_, AX)) / np.maximum(E @ Y_, .004)[:, None]; g /= np.maximum(1, np.linalg.norm(g, axis=1) / .98)[:, None]
        brow_, beard_ = mood(q); q['col'] = detail(q); hair_ = 1 - .5 * np.clip(brow_, 0, 1)
        F = q['F']; gl = q['kind'][F[:, 0]] == KIND['glass']; F = np.concatenate([F[~gl], F[gl]]); used_, ix = np.unique(F.ravel(), return_index=True); o = used_[np.argsort(ix)]; to = np.zeros(m, int); to[o] = np.arange(len(o)); F = to[F]; m = len(o)   # in the order they're needed: packs smaller, draws faster
        rec = np.zeros(m, dtype=[('p', '<u2', 3), ('_', '<u2'), ('n', 'i1', 4), ('c', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4), ('e', 'u1', 4), ('g', 'i1', 4)]); rec['p'] = np.round((v[o] - l0) / (h0 - l0) * 65535); rec['n'][:, :3] = np.round(q['nn'][o] * 127); rec['c'][:, :3] = np.round(np.clip(q['col'][o], 0, 1) ** (1 / 2.2) * 255); rec['c'][:, 3] = np.round(hair_[o] * 255); rec['b'] = q['bi'][o]; bw = np.round(q['bw'][o] * 255).astype(int); bw[:, 0] += 255 - bw.sum(1); rec['w'] = bw
        rec['e'][:, :3] = np.round(np.clip(E[o] / LTOP, 0, 1) ** (1 / LPOW) * 255); rec['e'][:, 3] = q['kind'][o]; rec['g'][:, :3] = np.round(np.clip(g[o], -1, 1) * 127)
        ptr = len(blob); blob += rec.tobytes(); ip = len(blob); blob += F.astype('<u4').tobytes(); cp = len(blob); N = len(q['Q']); xs = float(np.abs(q['X']).max()) + 1e-6; blob += np.concatenate([np.round(q['Q'] * 32767), np.round(q['X'] / xs * 32767)], 2).astype('<i2').tobytes(); blob += b' ' * (-len(blob) % 4)
        P_.append(dict(n=name, v=ptr, vn=m, i=ip, ni=int((~gl).sum() * 3), ng=int(gl.sum() * 3), c=cp, N=N, L=q['L'], xs=xs, lo=l0.tolist(), hi=h0.tolist(), at=list(map(float, q['at'])), walk=q['walk'] or None)); print(name, m, 'points', len(F), 'triangles, light', E.mean(0).round(3))
    h = json.dumps(dict(bones=NB, top=[LTOP, LPOW], pave=PAVE, who=P_, kinds=KIND), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); out = b'FOLK' + struct.pack('<I', len(h)) + h + blob; open(where, 'wb').write(gzip.compress(out, 9)); print('raw', len(out) / 1e6, 'packed', os.path.getsize(where) / 1e6)
if __name__ == '__main__': pre(sys.argv[2:] or ORDER) if sys.argv[1] == 'pre' else file(sys.argv[2])
