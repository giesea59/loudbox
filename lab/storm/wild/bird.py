"""The birds of the open land, made by script: a body of cut sections, a bill, legs, a folded wing that lies on the flank, an open wing out of single feathers, a tail out of single feathers.
Metres: x to the side (the right half, the other one is its mirror), y ahead, z up; the hip is at 0, the feet stand at -leg. python bird.py [name] -> look-<name>.png
Every point knows: its part, where it hangs (root) and how much it takes part in what moves (k): the neck, the fan of the tail, the sweep of the wing; f: how far out on a feather (it bends)."""
import sys, os, numpy as np
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(D, '..', 'herd'))
from body import spline, ss
BODY, BILL, LEG, FOLD, TAIL, ARM, QUILL, EYE, COMB = range(9)
TAU = 2 * np.pi
# body: y, top, floor, half width, squareness | wing in shares of half the span: elbow, wrist, end of the hand (x, y) | feathers: how many, how long
KINDS = {
 'blackbird': dict(size=1, leg=.054, span=.172, neck=(.030, .012), body=[(-.066, .010, -.004, .008, 2), (-.052, .019, -.015, .0175, 2), (-.030, .026, -.028, .0265, 2.1), (-.004, .028, -.034, .0295, 2.1), (.018, .0285, -.032, .0275, 2.05), (.034, .029, -.024, .0225, 2), (.047, .031, -.012, .0170, 2), (.058, .033, -.004, .0150, 2), (.069, .032, .001, .0135, 2), (.077, .028, .005, .0098, 2), (.083, .023, .009, .0060, 2)],
   bill=[(.079, .0245, .0075, .0062), (.088, .0205, .0095, .0042), (.097, .0165, .0105, .0024), (.105, .0125, .0112, .0007)], eye=(.0118, .0705, .0205, .0032), chord=.47, tail=dict(n=6, len=.094, w=.0150, at=(-.054, .0035), round=.10), quills=(9, 9), tip=.30, inner=.40, finger=0,
   leg_=dict(thigh=.0085, shin=.0016, toe=.021, x=.0125)),
 'crow': dict(size=1, leg=.124, span=.41, neck=(.072, .020), body=[(-.150, .020, -.008, .012, 2), (-.120, .040, -.030, .034, 2), (-.075, .054, -.056, .0520, 2.1), (-.015, .058, -.068, .0600, 2.1), (.035, .058, -.064, .0560, 2.05), (.070, .058, -.050, .0470, 2), (.098, .061, -.027, .0370, 2), (.124, .066, -.010, .0325, 2), (.150, .066, .000, .0305, 2), (.168, .060, .006, .0240, 2), (.182, .051, .012, .0150, 2)],
   bill=[(.166, .0500, .0170, .0130), (.188, .0445, .0190, .0105), (.212, .0395, .0200, .0078), (.232, .0315, .0190, .0046), (.246, .0215, .0165, .0010)], eye=(.0262, .1560, .0380, .0052), chord=.40, tail=dict(n=6, len=.190, w=.030, at=(-.124, .007), round=.16), quills=(10, 11), tip=.46, inner=.37, finger=.30,
   leg_=dict(thigh=.021, shin=.0036, toe=.046, x=.026)),
 'hawk': dict(size=1, leg=.132, span=.56, neck=(.085, .020), body=[(-.165, .018, -.010, .016, 2), (-.130, .044, -.036, .042, 2), (-.080, .066, -.066, .0660, 2.1), (-.015, .076, -.082, .0780, 2.1), (.045, .078, -.076, .0740, 2.05), (.085, .076, -.054, .0600, 2), (.115, .076, -.028, .0460, 2), (.142, .079, -.010, .0405, 2), (.168, .076, .000, .0365, 2), (.186, .068, .008, .0270, 2), (.198, .058, .014, .0150, 2)],
   bill=[(.186, .0580, .0215, .0125), (.199, .0530, .0240, .0088), (.209, .0455, .0225, .0060), (.2155, .0350, .0130, .0034), (.2165, .0230, .0060, .0008)], eye=(.0312, .1700, .0480, .0068), chord=.46, tail=dict(n=6, len=.215, w=.042, at=(-.134, .006), round=.12), quills=(10, 12), tip=.42, inner=.43, finger=.62,
   leg_=dict(thigh=.034, shin=.0060, toe=.055, x=.034)),
}
def grid(P, wrap=False, flip=False):
    """a net of rows and corners -> triangles"""
    a, b = P.shape[:2]; I = np.arange(a * b).reshape(a, b); T = []
    for j in range(b if wrap else b - 1): k = (j + 1) % b; T += [np.stack([I[:-1, j], I[1:, j], I[1:, k]], 1), np.stack([I[:-1, j], I[1:, k], I[:-1, k]], 1)]
    T = np.concatenate(T); return T[:, ::-1] if flip else T
