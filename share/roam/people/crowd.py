"""python crowd.py <where> [name …]   people with photographed skin and clothes (Microsoft Rocketbox avatars, MIT licence) and recorded movements -> <where>/people.bin and their pictures
   python crowd.py strip <out.jpg> name …   a quick look at what they do
Each is made on its own and kept in out/<name>.pkl; the light comes from traced files (light/f0..2.npz, ao.npz) or, while those are missing, is an even grey."""
import sys, json, struct, gzip, os, glob, math, pickle, numpy as np, rig
from PIL import Image
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
pi = math.pi; HERE = os.path.dirname(os.path.abspath(__file__)); R_ = os.path.join(os.environ.get('ROCKETBOX', HERE + '/Microsoft-Rocketbox'), 'Assets/'); LIT = os.environ.get('LIT', HERE + '/../folk/out/'); FPS = 30
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'REye', 'LEye', 'MJaw', 'REyeBlinkTop', 'LEyeBlinkTop'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', *[f'Finger{i}{j}' for i in range(5) for j in ('', 1, 2)], 'Thigh', 'Calf', 'Foot', 'Toe0')]; KEEP = ['Bip01 ' + k for k in KEEP] + ['thing']; NB = len(KEEP)
KIND = dict(cloth=0, hand=1, head=2, eye=3, glass=4, steel=5, plain=6, hair=7, lens=8, paper=9, glow=10, leaf=11, towel=12, enamel=13)
WHO = {q['n']: q for q in [
    dict(n='keeper', who='Business_Female_02', clip=[('f_try_door_inwards', 0, 99), ('f_idle_look_around_01', 0, 99)], at=(3.60, 9.60, .108, -pi / 2), face={'AK_44_MouthSmileLeft': .1, 'AK_45_MouthSmileRight': .1}),
    dict(n='tom', who='Male_Adult_12', clip=[('m_drink_idle', 0, 9), ('m_drink_drinking', 0, 99), ('m_drink_idle', 9, 20)], at=(-3.28, 13.92, .105, pi + .42), hold='cup', face={'AU_12_LipCornerPuller': .35, 'AU_06_CheekRaiser': .4}),
    dict(n='iris', who='Female_Adult_14', clip=[('f_gestic_listen_relaxed_01', 0, 99), ('f_gestic_laugh_low', 0, 99), ('f_gestic_talk_relaxed_01', 0, 99)], at=(-3.12, 12.88, .105, -.42), face={'AU_12_LipCornerPuller': .5, 'AU_06_CheekRaiser': .5}),
    dict(n='otto', who='Male_Adult_05', clip=[('m_sit_table_idle_neutral_01', 0, 24)], at=(-7.42, 9.95, 0, -pi / 2), sit=.41, face={'AU_04_BrowLowerer': .25}),
    dict(n='sol', who='Business_Male_04', clip=[('m_drink_idle', 0, 99)], at=(7.86, 4.32, 0, pi / 2), face={'AU_12_LipCornerPuller': .22, 'AU_06_CheekRaiser': .3}, hold='tumbler'),
    dict(n='nell', who='Female_Adult_08', clip=[('f_sit_chair_breathe_01', 0, 99)], upper=('f_cell_phone_textmessage', 2.5, 18), keep='L', at=(5.02, 21.69, 0, pi / 2), sit=.45, hold='phone', face={'AU_12_LipCornerPuller': .25}),
    dict(n='gus', who='Male_Adult_20', clip=[('m_cell_phone_textmessage', 2.5, 18)], left='m_idle_neutral_01', at=(3.62, 6.18, .108, pi / 2), hold='phone', face={'AU_12_LipCornerPuller': .5, 'AU_06_CheekRaiser': .5}),
    dict(n='abel', who='Male_Adult_03', walk='m_walk_neutral_01', at=(0, 0, 0, 0), hold='case'),
    dict(n='june', who='Female_Adult_07', walk='f_walk_neutral_01', at=(0, 0, 0, 0))]}
if os.environ.get('CROWN'): import crown; WHO = crown.who()   # the people of the street beyond the arch instead
def nm(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def rough(a, axis, ang): x, y, z = axis; c, s = math.cos(ang), math.sin(ang); k = 1 - c; return np.array([[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]])
def mean_normals(P, F):   # one direction for every place, whatever pictures meet there
    _, i = np.unique(np.round(P, 5), axis=0, return_inverse=True); i = i.ravel(); N = np.zeros((i.max() + 1, 3)); k = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(N, i[F[:, j]], k) for j in range(3)]; return nm(N)[i]
def finer(P, N, D, U, W, X, F, sel):
    """each of the chosen triangles into four, rounded; the others that touch them are cut to fit. D: the directions it is rounded after"""
    E = {}; P, N, D, U, W, X = [list(q) for q in (P, N, D, U, W, X)]; pos = {}; [pos.setdefault(tuple(np.round(p, 5)), len(pos)) for p in P]; pk = [pos[tuple(np.round(p, 5))] for p in P]; cut = set()
    for t in F[sel]: [cut.add((min(pk[a], pk[b]), max(pk[a], pk[b]))) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))]
    def mid(a, b):
        if (a, b) in E: return E[(a, b)]
        if (b, a) in E: return E[(b, a)]
        d = P[b] - P[a]; h = ((d @ D[a]) * D[a] - (d @ D[b]) * D[b]) / 8; l = np.linalg.norm(d) * .12; q = np.linalg.norm(h); h = h * min(1, l / (q + 1e-12)); P.append((P[a] + P[b]) / 2 - h); N.append(nm(N[a] + N[b])); D.append(nm(D[a] + D[b])); U.append((U[a] + U[b]) / 2); W.append((W[a] + W[b]) / 2); X.append(X[a]); E[(a, b)] = len(P) - 1; return E[(a, b)]
    G = []
    for t in F:
        a, b, c = t; k = [(min(pk[p], pk[q]), max(pk[p], pk[q])) in cut for p, q in ((a, b), (b, c), (c, a))]
        if all(k): x, y, z = mid(a, b), mid(b, c), mid(c, a); G += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]
        elif not any(k): G.append((a, b, c))
        else:
            L = []; [L.extend((p, mid(p, q)) if kk else (p,)) for (p, q), kk in zip(((a, b), (b, c), (c, a)), k)]; j = next((j for j in range(len(L)) if L[j] not in (a, b, c)), 0); L = L[j:] + L[:j]; [G.append((L[0], L[m], L[m + 1])) for m in range(1, len(L) - 1)]
    return np.array(P), np.array(N), np.array(D), np.array(U), np.array(W, np.float32), np.array(X), np.array(G)
