"""People, from MakeHuman's own free (CC0) body: a base, changed towards age, build and face; bones; and a pose. Metres, z up, facing +y, feet on the ground.
B = Body(gender=1, age=40, weight=.5, muscle=.5, height=.5, race=(afr, asi, cau), face={'nose/nose-hump-incr': .4})   B.P = Pose(...); B.skin(verts, weights)"""
import numpy as np, os, json, math
MH = os.environ.get('MAKEHUMAN', 'makehuman/data/'); V = lambda *a: np.array(a, float); pi = math.pi
def _obj():
    v, F, UV, FT, G, g = [], [], [], [], [], ''
    for l in open(MH + '3dobjs/base.obj'):
        q = l.split()
        if not q: continue
        if q[0] == 'v': v.append([float(x) for x in q[1:4]])
        elif q[0] == 'vt': UV.append([float(x) for x in q[1:3]])
        elif q[0] == 'g': g = q[1]
        elif q[0] == 'f': c = [x.split('/') for x in q[1:]]; F.append([int(x[0]) - 1 for x in c]); FT.append([int(x[1]) - 1 for x in c]); G.append(g)
    return np.array(v), F, np.array(UV), FT, np.array(G)
BASE, FACES, UVS, FUV, GROUP = _obj(); NV = len(BASE); _T = {}
def target(n):
    if n not in _T:
        f = MH + 'targets/' + n + '.target'
        if not os.path.exists(f): _T[n] = None
        else: a = np.array([[float(x) for x in l.split()] for l in open(f) if l.strip() and l[0] != '#']); _T[n] = (a[:, 0].astype(int), a[:, 1:4]) if len(a) else None
    return _T[n]
SK = json.load(open(MH + 'rigs/default.mhskel')); WT = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']; BONES = []; 
def _order(p):
    for k in sorted(k for k, b in SK['bones'].items() if b['parent'] == p): BONES.append(k); _order(k)
_order(None); BI = {b: i for i, b in enumerate(BONES)}; PAR = np.array([BI.get(SK['bones'][b]['parent'], -1) for b in BONES]); W = np.zeros((NV, len(BONES)), np.float32)
for b, L in WT.items():
    for i, w in L: W[int(i), BI[b]] = w
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
def tri(x, a, m, b): return max(0., 1 - 2 * x), 1 - abs(2 * x - 1), max(0., 2 * x - 1)
def rot(ax, a): ax = np.asarray(ax, float) / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
def between(a, b): a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); return np.eye(3) if s < 1e-9 else rot(c, math.atan2(s, a @ b))
class Body:
    def __init__(s, gender=1., age=35, weight=.5, muscle=.5, height=.5, prop=.5, race=(0, 0, 1), face={}, expr={}):
        a = (age - 1) / 48 if age < 25 else (age - 25) / 130 + .5; old = max(0, a * 2 - 1); young = max(0, (a - .1875) * 3.2) if a < .5 else 1 - old; child = max(0, min(1, 5.333 * a) - young) if a < .5 else 0; A = dict(child=child, young=young, old=old); Gd = dict(male=gender, female=1 - gender); Rc = dict(african=race[0], asian=race[1], caucasian=race[2]); mu = dict(zip(('minmuscle', 'averagemuscle', 'maxmuscle'), tri(muscle, 0, .5, 1))); we = dict(zip(('minweight', 'averageweight', 'maxweight'), tri(weight, 0, .5, 1))); v = BASE.copy(); s.used = []
        def add(n, w):
            t = target(n)
            if w > 1e-4 and t is not None: v[t[0]] += t[1] * w; s.used.append(n)
        for g, gw in Gd.items():
            for ag, aw in A.items():
                for r, rw in Rc.items(): add(f'macrodetails/{r}-{g}-{ag}', gw * aw * rw)
                for m, mw in mu.items():
                    for q, qw in we.items():
                        k = gw * aw * mw * qw; add(f'macrodetails/universal-{g}-{ag}-{m}-{q}', k); add(f'macrodetails/height/{g}-{ag}-{m}-{q}-maxheight', k * max(0, 2 * height - 1)); add(f'macrodetails/height/{g}-{ag}-{m}-{q}-minheight', k * max(0, 1 - 2 * height)); add(f'macrodetails/proportions/{g}-{ag}-{m}-{q}-idealproportions', k * max(0, 2 * prop - 1)); add(f'macrodetails/proportions/{g}-{ag}-{m}-{q}-uncommonproportions', k * max(0, 1 - 2 * prop))
        for n, w in face.items(): assert target(n) is not None, n; add(n, w)
        for n, w in expr.items():
            for r, rw in Rc.items(): add(f'expression/units/{r}/{n}', w * rw)
        s.v = np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1) * .1; J = {k: s.v[i].mean(0) for k, i in SK['joints'].items()}; s.head = np.array([J[SK['bones'][b]['head']] for b in BONES]); s.tail = np.array([J[SK['bones'][b]['tail']] for b in BONES]); z = s.v[[i for f, g in zip(FACES, GROUP) if g == 'body' for i in f]][:, 2].min(); s.v[:, 2] -= z; s.head[:, 2] -= z; s.tail[:, 2] -= z; s.J = {b: s.head[BI[b]] for b in BONES}; s.JT = {b: s.tail[BI[b]] for b in BONES}
    def height(s): return s.v[:13380, 2].max()
