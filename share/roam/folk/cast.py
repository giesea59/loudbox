"""Who is in the lane, what they wear and what they do. python cast.py make <name> | see <name> [head]"""
from person import *
import sys, pickle
def T(*k):   # a value over time: (when, what) pairs, eased
    ks = sorted(k)
    def f(t):
        if t <= ks[0][0]: return np.asarray(ks[0][1], float)
        for (a, x), (b, y) in zip(ks, ks[1:]):
            if t <= b: q = (t - a) / (b - a); q = q ** 3 * (q * (6 * q - 15) + 10); return np.asarray(x, float) * (1 - q) + np.asarray(y, float) * q
        return np.asarray(ks[-1][1], float)
    return f
def hum(L, k, seed):   # never quite still, and the end joins the beginning
    r = np.random.default_rng(seed); a, p, n = r.normal(0, 1, 5) / np.arange(1, 6) ** .6, r.random(5) * 6.28, np.arange(1, 6) * max(1, round(L * k / 3)); return lambda t: float((a * np.sin(2 * pi * n * t / L + p)).sum() / 1.8)
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
class Act:
    """how somebody stands: called with nothing it is the pose their clothes are hung in, with a time what they do then"""
    L = 16.
    def __init__(s): L = s.L; s.n = {k: hum(L, f, i + s.seed * 17) for i, (k, f) in enumerate((('sx', .25), ('sy', .3), ('hy', .3), ('hp', .35), ('hr', .3), ('b', .3), ('w', .4)))}; s.key = {k: T(*v) for k, v in s.keys.items()}
    seed = 1; keys = {}
    def g(s, k, t, d=0.): return s.key[k](t % s.L) if t is not None and k in s.key else np.asarray(s.key[k](0) if k in s.key else d, float)
    def __call__(s, P, t=None):
        P.R[:] = np.eye(3); P.shift = np.zeros(3); P.solve(); s.breath = 0 if t is None else math.sin(2 * pi * t / s.L * max(1, round(s.L / 3.9))); s.h = (lambda k: 0.) if t is None else (lambda k: s.n[k](t)); s.t = t; s.do(P, t); None if t is None else s.eyes(P, t % s.L); return P
    def torso(s, P, lean=0., side=0., twist=0., sway=1.):
        h = s.h; P.shift = P.shift + V(.006 * h('sx') * sway, .004 * h('sy') * sway, 0); P.solve(); P.turn('spine04', X, -lean * .5 - .004 * h('sy') * sway); P.turn('spine02', X, -lean * .5); P.turn('spine04', Y, side * .5 - .006 * h('sx') * sway); P.turn('spine02', Y, side * .5); P.turn('spine03', Z, twist * .5); P.turn('spine01', Z, twist * .5); P.turn('spine02', X, .010 * s.breath); P.turn('neck01', X, -.008 * s.breath)
        for q in 'LR': P.turn('clavicle.' + q, Y, (.012 if q == 'L' else -.012) * s.breath * (1 if P.B.J['clavicle.' + q][0] < 0 else -1))
    def look(s, P, yaw=0., pitch=0., roll=0., eyes=None):
        """yaw to their left, pitch up; the eyes go first and the head after them"""
        h = s.h; y = yaw + .020 * h('hy'); p = pitch + .012 * h('hp'); r = roll + .012 * h('hr')
        for b, k in (('neck01', .22), ('neck03', .28), ('head', .5)): P.turn(b, X, p * k); P.turn(b, Y, r * k); P.turn(b, Z, y * k)
        if eyes is not None:
            for q in 'LR': P.turn('eye.' + q, X, eyes[1]); P.turn('eye.' + q, Z, eyes[0])
    def eyes(s, P, t):
        if not hasattr(s, 'bl'):
            r = np.random.default_rng(s.seed); s.bl = blink(s.L, s.seed + 3); s.sac = []; x = 0.
            while x < s.L - .8: s.sac.append((x, r.normal(0, .07), r.normal(-.02, .035))); x += r.choice([.5, .9, 1.7, 2.6]) + r.random() * .5
        q = [e for e in s.sac if e[0] <= t][-1] if t < s.L - .3 else s.sac[0]; G = P.G[BI['head']]
        for d in 'LR': P.turn('eye.' + d, G @ X, q[2]); P.turn('eye.' + d, G @ Z, q[1])
        s.lids(P, s.bl(t))
    def lids(s, P, a):   # a: 0 open, 1 shut
        for q in 'LR': P.turn('orbicularis03.' + q, P.G[BI['head']] @ X, -.62 * a)
    def feet(s, P, L, R, turn=(0., 0.), up=(0., 0.)):
        for q, f, tw, u in (('L', L, turn[0], up[0]), ('R', R, turn[1], up[1])):
            z = P.B.J['foot.' + q][2] - .0 + (f[2] if len(f) > 2 else 0) + s.sole; k = P.at('upperleg01.' + q); P.leg(q, V(f[0], f[1], z), V(k[0] + math.sin(-tw) * 2 + (f[0] - k[0]) * .5, k[1] + math.cos(tw) * 3, 1.0)); i = BI['foot.' + q]; P.set('foot.' + q, rot(Z, tw) @ rot(X, u) @ P.G[i].T)
    sole = .012
def blink(L, seed):   # when the eyes shut
    r = np.random.default_rng(seed); t, B = r.uniform(.5, 2), []
    while t < L - .4: B.append(t); t += r.choice([.35, 2.2, 3.4, 4.6]) + r.random()
    return lambda t: max([0.] + [max(0., 1 - abs(t - b) / .11) for b in B])
