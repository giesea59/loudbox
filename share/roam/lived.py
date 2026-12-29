"""What makes Crown Street lived in: ivy, weeds at the foot of the walls, leaves the wind left by the kerbs, flower boxes, a cellar hatch with light under it, a bicycle, what's screwed to the bricks,
   and the cat of the bills, asleep on the bench. Built last and with dice of its own, so that nothing else moves when this changes."""
import numpy as np, math
from kit import V
import lane, homes, wear; from lane import pi, PIC, IRON, STONE, BRASS, STEEL, DARK, OAK, cable, FL
X0, X1, YS, YN, KS, KN = -27., 27., -20.4, -8.6, -17.5, -11.6
north = lambda K: K.at((X0, YN, 0), (1, 0, 0), (0, -1, 0))   # u = x + 27, out is south
south = lambda K: K.at((16.6, YS, 0), (-1, 0, 0), (0, 1, 0))   # u = 16.6 - x, out is north
world = lambda K: K.at((0, 0, 0), (1, 0, 0), (0, 1, 0))
LEAF = [(0, 0), (.30, -.12), (.55, .16), (.31, .34), (.33, .66), (0, 1.)]
def ivyleaf(K, R, p, l, an, tilt, side, col):
    """five points, folded along the middle; p: where it hangs, an: which way its tip points on the wall, tilt: how far it stands off, side: how far it is turned"""
    ca, sa, ct, st = math.cos(an), math.sin(an), math.cos(tilt), math.sin(tilt); T = V(ca * ct, st, sa * ct); S = V(-sa, 0, ca); S = S * math.cos(side) + np.cross(T, S) * math.sin(side); N = np.cross(S, T); N = N if N[1] > 0 else -N
    for s in (-1, 1): q = [V(*p) + T * y * l + S * s * x * l - N * (abs(x) * .20 + max(0, y - .5) * .22) * l for x, y in LEAF]; n = N * 1. + S * s * .28; K.face(q, 'plain', col, .40, n=tuple(n), big=False)