# ---------------------------------------------------------------- things, made where the hand is; each: points, faces, colour, kind
def lathe(c, up, pr, n=28):
    up = nm(up); x = nm(np.cross(up, [0, 1., 0])); y = np.cross(up, x); a = np.arange(n) / n * 2 * pi; v = np.concatenate([c + up * z + (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y) * r for r, z in pr]); return v, np.array([t for i in range(len(pr) - 1) for j in range(n) for p in [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)] for t in ((p[0], p[1], p[2]), (p[0], p[2], p[3]))])
def slab(c, ax, s, r, k=4):   # a box with round edges; ax: its three directions, s: half sizes
    u = np.r_[np.linspace(-1, -1, 1), -1 + (1 - np.cos(np.linspace(0, pi / 2, k + 1))) * 0]; g = []; n = 10; t = np.linspace(-1, 1, n); V, F = [], []
    for d in range(3):
        for sg in (-1, 1):
            a, b = [q for q in range(3) if q != d]; o = len(V); 
            for i in range(n):
                for j in range(n):
                    p = np.zeros(3); p[d] = sg; e = lambda w, h: np.sign(w) * (h - r + r * min(1, max(0, (abs(w) - .6) / .4))) if abs(w) > .6 else w / .6 * (h - r); p[a], p[b] = e(t[i], s[a]), e(t[j], s[b]); p[d] = sg * s[d]; q = np.clip(p, -(np.array(s) - r), np.array(s) - r); V.append(q + nm(p - q) * r)
            for i in range(n - 1):
                for j in range(n - 1): q = [o + i * n + j, o + i * n + j + 1, o + (i + 1) * n + j + 1, o + (i + 1) * n + j]; q = q if (sg > 0) == (d != 1) else q[::-1]; F += [(q[0], q[2], q[1]), (q[0], q[3], q[2])]
    V = np.array(V); F = np.array(F); f = np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), V[F].mean(1)) < 0; F[f] = F[f][:, ::-1]; return V @ np.array(ax) + c, F
def tube(pts, r, n=10):
    P = np.array(pts); V = []; x = None
    for i in range(len(P)): t = nm(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); x = nm(np.cross(t, [1, .2, .1])) if x is None else nm(x - (x @ t) * t); y = np.cross(t, x); a = np.arange(n) / n * 2 * pi; V.append(P[i] + (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y) * r)
    return np.concatenate(V), np.array([t for i in range(len(P) - 1) for j in range(n) for p in [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)] for t in ((p[0], p[1], p[2]), (p[0], p[2], p[3]))])
def grip(a, S0, X0, sd, r0=.0335):
    """a glass into the hand, and the fingers closed on it: tries many ways, keeps the one that touches without going through"""
    ix = {k: i for i, k in enumerate(a['B'])}; b = lambda f, j: ix[f'Bip01 {sd} Finger{f}{j}']; H = a['H']; nm = lambda v: v / (np.linalg.norm(v) + 1e-12); palm = nm(sum((H[b(f, '')] + H[b(f, 2)]) / 2 - H[b(f, 1)] for f in (1, 2, 3))); ax = {f: nm(np.cross(nm(H[b(f, 2)] - H[b(f, '')]), palm)) for f in range(1, 5)}; ax[0] = nm(np.cross(nm(H[b(0, 2)] - H[b(0, '')]), nm(H[b(2, 1)] - H[b(0, 1)])))
    hand = ix[f'Bip01 {sd} Hand']; ids = [hand] + [b(f, j) for f in range(5) for j in ('', 1, 2)]; sel = a['W'][:, ids].sum(1) > .6; v = a['v'][sel]; W = a['W'][sel]; fi = [np.where(W[:, b(f, 2)] + W[:, b(f, 1)] > .6)[0] for f in range(5)]; use = [i for i in range(len(a['B'])) if W[:, i].any()]; rr = np.random.default_rng(2)
    def E(c): return {b(f, j): rough(None, ax[f], c[f] * k) for f in range(5) for j, k in (('', .75 if f else .5), (1, 1.), (2, .7))}
    def hv(c):
        S, X = S0.copy(), X0.copy(); e = E(c)
        for f in range(5):
            p = hand
            for j in ('', 1, 2): i = b(f, j); S[i] = S[p] @ S0[p].T @ S0[i] @ e[i]; X[i] = X[p] + S[p] @ (H[i] - H[p]); p = i
        return sum(W[:, i:i + 1] * ((v - H[i]) @ S[i].T + X[i]) for i in use)
    def cost(z):
        c, o, t = z[:5], z[5:8], nm(np.array([z[8], z[9], 1.])); q = hv(c); rel = q - o; h = rel @ t; rd = np.linalg.norm(rel - h[:, None] * t, axis=1) - (r0 + h * .045); inn = np.abs(h) < .054; pen = np.clip(-np.where(inn, rd, 1), 0, None); tp = [nm((lambda u: u - (u @ t) * t)(q[k].mean(0) - o)) for k in fi]; opp = sum(max(0, .55 + tp[0] @ tp[f]) for f in (1, 2, 3)); return .8 * opp + pen.sum() * 4 + (pen ** 2).sum() * 3000 + sum(w * np.where(inn[k], np.maximum(rd[k], 0), .05).min() * 30 for k, w in zip(fi, (2, 1.4, 1.4, 1.2, .5))) + .03 * (c ** 2).sum() + 3 * np.clip(c - 1.1, 0, None).sum() + 3 * np.clip(-.15 - c, 0, None).sum() + .6 * (z[8] ** 2 + z[9] ** 2) + .25 * np.var(c[1:])
    mid = (X0[b(0, 2)] + X0[b(2, 2)] + X0[b(2, '')]) / 3; best = None
    for it in range(12000):
        if it < 5000: z = np.r_[rr.uniform(-.1, 1., 5), mid + rr.normal(0, .02, 3), rr.normal(0, .12, 2)]
        else: k = .35 if it < 9000 else .1; z = best[1] + np.r_[rr.normal(0, .25, 5), rr.normal(0, .010, 3), rr.normal(0, .06, 2)] * k * (rr.random(10) < .5)
        c = cost(z)
        if best is None or c < best[0]: best = (c, z)
    z = best[1]; print('grip', best[0].round(3), z[:5].round(2), z[8:].round(2)); return E(z[:5]), z[5:8], nm(np.array([z[8], z[9], 1.])), hand