AA = np.arange(44) / 44 * 2 * pi; CAST = {}
def cast(c): CAST[c.__name__.lower()] = c; return c
def seams(s, front=.035, back=True): return (lambda o: .003 * np.exp(-((o[:, 0] - front) / .004) ** 2) * (o[:, 1] > 0) * (o[:, 2] < s.neck) * (np.abs(o[:, 0]) < .2), lambda o: .0025 * back * np.exp(-(o[:, 0] / .004) ** 2) * (o[:, 1] < 0))
# ================================================================ closing the toy shop
@cast
class Keeper(Act):
    """has pulled the door to, turns the key, tries the handle, looks along the lane"""
    seed, L = 2, 18.; at = (3.55, 9.60, .108, -pi / 2)
    keys = dict(key=[(0, 0), (1.2, 0), (2.0, 1), (2.6, 1), (3.3, 0), (3.9, .2), (4.6, 1), (5.2, 1), (6, 0), (18, 0)], pull=[(0, 0), (6.6, 0), (7.0, 1), (7.3, .1), (7.7, 1), (8.1, 0), (18, 0)], yaw=[(0, .06), (8.6, .06), (10, .95), (12.8, .85), (13.8, .06), (18, .06)], pitch=[(0, -.42), (6.2, -.42), (7, -.3), (8.6, -.3), (10, -.04), (12.8, -.02), (14, -.42), (18, -.42)])
    def do(s, P, t):
        k, pl = s.g('key', t), s.g('pull', t); s.torso(P, lean=.16 - .02 * pl, twist=.05, side=.02); s.look(P, s.g('yaw', t), s.g('pitch', t), .03)
        h = V(.10, .56 - .012 * pl, 1.10); P.arm('L', h + V(-.03, -.115, -.02), V(-.9, -.2, .7)); P.hand('L', V(.15, .75, .15), V(.55, .1, -.45)); P.curl('L', 1.05, .5)
        q = V(.12, .54, .985); tw = .9 * k; P.arm('R', q + V(.050, -.155, -.03), V(1., -.3, .6)); P.hand('R', V(-.22, 1, .12), V(-math.cos(tw), 0, -math.sin(tw))); P.curl('R', (.85, 1.2, 1.35, 1.4), .75); s.feet(P, (-.10, -.02), (.12, -.12), (.10, -.25))
    def make(c):
        s = Person('keeper', dict(gender=0, age=63, weight=.62, muscle=.42, height=.42, face={'nose/nose-point-width-incr': .4, 'cheek/l-cheek-volume-incr': .5, 'cheek/r-cheek-volume-incr': .5}), c, skin=(.60, .37, .27), eye=(.12, .13, .10), seed=11); s.sole = .0; s.browk = .7; s.grow((.42, .40, .37), line=.002); s.flesh(old=1.2, brow=(.20, .17, .14), blush=1.3)
        s.trousers((.028, .026, .030), 'wool', wide=(.092, .084, .070, .070)); s.coat((.115, .030, .055), hem=s.knee - .02, ease=.022, flare=.22, waist=.05); s.hang(rest=26); s.cinch(k=.6, r=.046); s.sew('trousers'); s.sew('coat', seam=seams(s)); s.scarf((.30, .27, .20), stripe=(.10, .16, .20), ends=(.26, .0001)[:1]); s.stand(); s.beanie((.40, .25, .05), cuff=0, slack=.028, line=.038); [s.button('coat', .010, z, r=.014, col=(.05, .02, .03)) for z in np.linspace(s.hipz - .05, s.neck - .20, 5)]; [s.patch('coat', lambda a, b, q=q: (q * (.075 + .125 * a), s.hipz + .055 - .055 * b), 6, 3, s.G['coat']['col'], up=.006) for q in (-1, 1)]
        s.hair(thick=.020, long_=.055, n=700); s.cuffs((.16, .16, .15)); s.shoes((.030, .018, .014), boot=.13)
        P = s.P; w = P.end('finger2-2.R'); b = 'wrist.R'; f = P.G[BI[b]] @ (s.J['finger3-1.R'] - s.J['wrist.R']); f /= np.linalg.norm(f); v, F = tube([w + f * .004, w + f * .055], .0024, 6); s.held(v, F, 'steel', (.6, .55, .4), b, 'key'); v, F = tube([w + f * .004 + V(.010 * math.cos(a), 0, .010 * math.sin(a)) for a in np.linspace(0, 2 * pi, 13)], .0018, 5); s.held(v, F, 'steel', (.6, .55, .4), b, 'key')
        bag(s, 'R', (.055, .035, .022)); return s
def bag(s, q, col, w=.30, h=.24, d=.10):
    """over the shoulder, hanging at the hip"""
    P = s.P; sd = np.sign(s.J['wrist.' + q][0]); i = s.parts; on = s.lay['coat']; T_ = BVHTree.FromPolygons([Vector(p) for p in on['v']], on['F']); sh = P.at('shoulder01.' + q) * .55 + P.at('upperarm01.' + q) * .45; hp = P.at('upperleg01.' + q); 
    def out(p, d, k): h = T_.ray_cast(Vector(p + d * .6), Vector(-d)); return np.array(h[0]) + d * k if h[0] is not None else p
    top = out(V(sh[0], sh[1], 0) * V(1, 1, 0) + V(0, 0, 1.2), V(0, 0, 1.), .006); c = V(hp[0], hp[1] - .05, s.hipz + .06); e = V(sd, 0, 0); m = out(c, e, d / 2 + .012); n = 14; Q = []
    for z, k, t in ((0, .86, .75), (.02, .98, 1.), (.10, 1.02, 1.12), (.17, 1.0, .85), (.21, .97, .4), (h, .95, .16)): a = np.arange(40) / 40 * 2 * pi; Q.append(np.column_stack([m[0] + d / 2 * t * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6, m[1] + w / 2 * k * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .35, np.full(40, m[2] - h * .6 + z)]))
    v, F = loft(Q); v = v + normals(v, F) * (.004 * noise(v, 28, 7))[:, None]; F = s.out(v, F, m); v, F = subdiv(v, F, n=1); wt = np.zeros((len(v), len(BONES)), np.float32); wt[:, BI['spine05']] = 1; o = v; s.add(v, F, 'leather', np.array(col) * (1 + .3 * noise(v, 40, 3)[:, None]), wt, posed=True, name='bag')
    for y in (-.09, .09):
        A = V(m[0], m[1] + y, m[2] + h * .32); P_ = [A]; 
        for t in np.linspace(.1, 1, 12): p = A * (1 - t) + (top + V(0, y * .22, 0)) * t; P_.append(out(p, e, .007) if t < .86 else out(p, V(0, 0, 1.), .006))
        P_ = np.array(P_); P_[1:-1] = (P_[:-2] + P_[1:-1] * 2 + P_[2:]) / 4; P_ = np.concatenate([P_, [out(top + V(-sd * .02, y * .22 - .03, 0), V(0, -.7, .7), .006), out(V(top[0] * .9, 0, top[2] - .10), V(0, -1., 0), .006)]]); v, F = tube(P_, .0095, 8, flat=.35); wt = near(v, on['v'], on['w']); s.add(v, F, 'leather', np.array(col) * .8, wt, posed=True, name='strap')

