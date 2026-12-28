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
        fur_ = np.concatenate([np.stack(p['fur']) if 'fur' in p else np.zeros((2, len(p['v']))) for p in d['parts']], 1)
        r_ = (dict(n=n, fur=fur_, v=v, nn=nn, o=o, kind=kd, col=col, bi=ix, bw=ww, F=tri_, L=c.L, Q=Q, X=np.array(X_), at=at, walk=n in WALKS and dict(speed=c.speed), lamp=lamp, wv=v @ M + V(*at[:3]), wn=nn @ M)); pickle.dump(r_, open(f'out/p-{n}.tmp', 'wb')); os.replace(f'out/p-{n}.tmp', f'out/p-{n}.pkl'); print(n, len(v), 'points', len(tri_), 'triangles', N, 'steps', round(time.time() - t0, 1), flush=True)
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
def carried(q, name, get, old):
    """light that was worked out for somebody goes on to their new clothes: every point asks those that lay round it, on the same kind of thing and looking the same way"""
    A = get[name]; p0 = pickle.load(open(old, 'rb')) if os.path.exists(old) else None
    if p0 is None or len(A) == len(q['v']) and np.abs(p0['v'] - q['v']).max() < 1e-6: return A
    from scipy.spatial import cKDTree
    k1, k0 = q['kind'], p0['kind']; T_ = cKDTree(np.c_[p0['v'], p0['nn'] * .035]); d, i = T_.query(np.c_[q['v'], q['nn'] * .035], 6); w = 1 / (d + .004) ** 2 * np.where((k0[i] == KIND['skin']) == (k1 == KIND['skin'])[:, None], 1, .15); w /= w.sum(1, keepdims=True); return (A[i] * w[..., None]).sum(1)
def pieces(q):
    """which vertex belongs to which piece of clothing or body -> number of each, names, and the body it was made on"""
    d = pickle.load(open(f"out/{q['n']}.pkl", 'rb')); nr = np.concatenate([np.full(len(p['v']), i) for i, p in enumerate(d['parts'])]); B = d['B'] if isinstance(d['B'], dict) else dict(zip(('head', 'tail', 'J', 'JT'), d['B'])); return nr, [p['name'] for p in d['parts']], B
def tree(P):
    from mathutils.kdtree import KDTree
    T = KDTree(len(P)); [T.insert(p, i) for i, p in enumerate(P)]; T.balance(); return T
