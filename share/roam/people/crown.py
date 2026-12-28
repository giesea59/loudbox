"""Who is in Crown Street, and what their hands do. Everything as they see it: x to their right, y ahead, z up, from between their hips; t in seconds. crowd.py lays it over a recorded movement."""
import math, numpy as np
pi = math.pi; V = lambda *a: np.array(a, float); sm = lambda x: x * x * (3 - 2 * x)
def nm(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def key(ks, t):   # a value that moves from one mark to the next, softly
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if a <= t <= b: return x + (y - x) * sm((t - a) / max(1e-9, b - a))
    return ks[-1][1]
def two(d): return {k: d[k] for k in d}
def lathe(c, up, pr, n=28, wob=0, seed=0):
    import crowd; v, f = crowd.lathe(np.asarray(c, float), np.asarray(up, float), pr, n); return v, f
def lump(v, k, amp, seed=0):   # uneven, as things are that no machine made
    r = np.random.default_rng(seed); o = np.zeros(len(v))
    for i in range(7): d = nm(r.normal(size=3)); o += np.sin(v @ d * k * (1 + i * .35) + r.uniform(0, 6.3)) / (1 + i * .5)
    c = v.mean(0); return v + nm(v - c) * (o * amp / 3)[:, None]
def slab(c, ax, s, r): import crowd; return crowd.slab(np.asarray(c, float), [nm(np.asarray(a, float)) for a in ax], s, r)
def tube(p, r, n=10): import crowd; return crowd.tube(np.asarray(p, float), r, n)
def both(v, f):   # a sheet with two sides, each with points of its own
    v, f = np.array(v, float), np.array(f); n = np.zeros_like(v); k = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, j], k) for j in range(3)]; n = nm(n) * .00012; return np.concatenate([v + n, v - n]), np.concatenate([f, f[:, ::-1] + len(v)])
def tri(Q): return np.array([t for q in Q for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))])
# ---------------------------------------------------------------- the baker: kneads, folds it over, looks up when somebody stands at the window
def baker(t):
    L = 12.; t = t % L; w = key([(0, 1), (7, 1), (7.8, 0), (9.8, 0), (10.6, 1), (12, 1)], t); a = math.sin(2 * pi * t / 1.2) * w; p = key([(0, -.34), (7, -.34), (8, .02), (9.6, .02), (10.8, -.34), (12, -.34)], t); y = key([(0, .04), (7, .04), (8, -.16), (9.6, -.14), (10.8, .04), (12, .04)], t); o = {}
    for sd, q in (('L', -1), ('R', 1)): o[sd] = dict(at=(q * .085, .345 + .045 * a, 1.066 - .022 * a), elbow=(q * .95, -.35, -.10), fing=(-q * .30, .80, -.52), palm=(-q * .25, -.52, -.80), curl=.30 + .12 * a, thumb=.25)
    return dict(o, lean=.22 + .06 * a, pitch=p - .03 * a, yaw=y)
def dough():
    v, f = lathe((0, .475, .914), (0, 0, 1), [(.001, 0), (.10, 0), (.125, .008), (.136, .026), (.131, .050), (.112, .072), (.075, .087), (.03, .092), (.001, .093)], 48); return [(lump(v, 26, .010, 3), f, (.70, .60, .44), 'towel', 'still')]
# ---------------------------------------------------------------- the cook: cuts spring onions, looks up at the two at the counter
def cook(t):
    t = t % 14.; w = key([(0, 1), (4.8, 1), (5.2, 0), (10.2, 0), (10.8, 1), (14, 1)], t); a = (.5 + .5 * math.sin(2 * pi * t * 3)) * w; m = .025 * math.sin(2 * pi * t / 7) * w; p = key([(0, -.32), (5, -.32), (6, .04), (9.4, .04), (10.4, -.32), (14, -.32)], t); y = key([(0, 0), (5, 0), (6, .10), (7.6, -.20), (9.4, .05), (10.4, 0), (14, 0)], t)
    return dict(lean=.13, side=.02, pitch=p, yaw=y, L=dict(at=(-.105 + m, .465, 1.155), elbow=(-.8, -.35, -.45), fing=(.45, .80, -.40), palm=(.15, -.45, -.88), curl=(.95, 1., 1.05, 1.1), thumb=.5), R=dict(at=(.110 + m, .425, 1.170 + .030 * a), elbow=(.8, -.35, -.45), fing=(-.30, .92, -.25), palm=(-.85, -.25, -.45), curl=(1.15, 1.35, 1.4, 1.45), thumb=.8))