def stick(P, q, V0): return P
def sit(s, P, z, fwd=0.): P.shift = P.shift + V(0, fwd, z + .085 - P.B.J['upperleg01.L'][2]); P.solve()
def cup(s, c, up=V(0, 0, 1), bone='wrist.L', r=.036, h=.105, lid=(.04, .035, .03), col=(.62, .56, .46)):
    x = np.cross(up, Y); x /= np.linalg.norm(x); y = np.cross(up, x); a = np.arange(22) / 22 * 2 * pi
    def lathe(pr): return np.concatenate([c + up * z + (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y) * q for q, z in pr]), [(i * 22 + j, i * 22 + (j + 1) % 22, (i + 1) * 22 + (j + 1) % 22, (i + 1) * 22 + j) for i in range(len(pr) - 1) for j in range(22)]
    for pr, k, cc in (([(.001, 0), (r * .76, 0), (r * .97, h * .92)], 'paper', col), ([(r * .845, h * .28), (r * .93, h * .68)], 'paper', (.16, .09, .05)), ([(r * 1.02, h * .90), (r * 1.03, h * .95), (r * .90, h * .97), (r * .84, h * 1.03), (r * .74, h * 1.03), (.001, h * 1.0)], 'plain', lid)): v, F = lathe(pr); s.held(v, s.out(v, F, c + up * h / 2), k, cc, bone, 'cup')
def grip(s, c, n, up, side):
    """a little to and fro and round until no finger goes through it, and it still lies in the hand"""
    H = np.concatenate([p['v'] for p in s.parts if p['name'] == 'hand' + side]); r = np.random.default_rng(5); n, up = [np.asarray(q, float) / np.linalg.norm(q) for q in (n, up)]; best = None
    def cost(c, n, up):
        up = up - n * (up @ n); up = up / np.linalg.norm(up); x = np.cross(up, n); q = H - c; a, b, d = np.abs(q @ x), np.abs(q @ up), q @ n; ins = (a < .036) & (b < .076) & (np.abs(d) < .0045); deep = np.minimum(np.minimum(.036 - a, .076 - b), .0045 - np.abs(d))[ins]; back = (a < .03) & (b < .07) & (d < 0); near_ = np.sort(-d[back])[:60].mean() if back.sum() > 60 else .05; return deep.sum() * 60 + near_ * 30 + max(0, .02 - (.076 + (P_ - c) @ up)) * 0, up
    P_ = H.mean(0); best = (cost(c, n, up)[0], c, n, up); st = (.018, .25)
    for i in range(2600):
        k = .15 + .85 * (1 - i / 2600); c1 = best[1] + r.normal(0, st[0] * k, 3); n1 = best[2] + r.normal(0, st[1] * k, 3); n1 /= np.linalg.norm(n1); u1 = best[3] + r.normal(0, st[1] * k, 3); u1 /= np.linalg.norm(u1)
        if n1 @ n < .80 or u1 @ up < .75: continue
        e, u1 = cost(c1, n1, u1); e += np.linalg.norm(c1 - c) * 4
        if e < best[0]: best = (e, c1, n1, u1)
    print('phone', [round(float(x), 4) for x in (cost(c, n, up)[0], best[0])], np.round(best[1] - c, 3)); return best[1:]
def phone(s, c, n, up, bone, glow=(.55, .70, 1.)):   # n: which way the screen looks
    c, n, up = grip(s, np.asarray(c, float), n, up, bone[-1])
    n, up = [np.asarray(q, float) / np.linalg.norm(q) for q in (n, up)]; up = up - n * (up @ n); up /= np.linalg.norm(up); r = np.cross(up, n); q = lambda a, b, d: c + r * a + up * b + n * d; v, F = box((-.036, -.076, -.004), (.036, .076, .004)); v = np.array([q(*p) for p in v]); s.held(v, s.out(v, F), 'plain', (.015, .015, .018), bone, 'phone'); v = np.array([q(*p) for p in ((-.033, -.072, .0045), (.033, -.072, .0045), (.033, .072, .0045), (-.033, .072, .0045))]); F = [(0, 1, 2, 3)]; F = F if normals(v, F)[0] @ n > 0 else [(3, 2, 1, 0)]; s.held(v, F, 'glow', glow, bone, 'screen'); s.lamp = dict(p=(c + n * .03).tolist(), c=list(glow), w=.55, r=.03)