def fist(a, sd, c, th=.5):   # the fingers closed by so much
    ix = {k: i for i, k in enumerate(a['B'])}; b = lambda f, j: ix[f'Bip01 {sd} Finger{f}{j}']; H = a['H']; palm = nm(sum((H[b(f, '')] + H[b(f, 2)]) / 2 - H[b(f, 1)] for f in (1, 2, 3))); E = {}
    for f in range(1, 5): x = nm(np.cross(nm(H[b(f, 2)] - H[b(f, '')]), palm)); E.update({b(f, j): rough(None, x, c * k) for j, k in (('', .8), (1, 1.1), (2, .8))})
    x = nm(np.cross(nm(H[b(0, 2)] - H[b(0, '')]), nm(H[b(2, 1)] - H[b(0, 1)]))); E.update({b(0, j): rough(None, x, th * k) for j, k in (('', .4), (1, 1.), (2, .8))}); return E
# ---------------------------------------------------------------- what they do
def rq(S): return Rot.from_matrix(S.reshape(-1, 3, 3)).as_quat().reshape(*S.shape[:-2], 4)
def qr(Q): return Rot.from_quat(Q.reshape(-1, 4)).as_matrix().reshape(*Q.shape[:-1], 3, 3)
def slerp(A, B, k): s = np.sign((A * B).sum(-1, keepdims=True)); s[s == 0] = 1; q = A * (1 - k) + B * s * k; return nm(q)
def clip(a, name, t0, t1, step): m = rig.motion(sorted(glob.glob(R_ + f'Animations/*/{name}.max.fbx'))[-1 if 'walk' in name else 0], step); n = len(m['G']); lo, hi = min(n - 2, int(t0 * FPS / step)), min(n, int(t1 * FPS / step)); p = [rig.pose(a, m, k) for k in range(lo, hi)]; return rq(np.array([s for s, _ in p])), np.array([x[0] for _, x in p])
def join(L, n=9):
    Q, X = L[0]; k = (np.arange(1, n + 1) / (n + 1)); k = k * k * (3 - 2 * k)
    for Q2, X2 in L[1:]: d = X[-1] * [1, 1, 0] - X2[0] * [1, 1, 0]; d = d * 0; Q = np.concatenate([Q[:-n], slerp(Q[-n:], Q2[:n], k[:, None, None]), Q2[n:]]); X = np.concatenate([X[:-n], X[-n:] * (1 - k[:, None]) + X2[:n] * k[:, None], X2[n:]])
    return np.concatenate([slerp(Q[-n:], Q[:n], k[:, None, None]), Q[n:-n]]), np.concatenate([X[-n:] * (1 - k[:, None]) + X[:n] * k[:, None], X[n:-n]])   # and its end into its beginning
def chain(a, S, x0):
    X = np.zeros((len(S), len(a['B']), 3)); X[:, 0] = x0
    for i in range(1, len(a['B'])): p = a['par'][i]; X[:, i] = X[:, p] + np.einsum('tij,j->ti', S[:, p], a['H'][i] - a['H'][p])
    return X
def bend(a, S, E):
    S1 = S.copy(); mv = set()
    for i in range(1, len(a['B'])):
        p = a['par'][i]
        if i in E or p in mv: S1[:, i] = S1[:, p] @ S[:, p].transpose(0, 2, 1) @ S[:, i] @ E.get(i, np.eye(3)); mv.add(i)
    return S1
def stride(a, name):
    """one stride as it was recorded, its end laid on its beginning; -> rotations, hips, metres a second"""
    Q, X = clip(a, name, 0, 99, 1); c, t, l = 0., 0, len(Q) - 1; d = X[t + l] - X[t]; d[2] = 0; v = np.linalg.norm(d) / l * FPS; Q, X1 = Q[t:t + l + 1], X[t:t + l + 1]; k = np.arange(l + 1) / l; yaw = math.atan2(d[0], -d[1]); X1 = X1 - k[:, None] * (X1[-1] - X1[0]); X1[:, :2] -= X1[:, :2].mean(0)
    dq = Rot.from_quat(Q[0]) * Rot.from_quat(Q[-1] * np.sign((Q[0] * Q[-1]).sum(-1, keepdims=True))).inv(); rv = dq.as_rotvec(); Q1 = np.array([(Rot.from_rotvec(rv * k_) * Rot.from_quat(q_)).as_quat() for k_, q_ in zip(k, Q)]); Z = Rot.from_rotvec([0, 0, -yaw]); Q1 = np.array([(Z * Rot.from_quat(q_)).as_quat() for q_ in Q1]); X1 = Z.apply(X1); print('stride', name, 'fit', round(c, 3), l / FPS, 's', round(v, 2), 'm/s turned', round(math.degrees(yaw), 1)); return Q1[:-1], X1[:-1], v
def act(a, q):
    step = 1 if 'walk' in q else 2; speed = None; B = a['B']
    if step == 1: Q, x0, speed = stride(a, q['walk'])
    else:
        Q, x0 = join([clip(a, *c, step) for c in q['clip']])
        if 'upper' in q:
            Q2, _ = join([clip(a, *q['upper'], step)]); up = set(); [up.add(i) for i, b in enumerate(B) if b != f"Bip01 {q.get('keep', '-')} Clavicle" and (b == 'Bip01 Spine1' or a['par'][i] in up)]; n = min(len(Q), len(Q2)); Q, x0 = Q[:n].copy(), x0[:n]; Q2 = Q2[:n]; u = sorted(up); Q[:, u] = Q2[:, u]; s = B.index('Bip01 Spine'); Q[:, s] = slerp(Q[:, s], Q2[:, s], .5)
            if n < len(Q2) or True: k = 9; w = (np.arange(1, k + 1) / (k + 1))[:, None]; Q = np.concatenate([slerp(Q[-k:], Q[:k], w[..., None]), Q[k:-k]]); x0 = np.concatenate([x0[-k:] * (1 - w) + x0[:k] * w, x0[k:-k]])
        if 'left' in q:   # the left arm out of another movement, as it hangs from this back
            Q3, _ = join([clip(a, q['left'], 0, 99, step)]); Q3 = Q3[np.arange(len(Q)) % len(Q3)]; ar = set(); [ar.add(i) for i, b in enumerate(B) if b == 'Bip01 L Clavicle' or a['par'][i] in ar]; ar = sorted(ar); S, S3 = qr(Q), qr(Q3); c = B.index('Bip01 Spine2'); S[:, ar] = (S[:, c] @ S3[:, c].transpose(0, 2, 1))[:, None] @ S3[:, ar]; return S, x0, speed, FPS / step
    return qr(Q), x0, speed, FPS / step