def tailor(q):
    """what lies on top is lifted off what's under it; where one thing meets another it's darker; hems and seams: how far off they are, for the drawing"""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector
    nr, nm, B = pieces(q); v, F, n, kd, c, o = q['v'], q['F'], q['nn'], q['kind'], q['col'], q['o']; e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); cn = np.bincount(e.ravel(), minlength=len(v))[:, None] + 1e-9; fn = nr[F[:, 0]]
    def mean(a): m = np.zeros_like(a); np.add.at(m, e[:, 0], a[e[:, 1]]); np.add.at(m, e[:, 1], a[e[:, 0]]); return m / cn
    drop = {i for i, k in enumerate(nm) if q['n'] == 'keeper' and k in ('bag', 'strap')}; q['F'] = F = F[~np.isin(fn, list(drop))]; fn = nr[F[:, 0]]
    under = {'collar': 'coat', 'hood': 'coat', 'coat+': 'coat', 'trousers+': 'trousers', 'scarf': 'coat', 'cap': 'head', 'peak': 'head'}
    for i, k in enumerate(nm):
        if k not in under or under[k] not in nm: continue
        f_ = F[fn == nm.index(under[k])]; T = BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, t)) for t in f_]); D = np.zeros_like(v); gap = .0045 if k != 'coat+' else .0030
        for j in np.where(nr == i)[0]:
            p, m_, _, d = T.find_nearest(Vector(v[j]), .025)
            if p is None: continue
            m_ = np.array(m_); s_ = float((v[j] - np.array(p)) @ m_)
            if s_ < gap: D[j] = m_ * min(gap - s_, .018)
        D2 = mean(D) * .5 + D * .5; L_ = np.linalg.norm(D2, axis=1) > np.linalg.norm(D, axis=1); D = np.where(L_[:, None], D2, D); v[nr == i] += D[nr == i]
    # edges cut clean: what the scissors left as teeth is drawn out to a line
    for i, k in enumerate(nm):
        if k not in ('coat', 'collar', 'hair', 'trousers', 'hood'): continue
        f_ = F[fn == i]; key = np.round(v * 2e4).astype(np.int64); J = np.where(nr == i)[0]; _, inv = np.unique(key[J], axis=0, return_inverse=True); inv = inv.ravel(); g_ = np.full(len(v), -1); g_[J] = inv; m = inv.max() + 1; P = np.zeros((m, 3)); P[inv] = v[J]; N0 = P.copy()
        ff = g_[f_]; E = np.sort(np.concatenate([ff[:, [0, 1]], ff[:, [1, 2]], ff[:, [2, 0]]]), 1); E = E[E[:, 0] != E[:, 1]]; u, ct = np.unique(E, axis=0, return_counts=True); b = u[ct == 1]; dg = np.bincount(b.ravel(), minlength=m); on = dg == 2
        for it in range(24):
            A = np.zeros_like(P); np.add.at(A, b[:, 0], P[b[:, 1]]); np.add.at(A, b[:, 1], P[b[:, 0]]); w = .5 if it % 2 == 0 else -.51; P[on] += w * (A[on] / 2 - P[on])
        if k == 'collar' and q['n'] in ('sol', 'otto'):   # the shirt's collar comes out of the shirt, not to rest on it
            zs = P[on][:, 2]; low = on & (P[:, 2] < zs.min() + (zs.max() - zs.min()) * .45); P[low] += (np.array([*P[low][:, :2].mean(0), 0]) - P[low] * [1, 1, 0]) * .10 - [0, 0, .013]
        d = P - N0; l = np.linalg.norm(d, axis=1); d *= np.minimum(1, (.026 if k == 'collar' else .016) / (l + 1e-9))[:, None]; dn = np.bincount(u.ravel(), minlength=m)[:, None] + 1e-9; D = d.copy()
        for _ in range(3): M = np.zeros_like(D); np.add.at(M, u[:, 0], D[u[:, 1]]); np.add.at(M, u[:, 1], D[u[:, 0]]); D = np.where(on[:, None], d, M / dn)
        v[J] += D[inv]
    # one thing on another
    keep = [i for i, k in enumerate(nm) if k not in ('locks', 'fall', 'eye', 'button', 'fur', 'zip') and i not in drop and (nr == i).sum() > 20]; TT = {i: tree(v[nr == i][::2]) for i in keep}; bx = {i: (v[nr == i].min(0) - .016, v[nr == i].max(0) + .016) for i in keep}; dark = np.ones(len(v))
    for i in keep:
        if nm[i] == 'hair': continue
        J = np.where(nr == i)[0]
        for j in keep:
            if j == i or {nm[i], nm[j]} == {'head', 'hair'}: continue
            for a in J[((v[J] > bx[j][0]) & (v[J] < bx[j][1])).all(1)]:
                p, k, d = TT[j].find(v[a])
                if d < .015: t = 1 - d / .015; dark[a] = min(dark[a], 1 - (.62 if kd[a] == 0 else .42) * t * t * (3 - 2 * t))
    dark = dark * .7 + mean(dark[:, None])[:, 0] * .3; q['col'] = c * dark[:, None]
    # hems and seams
    hem = np.ones(len(v)); seam = np.zeros(len(v)); W_ = np.zeros((len(v), len(RB)), np.float32); np.put_along_axis(W_, q['bi'], q['bw'].astype(np.float32), 1); arm = W_[:, [i for i, b in enumerate(RB) if b.startswith(('upperarm', 'lowerarm', 'wrist', 'finger'))]].sum(1)
    for i, k in enumerate(nm):
        J = np.where(nr == i)[0]; f_ = F[fn == i]
        if not len(f_) or k in ('locks', 'fall', 'eye', 'head', 'handL', 'handR', 'hair', 'button', 'glass', 'phone', 'screen', 'fur', 'zip'): continue
        E = np.sort(np.concatenate([f_[:, [0, 1]], f_[:, [1, 2]], f_[:, [2, 0]]]), 1); w_ = {}; key = np.round(v * 2e4).astype(np.int64); id_ = np.unique(key[E.ravel()], axis=0, return_inverse=True)[1].reshape(E.shape); id_.sort(1); u, ct = np.unique(id_, axis=0, return_counts=True); bd = {tuple(x) for x in u[ct == 1]}; P = [(v[a] + v[b]) / 2 * 1. for (a, b), z in zip(E, id_) if tuple(z) in bd]; P += [v[a] for (a, b), z in zip(E, id_) if tuple(z) in bd]
        if 8 < len(P): T = tree(P); hem[J] = [min(1., T.find(p)[2] / .06) for p in v[J]]
        if k == 'coat':
            x = arm[J] - .5; cr = [(o[a] * abs(arm[b] - .5) + o[b] * abs(arm[a] - .5)) / (abs(arm[a] - .5) + abs(arm[b] - .5) + 1e-9) for a, b in E if (arm[a] - .5) * (arm[b] - .5) < 0]
            S = 9. * np.where(x < 0, -1, 1)
            cr = np.array(cr)
            for sd in (-1, 1):   # one flat cut through each shoulder, as a tailor would set the sleeve
                pp = cr[cr[:, 0] * sd > 0] if len(cr) else cr
                if len(pp) < 6: continue
                m = np.median(pp, 0); _, _, vt = np.linalg.svd(pp - m, full_matrices=False); pn = vt[2] * (1 if vt[2][0] * sd > 0 else -1); r = np.percentile(np.linalg.norm(pp - m, axis=1), 95) + .03; dd = o[J] - m; S = np.where(np.linalg.norm(dd, axis=1) < r + .04, dd @ pn, S)
            y = np.where((o[J][:, 1] < 0) & (arm[J] < .3), -np.abs(o[J][:, 0]), -9.); S = np.where(np.abs(y) < np.abs(S), y, S); seam[J] = np.clip(S / .06, -1, 1)
        elif k == 'trousers': seam[J] = np.clip(np.where(np.abs(n[J][:, 0]) > .3, (o[J][:, 1] - o[J][:, 1].mean()) / .06, 1), -1, 1)
        elif k == 'cap': m = v[J].mean(0); a = np.arctan2(v[J][:, 1] - m[1], v[J][:, 0] - m[0]); r = np.linalg.norm(v[J][:, :2] - m[:2], axis=1); st = 2 * pi / 8; b = (a / st + .5) % 1 - .5; seam[J] = np.clip(r * np.sin(b * st) / .06, -1, 1)
        else: seam[J] = 1
    seam[seam == 0] = np.where(np.isin(nr[seam == 0], [i for i, k in enumerate(nm) if k in ('coat', 'trousers', 'cap')]), 0, 1); q['hem'], q['seam'] = hem, seam
    # hands: nails, knuckles
    h, t = B['head'], B['tail']; Jn = lambda b: np.asarray(h[BI[b]]); Tn = lambda b: np.asarray(t[BI[b]]); c = q['col']
    for sd in 'LR':
        if 'hand' + sd not in nm: continue
        J = np.where(nr == nm.index('hand' + sd))[0]; oj = o[J]; pl = np.cross(Jn('finger2-1.' + sd) - Jn('finger5-1.' + sd), Tn('finger3-3.' + sd) - Jn('finger3-1.' + sd)); pl /= np.linalg.norm(pl); pl = -pl if (Tn('finger1-3.' + sd) - Jn('finger3-1.' + sd)) @ pl > 0 else pl; no = np.zeros((len(v), 3)); fh = F[fn == nm.index('hand' + sd)]; k = np.cross(o[fh[:, 1]] - o[fh[:, 0]], o[fh[:, 2]] - o[fh[:, 0]]); [np.add.at(no, fh[:, i], k) for i in range(3)]; no = no[J] / (np.linalg.norm(no[J], axis=1, keepdims=True) + 1e-12)
        for f in range(1, 6):
            a, b = Jn(f'finger{f}-3.{sd}'), Tn(f'finger{f}-3.{sd}'); ax = (b - a) / np.linalg.norm(b - a); up_ = pl - ax * (pl @ ax); up_ /= np.linalg.norm(up_)
            if f == 1: sdw = np.cross(ax, up_); up_ = up_ * .45 + sdw * (.9 if (Jn('finger2-1.' + sd) - a) @ sdw < 0 else -.9); up_ /= np.linalg.norm(up_)
            rel = oj - b; al = rel @ ax; w = np.abs(rel @ np.cross(ax, up_)); hf = .0066 if f != 1 else .0078; m = np.clip((1.05 - np.sqrt((w / hf) ** 2 + ((al + .0050) / .0082) ** 2)) * 6, 0, 1) * (no @ up_ > .35); rim = np.clip(1 - np.abs(np.sqrt((w / hf) ** 2 + ((al + .0050) / .0082) ** 2) - 1.08) * 6, 0, 1) * (no @ up_ > .3); c[J] = c[J] * (1 - m[:, None] * np.array([-.16, -.12, -.10])) * (1 - .38 * rim[:, None])
            for b_ in (1, 2, 3): d = np.linalg.norm(oj - Jn(f'finger{f}-{b_}.{sd}'), axis=1); g = np.exp(-(d / .010) ** 2) * (no @ pl > .1); c[J] = c[J] * (1 - g[:, None] * np.array([.05, .20, .18]))
    q['col'] = np.clip(c, 0, 1)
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
        if name in WALKS:   # where an arm or a case rested on the cloth nothing came through at all: filled in from round about, but shaded
            E, g = np.array(carried(q, name, AO, f'out/old/p-{name}.pkl'), float), np.zeros((m, 3)); lm = E.mean(1); top = np.percentile(lm, 88); e_ = np.unique(np.sort(np.concatenate([q['F'][:, [0, 1]], q['F'][:, [1, 2]], q['F'][:, [2, 0]]]), 1), axis=0); cn = np.bincount(e_.ravel(), minlength=m)[:, None] + 1e-9; hole = lm < .22 * top
            print('  filled', hole.mean().round(3)); E[hole] = top * .45
            for it in range(160):
                M = np.zeros_like(E); np.add.at(M, e_[:, 0], E[e_[:, 1]]); np.add.at(M, e_[:, 1], E[e_[:, 0]]); M /= cn; E[hole] = M[hole]
                if it > 154: E = E * .5 + M * .5
            E[hole] *= .85; E = top * (.42 + .58 * np.clip(E / top, 0, 1.3))
        else:
            n = q['wn']; e = np.where(np.abs(n[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); t = np.cross(n, e); t /= np.linalg.norm(t, axis=1, keepdims=True); b_ = np.cross(n, t); R_ = [smooth(v, q['F'], np.maximum(l[name], 0)) for l in [{name: carried(q, name, l, f'out/old/p-{name}.pkl')} for l in L]]; E = sum(R_) / 3; g = sum((t * a[0] + b_ * a[1]) * (r @ Y_)[:, None] for r, a in zip(R_, AX)) / np.maximum(E @ Y_, .004)[:, None]; g /= np.maximum(1, np.linalg.norm(g, axis=1) / .98)[:, None]
        if name == 'keeper':   # her bag is gone, so its shade goes too: filled in from the cloth round it
            nr, nm, _ = pieces(q); bag = np.isin(nr, [i for i, k in enumerate(nm) if k in ('bag', 'strap')]); T = tree(v[bag]); hole = np.array([T.find(p)[2] < .13 for p in v]) & ~bag; F_ = q['F'][~bag[q['F'][:, 0]]]; e_ = np.unique(np.sort(np.concatenate([F_[:, [0, 1]], F_[:, [1, 2]], F_[:, [2, 0]]]), 1), axis=0); cn = np.bincount(e_.ravel(), minlength=m)[:, None] + 1e-9; A = np.concatenate([E, g], 1); lm = np.linalg.norm(E, axis=1); nb = np.array([T.find(p)[2] for p in v]); rg = ~bag & (nb >= .13) & (nb < .2); A[hole] = np.median(A[rg], 0)
            for _ in range(400): M = np.zeros_like(A); np.add.at(M, e_[:, 0], A[e_[:, 1]]); np.add.at(M, e_[:, 1], A[e_[:, 0]]); A[hole] = (M / cn)[hole]
            E, g = A[:, :3], A[:, 3:]
        furry = q['kind'] == KIND['fur']; as_ = q['col'].copy(); tailor(q); brow_, beard_ = mood(q); q['col'] = detail(q); q['col'][furry] = as_[furry] ** 2.2; hair_ = np.where(q['kind'] == KIND['skin'], 1 - .5 * np.clip(brow_, 0, 1), q['hem'])
        if furry.any(): hair_ = np.array(hair_, float); hair_[furry] = q['fur'][0][furry]; q['seam'] = np.array(q['seam'], float); q['seam'][furry] = q['fur'][1][furry]
        F = q['F']; gl = q['kind'][F[:, 0]] == KIND['glass']; F = np.concatenate([F[~gl], F[gl]]); used_, ix = np.unique(F.ravel(), return_index=True); o = used_[np.argsort(ix)]; to = np.zeros(m, int); to[o] = np.arange(len(o)); F = to[F]; m = len(o)   # in the order they're needed: packs smaller, draws faster
        rec = np.zeros(m, dtype=[('p', '<u2', 3), ('_', '<u2'), ('n', 'i1', 4), ('c', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4), ('e', 'u1', 4), ('g', 'i1', 4)]); rec['p'] = np.round((v[o] - l0) / (h0 - l0) * 65535); rec['n'][:, :3] = np.round(q['nn'][o] * 127); rec['c'][:, :3] = np.round(np.clip(q['col'][o], 0, 1) ** (1 / 2.2) * 255); rec['c'][:, 3] = np.round(hair_[o] * 255); rec['b'] = q['bi'][o]; bw = np.round(q['bw'][o] * 255).astype(int); bw[:, 0] += 255 - bw.sum(1); rec['w'] = bw
        rec['e'][:, :3] = np.round(np.clip(E[o] / LTOP, 0, 1) ** (1 / LPOW) * 255); rec['e'][:, 3] = q['kind'][o]; rec['g'][:, :3] = np.round(np.clip(g[o], -1, 1) * 127); rec['g'][:, 3] = np.round(q['seam'][o] * 127)
        ptr = len(blob); blob += rec.tobytes(); ip = len(blob); blob += F.astype('<u4').tobytes(); cp = len(blob); N = len(q['Q']); xs = float(np.abs(q['X']).max()) + 1e-6; blob += np.concatenate([np.round(q['Q'] * 32767), np.round(q['X'] / xs * 32767)], 2).astype('<i2').tobytes(); blob += b' ' * (-len(blob) % 4)
        P_.append(dict(n=name, v=ptr, vn=m, i=ip, ni=int((~gl).sum() * 3), ng=int(gl.sum() * 3), c=cp, N=N, L=q['L'], xs=xs, lo=l0.tolist(), hi=h0.tolist(), at=list(map(float, q['at'])), walk=q['walk'] or None)); print(name, m, 'points', len(F), 'triangles, light', E.mean(0).round(3))
    h = json.dumps(dict(bones=NB, top=[LTOP, LPOW], pave=PAVE, who=P_, kinds=KIND), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); out = b'FOLK' + struct.pack('<I', len(h)) + h + blob; open(where, 'wb').write(gzip.compress(out, 9)); print('raw', len(out) / 1e6, 'packed', os.path.getsize(where) / 1e6)
if __name__ == '__main__': pre(sys.argv[2:] or ORDER) if sys.argv[1] == 'pre' else file(sys.argv[2])