# ================================================================ two who can't say good night
@cast
class Tom(Act):
    """talks, drinks from a paper cup, listens"""
    seed, L = 5, 22.; at = (-3.28, 13.92, .105, pi + .42)
    keys = dict(cup=[(0, 0), (3, 0), (4.4, 1), (5.6, 1), (7, 0), (22, 0)], yaw=[(0, .14), (7.5, .12), (9, -.55), (12, -.5), (13.4, .14), (22, .14)], pitch=[(0, -.06), (3, -.05), (4.4, .16), (5.6, .16), (7, -.08), (14, -.08), (14.6, -.20), (15.2, -.04), (15.8, -.18), (16.6, -.06), (22, -.06)], hand=[(0, 0), (16.6, 0), (17.6, 1), (18.6, .55), (19.4, 1), (20.6, 0), (22, 0)])
    def do(s, P, t):
        k, g = s.g('cup', t), s.g('hand', t); s.torso(P, lean=.02 - .05 * k, side=.03); s.look(P, s.g('yaw', t), s.g('pitch', t), -.04); m = P.at('head') + P.G[BI['head']] @ V(0, .125, .012)
        a = V(-.10, .27, 1.13); c = m + V(-.02, .015, -.055); q = a * (1 - k) + c * k; q[2] -= .012 * math.sin(k * pi); s.c = q; up = V(0, -.10 - .75 * k, 1.); up /= np.linalg.norm(up); s.up = up; P.arm('L', q + V(-.075, -.055, .005), V(-.75, -.35, .55)); P.hand('L', V(.62, .72, .10 + .2 * k), V(.70, -.55, -.05)); P.curl('L', (.85, .90, .95, 1.0), .5)
        P.arm('R', V(.215, .10 + .20 * g, .93 + .22 * g), V(.7, -.9, .9)); P.hand('R', V(-.10 - .5 * g, .25 + .9 * g, -1 + 1.1 * g), V(-1 + .3 * g, .1, .1 + .8 * g)); P.curl('R', .55 - .2 * g, .3); s.feet(P, (-.13, .05), (.13, -.06), (.22, -.30))
    def make(c):
        s = Person('tom', dict(gender=1, age=31, weight=.52, muscle=.58, height=.56, face={'chin/chin-width-incr': .4, 'nose/nose-width1-incr': .3}), c, skin=(.55, .33, .23), eye=(.08, .06, .03), seed=21); s.browk = 1.15; s.grow((.055, .030, .016)); s.flesh(beard=.9, brow=(.05, .028, .016))
        s.trousers((.035, .048, .085)); s.coat((.040, .075, .060), kind='leather', look='puff', hem=s.hipz - .09, ease=.030, tail=.038, flare=-.10, sleeve=(.098, .094, .086, .056), size=.021); s.hang(rest=24); s.cinch(k=.92, r=.043, long_=.085); s.sew('trousers'); s.sew('coat', quilt=.085, seam=()); s.stand(up=.070, r=.016, ease=.014, kind='leather'); s.zip_('coat', s.G['coat']['hem'] + .012, s.neck - .055)
        s.beanie((.16, .16, .165), cuff=.06); s.hair(thick=.012, n=600); s.cuffs((.05, .05, .055)); s.shoes((.10, .055, .022), sole=(.35, .30, .22), boot=.15, heel=.030); cup(s, c.c - c.up * .052, c.up); return s
@cast
class Iris(Act):
    """her hands in her pockets, she laughs, looks at her shoes, does not go"""
    seed, L = 7, 22.; at = (-3.12, 12.92, .105, -.42)
    keys = dict(yaw=[(0, -.10), (8, -.08), (9.6, .55), (12.2, .5), (13.6, -.10), (22, -.10)], pitch=[(0, .10), (4.2, .10), (5, .30), (6.4, .26), (7.4, .06), (13.8, .06), (15.4, -.42), (18, -.40), (19.4, .12), (22, .10)], rock=[(0, 0), (4.4, 0), (5.2, 1), (6.6, .4), (8, 0), (16, 0), (17.2, -.8), (19, 0), (22, 0)])
    def do(s, P, t):
        r = s.g('rock', t); s.torso(P, lean=-.03 - .07 * r, side=-.05 + .02 * r, twist=.03); s.look(P, s.g('yaw', t), s.g('pitch', t), .07)
        for q, sd in (('L', -1), ('R', 1)): P.turn('clavicle.' + q, Y, -.05 * sd); P.arm(q, V(sd * .225, .115, .915), V(sd * .75, -.75, 1.0)); P.hand(q, V(-sd * .72, -.16, -.68), V(-sd * .8, -.1, .62)); P.curl(q, .3)
        s.feet(P, (-.06, .06), (.10, -.03), (-.10, -.35))
    def make(c):
        s = Person('iris', dict(gender=0, age=28, weight=.44, muscle=.45, height=.52, race=(.1, .25, .65), face={'nose/nose-hump-decr': .4, 'mouth/mouth-scale-horiz-incr': .3}, expr={'mouth-corner-puller': .75, 'mouth-part-later': .15}), c, skin=(.62, .40, .29), eye=(.06, .035, .015), seed=23); s.browk = .75; s.grow((.030, .016, .010)); s.flesh(brow=(.035, .02, .014), lips=1.5, blush=1.3)
        s.trousers((.018, .018, .022), 'denim', wide=(.080, .072, .058, .056)); s.coat((.34, .21, .115), hem=s.knee + .02, ease=.020, waist=.10, flare=.20); s.hang(rest=26, pockets=True); s.sew('trousers'); s.sew('coat', seam=seams(s)); s.stand(); s.scarf((.10, .11, .15), high=.05, thick=.016, ends=()); [s.button('coat', x, z, r=.013, col=(.05, .03, .02)) for z in np.linspace(s.hipz + .02, s.neck - .22, 3) for x in (-.055, .075)]
        [s.patch('coat', lambda a, b, q=q: (q * (.085 + .115 * a), s.hipz + .06 - .045 * b), 6, 3, s.G['coat']['col'], up=.006) for q in (-1, 1)]; s.beanie((.55, .48, .38), cuff=.05, slack=.03); s.hair(thick=.012, n=500); s.fall([], n=420, long_=.155, wd=.010, spread=(72, 180)); s.cuffs((.40, .37, .32)); s.shoes((.02, .018, .017), boot=.16); return s