class Pose:
    """turns bones about their heads, in the lane's own directions (x right hand side of who looks at them, y forwards, z up)"""
    def __init__(s, B): s.B = B; n = len(BONES); s.R = np.repeat(np.eye(3)[None], n, 0); s.t = np.zeros((n, 3)); s.shift = np.zeros(3); s.solve()
    def solve(s):
        n = len(BONES); s.G = np.zeros((n, 3, 3)); s.H = np.zeros((n, 3))
        for i in range(n):
            p = PAR[i]
            if p < 0: s.G[i] = s.R[i]; s.H[i] = s.B.head[i] + s.shift
            else: s.G[i] = s.G[p] @ s.R[i]; s.H[i] = s.H[p] + s.G[p] @ (s.B.head[i] - s.B.head[p])
        return s
    def turn(s, b, ax, a):   # world axis, on top of what it does already
        i = BI[b]; p = PAR[i]; Gp = s.G[p] if p >= 0 else np.eye(3); s.R[i] = Gp.T @ rot(ax, a) @ Gp @ s.R[i]; return s.solve()
    def set(s, b, M): i = BI[b]; p = PAR[i]; Gp = s.G[p] if p >= 0 else np.eye(3); s.R[i] = Gp.T @ M @ Gp @ s.R[i]; return s.solve()
    def own(s, b, ax, a): i = BI[b]; s.R[i] = s.R[i] @ rot(ax, a); return s.solve()   # about an axis given in the rest pose
    def at(s, b): return s.H[BI[b]].copy()
    def end(s, b): i = BI[b]; return s.H[i] + s.G[i] @ (s.B.tail[i] - s.B.head[i])
    def limb(s, a1, a2, b1, b2, c, goal, pole):
        """two bones (each in two halves for the twist) so that joint c lands on goal, the middle joint towards pole"""
        A, M, E = s.at(a1), s.at(b1), s.at(c); l1, l2 = np.linalg.norm(M - A), np.linalg.norm(E - M); d = goal - A; D = np.linalg.norm(d); D_ = min(D, (l1 + l2) * .999); d = d / D; x = (l1 * l1 - l2 * l2 + D_ * D_) / (2 * D_); h = math.sqrt(max(l1 * l1 - x * x, 0)); q = pole - A; q = q - d * (q @ d); q /= np.linalg.norm(q) + 1e-9; M2 = A + d * x + q * h; s.set(a1, between(M - A, M2 - A)); M, E = s.at(b1), s.at(c); s.set(b1, between(E - M, A + d * D_ - M)); return s
    def arm(s, sd, goal, pole): return s.limb(f'upperarm01.{sd}', f'upperarm02.{sd}', f'lowerarm01.{sd}', f'lowerarm02.{sd}', f'wrist.{sd}', np.asarray(goal, float), np.asarray(pole, float))
    def leg(s, sd, goal, pole): return s.limb(f'upperleg01.{sd}', f'upperleg02.{sd}', f'lowerleg01.{sd}', f'lowerleg02.{sd}', f'foot.{sd}', np.asarray(goal, float), np.asarray(pole, float))
    def hand(s, sd, fwd, palm):
        """fingers point along fwd, the palm looks along palm; half of the turn is in the forearm, as in life"""
        i = BI[f'wrist.{sd}']; f0 = s.G[i] @ (s.B.J[f'finger3-1.{sd}'] - s.B.J[f'wrist.{sd}']); a = s.B.J[f'finger2-1.{sd}'] - s.B.J[f'finger5-1.{sd}']; p0 = s.G[i] @ np.cross(a, s.B.J[f'finger3-1.{sd}'] - s.B.J[f'wrist.{sd}']) * (-1 if sd == 'L' else 1); E = lambda f, p: (lambda f, p: np.stack([f, p, np.cross(f, p)], 1))(*(lambda f, p: (f / np.linalg.norm(f), (lambda q: q / np.linalg.norm(q))(p - f * (p @ f) / (f @ f))))(np.asarray(f, float), np.asarray(p, float))); M = E(fwd, palm) @ E(f0, p0).T
        ax = s.at(f'wrist.{sd}') - s.at(f'lowerarm01.{sd}'); ax /= np.linalg.norm(ax); w = .5 * (np.array([M[2, 1] - M[1, 2], M[0, 2] - M[2, 0], M[1, 0] - M[0, 1]]) @ ax); tw = math.atan2(w, (np.trace(M) - ax @ M @ ax) / 2); tw = max(-2.4, min(2.4, tw)); s.turn(f'lowerarm02.{sd}', ax, tw * .55); s.set(f'wrist.{sd}', M @ rot(ax, tw * .55).T); return s
    def curl(s, sd, a, thumb=None, spread=0.):
        """a: how far the fingers are bent (one number, or four from the first finger to the little one)"""
        a = np.broadcast_to(a, 4); B = s.B
        sg = -1 if sd == 'L' else 1; ac = B.J[f'finger2-1.{sd}'] - B.J[f'finger5-1.{sd}']; mid = B.J[f'finger3-1.{sd}'] - B.J[f'wrist.{sd}']; n = np.cross(ac, mid); n /= np.linalg.norm(n); way = lambda f: (lambda d: d - n * (d @ n))(B.JT[f'finger{f}-1.{sd}'] - B.J[f'finger{f}-1.{sd}']); m3 = way(3)
        for f in range(2, 6):   # bent, and closed up: at rest they stand apart
            d = way(f); s.own(f'finger{f}-1.{sd}', n, math.atan2(np.cross(d, m3) @ n, d @ m3) * (.72 - spread))
            for k, q in ((1, .8), (2, 1.), (3, .7)): s.own(f'finger{f}-{k}.{sd}', ac, sg * a[f - 2] * q)
        if thumb is not None:
            for k in (1, 2, 3): b = f'finger1-{k}.{sd}'; d = B.JT[b] - B.J[b]; s.own(b, np.cross(d, n), -sg * thumb * (.3 if k == 1 else .6))
        return s
    def skin(s, v, w): M = s.G; T = s.H - np.einsum('bij,bj->bi', s.G, s.B.head); return np.einsum('vb,bij,vj->vi', w, M, v, optimize=True) + w @ T
def faces(group): return [(f, t) for f, t, g in zip(FACES, FUV, GROUP) if g == group]