class Net:
    """parts are thrown together here"""
    def __init__(s): s.P, s.N, s.T, s.U, s.part, s.root, s.k, s.f = [[] for _ in range(8)]; s.n = 0
    def add(s, P, T, part, uv=None, root=(0, 0), k=0., f=0., N=None):
        P = np.asarray(P, float).reshape(-1, 3); n = len(P); T = T[:, ::-1] if part in (BODY, BILL, ARM, EYE) else T; fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); V = np.zeros_like(P)
        for i in range(3): np.add.at(V, T[:, i], fn)
        if N is not None: V = N
        # points that lie at the same place share their normal
        key = np.round(P * 2e5).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); S = np.zeros((inv.max() + 1, 3)); np.add.at(S, inv.ravel(), V); V = S[inv.ravel()] if N is None and part in (BODY, BILL, LEG, EYE, COMB) else V
        V = V / np.maximum(np.linalg.norm(V, axis=1), 1e-12)[:, None]; full = lambda a, w: np.broadcast_to(np.asarray(a, float).reshape(-1, w) if w > 1 else np.asarray(a, float).reshape(-1, 1), (n, w)).copy()
        s.P.append(P); s.N.append(V); s.T.append(T + s.n); s.U.append(full((0, 0) if uv is None else uv, 2)); s.part.append(np.full(n, part)); s.root.append(full(root, 2)); s.k.append(full(k, 1)[:, 0]); s.f.append(full(f, 1)[:, 0]); s.n += n
    def done(s): return dict(P=np.concatenate(s.P), N=np.concatenate(s.N), T=np.concatenate(s.T), U=np.concatenate(s.U), part=np.concatenate(s.part), root=np.concatenate(s.root), k=np.concatenate(s.k), f=np.concatenate(s.f))