def ivy(K, seed, roots, lo, hi, top, holes=(), n=24, step=.052):
    """climbs from its roots; never over a pane; thick at its foot, single shoots at its edge"""
    R = np.random.default_rng(seed); free = lambda u, z: lo < u < hi and z < top and not any(a - .03 < u < b + .03 and c - .03 < z < d + .03 for a, b, c, d in holes); Q = [(u, .12, pi / 2 + R.normal(0, .25), top * R.uniform(.55, 1.05), 0) for u in roots for _ in range(n // len(roots))]; cnt = 0
    while Q:
        u, z, an, left, gen = Q.pop(); P = [(u, .008 + .010 * (gen == 0), z)]; w = R.normal(0, .5)
        while left > 0:
            w = w * .9 + R.normal(0, .16); an += w * step * 2.2 + (pi / 2 - an) * .035; a, b = u + math.cos(an) * step, z + math.sin(an) * step
            if not free(a, b): an += .9 * (1 if R.random() < .5 else -1); left -= step; continue
            u, z = a, b; left -= step; P.append((u, .008 + .004 * math.sin(z * 21 + u * 9), z)); young = min(1, left / .5); thick = .012 + .075 * R.random() ** 1.6 * min(1, 1.3 - z / top)
            for _ in range(1 if R.random() < .75 else 2):
                k = R.random(); c = np.array((.026, .080, .024) if k < .62 else (.050, .115, .030) if k < .88 else (.105, .110, .025) if k < .95 else (.170, .055, .018)) * R.uniform(.6, 1.5) * (1.35 - .35 * young); l = R.uniform(.040, .082) * (.55 + .45 * young); ivyleaf(K, R, (u + R.normal(0, .030), thick, z + R.normal(0, .022)), l, -pi / 2 + R.normal(0, .55), R.uniform(.05, .62), R.normal(0, .35), tuple(c)); cnt += 1
            if gen < 2 and R.random() < .020: Q.append((u, z, an + R.choice([-1, 1]) * R.uniform(.5, 1.1), left * R.uniform(.35, .8), gen + 1))
        if len(P) > 3: K.tube(P[::2] + [P[-1]] if len(P) % 2 == 0 else P[::2], np.linspace(.0075 / (1 + gen), .002, len(P[::2] + [P[-1]] if len(P) % 2 == 0 else P[::2])), 'plain', (.085, .055, .035), .8, n=4, ends=False)
    return cnt
def weeds(K, R, u, k=1., v=.015, z=.095):
    for _ in range(int(R.integers(6, 15) * k)):
        a = R.normal(0, .55); h = R.uniform(.05, .17) * k; w = R.uniform(.0022, .0050); x, y = u + R.normal(0, .045), v + R.uniform(0, .035); c = tuple(np.array((.070, .125, .030) if R.random() < .7 else (.19, .16, .06)) * R.uniform(.6, 1.35)); o = R.uniform(.02, .7) * h; m = (x + a * h * .35, y + o * .35, z + h * .62); t = (x + a * h, y + o, z + h * R.uniform(.8, 1.)); K.face([(x - w, y, z - .01), (x + w, y, z - .01), (m[0] + w * .8, m[1], m[2]), (m[0] - w * .8, m[1], m[2])], 'plain', c, .55, n=(0, 1, .25), big=False); K.face([(m[0] - w * .8, m[1], m[2]), (m[0] + w * .8, m[1], m[2]), t], 'plain', c, .55, n=(0, 1, .4), big=False)
def flowerbox(K, R, u, z, w=1.16, bloom=(.56, .035, .040), paint=(.055, .13, .095)):
    K.box(u - w / 2, u + w / 2, .035, .205, z, z + .165, 'paint', paint, e=.010); K.box(u - w / 2 - .012, u + w / 2 + .012, .025, .217, z + .145, z + .172, 'paint', paint, e=.008); K.box(u - w / 2 + .02, u + w / 2 - .02, .05, .19, z + .15, z + .176, 'cloth', (.045, .030, .020), e=0, skip='lrfbu')
    [K.tube([(u + s * w * .36, .0, z - .10), (u + s * w * .36, .19, z - .012), (u + s * w * .36, .222, z + .02)], .007, 'metal', IRON, n=6, round_=4) for s in (-1, 1)]
    for i in range(int(150 * w)):   # round leaves, scalloped, a dark ring in them
        x, y = u + R.uniform(-.5, .5) * w * 1.04, R.uniform(.03, .23); h = z + .17 + R.uniform(-.05 if y > .17 else 0, .20) * (1 if y < .19 else .5); y += R.uniform(0, .06); r = R.uniform(.018, .036); t = V(R.normal(0, .5), R.uniform(.2, 1.), R.uniform(.35, 1.)); t /= np.linalg.norm(t); a = np.cross(t, V(1, .1, 0)); a /= np.linalg.norm(a); b = np.cross(t, a); c = np.array((.045, .125, .035)) * R.uniform(.55, 1.5); K.face([V(x, y, h) + (a * math.cos(q) + b * math.sin(q)) * r * (1 - .10 * (j % 2)) for j, q in enumerate(np.linspace(0, 2 * pi, 11)[:-1])], 'plain', tuple(c), .5, n=tuple(t), big=False)
        if i % 5 == 0: K.tube([(x, min(y, .17), z + .15), (x, y - .004, h)], .0016, 'plain', (.07, .15, .04), .5, n=4, ends=False)
    for i in range(int(13 * w)):   # heads of blossom on their stalks
        x, y, h = u + R.uniform(-.48, .48) * w, R.uniform(.06, .25), z + R.uniform(.24, .40); K.tube([(x + R.normal(0, .02), .12, z + .16), (x, y, h)], .0018, 'plain', (.08, .16, .05), .5, n=4, ends=False); q = R.uniform(.021, .034); cc = np.array(bloom) * R.uniform(.7, 1.25)
        for j in range(26):
            d = R.normal(size=3); d[2] = d[2] * .75 + .25; d[1] += .35; d /= np.linalg.norm(d); a = np.cross(d, V(.3, .2, 1)); a /= np.linalg.norm(a); b = np.cross(d, a); p = V(x, y, h) + d * q; s = R.uniform(.0065, .0105); K.face([p + a * s, p + b * s + d * .003, p - a * s, p - b * s + d * .003], 'plain', tuple(cc * R.uniform(.7, 1.35)), .55, n=tuple(d), big=False)
def prism(K, u0, u1, P, mat, col):   # a shape (out, up) drawn along the wall
    P = [V(*p) for p in P]; m = sum(P) / len(P)
    for u, s in ((u0, -1), (u1, 1)): K.face([(u, *p) for p in P], mat, col, n=(s, 0, 0), big=False)
    for a, b in zip(P, P[1:] + P[:1]): d = b - a; n = V(d[1], -d[0]); n = n if np.dot(n, (a + b) / 2 - m) > 0 else -n; K.quad((u0, *a), (u1, *a), (u1, *b), (u0, *b), mat, col, n=(0, *n))
def hatch(K, u0, u1):
    """down to the cellar: two leaves of boards on slanted stone, and somebody still at work below"""
    D, h0, h1 = 1.0, .60, .25; [prism(K, a, b, [(0, -.1), (D, -.1), (D, h1), (0, h0)], 'plaster', STONE) for a, b in ((u0, u0 + .12), (u1 - .12, u1))]; prism(K, u0 + .12, u1 - .12, [(D - .12, -.1), (D, -.1), (D, h1 - .03), (D - .12, h1 + .01)], 'plaster', STONE)
    m = (u0 + u1) / 2; L = math.hypot(D - .02, h0 - h1); K.quad((u0 + .1, .02, h0 - .13), (u1 - .1, .02, h0 - .13), (u1 - .1, D - .1, h1 - .13), (u0 + .1, D - .1, h1 - .13), 'glow', (1, .56, .20), .014, n=(0, .34, .94)); K.push(m, 0, h0 + .012, pitch=-math.atan2(h0 - h1, D)); w = (u1 - u0) / 2 - .02
    for s in (-1, 1):
        n = 5; a = .009; W = w - a
        for i in range(n): p, q = a + W * i / n + .002, a + W * (i + 1) / n - .002; K.box(*sorted((s * p, s * q)), .0, L, -.034, 0, 'wood', (.115, .135, .125), e=.004, long=1)
        for v in (.16, L - .18): K.box(*sorted((s * (a + .03), s * (a + W))), v - .026, v + .026, 0, .008, 'metal', IRON, e=.003); [K.turn(s * (a + W * t), v, .008, [(.011, 0), (.008, .005), (0, .006)], 'metal', IRON, n=8, fine=False) for t in (.12, .38, .64, .90)]
        K.tube([(s * .10 + .045 * math.cos(t), L * .56, .012 + .045 * max(0, math.sin(t)) + .003) for t in np.linspace(0, pi, 11)], .007, 'metal', IRON, n=8); K.box(s * .10 - .06, s * .10 + .06, L * .56 - .02, L * .56 + .02, 0, .006, 'metal', IRON, e=.002)
    K.box(-.05, .16, L * .72 - .016, L * .72 + .016, 0, .012, 'steel', (.42, .40, .38), .5, e=.003); K.turn(-.02, L * .72, .012, [(.024, 0), (.024, .028), (.018, .034), (0, .034)], 'steel', BRASS, .4, n=20); K.pop(); wear_ = lane.lamp; wear_(K, m, .52, .33, (1, .58, .26), 1.2, .03)
def bolts(K, u, z, s=1, k=.30):   # an iron S that holds the wall to its floor
    K.tube([(u + s * k * .42, .022, z + k * .72), (u + s * k * .10, .022, z + k), (u - s * k * .36, .022, z + k * .62), (u, .022, z), (u + s * k * .36, .022, z - k * .62), (u - s * k * .10, .022, z - k), (u - s * k * .42, .022, z - k * .72)], [.014, .019, .022, .024, .022, .019, .014], 'metal', IRON, n=8, round_=6); K.turn(u, .03, z, [(.040, 0), (.040, .010), (.022, .016), (.022, .030), (0, .032)], 'metal', IRON, n=18, way='v', fine=False)
def vent(K, u, z=.36, w=.225, h=.15): K.box(u - w / 2, u + w / 2, .0, .010, z, z + h, 'metal', (.085, .080, .075), e=.004); [K.box(u - w / 2 + .022 + i * .030, u - w / 2 + .036 + i * .030, .0095, .0108, z + .018, z + h - .018, 'plain', (.006, .006, .006), .9, e=0) for i in range(6)]
def plate(K, u, z, w, cell, v=.0): x0, y0, x1, y1 = PIC[cell]; h = w * (y1 - y0) * 3072 / ((x1 - x0) * 4096); K.box(u - w / 2, u + w / 2, v, v + .010, z - h / 2, z + h / 2, 'plain', (.05, .06, .10), .35, e=.004); K.pic([(u - w / 2 + .003, v + .0106, z - h / 2 + .003), (u + w / 2 - .003, v + .0106, z - h / 2 + .003), (u + w / 2 - .003, v + .0106, z + h / 2 - .003), (u - w / 2 + .003, v + .0106, z + h / 2 - .003)], PIC[cell])
def meter(K, u):
    G = (.23, .27, .24); K.box(u - .19, u + .19, .0, .17, .62, 1.22, 'metal', G, e=.012); K.box(u - .165, u + .165, .168, .182, .66, 1.18, 'metal', G, e=.006); K.turn(u + .12, .182, .92, [(.014, 0), (.014, .010), (0, .012)], 'steel', STEEL, .4, n=14, way='v'); [K.box(u - .10, u + .04, .1815, .1828, z, z + .008, 'plain', (.02, .02, .02), .8, e=0) for z in (1.10, 1.08, 1.06, 1.04)]; [K.tube([(u + x, .06, 1.20), (u + x, .06, 2.9 + x), (u + x - .22, .06, 3.12 + x), (u + x - .22, .06, 3.70)], .015, 'metal', (.30, .30, .30), n=9, round_=5) for x in (-.07, .06)]; [K.box(u - .11, u + .10, .0, .080, z, z + .03, 'metal', IRON, e=.004) for z in (1.62, 2.45)]; K.tube([(u - .05, .07, .62), (u - .05, .07, .10)], .020, 'metal', (.20, .16, .12), n=9)
# ---------------------------------------------------------------- the cat of the bills: grey, proud
def nets(f, lo, hi, d):
    """the skin of a shape given as a distance: places and quads (naive surface nets)"""
    A = [np.arange(l, h + d, d) for l, h in zip(lo, hi)]; G = np.stack(np.meshgrid(*A, indexing='ij'), -1); D = f(G.reshape(-1, 3)).reshape(G.shape[:3]); S = D < 0; I = np.indices((2, 2, 2)).reshape(3, -1).T; n = [q - 1 for q in D.shape]; c = sum(S[i:i + n[0], j:j + n[1], k:k + n[2]].astype(int) for i, j, k in I); on = (c > 0) & (c < 8); ix = -np.ones(n, int); ix[on] = np.arange(on.sum()); W = np.argwhere(on); P = np.zeros((len(W), 3)); cn = np.zeros(len(W))
    for a in I:
        for ax in range(3):
            if a[ax]: continue
            b = a.copy(); b[ax] = 1; p, q = W + a, W + b; dp, dq = D[tuple(p.T)], D[tuple(q.T)]; m = (dp < 0) != (dq < 0); t = dp[m] / (dp[m] - dq[m]); P[m] += p[m] + (q[m] - p[m]) * t[:, None]; cn[m] += 1
    P = np.array([a[0] for a in A]) + P / cn[:, None] * d; F = []
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; E = [slice(None)] * 3; a, b = E.copy(), E.copy(); a[ax] = slice(0, -1); b[ax] = slice(1, None); X = np.argwhere(S[tuple(a)] != S[tuple(b)]); X = X[(X[:, u] > 0) & (X[:, v] > 0) & (X[:, u] < n[u]) & (X[:, v] < n[v])]; eu, ev = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]; Q = np.stack([ix[tuple((X - o).T)] for o in (0 * eu, eu, eu + ev, ev)], 1); fl = ~S[tuple(X.T)]; Q[fl] = Q[fl][:, ::-1]; F.append(Q)
    return P, np.concatenate(F)
def cat(K, x, y, z, yaw):
    R = np.random.default_rng(12); L = lambda p, a: np.linalg.norm(p - V(*a), axis=1)
    def sm(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
    def el(p, c, r): q = (p - V(*c)) / V(*r); k = np.linalg.norm(q, axis=1); return k * (k - 1) / np.maximum(np.linalg.norm(q / V(*r), axis=1), 1e-6)
    def bone(p, a, b, r0, r1): a, b = V(*a), V(*b); d = b - a; h = np.clip((p - a) @ d / (d @ d), 0, 1); return np.linalg.norm(p - a - h[:, None] * d, axis=1) - (r0 + (r1 - r0) * h)
    ring = lambda t, r, h=0.: V(r * math.cos(t), r * math.sin(t) * .86, h)
    T = np.linspace(-.35, 4.35, 22); RR = np.interp(T, [-.35, .4, 1.3, 2.4, 3.3, 4.35], [.052, .060, .064, .066, .076, .070]); HD = V(.094, -.082, .060); fw = V(-.93, -.25, -.24); fw /= np.linalg.norm(fw); sd = np.cross(V(0, 0, 1), fw); sd /= np.linalg.norm(sd); up = np.cross(fw, sd)
    def f(p):
        d = np.full(len(p), 9.)
        for a, b, r0, r1 in zip(T, T[1:], RR, RR[1:]): d = sm(d, bone(p, ring(a, .102, r0 * .92), ring(b, .102, r1 * .92), r0, r1), .012)
        d = sm(d, el(p, (0, 0, .048), (.085, .075, .046)), .03); d = sm(d, el(p, (-.045, -.108, .062), (.070, .050, .062)), .025)   # his middle, his haunch
        h = el(p, HD, (.046, .046, .040)); h = sm(h, el(p, HD + fw * .036 - up * .010, (.024, .024, .018)), .018)
        for s in (-1, 1): e = HD + sd * s * .027 + up * .026 - fw * .006; tip = e + up * .036 + sd * s * .012; h = sm(h, np.maximum(bone(p, e, tip, .0165, .0035), -((p - e) @ fw) - .005), .008)
        d = sm(d, h, .014); a = np.linspace(4.2, 6.35, 12)   # the tail comes round and over his nose
        for i, (q, w) in enumerate(zip(a, a[1:])): r = .0165 - .0004 * i; d = sm(d, bone(p, ring(q, .160 - .004 * i, .019), ring(w, .160 - .004 * (i + 1), .019), r, r - .0004), .006)
        d = sm(d, bone(p, HD + V(-.02, -.030, -.040), HD + V(-.075, -.052, -.046), .0145, .0135), .008); return np.maximum(d, -p[:, 2] + .001)
    P, Q = nets(f, (-.21, -.20, -.004), (.21, .19, .165), .0058); e = 1e-3; N = np.stack([f(P + V(*o)) - f(P - V(*o)) for o in np.eye(3) * e], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; P -= N * f(P)[:, None]; hd = L(P, HD) < .058
    def fur(p):   # stripes across his back, rings round his tail, a pale chin, a pink inside to his ears
        t = np.arctan2(p[:, 1] / .86, p[:, 0]); r = np.hypot(p[:, 0], p[:, 1] / .86); s = np.sin(t * 13 + 1.6 * np.sin(t * 5 + 1) + (p[:, 2] - .05) * 22); br = np.sin(t * 7.3 + p[:, 2] * 41) * .5 + np.sin(t * 17.1 - p[:, 2] * 63 + r * 50) * .5; k = np.clip(s * 1.3 - .45 + br * .5, 0, 1) * .75; tl = (r > .142) & (p[:, 2] < .040); k = np.where(tl, np.clip(np.sin(t * 24) * 2, 0, 1), k); h = L(p, HD) < .060; q = (p - HD) @ sd; k = np.where(h, np.clip(np.sin(np.abs(q) * 330 + 1.2) * 1.5, 0, 1) * ((p - HD) @ up > .006), k); c = np.array([[.108, .100, .090]]) * (1 - k[:, None]) + np.array([[.035, .033, .032]]) * k[:, None]; pale = np.clip(((p - HD) @ fw - .030) / .016, 0, 1) * h; c = c * (1 - pale[:, None]) + np.array([[.46, .43, .39]]) * pale[:, None]; nose = np.linalg.norm(p - (HD + fw * .058 - up * .004), axis=1) < .0055; return np.where(nose[:, None], [[.22, .07, .065]], c)
    C = fur(P); K.push(x, y, z, yaw=yaw); g = K.group; K.group = 'spincat'; id_ = K.chart(); flat = lambda p: p[:, :2] * (1 + (.17 - p[:, 2:3]) * .9 / (np.linalg.norm(p[:, :2], axis=1, keepdims=True) + .02))   # one piece of light for all of him: seen from above, his flanks laid out flat around him
    for q in Q: u_ = flat(P[q]); K.face(P[q], 'plain', tuple(C[q].mean(0)), .85, ns=N[q], big=False, uv=u_, ch=(id_, u_)); w = K.F[-1]; cc = [(*C[i], .85) for i in q]; K.F[-1] = (*w[:3], cc if np.allclose(w[0][0], P[q[0]] @ K.B + K.O) else cc[::-1], *w[4:])
    A = np.linalg.norm(np.cross(P[Q[:, 1]] - P[Q[:, 0]], P[Q[:, 3]] - P[Q[:, 0]]), axis=1); I = R.choice(len(Q), 16000, p=A / A.sum()); w = R.random((len(I), 2)); B = P[Q[I]]; p = B[:, 0] + (B[:, 1] - B[:, 0]) * w[:, :1] + (B[:, 3] - B[:, 0]) * w[:, 1:]; n = N[Q[I]].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True); flow = np.stack([-p[:, 1] / .86, p[:, 0], 0 * p[:, 0] - .035], 1); flow = np.where((L(p, HD) < .058)[:, None], -fw[None] * .1, flow); flow -= n * (flow * n).sum(1, keepdims=True); flow /= np.linalg.norm(flow, axis=1, keepdims=True) + 1e-9; flow += R.normal(0, .22, flow.shape); c = fur(p) * R.uniform(.82, 1.30, (len(p), 1))   # and every hair of it, nearly
    for i in range(len(p)):
        l = R.uniform(.008, .0165) * (.55 if L(p[i:i + 1], HD)[0] < .06 else 1); d = flow[i] * .86 + n[i] * .42; s = np.cross(n[i], d); s /= np.linalg.norm(s) + 1e-9; t = np.array([p[i] - s * .0007 - n[i] * .001, p[i] + s * .0007 - n[i] * .001, p[i] + d * l]); K.face(t, 'plain', tuple(c[i]), .85, ns=[n[i]] * 3, big=False, uv=flat(t), ch=(id_, np.repeat(flat(p[i:i + 1]), 3, 0)))
    K.group = 'still'
    for s in (-1, 1):   # shut eyes, whiskers
        for j in range(5): e = HD + fw * .054 - up * .008 + sd * s * .012; t = e + (sd * s * 1. + fw * .25 + up * (.10 - .10 * j)) * R.uniform(.034, .050); K.tube([e, (e + t) / 2 + up * .003, t], [.0005, .0004, .0002], 'plain', (.62, .60, .56), .4, n=3, ends=False)
        E = HD + sd * s * .0205 + fw * .036 + up * .009; K.tube([E - sd * .008 + up * .002, E - up * .0025 + fw * .002, E + sd * .008 + up * .002], .0011, 'plain', (.012, .011, .010), .4, n=4, round_=3)
    K.group = g; K.pop(); return len(Q)
# ---------------------------------------------------------------- all of it
def all_(K):
    R = np.random.default_rng(31); import street as S
    north(K); a, b = 15.4, 38.6; W1 = [(u - .60, u + .60, 4.80, 6.80) for u in (17.4, 20.6, 25.8, 28.2, 33.4, 36.6)]; n = ivy(K, 5, (19.0, 19.5, 20.1, 20.7), 18.35, 22.5, 6.2, W1 + [(16.7, 18.2, 0, 2.95), (21.2, 23.5, 2.8, 3.5)], n=30)
    plate(K, 21.95, 3.08, 1.10, 'n_crown'); plate(K, 27.0, 3.53, 1.10, 'n_lane', v=.10); hatch(K, 31.45, 33.05); vent(K, 34.55); vent(K, 22.75); vent(K, 47.0); vent(K, 38.95, z=.3) if 0 else None; meter(K, 39.10); [bolts(K, u, z, s, .24) for u, z, s in ((19.05, 7.75, 1), (22.6, 7.75, -1), (31.5, 7.75, 1), (35.0, 7.75, -1), (43.35, 7.75, -1), (47.8, 7.75, 1), (49.35 + 1.6, 3.9, 1))]
    K.turn(17.95, .004, 7.46, [(.040, 0), (.040, .008), (.026, .014)], 'metal', IRON, n=16, way='v', fine=False); K.tube([(17.95, -.04, 7.46), (17.95, .07, 7.46), (17.95, .07, 7.28), (15.50, .085, 6.86)], .024, 'metal', IRON, n=10, round_=5); K.turn(13.0, .004, 7.46, [(.040, 0), (.040, .008), (.026, .014)], 'metal', IRON, n=16, way='v', fine=False); K.tube([(13.0, -.04, 7.46), (13.0, .07, 7.46), (13.0, .07, 7.30), (15.30, .085, 6.80)], .024, 'metal', IRON, n=10, round_=5); K.turn(37.4, .004, 7.46, [(.040, 0), (.040, .008), (.026, .014)], 'metal', IRON, n=16, way='v', fine=False); K.tube([(37.4, -.04, 7.46), (37.4, .07, 7.46), (37.4, .07, 7.30), (38.5, .085, 7.05)], .024, 'metal', IRON, n=10, round_=5)
    P = [(20.8, .95, 2.70), (20.8, .05, 3.72)]; cable(K, P, sag=.10, r=.006); cable(K, [(20.8, .05, 3.72), (24.4, .05, 3.80), (30.5, .12, 3.80), (34.9, .05, 3.76), (38.5, .06, 3.80)], sag=.05, r=.006); [K.box(u - .015, u + .015, 0, .055, 3.71 + (u > 21) * .05, 3.75 + (u > 21) * .05, 'metal', IRON, e=.003) for u in (20.8, 24.4, 34.9)]
    flowerbox(K, R, 11.3, 1.005); flowerbox(K, R, 9.2, 4.935, bloom=(.62, .22, .30)); flowerbox(K, R, 14.0, 4.935); flowerbox(K, R, 43.35, 4.935, bloom=(.60, .56, .48))
    for i, (x, y) in enumerate(((17.92, .20), (18.03, .24), (17.99, .13))): K.turn(x, y, .215, [(.036, 0), (.038, .01), (.038, .115), (.020, .160), (.018, .195), (.0215, .200), (.0215, .212), (0, .214)], 'plain', (.70, .68, .62) if i < 2 else (.42, .46, .44), .10, n=24)   # the milk has come
    for u in np.r_[R.uniform(15.6, 23.2, 16), R.uniform(30.4, 38.4, 14), R.uniform(8., 15.2, 8), R.uniform(43., 47.2, 8), R.uniform(48.9, 50.6, 4)]: weeds(K, R, u, v=.055 if 7.8 < u < 15.4 else .012) if not any(p < u < q for p, q in ((16.7, 18.2), (31.3, 33.2), (8.4, 9.9), (23.6, 30.4))) else None
    # the piers of the bridge
    K.at((0, -9.70, 0), (1, 0, 0), (0, -1, 0)); [weeds(K, R, u, v=.09) for u in R.uniform(23.9, 27.7, 9)]; n += ivy(K, 9, (27.35, 27.6), 26.35, 27.68, 5.0, n=9); K.at((0, -19.30, 0), (-1, 0, 0), (0, 1, 0)); [weeds(K, R, u, v=.09) for u in R.uniform(-27.7, -23.9, 9)]
    south(K); K.box(43.585, 43.74, -.34, .004, 0, 10.7, 'brick', (.42, .38, .36), e=0); lane.pipe(K, 43.53, .12, 10.55, v=.06)   # where the last house and the Orpheum meet
    n += ivy(K, 7, (42.0, 42.5, 43.0), 41.3, 43.5, 8.2, [(41.6, 43.0, 4.80, 6.80)], n=17); [weeds(K, R, u) for u in np.r_[R.uniform(35.6, 41.5, 9), R.uniform(-7., -.3, 9)]]; vent(K, 38.9); vent(K, -4.6)
    # leaves: by the kerbs, where water left them; in corners; a few anywhere
    world(K); rd, pv = lambda x, y: S.sz(x, y) + .013, lambda x, y: S.ph(x, y) + .004; G = lambda x, s: .5 + .5 * math.sin(x * .71 + s * 2 + 1.4 * math.sin(x * .29 + s)); m = 0; ok = lambda x: abs(x) > 3.0
    while m < 430:
        x, s = R.uniform(-20.2, 30), int(R.random() < .5)
        if R.random() > G(x, s) ** 2.2 or s and not ok(x): continue
        q = abs(R.normal(0, .10)) + .015; y = KN - q if s else KS + q; wear.leaf(K, x, y, z=rd(x, y)); m += 1
    for _ in range(150): x = R.uniform(-26, 23.5); s = int(R.random() < .5); y = YN - .04 - abs(R.normal(0, .16)) if s else YS + .10 + abs(R.normal(0, .14)); wear.leaf(K, x, y, z=pv(x, y)) if ok(x) or not s else None
    for _ in range(90): x, y = R.uniform(-26, 26), R.choice([R.uniform(-19.9, -17.8), R.uniform(-17.2, -11.9), R.uniform(-11.3, -9.2)]); wear.leaf(K, x, y, z=rd(x, y) if KS < y < KN and x > -20.5 else pv(x, y))
    for x0, y0, c, sg in ((-7.2, -9.0, 60, .30), (4.0, -9.2, 24, .14), (-25.9, -20.0, 50, .30), (23.6, -9.1, 34, .18), (23.6, -19.9, 34, .18)): [wear.leaf(K, x, y, z=pv(x, y)) for x, y in zip(x0 + R.normal(0, sg, c), y0 + R.normal(0, sg * .6, c)) if YS + .06 < y < YN - .05]
    lane.bike(K, 7.05, -9.10, yaw=.02, lean=-.17, col=(.30, .045, .035)); K.at((0, YN, 0), (1, 0, 0), (0, -1, 0)); plate(K, 9.95, 1.62, .42, 'n_coal'); world(K); q = cat(K, 9.83, -10.33, .567, .35); print('ivy', n, 'leaves; cat', q)