def board():
    b = cook(0); h = np.array(b['R']['at']); g = h + V(-.045, .085, -.035); o = [(*slab((0, .575, 1.062), np.eye(3), (.225, .145, .010), .004), (.50, .33, .18), 'plain', 'still')]
    o += [(*slab(g + V(-.004, .115, -.026), np.eye(3), (.0010, .092, .027), .0008), (.62, .62, .62), 'steel', 'R Hand'), (*slab(g + V(0, -.005, 0), np.eye(3), (.0085, .055, .012), .006), (.05, .025, .015), 'plain', 'R Hand')]; r = np.random.default_rng(4)
    for x, y in zip(r.uniform(-.20, -.10, 7), r.uniform(.47, .52, 7)): o.append((*tube([V(x, y, 1.080), V(x + .004, y + r.uniform(.12, .2), 1.080)], .0045, 7), (.10, .26, .05), 'plain', 'still'))
    for x, y, e, c in zip(r.normal(.10, .032, 150), r.normal(.60, .032, 150), r.random(150), r.random(150)): o.append((*lathe((x, y, 1.074 + .018 * e * math.exp(-((x - .10) ** 2 + (y - .60) ** 2) / .002)), (*r.normal(0, .5, 2), 1.), [(.0045, 0), (.0045, .003), (.002, .003)], 7), (.16, .34, .07) if c > .5 else (.42, .52, .24), 'plain', 'still'))
    return o
# ---------------------------------------------------------------- the guest: down to the bowl, up with the noodles, listens
def eater(t):
    t = t % 14.; u = key([(0, 0), (1.6, 0), (2.8, 1), (4.2, 1), (5.2, 0), (7, 0), (8, 1), (9, 1), (10, 0), (14, 0)], t); y = key([(0, 0), (10, 0), (11, .60), (13, .55), (14, 0)], t); p = key([(0, -.34), (2.8, -.16), (4.2, -.16), (5.2, -.34), (10, -.32), (11, 0), (13, 0), (14, -.34)], t)
    def arms(at, to):
        m = at('Head') + to('Head', (.02, .135, .020)); q = V(.03, .50, 1.135) * (1 - u) + m * u; d = nm(V(-.30, .62, -.60) * (1 - u) + V(-.55, -.62, .10) * u); g = q - d * .175; 
        if not hasattr(eater, 'q0'): eater.d0, eater.q0 = d, q
        return dict(R=dict(at=g + V(.040, -.075, -.010), elbow=(.75, -.2, -.35), fing=(-.42, .84, .15), palm=(-.5, -.3, -.8), curl=(.70, .85, 1.1, 1.2), thumb=.75), L=dict(at=(-.150, .37, 1.098), elbow=(-.8, -.2, -.3), fing=(.45, .88, .05), palm=(.72, -.35, -.35), curl=.5, thumb=.3))
    return dict(lean=.26 + .05 * u, yaw=y, pitch=p, LR=arms)
def sticks():
    d, q = eater.d0, eater.q0; x = nm(np.cross(d, V(1, 0, 0))); return [(*tube([q - d * .235 + x * k * .006, q - d * .10 + x * k * .004, q + x * k * .002 + d * .012], .0030, 8), (.30, .13, .06), 'plain', 'R Hand') for k in (-1, 1)]
# ---------------------------------------------------------------- the friend: tells the story with one hand
def friend(t):
    t = t % 16.; g = key([(0, 0), (1, 1), (2.2, .4), (3.2, 1), (4.6, .2), (5.6, .9), (7, 0), (16, 0)], t); y = key([(0, -.32), (7, -.30), (9, .12), (12, .10), (13.4, -.32), (16, -.32)], t); p = key([(0, 0), (5.4, 0), (6.4, .16), (7.4, .10), (8.6, -.14), (12, -.16), (13.4, 0), (16, 0)], t)
    return dict(lean=.42, yaw=y, pitch=p + .24, R=dict(at=(.19, .33 + .05 * g, 1.12 + .15 * g), elbow=(.7, -.4, -.4), fing=(-.35 + .2 * g, .85, .35 * g), palm=(-.45, .1 - .3 * g, .5 * g - .35), curl=.45 - .2 * g, thumb=.2), L=dict(at=(-.13, .37, 1.083), elbow=(-.8, -.3, -.3), fing=(.45, .85, .0), palm=(.15, .05, -1.), curl=.28, thumb=.2))