# ================================================================ inside half past: the last one of the day
@cast
class Otto(Act):
    """mends a clock under his lamp; now and then he holds it to his ear"""
    seed, L = 9, 24.; at = (-7.42, 9.87, 0, -pi / 2); sole = 0.
    keys = dict(ear=[(0, 0), (12, 0), (13.6, 1), (17, 1), (18.6, 0), (24, 0)], pitch=[(0, -.46), (12, -.46), (13.6, -.16), (17, -.14), (18.6, -.46), (24, -.46)], yaw=[(0, 0), (12, 0), (13.6, .20), (17, .24), (18.6, 0), (24, 0)], pick=[(0, 0), (4, 0), (5, 1), (6.4, 1), (7.4, 0), (24, 0)])
    def do(s, P, t):
        e, k = s.g('ear', t), s.g('pick', t); sit(s, P, .60); s.torso(P, lean=.26 - .10 * e, sway=.4); s.look(P, s.g('yaw', t), s.g('pitch', t), -.14 * e); ear = P.at('head') + P.G[BI['head']] @ V(-.095, .015, .035); w = 0 if t is None else .10 * math.sin(2 * pi * t * 1.5) * max(0, math.sin(2 * pi * t / 6)) * (1 - e)
        a = V(-.055, .43, 1.02) * (1 - e) + (ear + V(-.055, .03, 0)) * e; s.c = a; P.arm('L', a + V(-.07, -.085, -.02), V(-.8, .0, .5)); P.hand('L', V(.70, .75, .22) * (1 - e) + V(.25, .2, .9) * e, V(.55, -.5, .55) * (1 - e) + V(.9, -.1, .1) * e); P.curl('L', (.7, .75, .8, .85), .5)
        b = V(.055, .47, 1.06) * (1 - k) + V(.30, .46, .93) * k; b = b * (1 - e) + V(.14, .42, .945) * e; P.arm('R', b + V(.085, -.10, .03), V(.9, .0, .5)); P.hand('R', V(-.62, .72, -.18), V(-.4 + w, -.2, -.85)); P.curl('R', (.85, 1.05, 1.3, 1.4), .75); s.feet(P, (-.14, .30, .16), (.15, .27, .16), (.15, -.2))
    def make(c):
        s = Person('otto', dict(gender=1, age=72, weight=.50, muscle=.35, height=.46, face={'nose/nose-hump-incr': .6, 'nose/nose-scale-vert-incr': .3, 'ears/l-ear-scale-incr': .4, 'ears/r-ear-scale-incr': .4}), c, skin=(.62, .38, .27), eye=(.14, .18, .20), seed=25); s.browk = 1.3; s.grow((.46, .44, .41), line=-.0, hairy=.35); s.top_bald = True; s.flesh(old=1.6, brow=(.34, .31, .28), blush=1.4)
        s.trousers((.060, .050, .040), 'wool'); s.coat((.085, .035, .030), kind='knit', hem=s.hipz + .02, ease=.013, tail=.016, sleeve=(.074, .068, .054, .037), flare=0., size=.0185, collar=.015); s.hang(rest=26, colliders=[box((-.2, -.2, .56), (.2, .2, .60))]); s.sew('trousers'); s.sew('coat', seam=seams(s, .0, False)); s.shirt(col=(.60, .57, .50), up=.036, down=.050, out=.014, gap=16, sink=.03)
        [s.button('coat', .0, z, r=.009, col=(.10, .06, .03)) for z in np.linspace(s.hipz + .08, s.neck - .16, 5)]; s.scalpcut = .055; s.hair(thick=.010, long_=.045, n=520, wd=.004); s.glasses(kind='steel', col=(.70, .55, .30)); s.cuffs((.60, .57, .50), 'cotton'); s.shoes((.03, .02, .015))
        x = c.c; v, F = tube([x + V(0, -.014, 0), x + V(0, .014, 0)], .056, 30); s.held(v, F, 'steel', (.72, .54, .26), 'wrist.L', 'clock'); v, F = tube([x + V(0, .015, 0), x + V(0, .0165, 0)], .050, 30); s.held(v, F, 'paper', (.70, .66, .56), 'wrist.L', 'dial'); w = s.P.end('finger2-2.R'); d = V(-.35, .15, -.55); d /= np.linalg.norm(d); v, F = tube([w - d * .06, w - d * .02, w - d * .02, w + d * .045], [.0042, .0042, .0014, .0010], 8); s.held(v, F, 'steel', (.6, .5, .3), 'wrist.R', 'driver'); return s
# ================================================================ closing time at The Low Note
@cast
class Sol(Act):
    """dries a glass and holds it up to the light"""
    seed, L = 13, 20.; at = (7.86, 4.32, 0, pi / 2); sole = 0.
    keys = dict(up=[(0, 0), (9, 0), (10.4, 1), (12.6, 1), (14, 0), (20, 0)], pitch=[(0, -.34), (9, -.34), (10.4, .16), (12.6, .16), (14, -.12), (16.6, -.10), (18, -.34), (20, -.34)], yaw=[(0, -.05), (13.6, -.05), (15, .55), (16.8, .5), (18.2, -.05), (20, -.05)], dry=[(0, 1), (8.4, 1), (9.4, 0), (14.4, 0), (15.6, 1), (20, 1)])
    def do(s, P, t):
        u, d = s.g('up', t), s.g('dry', t); a = 0 if t is None else 2 * pi * t * .9; s.torso(P, lean=.05 - .05 * u, side=-.03); s.look(P, s.g('yaw', t), s.g('pitch', t), .05); q = V(-.06, .30, 1.17) * (1 - u) + V(-.10, .38, 1.60) * u; s.c = q; P.arm('L', q + V(-.075, -.05, -.05), V(-.9, -.2, .7)); P.hand('L', V(.75, .62, .25), V(.45, -.75, .45)); P.curl('L', (.75, .8, .85, .9), .5)
        b = q * (1 - u) + V(.12, .24, 1.08) * u + V(.075 + .012 * d * math.cos(a), -.01 + .018 * d * math.sin(a), .055 + .02 * d * math.sin(a)) * (1 - u); s.b = b; P.arm('R', b + V(.07, -.065, .02), V(.95, -.25, .75)); P.hand('R', V(-.75, .55, -.25), V(-.45, -.25, -.85)); P.curl('R', (.9, .95, 1., 1.05), .5); s.feet(P, (-.13, .03), (.13, -.02), (.15, -.2))
    def make(c):
        s = Person('sol', dict(gender=1, age=39, weight=.60, muscle=.62, height=.55, race=(.75, .05, .20), face={'chin/chin-width-incr': .3}), c, skin=(.215, .115, .070), eye=(.045, .025, .012), seed=27); s.bare = True; s.browk = 1.1; s.grow((.014, .011, .010), line=-.003); s.flesh(beard=.85, brow=(.014, .010, .009), lips=.8, blush=.5)
        s.trousers((.022, .022, .026), 'wool'); s.coat((.56, .53, .47), kind='cotton', hem=s.hipz + .03, ease=.012, tail=.018, sleeve=(.080, .074, .066, .06), flare=-.1, rolled=True, collar=.012); s.hang(rest=26); s.sew('trousers'); s.sew('coat', seam=seams(s, .0, False), thick=.003); s.shirt(col=(.56, .53, .47), up=.030, down=.056, out=.018, gap=15)
        ap = (.030, .034, .040); f = lambda a, b: ((a - .5) * (.27 + .20 * smoothstep(.28, .42, b)), s.neck - .22 - (s.neck - .22 - s.hipz - .02) * b); s.patch('coat', f, 14, 18, ap, 'denim', up=.007, edge=.6); [s.patch('coat', lambda a, b, q=q: (q * (.115 + .012 * (a - .5) * 2 - .030 * b), s.neck - .225 + .215 * b), 2, 14, ap, 'denim', up=.007) for q in (-1, 1)]
        s.patch('trousers', lambda a, b: ((a - .5) * .40, s.hipz + .10 - .34 * b), 14, 12, ap, 'denim', up=.030, edge=.8); s.fuzz(); s.shoes((.02, .018, .016))
        x = c.c; a = np.arange(24) / 24 * 2 * pi; pr = [(.001, -.055), (.030, -.055), (.033, -.05), (.036, .055), (.0345, .055), (.031, -.044), (.001, -.044)]; v = np.concatenate([x + np.column_stack([np.cos(a) * r, np.sin(a) * r, np.full(24, z)]) for r, z in pr]); F = [(i * 24 + j, i * 24 + (j + 1) % 24, (i + 1) * 24 + (j + 1) % 24, (i + 1) * 24 + j) for i in range(6) for j in range(24)]; s.held(v, F, 'glass', (.5, .52, .52), 'wrist.L', 'glass')
        g = lambda a, b: c.b + V((a - .5) * .13, .02 + .02 * math.sin(a * 9 + b * 4), .055 - .24 * b) + V(.02 * math.sin(b * 6 + a * 5), .025 * math.sin(a * 11 + b * 3) * (.3 + b), .045 * abs(a - .5) * -2 * (b < .1)); n = 14; v = np.array([g(i / n, j / n) for i in range(n + 1) for j in range(n + 1)]); F = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(n) for j in range(n)]; N = normals(v, F); s.held(np.concatenate([v, v - N * .003]), F + [tuple(i + len(v) for i in f[::-1]) for f in F], 'cotton', (.62, .60, .55), 'wrist.R', 'towel'); return s