def turnto(d0, n0, d1, n1):   # the turn that lays one pair of directions on another
    f = lambda d, n: (lambda x, z: np.stack([x, np.cross(z, x), z], 1))(nm(d), nm(n - (n @ nm(d)) * nm(d))); return f(np.asarray(d1, float), np.asarray(n1, float)) @ f(np.asarray(d0, float), np.asarray(n0, float)).T
def steer(a, S, x0, q, fps, org):
    """a recorded movement, and over it what this one does: leans, looks, and hands that go where they should. Everything as they see it: x to their right, y ahead, z up, from between their hips"""
    B = a['B']; bi = lambda k: B.index('Bip01 ' + k); H = a['H']; S = S.copy(); fl = np.array([-1., -1, 1]); under = {}
    for i in range(len(B)):
        j = i
        while j > 0: under.setdefault(j, []).append(i); j = a['par'][j]
    turn = lambda k, i, R: S[k].__setitem__(under[i], R @ S[k][under[i]])
    ax = np.eye(3)
    for k in range(len(S)):
        d = q['do'](k / fps); q['k'] = k
        for b, w in (('Spine', .4), ('Spine1', .3), ('Spine2', .3)): turn(k, bi(b), rough(None, ax[2], d.get('twist', 0) * w) @ rough(None, ax[1], d.get('side', 0) * w) @ rough(None, ax[0], d.get('lean', 0) * w))
        for b, w in (('Neck', .4), ('Head', .6)): turn(k, bi(b), rough(None, ax[2], d.get('yaw', 0) * w) @ rough(None, ax[0], -d.get('pitch', 0) * w) @ rough(None, ax[1], d.get('roll', 0) * w))
        if k == 0: X = chain(a, S[:1], x0[:1])[0]
        else: X = chain(a, S[k:k + 1], x0[k:k + 1])[0]
        if 'LR' in d: d.update(d['LR'](lambda b: (X[bi(b)] - org) * fl, lambda b, v: S[k, bi(b)] @ (np.array(v) * fl) * fl))
        for sd, o in (('L', -1), ('R', 1)):
            h = d.get(sd)
            if h is None: continue
            u, f, w = bi(f'{sd} UpperArm'), bi(f'{sd} Forearm'), bi(f'{sd} Hand'); A = X[u]; T = np.asarray(h['at'], float) * fl + org; l1, l2 = np.linalg.norm(H[f] - H[u]), np.linalg.norm(H[w] - H[f]); v = T - A; L_ = min(np.linalg.norm(v), (l1 + l2) * .995); v = nm(v); T = A + v * L_
            pole = np.asarray(h.get('elbow', (o * .55, -.35, -.75)), float) * fl; pole = nm(pole - (pole @ v) * v); c = (l1 * l1 + L_ * L_ - l2 * l2) / (2 * l1 * L_); E = A + v * l1 * c + pole * l1 * math.sqrt(max(0, 1 - c * c))
            up0, fo0 = X[f] - X[u], X[w] - X[f]; n0 = np.cross(up0, fo0); up1, fo1 = E - A, T - E; n1 = np.cross(up1, fo1); n0 = n0 if np.linalg.norm(n0) > 1e-4 else n1; turn(k, u, turnto(up0, n0, up1, n1)); fo0 = S[k, f] @ (H[w] - H[f]); nn = S[k, u] @ S[k, u].T @ n1; turn(k, f, turnto(fo0, nn - (nn @ nm(fo0)) * nm(fo0), fo1, n1))
            if 'fing' in h:
                fd = nm(H[bi(f'{sd} Finger2')] - H[w]); pm = nm(sum((H[bi(f'{sd} Finger{i}')] + H[bi(f'{sd} Finger{i}2')]) / 2 - H[bi(f'{sd} Finger{i}1')] for i in (1, 2, 3))); G = turnto(fd, pm, np.asarray(h['fing'], float) * fl, np.asarray(h['palm'], float) * fl)
                ax_ = nm(fo1); rel = Rot.from_matrix(G @ S[k, w].T).as_rotvec(); tw = float(np.clip(rel @ ax_, -1.6, 1.6)) * .5; S[k, f] = rough(None, ax_, tw) @ S[k, f]; [S[k].__setitem__(i, rough(None, ax_, tw) @ S[k, i]) for i in under[f] if i not in under[w] and i != f]; turn(k, w, G @ S[k, w].T)
            if 'curl' in h:
                cu = np.broadcast_to(h['curl'], 4); E_ = {i: m for j in range(4) for i, m in fist(a, sd, float(cu[j]), h.get('thumb', .4)).items() if f'Finger{j + 1}' in B[i] or 'Finger0' in B[i]}
                for i in under[w]:
                    if i in E_: S[k, i] = S[k, a['par'][i]] @ E_[i]
            X = chain(a, S[k:k + 1], x0[k:k + 1])[0]
    return S, x0
# ---------------------------------------------------------------- the light that was traced for them
def average(U, X, texs):   # what colour they are, roughly, for the light they throw back
    col = np.full((len(U), 3), .3)
    for k, ks in (('head', ('head', 'eye')), ('body', ('cloth', 'hand')), ('hair', ('hair',))):
        if k not in texs: continue
        c = (np.asarray(Image.open(texs[k] + '_color.tga').convert('RGB').resize((512, 512))) / 255.) ** 2.2; s = np.isin(X, [KIND[j] for j in ks]); uv = U[s] % 1; col[s] = c[((1 - uv[:, 1]) * 511).astype(int), (uv[:, 0] * 511).astype(int)]
    return col