# ---------------------------------------------------------------- in the armchair by the lamp, turns a page, cannot stop
BOOK, FACE = V(.0, .36, .90), nm(V(0, -.62, .78))
def reader(t):
    t = t % 15.; k = key([(0, 0), (6, 0), (7, .3), (7.8, 1), (9, 0), (15, 0)], t); y = key([(0, -.06), (3, .06), (3.3, -.06), (6, .06), (9, -.06), (12, .06), (12.4, -.05), (15, -.06)], t); g = BOOK + V(.140, -.075, -.090) * (1 - k) + V(-.06 + .24 * math.sin(k * pi), -.03, .05 + .05 * math.sin(k * pi)) * k * .6
    return dict(lean=.02, yaw=y, pitch=-.36 - .05 * k, L=dict(at=BOOK + V(-.140, -.075, -.090), elbow=(-.8, -.2, -.4), fing=(.50, .75, .42), palm=(.35, -.55, .65), curl=(.45, .5, .55, .6), thumb=.5), R=dict(at=g, elbow=(.8, -.2, -.4), fing=(-.50, .75, .42), palm=(-.35, -.55, .65), curl=(.45, .5, .55, .6), thumb=.5))
def book():
    c, n = BOOK, FACE; up = nm(V(0, n[2], -n[1])); up = up if up[2] > 0 else -up; X = V(1, 0, 0); o = []; G, H = 16, 6
    for sd in (-1, 1):
        f = lambda a, b, z: c + X * sd * (.003 + .132 * a) + up * (.205 * (b - .5)) + n * (.030 * math.sin(a * pi * .62) ** .7 * (1 - .55 * a) + z - .012 + .022 * a)
        for z, col in ((0, (.74, .69, .58)), (-.010, (.70, .65, .54))): v = np.array([f(i / G, j / H, z) for i in range(G + 1) for j in range(H + 1)]); o.append((*both(v, tri([(i * (H + 1) + j, (i + 1) * (H + 1) + j, (i + 1) * (H + 1) + j + 1, i * (H + 1) + j + 1) for i in range(G) for j in range(H)])), col, 'paper', 'L Hand'))
        for l in range(24):   # lines of print
            b = .10 + l * .034; e = .82 if (l * 7 + sd) % 6 else .45; v = np.array([f(.10 + (e) * i / 8, b + j * .012, .0006) for i in range(9) for j in (0, 1)]); o.append((*both(v, tri([(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(8)])), (.24, .22, .19), 'paper', 'L Hand'))
        o.append((*slab(c + X * sd * .072 + n * (-.026 + .012), (X * sd + n * .165, up, n - X * sd * .165), (.073, .112, .0018), .0012), (.42, .06, .05), 'plain', 'L Hand'))
    return o
# ---------------------------------------------------------------- the florist: ties the last bunch, holds it away to see
UP = nm(V(.10, .22, 1.))
def florist(t):
    t = t % 15.; f = key([(0, 0), (8, 0), (9.2, 1), (11.4, 1), (12.6, 0), (15, 0)], t); k = key([(0, 0), (1, 1), (2, 1), (3, 0), (4.4, 1), (5.4, 1), (6.4, 0), (15, 0)], t); q = V(-.045, .33 + .08 * f, 1.10 + .10 * f); g = (q + UP * .20 + V(.10, 0, 0)) * k + V(.17, .42, 1.06) * (1 - k); g = g * (1 - f) + V(.20, .30, 1.06) * f
    return dict(lean=.08 - .07 * f, side=.03, pitch=key([(0, -.28), (8, -.28), (9.2, -.08), (11.4, -.08), (12.6, -.28), (15, -.28)], t), yaw=key([(0, .06), (9, .06), (9.8, -.06), (12, .06), (15, .06)], t), roll=key([(0, .02), (9.2, .02), (10, .14), (11.2, -.10), (12.6, .02), (15, .02)], t),
        L=dict(at=q + V(-.065, -.075, -.015), elbow=(-.8, -.3, -.45), fing=(.62, .75, .12), palm=(.72, -.62, .10), curl=(1.0, 1.05, 1.1, 1.15), thumb=.7), R=dict(at=g + V(.05, -.07, -.02), elbow=(.8, -.3, -.4), fing=(-.55, .80, .05), palm=(-.55, -.25, -.75), curl=(.7, .85, 1.1, 1.2), thumb=.7))
def bunch():
    r = np.random.default_rng(8); C = [(.62, .10, .12), (.66, .28, .30), (.70, .62, .50), (.60, .34, .06), (.32, .12, .36)]; c, u = V(-.045, .33, 1.10), UP; y0 = V(0, 1, 0); x = nm(np.cross(u, y0)); y = np.cross(u, x); O = []; own = 'L Hand'
    for i in range(19):
        a, rr = i * 2.4, .108 * math.sqrt((i + .4) / 19); d = x * math.cos(a) * rr + y * math.sin(a) * rr; top = c + d * 1.15 + u * (.20 + .035 * math.cos(rr * 20) + r.uniform(-.012, .012)); O.append((*tube([c - d * .55 - u * .15, c + d * .10, top - u * .01], .0022, 6), (.07, .16, .05), 'plain', own)); col = np.array(C[i % 5]) * r.uniform(.8, 1.15); R = r.uniform(.021, .030); n = nm(u + d * 5); xx = nm(np.cross(n, y0)); yy = np.cross(n, xx)
        for ring, (m, rd, ti) in enumerate(((6, 1., 1.15), (5, .78, .75), (4, .52, .40), (3, .28, .12))):   # petals, the outer ones open
            for j in range(m):
                aa = j / m * 2 * pi + ring * .5 + r.random() * .3; pd = xx * math.cos(aa) + yy * math.sin(aa); sd = np.cross(n, pd); P, K = [], []
                for e in np.linspace(0, 1, 7):
                    for w in np.linspace(-1, 1, 5): P.append(top + pd * R * rd * (.25 + .75 * math.sin(e * ti + .25)) * (1 - .18 * w * w) + sd * w * R * .62 * rd ** .5 * math.sin(pi * (.12 + .80 * e)) + n * R * (1.05 * e * math.cos(ti * .75) + .10 * (1 - ring) + .05 * w * w)); K.append(np.clip(col * (.50 + .70 * e) * (1 - .10 * ring) * (1 - .10 * abs(w)), 0, 1))
                [O.append((*both(np.array(P[z * 10:z * 10 + 15]), tri([(p * 5 + q, (p + 1) * 5 + q, (p + 1) * 5 + q + 1, p * 5 + q + 1) for p in range(2) for q in range(4)])), K[z * 10 + 7], 'plain', own)) for z in range(3)]
    for i in range(11):
        a = i * 2.4 + 1; d = x * math.cos(a) + y * math.sin(a); P = np.array([c + u * (.07 + .13 * e + .02 * math.sin(e * 3)) + d * (.03 + .115 * e) + np.cross(u, d) * w * .022 * math.sin(pi * (.08 + .88 * e)) - u * .004 * (1 - w * w) for e in np.linspace(0, 1, 9) for w in (-1, -.5, 0, .5, 1)]); O.append((*both(P, tri([(p * 5 + q, (p + 1) * 5 + q, (p + 1) * 5 + q + 1, p * 5 + q + 1) for p in range(8) for q in range(4)])), (.055, .15, .05), 'plain', own))
    O.append((*lathe(c - u * .02, u, [(.021, 0), (.0235, .006), (.0215, .012), (.0235, .018), (.0215, .024), (.0235, .030), (.021, .038)], 20), (.60, .48, .30), 'plain', own)); return O
# ---------------------------------------------------------------- on the bench at the stop with an umbrella; leans out to see whether it comes
def waits(t):
    t = t % 18.; o = key([(0, 0), (5, 0), (6.4, 1), (9, 1), (10.4, 0), (18, 0)], t); y = key([(0, .10), (5, .10), (6.4, -.95), (9, -.90), (10.4, .10), (13, .45), (15, .40), (16.4, .10), (18, .10)], t); p = key([(0, -.18), (5, -.18), (6.4, .02), (9, .02), (10.4, -.20), (13, -.02), (15, -.02), (16.4, -.18), (18, -.18)], t); q = V(.055, .42, .965)
    return dict(lean=.12 + .16 * o, twist=-.18 * o, yaw=y * .85, pitch=p, R=dict(at=q + V(.045, -.10, .040), elbow=(.75, -.4, -.4), fing=(-.30, .85, -.40), palm=(-.25, -.35, -.90), curl=(.9, .95, 1., 1.05), thumb=.6), L=dict(at=q + V(-.08, -.115, .065), elbow=(-.75, -.4, -.4), fing=(.55, .78, -.20), palm=(.10, -.20, -.97), curl=.55, thumb=.3))
def umbrella():
    q = V(.055, .42, .965); f = V(q[0], q[1] + .055, .115); u = nm(q - f); pr = [(.004, 0), (.0045, .05), (.016, .08), (.028, .30), (.030, .52), (.018, .62), (.009, .64), (.009, .80)]; pr = [(np.interp(z, [b for _, b in pr], [a for a, _ in pr]), z) for z in np.unique(np.r_[np.linspace(0, .8, 40), [b for _, b in pr]])]; n = 48; v, F = lathe(f, u, pr, n); a = np.arange(n) / n * 2 * pi; ax = v - f; h = ax @ u; rad = nm(ax - h[:, None] * u); v = v + rad * (.0035 * np.sin(np.tile(a, len(pr)) * 7 + h * 9) * ((h > .06) & (h < .61)))[:, None]; o = [(v, F, (.022, .024, .034), 'plain', 'still'), (*lathe(f + u * .50, u, [(.026, 0), (.031, .004), (.031, .014), (.026, .018)], 24), (.03, .032, .045), 'plain', 'still')]
    h = f + u * .80; pt = [h] + [h + u * (.035 + .030 * math.sin(b)) + V(.026 * (1 - math.cos(b)), 0, 0) for b in np.linspace(0, pi, 11)] + [h + u * .015 + V(.052, 0, 0)]; o.append((*tube(pt, .0095, 14), (.22, .10, .04), 'enamel', 'still')); return o
# ---------------------------------------------------------------- at the handle of the tram
def driver(t):
    t = t % 14.; h = key([(0, 0), (6, 0), (7, 1), (12, 1), (13, 0), (14, 0)], t); a = .5 * h; return dict(lean=.04, yaw=key([(0, 0), (4, 0), (5, .5), (6.4, .45), (7.4, 0), (10, 0), (11, -.4), (12, -.35), (13, 0), (14, 0)], t), pitch=-.04, L=dict(at=(-.16 + .06 * math.sin(a), .33 + .05 * math.cos(a), 1.075), elbow=(-.75, -.35, -.5), fing=(.35, .85, -.25), palm=(.2, -.2, -.95), curl=(.9, .95, 1., 1.05), thumb=.6), R=dict(at=(.20, .32, 1.04), elbow=(.75, -.35, -.5), fing=(-.25, .9, -.2), palm=(-.2, -.2, -.95), curl=.6, thumb=.4))
def who():
    return {q['n']: q for q in [
        dict(n='baker', who='Chef_Female_01', clip=[('f_idle_neutral_01', 0, 12.6)], at=(6.72, -23.84, 0, 0.), do=baker, props=dough),
        dict(n='cook', who='Male_Adult_09', clip=[('m_idle_neutral_02', 0, 14.6)], at=(-5.62, -23.58, .03, .10), do=cook, props=board),
        dict(n='eater', who='Male_Adult_10', clip=[('m_sit_table_idle_neutral_01', 0, 14.6)], at=(-5.26, -22.35, 0, pi), sit=.735, do=eater, props=sticks),
        dict(n='friend', who='Female_Adult_09', clip=[('f_sit_table_idle_neutral_01', 0, 16.6)], at=(-6.11, -22.33, 0, pi + .62), sit=.735, do=friend, face={'AU_12_LipCornerPuller': .6, 'AU_06_CheekRaiser': .5}),
        dict(n='reader', who='Male_Adult_13', clip=[('m_sit_chair_idle_relaxed_01', 0, 15.6)], at=(1.41, -23.99, 0, 0.), sit=.47, do=reader, props=book),
        dict(n='florist', who='Female_Adult_17', clip=[('f_idle_neutral_01', 0, 15.6)], at=(-13.30, -23.82, 0, 0.), do=florist, props=bunch, face={'AU_12_LipCornerPuller': .35}),
        dict(n='waits', who='Male_Adult_07', clip=[('m_sit_chair_idle_waiting_01', 0, 18.6)], at=(10.62, -10.21, 0, pi), sit=.575, do=waits, props=umbrella),
        dict(n='driver', who='Pilot_Male_01', clip=[('m_idle_neutral_02', 0, 14.6)], at=(0, 0, 0, 0), do=driver, ride=True)]}