# ================================================================ the night laundry has a guest
@cast
class Nell(Act):
    """waits for her washing, thumb on the phone, one foot keeping time"""
    seed, L = 15, 20.; at = (5.02, 21.69, 0, pi / 2); sole = 0.
    keys = dict(yaw=[(0, 0), (11, 0), (12.6, -.85), (15, -.8), (16.6, 0), (20, 0)], pitch=[(0, -.50), (11, -.50), (12.6, -.02), (15, -.02), (16.6, -.50), (20, -.50)], ph=[(0, 0), (11.4, 0), (12.8, -1), (15, -1), (16.4, 0), (20, 0)])
    def do(s, P, t):
        h = s.g('ph', t); sit(s, P, .43, -.07); P.turn('root', X, .16); s.torso(P, lean=.22, sway=.3); s.look(P, s.g('yaw', t), s.g('pitch', t), .05); tap = 0 if t is None else max(0, math.sin(2 * pi * t * 1.6)) * (.5 + .5 * math.sin(2 * pi * t / 10)); q = V(.0, .33, .86 + .05 * h); s.c = q; s.face = V(0, -.80, .60)
        P.arm('R', q + V(.063, -.009, -.059), V(.85, -.1, .45)); P.hand('R', V(-.744, .352, .568), V(0, -.85, .52)); P.curl('R', (.45, .5, .55, .6), .5); P.arm('L', V(-.11, .27, .72), V(-.85, -.1, .5)); P.hand('L', V(.62, .72, -.12), V(.1, .15, -1)); P.curl('L', .35, .2); s.feet(P, (-.10, .42), (.12, .30), (.10, -.18), (0, .20 * tap))
    def make(c):
        s = Person('nell', dict(gender=0, age=25, weight=.50, muscle=.45, height=.48, race=(.35, .15, .50), face={'nose/nose-width1-incr': .3}), c, skin=(.42, .25, .165), eye=(.05, .03, .014), seed=29); s.browk = .9; s.grow((.022, .013, .010)); s.flesh(brow=(.02, .013, .010), lips=1.2)
        s.trousers((.050, .052, .060), 'knit', wide=(.092, .084, .070, .056), length=.02); s.coat((.33, .115, .030), kind='knit', hem=s.hipz - .05, ease=.026, tail=.032, sleeve=(.092, .088, .072, .038), flare=-.12, collar=.02, size=.020); s.hang(rest=26, colliders=[box((-.23, -.26, .38), (.23, .19, .425)), box((-.23, -.40, .42), (.23, -.265, .85))]); s.sew('trousers'); s.sew('coat', thick=.005)
        s.stand(up=.050, r=.026, ease=.018); s.hood(); s.hair(thick=.016, long_=.085, n=1000, wd=.0052); s.fall([s.lay['coat'], *[p for p in s.parts if p['name'] in ('hood', 'collar')]], n=420, long_=.27, wd=.011, spread=(88, 180)); s.phones((.55, .52, .46)); s.cuffs((.33, .115, .030)); s.shoes((.55, .54, .52), sole=(.60, .58, .54), kind='cotton', boot=.09, heel=.028); phone(s, c.c, c.face, V(0, .6, .8), 'wrist.R'); return s