def tube(net, A, R, part, c=6, flat=1., **o):
    """a round bar through points A with radii R (the right half's things stand off the middle, so it is closed)"""
    A = np.asarray(A, float); R = np.asarray(R, float); d = np.gradient(A, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; e = np.cross(d, [1., .13, .07]); e /= np.linalg.norm(e, axis=1)[:, None]; g = np.cross(d, e); a = np.arange(c) / c * TAU
    P = A[:, None] + R[:, None, None] * (np.cos(a)[None, :, None] * e[:, None] + flat * np.sin(a)[None, :, None] * g[:, None]); t = np.linspace(0, 1, len(A)); U = np.stack(np.broadcast_arrays(a[None] / TAU, t[:, None]), -1).reshape(-1, 2); net.add(P, grid(P, True, True), part, uv=U, **o)
def half(S, y, c, floor=None):
    """the right half of a body of sections: rows at y, c corners from the back down to the belly"""
    S = np.array(S); t, b, w, e = (spline(S[:, 0], S[:, i], y) for i in range(1, 5)); a = np.linspace(np.pi / 2, -np.pi / 2, c); ca, sa = np.cos(a), np.sin(a); m = b + (t - b) * .52; up = (sa > 0)[None]; h = np.where(up, (t - m)[:, None], (m - b)[:, None]); q = 2 / e[:, None]; X = w[:, None] * np.abs(ca)[None]**q; Z = m[:, None] + h * np.sign(sa)[None] * np.abs(sa)[None]**q; X[:, 0] = X[:, -1] = 0; return np.stack([X, np.broadcast_to(y[:, None], X.shape), Z], -1)
def side(S, y, z):
    """how far out the flank is at a place seen from the side"""
    S = np.array(S); t, b, w = (spline(S[:, 0], S[:, i], y) for i in (1, 2, 3)); m = b + (t - b) * .52; h = np.where(z > m, t - m, m - b); return w * np.sqrt(np.maximum(0, 1 - np.minimum(1, np.abs(z - m) / np.maximum(h, 1e-6))**2))
def feather(net, root, way, ln, wd, z0, n, part, k, no, tilt=.0, finger=0., bow=0., lift=0., fan=None, sharp=.55):
    """a feather: a strip with a shaft; n pieces long. way: the angle in the plane of the wing (0 = outward, -90 = back). uv: across (0..1), along; no: its number"""
    t = np.linspace(0, 1, n + 1); t = t**.85; w = wd * (.42 + .58 * ss(0, .30, t)) * np.sqrt(np.maximum(0, 1 - np.maximum(0, (t - (1 - sharp * .55)) / (sharp * .55))**2.2)); w = np.maximum(w, wd * .03)
    if finger > 0: w *= 1 - finger * .52 * ss(.44, .62, t)
    a = way + bow * t; dx, dy = np.cos(a), np.sin(a); st = np.diff(t, prepend=0) * ln; cx, cy = root[0] + np.cumsum(dx * st), root[1] + np.cumsum(dy * st); nx, ny = -dy, dx
    P = []; U = []
    for s, off in ((-1, -.62 if finger else -.55), (0, 0), (1, .38 if finger else .45)): P.append(np.stack([cx + nx * w * off, cy + ny * w * off, z0 + tilt * w * off + lift * (t * ln)**2], 1)); U.append(np.stack([np.full(n + 1, (s + 1) / 2), t], 1))
    P = np.stack(P, 1); U = np.stack(U, 1); N = np.tile([0., 0., 1.], (P.shape[0] * 3, 1)) + np.stack([-(nx[:, None] * np.array([-1, 0, 1])).ravel() * .35, -(ny[:, None] * np.array([-1, 0, 1])).ravel() * .35, np.zeros(P.shape[0] * 3)], 1) * -1
    net.add(P, grid(P, False, True), part, uv=np.stack([U[..., 0].ravel(), U[..., 1].ravel()], 1), root=root, k=k, f=(t[:, None] * np.ones(3) * ln).ravel(), N=N); net.no = getattr(net, 'no', []) + [no]
def make(name, lv=0):
    """lv 0: near, 1: twenty metres, 2: a dot with wings"""
    K = KINDS[name]; net = Net(); S = K['body']; y0, y1 = S[0][0], S[-1][0]; rows, c = [(44, 15), (13, 6), (6, 4)][lv]
    y = y0 + (y1 - y0) * np.linspace(0, 1, rows); P = half(S, y, c); n0, n1 = K['neck']
    u = np.stack(np.broadcast_arrays(np.linspace(0, 1, c)[None], (y[:, None] - y0) / (y1 - y0)), -1).reshape(-1, 2); kn = ss(n0 - n1 * 1.4, n0 + n1 * 1.1, P[..., 1]).ravel(); net.add(P, grid(P), BODY, uv=u, k=kn)
    # the ends are closed: rump and brow
    for r, f in ((0, True), (-1, False)): Q = np.concatenate([P[r], [[0, P[r, 0, 1], P[r, :, 2].mean()]]]); T = np.array([(i, i + 1, c) for i in range(c - 1)]); net.add(Q, T if f else T[:, ::-1], BODY, uv=(.5, 0. if r == 0 else 1.), k=0. if r == 0 else 1.)
    B = np.array(K['bill']); n = [9, 4, 2][lv]; t = np.linspace(0, 1, n); by = B[0, 0] + (B[-1, 0] - B[0, 0]) * t; q = np.stack([by, spline(B[:, 0], B[:, 1], by), spline(B[:, 0], B[:, 2], by), spline(B[:, 0], B[:, 3], by), np.full(n, 1.8)], 1); P = half(q if n > 1 else B, by, [9, 5, 3][lv]); net.add(P, grid(P), BILL, uv=np.stack(np.broadcast_arrays(np.linspace(0, 1, P.shape[1])[None], t[:, None]), -1).reshape(-1, 2), k=1.)
    if lv < 2:
        e = K['eye']; m = [7, 5][lv]; a = np.arange(m) / m * TAU; R = [(np.stack([np.full(m, e[0] + e[3] * h), e[1] + e[3] * r * np.cos(a), e[2] + e[3] * r * np.sin(a)], 1)) for r, h in ((1, -.35), (.80, .30), (.42, .52))]; P = np.stack(R); T = grid(P, True, False); P = np.concatenate([P.reshape(-1, 3), [[e[0] + e[3] * .60, e[1], e[2]]]]); T = np.concatenate([T, [(2 * m + i, 2 * m + (i + 1) % m, 3 * m) for i in range(m)]]); net.add(P, T, EYE, uv=np.stack([(P[:, 1] - e[1]) / e[3] * .5 + .5, (P[:, 2] - e[2]) / e[3] * .5 + .5], 1), k=1.)
    # legs: hip, knee, heel, foot; toes: three ahead, one behind, claws
    if lv < 2:
        g = K['leg_']; h = K['leg']; x = g['x']; c_ = [8, 4][lv]; A = [(x * .8, .000, -.010 * h / .12), (x, .012 * h / .12, -h * .30), (x, .004 * h / .12, -h * .50), (x, -.004 * h / .12, -h * .56)]; tube(net, A, [g['thigh'] * 1.25, g['thigh'], g['thigh'] * .52, g['shin'] * 1.05], LEG, c_, root=(x, 0))
        A = [(x, -.004 * h / .12, -h * .52), (x, -.002 * h / .12, -h * .75), (x, .002 * h / .12, -h * .955)]; tube(net, A, [g['shin'] * 1.15, g['shin'] * .9, g['shin'] * 1.1], LEG, c_, root=(x, 0)); net.U[-1][:, 0] = 1
        for a, l in ((-.48, .86), (0, 1), (.48, .86), (np.pi, .72)):
            l *= g['toe']; o = np.array([x, .002 * h / .12, -h * .955]); w = np.array([np.sin(a), np.cos(a), 0]); r = g['shin'] * .80; tube(net, [o, o + w * l * .45 + [0, 0, r * .4], o + w * l * .80 - [0, 0, h * .045 - r * .9], o + w * l * 1.02 - [0, 0, h * .045 + r * .2]], [r, r * .95, r * .8, r * .15], LEG, [6, 3][lv], root=(x, 0)); net.U[-1][:, 0] = 1
    span = K['span']; sh = np.array([side(S, np.array([n0 - .16 * (y1 - y0)]), np.array([.62 * S[4][1]]))[0] * .80, n0 - .15 * (y1 - y0), .66 * S[4][1]]); net.sh = sh
    # the folded wing: a shell on the flank, from the bend of the wing to the tips of the quills over the tail
    if lv < 2:
        nu, nv = [(30, 9), (10, 5)][lv]; u = np.linspace(0, 1, nu); v = np.linspace(0, 1, nv); tl = K['tail']; ye = tl['at'][0] - tl['len'] * .56; ya = n0 + .02 * (y1 - y0); Y = ya + (ye - ya) * u; top = spline(np.array(S)[:, 0], np.array(S)[:, 1], np.maximum(Y, y0)); bot = spline(np.array(S)[:, 0], np.array(S)[:, 2], np.maximum(Y, y0)); H = S[4][1] - S[4][2]
        hi = top - H * (.17 - .05 * ss(0, .3, u)) - np.maximum(0, y0 - Y) * .06; lo = top - H * (.17 + .56 * np.sqrt(np.maximum(0, 1 - ((u - .30) / .36)**2)) * (u < .30) + (u >= .30) * (.56 - .485 * ss(.30, .93, u))); lo = np.where(u >= .95, hi - (hi - lo) * np.sqrt(np.maximum(.02, 1 - ((u - .95) / .05)**2)), lo); lo = np.minimum(lo, hi - H * .012)
        m_ = ss(y0 * .55, y0 * 1.02, Y); hi = hi + (tl['at'][1] + H * .10 - hi) * m_; lo = lo + (np.minimum(tl['at'][1] - H * .02, hi - H * .02) - lo) * m_; lo[0] = hi[0] - H * .30; hi[0] -= H * .10; Z = hi[:, None] + (lo - hi)[:, None] * v[None]; YY = np.broadcast_to(Y[:, None], Z.shape); X = side(S, np.maximum(YY, y0 * .82), np.clip(Z, bot[:, None] * .9, top[:, None] * .985)); X = np.maximum(X, (.010 * H / .12 + .004) * (1 - .62 * ss(y0 * .9, ye, YY))); th = H * .055; e = np.minimum(1, np.minimum(v / .16, (1 - v) / .10))[None] * np.minimum(1, u / .06)[:, None]
        X = X + th * (.10 + .9 * np.sqrt(np.clip(e, 0, 1))) - .02 * H * (1 - np.clip(e, 0, 1)); P = np.stack([X, YY, Z], -1); net.add(P, grid(P, False, False), FOLD, uv=np.stack(np.broadcast_arrays(v[None], u[:, None]), -1).reshape(-1, 2), root=(0, 0))
    # tail: half of the feathers on each side, a fan
    tl = K['tail']; m = [tl['n'], tl['n'], 2][lv]; at = tl['at']
    for i in range(m): k = (i + .5) / m; feather(net, (tl['w'] * .30 * k, at[0]), -np.pi / 2 + .035 * k, tl['len'] * (1 - tl['round'] * k**2), tl['w'] * [1, 1, 2.4][lv], at[1] - .0012 * i * tl['w'] / .015 * .5, [7, 3, 1][lv], TAIL, k, i, tilt=-.05, sharp=.35)
    # the open wing
    wr, he = np.array([.415, .070]) * span, np.array([.60, .035]) * span; o = sh[:2]; np_, ns = K['quills']; cd = K['chord'] * span; net.wrist = o + wr; z = sh[2]
    if lv < 2:
        nx, nc = [(18, 9), (7, 4)][lv]; t = np.linspace(-.10, 1, nx); X = he[0] * t; lead = np.interp(t, [-.10, 0, .34, .69, 1], [.02, .055, .045, .110, .050]) * span; back = np.interp(t, [-.10, 0, .34, .69, 1], [-.24, -.24, -.24, -.16, -.10]) * span * (cd / span / .42); thk = np.interp(t, [-.1, 0, .69, 1], [.052, .050, .034, .012]) * span
        for up in (1, -1):
            q = np.linspace(0, 1, nc)[None]; cam = 4 * q * (1 - q) * .30 * thk[:, None]; h = thk[:, None] * .5 * 2.6 * (np.sqrt(q) * .62 - .25 * q - .37 * q**2.2) * up; Y = lead[:, None] + (back - lead)[:, None] * q; P = np.stack([np.broadcast_to(o[0] + X[:, None], Y.shape), o[1] + Y, z + cam + np.where(q > .999, .0006 * up, h)], -1); kk = (.16 * ss(.35, .69, t) + .19 * ss(.69, 1, t))[:, None] * np.ones(nc)[None]; net.add(P, grid(P, False, up < 0), ARM, uv=np.stack(np.broadcast_arrays(q * .5 + (0 if up > 0 else .5), t[:, None].clip(0, 1)), -1).reshape(-1, 2), root=o + wr, k=kk.ravel())
    nn = [7, 3, 1][lv]
    if lv == 2: np_, ns = 3, 2
    for i in range(ns):   # from the body to the wrist
        t = (i + .35) / ns; r = o + np.array([wr[0] * t, np.interp(t, [0, .5, 1], [-.02, -.055, .045]) * span]); l = cd * (K['inner'] / .42) * (.92 + .10 * np.sin(np.pi * t)) * (1 + .05 * t); feather(net, r, -np.pi / 2 - .10 + .16 * t, l, wr[0] / ns * [1.75, 1.75, 1.35][lv], z - .0008 * i * span, nn, QUILL, .16 * t**2, i, tilt=.045, bow=-.05, sharp=.40)
    for i in range(np_):   # the hand: a fan
        t = (i + .5) / np_; r = o + wr + (he - wr) * t + np.array([0, -.03 * span * (1 - t)]); a = np.interp(t, [0, .5, .85, 1], [-1.42, -.92, -.40, -.17]); l = span * (K['inner'] + (K['tip'] - K['inner'] + .06) * np.sin(np.pi * .62 * t) * (1 - .16 * ss(.80, 1, t))); feather(net, r, a, l, span * [.108, .108, .22][lv] * (1 if K['finger'] else .9), z - .0008 * (ns + i) * span * .6, nn, QUILL, .20 + .80 * t, ns + i, tilt=.045, finger=K['finger'] * ss(.35, .55, t), bow=-.10, sharp=.45 if K['finger'] else .75)
    M = net.done(); M['no'] = np.zeros(len(M['P'])); M['sh'] = sh; M['wrist'] = net.wrist; M['name'] = name; return M
if __name__ == '__main__':
    from PIL import Image
    from see import render
    for name in sys.argv[1:] or KINDS:
        M = make(name, 0); print(name, [(len(q['P']), len(q['T'])) for q in (M, make(name, 1), make(name, 2))], 'span', round(2 * M['P'][:, 0].max(), 3), 'long', round(np.ptp(M['P'][:, 1]), 3)); I = Image.new('RGB', (2000, 1500)); sz = np.ptp(M['P'][:, 1])
        for j, (keep, views) in enumerate((((ARM, QUILL), [(90, 3), (140, 12), (178, 4), (0, 60)]), ((FOLD, LEG), [(178, 5), (150, -25), (180, 88), (180, -88)]))):
            ok = ~np.isin(M['part'], keep); T = M['T'][ok[M['T']].all(1)]; P = M['P']; Q = np.concatenate([P, P * (-1, 1, 1)]); F = np.concatenate([T, T[:, ::-1] + len(P)])
            for i, (yw, pt) in enumerate(views): I.paste(render(Q, F, yaw=yw, pitch=pt, W=500, H=750, sc=430 / sz if j == 0 else 440 / (2 * M['P'][:, 0].max()), K=8, at=(0, -.02 * sz, 0)), (i * 500, j * 750))
        I.save(os.path.join(D, 'look-%s.png' % name))