def lit(r):
    q, wv, wn, X = r['q'], r['wv'], r['wn'], r['X']; n = q['n']; N_ = len(wv); sk = np.where(np.isin(X, (KIND['head'], KIND['hand'])))[0]
    if 'walk' in q or 'ride' in q:
        try: e = np.load(LIT + 'ao.npz')[n]; e = e if e.ndim == 2 else np.repeat(e[:, None], 3, 1); assert len(e) == N_
        except Exception as x: print(n, 'no shade yet', x); e = np.full((N_, 3), .8)
        return e, np.zeros((N_, 3))
    try: L = [np.maximum(np.load(LIT + f'{"s" if os.environ.get("CROWN") else "f"}{k}.npz')[n], 0) for k in range(3)]; assert len(L[0]) == N_
    except Exception as x: print(n, 'no light yet', x); return np.full((N_, 3), .5), np.zeros((N_, 3))
    if len(sk): T = cKDTree(wv[sk]); d, i = T.query(wv[sk], 32); al = (wn[sk][i] * wn[sk][:, None]).sum(2) > .3   # light goes a few millimetres into skin and comes out beside: more so the red
    for k in range(3 if len(sk) else 0):
        o = L[k].copy()
        for ch, r_ in enumerate((.0055, .003, .002)): w = np.exp(-(d / r_) ** 2) * al; o[sk, ch] = (L[k][sk, ch][i] * w).sum(1) / w.sum(1)
        L[k] = o
    hr = np.where(X == KIND['hair'])[0]   # light goes through hair: what is in its shade gets much of what falls on the strands round it
    if len(hr):
        al = average(r['U'], X, r['tex']) @ [.3, .6, .1]; sk_ = face_light(r); cap = np.where((X == KIND['head']) & (al < .40 * sk_))[0] if sk_ > .09 else np.zeros(0, int); to = np.r_[hr, cap]
        for c0 in range(0, len(to), 1500):
            t = to[c0:c0 + 1500]; D = ((wv[t][:, None] - wv[hr][None]) ** 2).sum(2); w = np.exp(-D / .055 ** 2) * (.12 + np.clip(wn[t] @ wn[hr].T, 0, 1)); w /= w.sum(1, keepdims=True); mix = np.where(np.isin(t, cap), .6, .92)[:, None]
            if c0 == 0: L0 = [l.copy() for l in L]; L = [l.copy() for l in L]
            for k in range(3): L[k][t] = (1 - mix) * L0[k][t] + mix * (w @ L0[k][hr])
    Y = np.array([.3, .6, .1]); e = np.where(np.abs(wn[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); t = nm(np.cross(wn, e)); b = np.cross(wn, t); AX = [(math.sqrt(2 / 3), 0), (-1 / math.sqrt(6), 1 / math.sqrt(2)), (-1 / math.sqrt(6), -1 / math.sqrt(2))]; E = sum(L) / 3; g = sum((t * a[0] + b * a[1]) * (l @ Y)[:, None] for l, a in zip(L, AX)) / np.maximum(E @ Y, .004)[:, None]; return E, g / np.maximum(1, np.linalg.norm(g, axis=1) / .98)[:, None]
def make(n):
    q = WHO[n]; d = glob.glob(R_ + f"Avatars/*/{q['who']}")[0]; a = rig.load(f"{d}/Export/{q['who']}_facial.fbx"); v = a['v']; [v.__iadd__(a['K'][k] * s) for k, s in q.get('face', {}).items() if k in a['K']]; blink = a['K'].get('AU_45_Blink'); B = a['B']; bi = lambda k: B.index('Bip01 ' + k)
    S, x0, speed, fps = act(a, q); org = x0[0] * [1, 1, 0]; ix = [B.index(k) for k in KEEP[:-1]]; up = lambda i: KEEP.index(B[i]) if B[i] in KEEP else up(a['par'][i]); W = np.zeros((len(v), NB), np.float32)
    for i in range(len(B)): W[:, up(i)] += a['W'][:, i]
    if 'sit' in q:
        X = chain(a, S[:1], x0[:1]); p = rig.skin(a, S[0], X[0]); th = a['W'][:, [bi('L Thigh'), bi('R Thigh'), bi('Pelvis')]].sum(1) > .7; x0 = x0 + [0, 0, q['sit'] - p[th][:, 2].min()]
    if 'do' in q: S, x0 = steer(a, S, x0, q, fps, org)
    # what they hold
    things = []; h = q.get('hold'); mid = len(S) // 2; X = chain(a, S, x0)
    if h in ('tumbler', 'cup'):
        sd = 'R' if X[0, bi('R Hand'), 2] > X[0, bi('L Hand'), 2] else 'L'; E, c, ax, hb = grip(a, S[0], X[0], sd, .0335 if h == 'tumbler' else .036); S = bend(a, S, E); X = chain(a, S, x0)
        if h == 'tumbler': things += [(*lathe(c - ax * .052, ax, [(.001, 0), (.027, 0), (.031, .004), (.036, .105), (.0345, .105), (.029, .012), (.001, .012)]), (.02, .02, .02), 'glass')]
        else: things += [(*lathe(c - ax * .055, ax, [(.001, 0), (.0325, 0), (.0335, .002), (.0385, .100)]), (.50, .40, .29), 'paper'), (*lathe(c - ax * .055, ax, [(.0385, .099), (.0405, .100), (.0405, .106), (.037, .108), (.036, .114), (.030, .115), (.001, .113)]), (.03, .025, .02), 'plain')]
        at = (hb, 0)
    elif h == 'phone':
        sd = 'R' if X[mid, bi('R Hand'), 2] > X[mid, bi('L Hand'), 2] else 'L'; f = lambda i, j: X[mid, bi(f'{sd} Finger{i}{j}')]; hd = X[mid, bi('Head')] + S[mid, bi('Head')] @ [0, -.08, .06]; c = (f(1, 1) + f(2, 1) + f(3, 1) + f(1, 2) + f(2, 2) + f(3, 2)) / 6; u = nm(f(2, '') - X[mid, bi(f'{sd} Hand')]); z = nm(hd - c); u = nm(u - (u @ z) * z); s = np.cross(u, z); c = c + z * .016 + u * .012; things += [(*slab(c, (s, u, z), (.0365, .076, .0042), .004), (.014, .014, .017), 'plain'), (np.array([c + z * .0046 + s * i * .034 + u * j * .073 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), np.array([(0, 1, 2), (0, 2, 3)]), (.55, .70, 1.), 'glow')]; at = (bi(f'{sd} Hand'), mid)
    elif h == 'case':
        S = bend(a, S, {**fist(a, 'R', 1.25, .7)}); X = chain(a, S, x0); k = len(S) // 4; c = X[k, bi('R Finger2')] * .5 + X[k, bi('R Finger21')] * .5 + [0, 0, -.022]; lea = (.085, .040, .018); y = np.array([0., 1, 0]); xx = np.array([1., 0, 0]); zz = np.array([0, 0, 1.]); o = c - zz * .205
        things += [(*slab(o, (y, zz, xx), (.205, .150, .046), .014), lea, 'plain'), (*slab(o + zz * .035, (y, zz, xx), (.207, .0025, .048), .002), (.05, .022, .010), 'plain'), (*tube([c + y * t_ + zz * h_ for t_, h_ in ((-.062, -.055), (-.060, -.02), (-.048, -.004), (-.02, 0), (.02, 0), (.048, -.004), (.060, -.02), (.062, -.055))], .0085), (.055, .025, .012), 'plain')] + [(*slab(o + zz * .035 + y * t_ - xx * .049, (y, zz, xx), (.013, .017, .003), .002), (.62, .50, .26), 'steel') for t_ in (-.12, .12)] + [(*slab(o + zz * .035 + y * t_ + xx * .049, (y, zz, xx), (.013, .017, .003), .002), (.62, .50, .26), 'steel') for t_ in (-.12, .12)]; at = ('thing', k)
    if 'props' in q: things += [(np.asarray(v_, float) * [-1, -1, 1] + org, f_, c_, k_, o_) for v_, f_, c_, k_, o_ in q['props']()]; at = ('still', 0) if h is None else at
    # one point for each place, normal and spot on the picture
    c = a['T'].ravel(); mats = a['mats']; key = np.c_[a['lv'][c], np.round(a['uv'][c] * 8192), np.round(a['nn'][c] * 60), a['mt'].repeat(3)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); F = inv.ravel().reshape(-1, 3); c = c[first]; P, N, U, Wv, mt = v[a['lv'][c]], a['nn'][c], a['uv'][c] % 1.0000001, W[a['lv'][c]], a['mt'].repeat(3)[first]; name = lambda *k: np.array([any(j in x for j in k) for x in mats])[mt]
    tex = {('head' if 'head' in x else 'glasses' if 'glasses' in x else 'hair' if 'opacity' in x else 'body'): f'{d}/Textures/{x}' for x in mats}; fin = lambda *k: Wv[:, [i for i, j in enumerate(KEEP) if any(b in j for b in k)]].sum(1) > .5
    X_ = np.where(name('glasses'), KIND['lens'], np.where(name('opacity'), KIND['hair'], np.where(fin('Eye ') | (Wv[:, 6] + Wv[:, 7] > .5), KIND['eye'], np.where(name('head'), KIND['head'], np.where(fin('Hand', 'Finger'), KIND['hand'], KIND['cloth'])))))
    lids = {}; B0 = blink[a['lv'][c]] if blink is not None else np.zeros_like(P)
    for s in 'RL':   # how the lids turn to shut, found from the shape that shuts them
        i = KEEP.index(f'Bip01 {s}EyeBlinkTop'); hh = a['H'][ix[i]]; k = (Wv[:, i] > .3) & (X_ == KIND['head']); r = P[k] - hh; dv = B0[k]; z = np.zeros(k.sum()); A = np.concatenate([np.stack([z, r[:, 2], -r[:, 1]], 1), np.stack([-r[:, 2], z, r[:, 0]], 1), np.stack([r[:, 1], -r[:, 0], z], 1)]); lids[i] = np.linalg.lstsq(A, dv.T.ravel(), rcond=None)[0] if k.any() else np.zeros(3)
    hr = X_ == KIND['hair']; hc = a['H'][bi('Head')] + [0, -.01, .09]; N[hr] = nm(.30 * N[hr] + .70 * nm(P[hr] - hc))   # hair is lit as a whole, not leaf by leaf
    n0 = len(P); D = mean_normals(P, F); P, N, D, U, Wv, X_, F = finer(P, N, D, U, Wv, X_, F, np.where(~np.isin(X_[F[:, 0]], (KIND['hair'], KIND['lens'], KIND['eye'])))[0])
    if 'glasses' in tex:   # frames are solid, what is in them is clear
        g = X_ == KIND['lens']; im = np.asarray(Image.open(tex['glasses'] + '_opacity_color.tga').convert('RGBA') if os.path.exists(tex['glasses'] + '_opacity_color.tga') else Image.open(tex['glasses'] + '_color.tga').convert('RGBA')); G = np.where(g[F[:, 0]])[0]; uv = U[F[G]].mean(1) % 1; al = im[((1 - uv[:, 1]) * (im.shape[0] - 1)).astype(int), (uv[:, 0] * (im.shape[1] - 1)).astype(int)]; print('glasses', len(G), 'clear', (al[:, 3] < 200).sum(), al.mean(0)); so = G[al[:, 3] >= 200]; o = len(P); j = F[so].ravel(); P, N, U, Wv, X_ = np.r_[P, P[j]], np.r_[N, N[j]], np.r_[U, np.tile(code((.05, .045, .04)), (len(j), 1))], np.r_[Wv, Wv[j]], np.r_[X_, np.full(len(j), KIND['plain'])]; F[so] = np.arange(len(j)).reshape(-1, 3) + o; tex.pop('glasses')
    for tv, tf, col, kd, *own in things:   # from where it is held back to the pose everything rests in
        i, k = at if not own else ('still', 0) if own[0] == 'still' else (bi(own[0]), 0); i = 'thing' if i == 'still' else i; tf = np.array(tf); o = len(P); tn = mean_normals(tv, tf)
        if i != 'thing': tv = (tv - X[k, i]) @ S[k, i] + a['H'][i]; tn = tn @ S[k, i]
        w = np.zeros((len(tv), NB), np.float32); w[:, NB - 1 if i == 'thing' else KEEP.index(B[i])] = 1; P = np.r_[P, tv]; N = np.r_[N, tn]; U = np.r_[U, np.broadcast_to(code(col), (len(tv), 2))]; Wv = np.r_[Wv, w]; X_ = np.r_[X_, np.full(len(tv), KIND[kd])]; F = np.r_[F, tf + o]
    print(n, n0, '->', len(P), 'points', len(F), 'triangles', len(S) / fps, 's')
    # step by step, turned to look along +y as everybody here
    Zr = np.diag([-1., -1, 1]); r = np.random.default_rng(sum(map(ord, n))); T_ = len(S) / fps; bl, sac, t = [], [], 1.2
    while t < T_ - .4 and speed is None: bl.append(t); t += r.choice([.4, 2.4, 3.6, 5.]) + r.random()
    t = 0
    while t < T_: sac.append((t, r.normal(0, .06), r.normal(0, .03))); t += r.choice([.6, 1.1, 2.1, 3.2])
    hip = x0.mean(0) * [1, 1, 0] if speed else org; Qs, Xs = np.zeros((len(S), NB, 4)), np.zeros((len(S), NB, 3)); hb = bi('R Hand'); fo = bi('R UpperArm')
    for k in range(len(S)):
        t = k / fps; bk = max([0.] + [max(0, 1 - abs(t - b_) / .13) for b_ in bl]); sx = [e for e in sac if e[0] <= t][-1]; G = S[k][ix].copy(); x = X[k][ix].copy()
        for j, w in lids.items():
            an = np.linalg.norm(w) * bk
            if an > 1e-4: G[j] = G[j] @ rough(None, nm(w), an)
        for j in (6, 7): G[j] = G[j] @ rough(None, (0, 0, 1), sx[1]) @ rough(None, (1, 0, 0), sx[2])
        x = x - hip - np.einsum('nij,nj->ni', G, a['H'][ix]); 
        if things and at[0] == 'thing': d_ = X[k, hb] - X[k, fo]; d0 = X[at[1], hb] - X[at[1], fo]; ph = .22 * (math.atan2(d_[1], -d_[2]) - math.atan2(d0[1], -d0[2])); g = rough(None, (1, 0, 0), ph); cc = lambda k_: X[k_, bi('R Finger2')] * .5 + X[k_, bi('R Finger21')] * .5; xt = cc(k) - hip - g @ cc(at[1])
        elif at[0] == 'still' if things else False: g, xt = np.eye(3), -hip
        else: g, xt = np.eye(3), np.zeros(3)
        G = np.concatenate([G, g[None]]); x = np.concatenate([x, xt[None]]); Qs[k] = Rot.from_matrix(Zr @ G @ Zr).as_quat(); Xs[k] = x @ Zr
    P = P @ Zr; N = N @ Zr
    for k in range(1, len(S)): Qs[k] *= np.where((Qs[k] * Qs[k - 1]).sum(1) < 0, -1, 1)[:, None]
    ob = np.argsort(-Wv, 1)[:, :4]; bw = np.take_along_axis(Wv, ob, 1); bw /= bw.sum(1, keepdims=True); k = 0; GG = qr(Qs[k]); pv = sum(Wv[:, j:j + 1] * (P @ GG[j].T + Xs[k][j]) for j in range(NB)); pn = nm(sum(Wv[:, j:j + 1] * (N @ GG[j].T) for j in range(NB))); ca, sa = math.cos(q['at'][3]), math.sin(q['at'][3]); M = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]]); wv, wn = pv @ M + q['at'][:3], pn @ M; print('  stands', wv.min(0).round(2), wv.max(0).round(2))
    r = dict(q=q, P=P, N=N, U=U, X=X_, F=F, bi=ob, bw=bw, Q=Qs, Xs=Xs, L=len(S) / fps, wv=wv, wn=wn, tex=tex, speed=speed); pickle.dump(r, open(f'{HERE}/out/{n}.pkl', 'wb')); kd = np.array([1, 0, 0, 7, 13, 9, 8, 3, 13, 12, 11, 1, 1, 8])[X_]; pickle.dump(dict(n=n, wv=wv, wn=wn, F=F, col=np.where((X_ >= 4)[:, None] & (X_ != KIND['hair'])[:, None], decode(U), average(U, X_, tex)), kind=kd, at=q['at'], lamp=None, walk=speed is not None), open(LIT + f'p-{n}.pkl', 'wb')); return r