# ================================================================ one of the trio, early
@cast
class Gus(Act):
    """half sits on the bar's window ledge, his bass beside him, and reads something that makes him smile"""
    seed, L = 17, 20.; at = (3.80, 6.18, .108, pi / 2)
    keys = dict(yaw=[(0, .04), (9, .04), (10.4, .75), (13, .7), (14.4, .04), (20, .04)], pitch=[(0, -.44), (9, -.44), (10.4, -.03), (13, -.03), (14.4, -.44), (20, -.44)], ph=[(0, 0), (9, 0), (10.4, -1), (13, -1), (14.4, 0), (20, 0)])
    def do(s, P, t):
        h = s.g('ph', t); P.shift = V(0, -.17, -.115); P.solve(); P.turn('root', X, .10); s.torso(P, lean=.05, side=.04, sway=.4); s.look(P, s.g('yaw', t), s.g('pitch', t), -.05); q = V(.03, .17, 1.12 + .03 * h - .02 * h * h); s.c = q; s.face = V(0, -.85, .52); P.arm('R', q + V(.063, -.009, -.059), V(.85, -.45, .75)); P.hand('R', V(-.744, .352, .568), V(0, -.85, .52)); P.curl('R', (.45, .5, .55, .6), .5)
        P.arm('L', V(-.19, -.05, .76), V(-.85, -.75, .9)); P.hand('L', V(.35, .6, -.8), V(1, -.3, 0)); P.curl('L', .4); s.feet(P, (-.02, .30), (.055, .43), (-.10, -.25), (0, 0))
    def make(c):
        s = Person('gus', dict(gender=1, age=27, weight=.40, muscle=.50, height=.60, race=(.05, .55, .40), face={'nose/nose-point-up': .2}, expr={'mouth-corner-puller': .45}), c, skin=(.52, .305, .195), eye=(.05, .03, .014), seed=31); s.browk = 1.; s.grow((.016, .012, .010)); s.flesh(hands='R', beard=.28, brow=(.018, .013, .010))
        s.trousers((.030, .034, .042), 'denim', wide=(.080, .074, .062, .062)); s.coat((.045, .040, .036), hem=s.hipz - .09, ease=.022, tail=.028, flare=0.); s.hang(rest=26); s.cinch(k=.75, r=.046); s.sew('trousers'); s.sew('coat', seam=seams(s)); s.fold(up=.050, down=.072, out=.042, gap=16); s.stand(col=(.24, .20, .13), kind='knit', up=.062, r=.008, ease=.002); [s.button('coat', x, z, r=.012, col=(.03, .028, .026)) for z in np.linspace(s.hipz + .0, s.neck - .22, 3) for x in (-.05, .07)]
        s.flatcap((.135, .115, .085)); s.hair(thick=.013, long_=.055, n=600); s.cuffs((.24, .20, .13)); s.shoes((.060, .030, .016), boot=.14, heel=.026); phone(s, c.c, c.face, V(0, .55, .85), 'wrist.R', (1., .82, .62)); return s

# ================================================================ passers-by on the street beyond the arch
class Walk(Act):
    """one full stride, over and over. speed in metres a second, step in metres"""
    speed, step, bob, swing, lean, pockets, carry = 1.25, .68, .020, .42, .05, '', None; sole = .010; L = 1.088
    def __init__(s): s.L = 2 * s.step / s.speed; super().__init__()
    def foot(s, P, q, ph):
        """where the ankle is and how the foot tips, at a share of the stride (0: the heel comes down)"""
        ph %= 1; ST = .61; a = s.step * ST; fr = a - .085; tip = float(np.interp(ph, [0, .07, .14, .36, .50, .61, .70, .80, .92, 1], [.32, .10, 0, 0, -.38, -.92, -.80, -.12, .28, .32])); z0 = P.B.J['foot.' + q][2] + s.sole; c, n = math.cos(tip), math.sin(tip)
        def ank(y, tip):   # the place on the ground it turns about: the heel first, the ball at the end
            c, n = math.cos(tip), math.sin(tip)
            if tip >= 0: b = -.055; return y + b + (-b) * c - z0 * n * 1.0, (-b) * n + z0 * c
            b = .135; return y + b - b * c + z0 * -n * 1.0, b * -n + z0 * c
        if ph <= ST: y = fr - 2 * a * ph / ST; Y_, z = ank(y, tip)
        else:
            k = (ph - ST) / (1 - ST); y0, zz0 = ank(fr - 2 * a, -.92); y1, zz1 = ank(fr, .32); e = k * k * (3 - 2 * k); e = .65 * e + .35 * k; Y_ = y0 + (y1 - y0) * e; z = zz0 * (1 - k) ** 1.6 + zz1 * k ** 1.6 + .050 * math.sin(pi * k) ** 1.2
        return Y_, z, tip
    def ground(s, P, q, sd, y, z, on):
        """the sole neither sinks in nor hangs over the ground: heel, ball and tip of the toes are looked at, the ankle goes up or down"""
        an, J = P.B.J['foot.' + q], P.B.J; f, e = BI['foot.' + q], BI[f'toe3-1.{q}']; sole = -s.sole; pts = [(f, V(an[0], an[1] - .070, sole)), (f, V(an[0], an[1] + .125, sole)), (e, V(an[0] + sd * .02, an[1] + .195, sole + .012))]; R = P.G[f].copy()
        for _ in range(4):
            lo = min((P.H[b] + P.G[b] @ (p - P.B.head[b]))[2] for b, p in pts) + 0.
            if (on and abs(lo) < .0008) or (not on and lo > .004): break
            z -= lo if on else lo - .004; k = P.at('upperleg01.' + q); P.leg(q, V(sd * .075, y, z), V(k[0] + sd * .05, 3, .7)); P.set('foot.' + q, R @ P.G[f].T)
    def do(s, P, t):
        rest = t is None; ph = 0 if rest else (t / s.L) % 1; w = 2 * pi * ph
        if rest: s.torso(P, sway=0); s.feet(P, (-.085, .02), (.085, -.02)); F = None
        else:
            P.shift = V(.018 * math.sin(w), .0, -s.bob * 1.35 + s.bob * -math.cos(2 * w + .35) * -1 * .9 - .020); P.solve(); P.turn('root', Z, .10 * math.cos(w)); P.turn('root', Y, .045 * math.sin(w)); P.turn('root', X, -s.lean); P.turn('spine03', Z, -.13 * math.cos(w)); P.turn('spine01', Z, -.08 * math.cos(w)); P.turn('spine03', Y, -.05 * math.sin(w)); P.turn('neck01', Z, .10 * math.cos(w)); P.turn('neck01', X, s.lean * .7); s.look(P, 0, -.05)
            for q, o, sd in (('L', 0, -1), ('R', .5, 1)): Y_, z, tip = s.foot(P, q, ph + o); k = P.at('upperleg01.' + q); P.leg(q, V(sd * .075, Y_, z), V(k[0] + sd * .05, 3, .7)); P.set('foot.' + q, rot(Z, -sd * .10) @ rot(X, tip) @ P.G[BI['foot.' + q]].T); [P.turn(f'toe{i}-1.{q}', X, -tip * .9) for i in range(1, 6)] if tip < 0 else None; s.ground(P, q, sd, Y_, z, (ph + o) % 1 <= .61)
        for q, o, sd in (('L', 0, -1), ('R', .5, 1)):
            sh = P.at('upperarm01.' + q); a = 0 if rest else s.swing * -math.cos(w + 2 * pi * o)
            if q in s.pockets: P.arm(q, V(sd * .225, .115 + .01 * a, .910 + P.shift[2]), V(sd * .75, -.75, 1.)); P.hand(q, V(-sd * .72, -.16, -.68), V(-sd * .8, -.1, .62)); P.curl(q, .3)
            else: a *= .35 if q == s.carry else 1; e = .30 + .25 * max(0, a); l1 = .285; el = sh + V(sd * (.105 if q == s.carry else .055), math.sin(a) * l1, -math.cos(a) * l1); g = el + V(sd * (.035 if q == s.carry else -.02), math.sin(a + e) * .26, -math.cos(a + e) * .26); P.arm(q, g, el + V(sd * .3, -.5, 0)); P.hand(q, V(-sd * .12, math.sin(a + e + .1), -math.cos(a + e + .1)), V(-sd, .1, 0)); P.curl(q, 1.2 if q == s.carry else (.45, .5, .55, .6), .25)
@cast
class Abel(Walk):
    """a long coat, a case in his hand, on the way from somewhere"""
    seed = 33; speed, step, carry, lean = 1.22, .70, 'R', .04
    def make(c):
        s = Person('abel', dict(gender=1, age=52, weight=.60, muscle=.5, height=.55), c, seed=33, fine=0); s.grow((.10, .09, .085)); s.flesh(brow=(.08, .07, .06)); s.trousers((.030, .030, .036), 'wool', wide=(.090, .084, .070, .070)); s.coat((.050, .054, .066), hem=s.knee + .05, flare=.09); s.skirt(); s.hang(rest=16, move=16); s.cinch(k=.85, r=.043); s.sew('trousers'); s.sew('coat', seam=seams(s)); s.fold(gap=14); s.scarf((.20, .16, .11), ends=()); s.flatcap((.07, .07, .075)); s.hair(thick=.012, long_=.04, n=350); s.cuffs((.50, .48, .43), 'cotton'); s.shoes((.02, .015, .012)); [s.button('coat', .01, z, r=.013) for z in np.linspace(s.hipz, s.neck - .2, 3)]
        w = s.P.end('finger3-1.R'); rr = lambda z, k: np.column_stack([(.048 * k) * np.sign(np.cos(AA)) * np.abs(np.cos(AA)) ** .45, .205 * np.sign(np.sin(AA)) * np.abs(np.sin(AA)) ** .22 * (1 - .03 * (1 - k)), np.full(44, z)]); v, F = loft([rr(z, k) for z, k in ((-.350, .80), (-.345, .95), (-.33, 1.), (-.20, 1.03), (-.09, 1.), (-.072, .95), (-.066, .80))]); F = s.out(v, F); s.held(v + w + V(.012, 0, 0), F, 'leather', (.09, .045, .022), 'wrist.R', 'case'); v, F = tube([w + V(0, -.06, -.06), w + V(0, -.05, -.005), w + V(0, .05, -.005), w + V(0, .06, -.06)], .009, 8); s.held(v, F, 'leather', (.05, .03, .016), 'wrist.R', 'handle'); return s
@cast
class June(Walk):
    """quick, hands in the pockets of a yellow raincoat, hood down"""
    seed = 35; speed, step, pockets, lean = 1.42, .67, 'LR', .07
    def make(c):
        s = Person('june', dict(gender=0, age=33, weight=.46, muscle=.5, height=.50), c, skin=(.50, .30, .21), seed=35, fine=0); s.grow((.09, .035, .015)); s.flesh(brow=(.07, .03, .015)); s.trousers((.030, .036, .055), 'denim', wide=(.082, .074, .060, .058)); s.coat((.60, .36, .035), kind='leather', look='puff', hem=s.hipz - .26, ease=.024, flare=.16); s.skirt(); s.hang(pockets=True, rest=16, move=16); s.sew('trousers'); s.sew('coat', seam=seams(s)); s.stand(up=.045, r=.012); s.hood(); s.beanie((.05, .09, .12), cuff=.055); s.hair(thick=.012, n=300); s.fall([s.lay['coat'], *[p for p in s.parts if p['name'] in ('hood', 'collar')]], n=240, long_=.24, wd=.012, spread=(100, 180)); s.shoes((.06, .10, .07), sole=(.30, .28, .2), boot=.20); return s
if __name__ == '__main__':
    import time; t0 = time.time(); n = sys.argv[2]; c = CAST[n]()
    if sys.argv[1] == 'make': fresh(); s = c.make(); print(s.stats(), round(time.time() - t0, 1)); pickle.dump(dict(parts=s.parts, H=s.P.H, G=s.P.G, HC=s.HC, lamp=getattr(s, 'lamp', None), B=dict(head=s.B.head, tail=s.B.tail, J=s.B.J, JT=s.B.JT)), open(f'out/{n}.pkl', 'wb')); s_ = s
    else: s_ = type('S', (), {})(); d = pickle.load(open(f'out/{n}.pkl', 'rb')); s_.parts = d['parts']; s_.P = type('P', (), dict(H=d['H'], G=d['G']))()
    h = s_.P.H[BI['head']] + V(0, .05, .08); m = s_.P.H[BI['spine03']] * V(1, 1, 0) + V(0, 0, .90); f = s_.P.G[BI['head']] @ Y; f[2] = 0; f /= np.linalg.norm(f); r = V(f[1], -f[0], 0)
    if len(sys.argv) > 3 and sys.argv[3] == 'no': sys.exit()
    show([s_], n, [(tuple(m + V(-1.6, 3.6, .5)), tuple(m)), (tuple(m + V(3.3, -1.6, .6)), tuple(m)), (tuple(h + f * 1.0 + r * .45 + V(0, 0, .03)), tuple(h - V(0, 0, .04)))], 480, 640, lens=62, spp=8); print(round(time.time() - t0, 1))