def code(c): c = np.clip(np.round(np.maximum(np.array(c, float), 0) ** (1 / 2.2) * 255), 0, 255).T; return np.array([(c[0] * 256 + c[1]) / 65535, c[2] / 255]).T
def decode(U): a = np.round(U[:, 0] * 65535).astype(int); return (np.stack([a // 256, a % 256, np.round(U[:, 1] * 255)], 1) / 255.) ** 2.2
def pictures(r, T):
    n = r['q']['n']; tot = 0
    for k, f in r['tex'].items():
        c = Image.open(f + '_color.tga'); z = {'head': 2048, 'body': 1024, 'hair': 1024}[k]; c = (c.convert('RGBA') if k == 'hair' else c.convert('RGB')); c = c.resize((min(z, c.width),) * 2, Image.LANCZOS) if c.width > z else c; c.save(f'{T}people-{n}-{k}.webp', quality=88, method=5, exact=True); tot += os.path.getsize(f'{T}people-{n}-{k}.webp')
        if k != 'hair': nr, sp = np.asarray(Image.open(f + '_normal.tga').convert('RGB')), np.asarray(Image.open(f + '_specular.tga').convert('L').resize(Image.open(f + '_normal.tga').size)); Image.fromarray(np.dstack([nr[..., 0], nr[..., 1], sp])).resize((1024, 1024), Image.LANCZOS).save(f'{T}people-{n}-{k}-n.webp', quality=86, method=5, use_sharp_yuv=True); tot += os.path.getsize(f'{T}people-{n}-{k}-n.webp')
    print(n, 'pictures', round(tot / 1e6, 2), 'MB')
LTOP, LPOW = 24., 2.6
def soles(p):   # heel and ball of each foot, for the shade under them
    o = []
    for sd in 'LR':
        for b, h in (('Foot', 0), ('Toe0', 1)):
            j, both = KEEP.index(f'Bip01 {sd} {b}'), [KEEP.index(f'Bip01 {sd} {c}') for c in ('Foot', 'Toe0')]; m = p['P'][np.isin(p['bi'][:, 0], both)]; lo, hi = m.min(0), m.max(0); o.append([j, round(float(lo[0] + hi[0]) / 2, 4), round(float(hi[1] - .09 if h else lo[1] + .05), 4), 0])
    return o
def face_light(p):   # how light their skin is, so that what is much darker on the head's picture can be told to be hair
    X, P = p['X'], p['P']; e = P[X == KIND['eye']].mean(0); s = (X == KIND['head']) & (np.abs(P[:, 2] - e[2] + .04) < .03) & (np.abs(P[:, 0]) < .05) & (P[:, 1] > e[1] - .02); c = average(p['U'][s], X[s], p['tex']); return round(float(np.median(c @ [.3, .6, .1])), 4)
def write(ps, T, file='people.bin'):
    blob = b''; W_ = []
    for p in ps:
        E, g = lit(p); P, F = p['P'], p['F']; k = p['X'][F[:, 0]]; cl = np.isin(k, (KIND['glass'], KIND['lens'])); hr = k == KIND['hair']; so = ~cl & ~hr; F = np.concatenate([F[so], F[hr], F[cl]]); used, ix = np.unique(F.ravel(), return_index=True); o = used[np.argsort(ix)]; to = np.zeros(len(P), int); to[o] = np.arange(len(o)); F = to[F]; m = len(o); P = P[o]; l0, h0 = P.min(0) - 1e-4, P.max(0) + 1e-4; r = np.zeros(m, dtype=[('p', '<u2', 3), ('_', '<u2'), ('n', 'i1', 4), ('u', '<u2', 2), ('b', 'u1', 4), ('w', 'u1', 4), ('e', 'u1', 4), ('g', 'i1', 4)]); r['p'] = np.round((P - l0) / (h0 - l0) * 65535); r['n'][:, :3] = np.round(p['N'][o] * 127); r['u'] = np.round(np.clip(p['U'][o], 0, 1) * 65535); r['b'] = p['bi'][o]; w = np.round(p['bw'][o] * 255).astype(int); w[:, 0] += 255 - w.sum(1); r['w'] = w; r['e'][:, :3] = np.round(np.clip(E[o] / LTOP, 0, 1) ** (1 / LPOW) * 255); r['e'][:, 3] = p['X'][o]; r['g'][:, :3] = np.round(np.clip(g[o], -1, 1) * 127)
        ptr = len(blob); blob += r.tobytes(); ip = len(blob); blob += F.astype('<u4').tobytes(); cp = len(blob); xs = float(np.abs(p['Xs']).max()) + 1e-6; blob += np.concatenate([np.round(p['Q'] * 32767), np.round(p['Xs'] / xs * 32767)], 2).astype('<i2').tobytes(); blob += b' ' * (-len(blob) % 4); q = p['q']; W_.append(dict(n=q['n'], v=ptr, vn=m, i=ip, ni=int(so.sum() * 3), nh=int(hr.sum() * 3), ng=int(cl.sum() * 3), c=cp, N=len(p['Q']), L=p['L'], xs=xs, lo=l0.tolist(), hi=h0.tolist(), at=list(map(float, q['at'])), walk=dict(speed=p['speed'], feet=soles(p)) if p['speed'] else dict(speed=0, ride=1) if p['q'].get('ride') else None, skin=face_light(p) if p['tex'] else 0, tex=list(p['tex'])))
    h = json.dumps(dict(bones=NB, top=[LTOP, LPOW], pave=.102, who=W_, kinds=KIND), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); out = b'FOLK' + struct.pack('<I', len(h)) + h + blob; open(T + file, 'wb').write(gzip.compress(out, 9)); print(file, round(len(out) / 1e6, 2), 'MB, packed', round(os.path.getsize(T + file) / 1e6, 2))
def strip(out, names):
    from PIL import ImageDraw; rows = []
    for n in names:
        r = pickle.load(open(f'{HERE}/out/{n}.pkl', 'rb')); col = average(r['U'], r['X'], r['tex']); pl = (r['X'] >= 4) & (r['X'] != 7); col[pl] = decode(r['U'][pl]); col = col ** (1 / 2.2) * 255; F = r['F']; row = Image.new('RGB', (8 * 240, 300), (70, 70, 75))
        for j in range(8):
            k = int(j * len(r['Q']) / 8); G = qr(r['Q'][k]); W = np.zeros((len(r['P']), NB)); np.put_along_axis(W, r['bi'], r['bw'], 1); v = sum(W[:, i:i + 1] * (r['P'] @ G[i].T + r['Xs'][k][i]) for i in range(NB)); th = pi - .6; v = v @ np.array([[math.cos(th), -math.sin(th), 0], [math.sin(th), math.cos(th), 0], [0, 0, 1]]).T; t = v[F]; nn = nm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])); sh = np.clip(.45 + .55 * (nn @ np.array([.3, -.8, .5])), .15, 1); im = Image.new('RGB', (240, 300), (70, 70, 75)); dr = ImageDraw.Draw(im); fc = col[F[:, 0]]; z0 = r['wv'][:, 2].min() * 0
            for i in np.argsort(-t[:, :, 1].mean(1)):
                if nn[i, 1] < .2: dr.polygon([(120 + p[0] * 152, 288 - p[2] * 152) for p in t[i]], fill=tuple(int(x) for x in fc[i] * sh[i]))
            row.paste(im, (j * 240, 0))
        ImageDraw.Draw(row).text((4, 4), f"{n} {r['L']:.1f}s {r['speed'] or ''}", fill=(255, 255, 0)); rows.append(row)
    im = Image.new('RGB', (1920, 300 * len(rows))); [im.paste(r, (0, i * 300)) for i, r in enumerate(rows)]; im.save(out, quality=88)
if __name__ == '__main__':
    os.makedirs(HERE + '/out', exist_ok=True)
    if sys.argv[1] == 'strip': strip(sys.argv[2], sys.argv[3:])
    elif sys.argv[1] == 'make': [make(n) for n in sys.argv[2:]]
    elif sys.argv[1] == 'pics': [pictures(pickle.load(open(f'{HERE}/out/{n}.pkl', 'rb')), sys.argv[2]) for n in sys.argv[3:]]
    else: write([pickle.load(open(f'{HERE}/out/{n}.pkl', 'rb')) for n in (sys.argv[2:] or [*WHO, *([] if os.environ.get('CROWN') else ['desk', 'towels', 'plants'])])], sys.argv[1], 'street-folk.bin' if os.environ.get('CROWN') else 'people.bin')
